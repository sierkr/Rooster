// Schrijf-acties naar Firestore: cel-toewijzingen, opmerkingen, dienst.
// Bevat de business-logica rondom wens-checks en audit-logging.
//
// v3.28.0 (K1): alle schrijfacties zijn "cel-gescoped" en atomair.
//  - Er wordt NOOIT meer een volledige toewijzingen/cel_opmerkingen-map uit de
//    lokale cache teruggeschreven. In plaats daarvan schrijft setDoc(merge)
//    alléén de eigen sleutel (toewijzingen.<radId>, cel_opmerkingen.<radId>,
//    dienst.dag). Twee beheerders die tegelijk verschillende cellen bewerken
//    kunnen elkaar daardoor niet meer overschrijven (lost update).
//  - De data-write en het bijbehorende wijziging-record gaan in ÉÉN writeBatch:
//    of allebei slagen, of geen van beide. Een roosterwijziging zonder
//    logregel kan dus niet meer ontstaan.
//  - Onafhankelijk hiervan schrijft de server-side Cloud Function
//    (auditIndeling) een onvervalsbaar audit_log-record bij elke wijziging.
import { collection, doc, deleteField, serverTimestamp, setDoc as setDocDirect } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { setDoc, updateDoc, writeBatch } from './schrijven.js';
import { db } from './firebase-init.js';
import { state, DAGEN_NL } from './state.js';
import {
  isoWeekVan, magWijzigen, magAlleWensenZien, vandaagIso, plusDagen, wensMatcht,
  dagOpmerkingTekst, snoeiGelezen,
} from './helpers.js';
import { checkCelConflict } from './validatie.js';
import { meld, bevestig } from './dialoog.js';

// Basis-metadata voor een indeling-doc (idempotent, mag bij elke merge mee)
function _dagMeta(datum) {
  const dagNr = new Date(datum + 'T00:00:00').getDay();
  const dagNlIdx = dagNr === 0 ? 6 : dagNr - 1;
  return { datum, weeknr: isoWeekVan(datum), dag: DAGEN_NL[dagNlIdx] };
}

// Nieuw wijziging-record met vaste basisvelden (zie firestore.rules:
// de create-rule eist exact deze veldenset + serverTimestamp).
function _wijzigingBasis() {
  return {
    uid: state.user.uid,
    email: state.profiel.email,
    wanneer: serverTimestamp(),
  };
}

// Schrijf cel-toewijzing + (optioneel) cel-opmerking. Ook check op
// blokkerende regels en verwerkte wensen.
//
// `code` mag een string zijn (één code) of een array van codes (max 2).
// Lege string of lege array betekent: cel leegmaken.
export async function slaToewijzingOp(datum, radId, code, opmerking) {
  // Normaliseer naar array
  const codesArr = Array.isArray(code)
    ? code.filter(Boolean)
    : (code ? [code] : []);
  // De "primaire" code (voor wens-matching) is de eerste in de array
  const primaireCode = codesArr[0] || '';

  const bestaand = state.indelingMap[datum];

  // Pre-check: zou deze wijziging een blokkerende regel triggeren?
  const conflicten = checkCelConflict(datum, radId, codesArr);
  const blokkades = conflicten.filter(c => c.ernst === 'blokkeren');
  if (blokkades.length > 0) {
    const ok = await bevestig('Blokkerend conflict',
      `Deze wijziging veroorzaakt ${blokkades.length} blokkerend conflict:\n\n` +
      blokkades.map(c => '• ' + c.bericht).join('\n') +
      '\n\nToch doorgaan?',
      'Toch doorgaan'
    );
    if (!ok) return;
  }

  // Check: breekt deze wijziging een verwerkte wens?
  const verwerkteWens = state.wensen.find(w =>
    w.datum === datum && w.radioloog_id === radId && (w.status || 'open') === 'verwerkt'
  );
  if (verwerkteWens) {
    // Canonieke wens-matching uit helpers.js — zelfde logica als de
    // import-synchronisatie (voorheen drie losse kopieën).
    const breekt = !wensMatcht(verwerkteWens.type, verwerkteWens.voorkeur_code, primaireCode);

    if (breekt) {
      const regel = state.validatieRegels.find(r => r.id === 'wijziging-na-verwerkte-wens');
      const ernst = regel ? (regel.actief !== false ? regel.ernst : null) : 'waarschuwing';
      if (ernst === 'blokkeren') {
        await meld('Geblokkeerd', 'Deze cel hoort bij een verwerkte wens. Heropen de wens via de Wensen-tab eerst.');
        return;
      } else if (ernst === 'waarschuwing') {
        const ok = await bevestig('Verwerkte wens',
          `Voor deze cel is een verwerkte wens. Door deze wijziging klopt de wens niet meer.\n\nToch doorgaan?\n(De wens-status wordt teruggezet naar 'open'.)`,
          'Toch doorgaan');
        if (!ok) return;
        try {
          await updateDoc(doc(db, 'wensen', verwerkteWens.id), {
            status: 'open', verwerkt_op: null, verwerkt_door: null,
          });
        } catch (e) { /* niet kritiek */ }
      }
    }
  }

  // ---- Cel-gescoped payload: alleen de eigen sleutel wordt geraakt ---------
  const docData = {
    ..._dagMeta(datum),
    toewijzingen: { [radId]: codesArr },
  };

  // Cel-opmerking meeschrijven (alleen als parameter is meegegeven)
  const oudeCelOpm = bestaand?.cel_opmerkingen?.[radId] || '';
  let celOpmGewijzigd = false;
  if (typeof opmerking === 'string') {
    // deleteField() binnen een merge verwijdert alléén deze sleutel;
    // opmerkingen van andere radiologen blijven onaangeroerd.
    docData.cel_opmerkingen = { [radId]: opmerking ? opmerking : deleteField() };
    celOpmGewijzigd = (oudeCelOpm !== opmerking);
  }

  // Bepaal of er een echte toewijzingswijziging is t.o.v. vorige waarde
  const oudeCodesArr = bestaand?.toewijzingen?.[radId] || [];
  const isGewijzigd = JSON.stringify(oudeCodesArr) !== JSON.stringify(codesArr);

  try {
    // ---- Atomaire batch: data + wijziging-records in één commit ------------
    const batch = writeBatch(db);
    batch.set(doc(db, 'indeling', datum), docData, { merge: true });

    if (isGewijzigd) {
      // De schrijver is altijd een beheerder/secretariaat (radiologen hebben
      // geen mag_beheer). Een beheerder die toevallig op hetzelfde slot zit
      // (bijv. W3) wijzigt toch de cel van de betrokken radioloog → altijd
      // gezien:false als de datum nabij is.
      const markeerOngelezen = _isDatumNabij(datum) && magWijzigen();
      batch.set(doc(collection(db, 'wijzigingen')), {
        ..._wijzigingBasis(),
        datum,
        radioloog_id: radId,
        van: oudeCodesArr,
        naar: codesArr,
        gezien: markeerOngelezen ? false : true,
      });
    }

    if (celOpmGewijzigd) {
      batch.set(doc(collection(db, 'wijzigingen')), {
        ..._wijzigingBasis(),
        datum,
        radioloog_id: radId,
        veld: 'cel_opmerking',
        van: oudeCelOpm || null,
        naar: opmerking || null,
        // v3.45.0 (F, besluit Sierk 8 dec 2026): een gewijzigde opmerking is
        // een melding voor de radioloog, net als een gewijzigde code — binnen
        // 30 dagen. Tot 3.44.0 stond hier altijd gezien:true.
        gezien: _isDatumNabij(datum) ? false : true,
      });
    }

    await batch.commit();

    // Auto-verwerk: open wens die nu matcht → automatisch op verwerkt
    if (magAlleWensenZien()) {
      const openWens = state.wensen.find(w =>
        w.datum === datum && w.radioloog_id === radId && (w.status || 'open') === 'open'
      );
      if (openWens) {
        const matcht = wensMatcht(openWens.type, openWens.voorkeur_code, primaireCode);

        if (matcht) {
          try {
            await updateDoc(doc(db, 'wensen', openWens.id), {
              status: 'verwerkt',
              verwerkt_op: serverTimestamp(),
              verwerkt_door: state.user.uid,
              toelichting: null,
            });
          } catch (e) { /* niet kritiek */ }
        }
      }
    }
  } catch (e) {
    await meld('Opslaan mislukt', e.message);
  }
}

// Drempel: wijzigingen binnen N dagen zijn "nabij" en krijgen gezien:false
const NABIJ_DAGEN = 30;
function _isDatumNabij(datum) {
  const vandaag = vandaagIso();
  const grens = plusDagen(vandaag, NABIJ_DAGEN);
  return datum >= vandaag && datum <= grens;
}

// Alleen cel-opmerking opslaan (zonder code-wijziging).
// Cel-gescoped + atomair (zie header).
export async function slaCelOpmerkingOp(datum, radId, opmerking) {
  if (!magWijzigen()) return;
  const bestaand = state.indelingMap[datum];
  const oude = bestaand?.cel_opmerkingen?.[radId] || '';

  const docData = {
    ..._dagMeta(datum),
    cel_opmerkingen: { [radId]: opmerking ? opmerking : deleteField() },
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'indeling', datum), docData, { merge: true });
    if (oude !== opmerking) {
      batch.set(doc(collection(db, 'wijzigingen')), {
        ..._wijzigingBasis(),
        datum,
        radioloog_id: radId,
        veld: 'cel_opmerking',
        van: oude || null,
        naar: opmerking || null,
        // v3.45.0 (F): melding voor de radioloog binnen 30 dagen (zie hierboven).
        gezien: _isDatumNabij(datum) ? false : true,
      });
    }
    await batch.commit();
  } catch (e) {
    await meld('Opslaan mislukt', e.message);
  }
}

// Dag-opmerking opslaan. setDoc(merge) raakt alleen het opmerking-veld en
// maakt het doc aan als het nog niet bestaat (geen aparte not-found-fallback
// meer nodig — dat pad schreef voorheen een compleet doc uit de cache).
export async function slaOpmerkingOp(datum, opmerking) {
  const tekst = (opmerking || '').trim();
  try {
    await setDoc(doc(db, 'indeling', datum), {
      ..._dagMeta(datum),
      opmerking: tekst || null,
    }, { merge: true });
  } catch (e) {
    await meld('Opslaan mislukt', e.message);
    return;
  }
  // v3.32.0: wat je zelf schrijft is per definitie gelezen. Zonder deze stap
  // zou de auteur zijn eigen opmerking als "nieuw" terugkrijgen.
  await markeerOpmerkingGelezen(datum, tekst);
}

// ==== Leesstatus dag-opmerkingen (v3.32.0) ===================================
//
// Eén document per gebruiker: opmerking_gelezen/{uid}. Het document is klein,
// privé en volledig eigendom van die ene gebruiker, dus het wordt in zijn
// geheel uit de in-memory state weggeschreven (géén merge). Dat is bewust:
// alleen een volledige overschrijving kan datums vóór vandaag daadwerkelijk
// wegsnoeien — een merge zou verlopen sleutels laten staan en het document
// jaar na jaar laten groeien.
//
// De listener in main.js is tijdens het opstarten geregistreerd en levert zijn
// eerste snapshot uit de lokale cache, dus state is al gevuld voordat de
// gebruiker op een knop kan tikken.
async function _schrijfLeesstatus() {
  const uid = state.user?.uid;
  if (!uid) return;
  try {
    // Bewust rechtstreeks, niet via schrijven.js: wegklikken mag ook zonder
    // verbinding en komt dan later alsnog aan (v3.34.0).
    await setDocDirect(doc(db, 'opmerking_gelezen', uid), {
      uid,
      gelezen: state.opmerkingGelezen || {},
      melden_buiten_week: !!state.meldenBuitenWeek,
    });
  } catch (e) {
    console.error('opmerking_gelezen schrijven mislukt', e);
  }
}

// Markeer de dag-opmerking van één datum als gelezen. Slaat de TEKST op, niet
// alleen een vlag: daarmee wordt een latere wijziging vanzelf weer ongelezen.
// tekstOverride wordt gebruikt door slaOpmerkingOp, omdat state.indelingMap op
// dat moment nog de oude tekst kan bevatten (de snapshot is nog onderweg).
export async function markeerOpmerkingGelezen(datum, tekstOverride) {
  await markeerOpmerkingenGelezen([{ datum, tekst: tekstOverride }]);
}

// Meerdere datums in één keer (v3.44.0: na publiceren vanuit Indelen), met
// één schrijfactie. lijst = [{ datum, tekst }]; tekst weglaten = de tekst die
// nu in het rooster staat.
export async function markeerOpmerkingenGelezen(lijst) {
  const nieuw = snoeiGelezen({ ...(state.opmerkingGelezen || {}) });
  (lijst || []).forEach(({ datum, tekst: tekstOverride }) => {
    const tekst = typeof tekstOverride === 'string'
      ? tekstOverride.trim()
      : dagOpmerkingTekst(datum);
    if (tekst) nieuw[datum] = tekst;
    else delete nieuw[datum]; // opmerking verwijderd → leesstatus overbodig
  });

  state.opmerkingGelezen = nieuw; // optimistisch: UI reageert direct, ook offline
  await _schrijfLeesstatus();
}

// Persoonlijke voorkeur: ook melden buiten de zichtbare week (tab-badge).
export async function zetMeldenBuitenWeek(aan) {
  state.meldenBuitenWeek = !!aan;
  await _schrijfLeesstatus();
}

// Dienst (dag) opslaan. Genest merge-object raakt alléén dienst.dag;
// dienst.avond/nacht en alle andere velden blijven server-side onaangeroerd.
export async function slaDienstOp(datum, radId) {
  const bestaand = state.indelingMap[datum];

  const docData = {
    ..._dagMeta(datum),
    dienst: { dag: radId || null },
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'indeling', datum), docData, { merge: true });
    batch.set(doc(collection(db, 'wijzigingen')), {
      ..._wijzigingBasis(),
      datum,
      veld: 'dienst.dag',
      van: bestaand?.dienst?.dag || null,
      naar: radId || null,
      gezien: true,
    });
    await batch.commit();
  } catch (e) {
    await meld('Opslaan dienst mislukt', e.message);
  }
}
