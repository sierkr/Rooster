// Excel-import: lees .xlsm/.xlsx, parse 'Indeling 2026'-sheet en schrijf
// naar Firestore. Cell-comments worden cel_opmerkingen, kolom S = dag-opm,
// P = dienst, Q = bespreking, R = interventie.
//
// Na het schrijven van indeling-docs worden open wensen automatisch
// gesynchroniseerd:
//  - Open wens die nu matcht met de geïmporteerde code → status 'verwerkt'
//  - Verwerkte wens die nu gebroken wordt door de import → status terug naar 'open'
import { doc, collection, serverTimestamp, query, where, orderBy, limit, getDocs, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { writeBatch, updateDoc } from './schrijven.js';
import { db } from './firebase-init.js';
import { state, DAGEN_NL } from './state.js';
import { isoWeekVan, vandaagIso, plusDagen, kolomNaarRadId, wensMatcht, hoofdLetterCode, bezetterLabelOpDatum } from './helpers.js';
import { maakOnlineBackup } from './backup-client.js';
// v3.32.8: eigen dialoogvensters i.p.v. native alert/confirm — die worden door
// sommige browsers onderdrukt, waardoor de import geruisloos niets deed.
import { meld, bevestig } from './dialoog.js';
// v3.33.0: elke import laat voortaan een spoor na in het logboek.
import {
  legVast, tel, maakTerugdraaiPunt,
  schrijfactieBezig, zetSchrijfactie, vergeetLaatstePunt, laadExportLog,
} from './logboek.js';
// v3.45.0: verschillen, meldingen voor opmerkingen en het oude-bestand-signaal.
import {
  celOpmWijzigingen, opmMeldingen, alleVerschillen, leesExportTijd, naExport,
} from './importverschil.js';

// Horizon: wijzigingen binnen N dagen worden als "nabij" beschouwd
export const NABIJ_DAGEN = 30;

export const IMPORT_SHEET = 'Indeling 2026';
export const IMPORT_KOL_DIENST = 'P';
export const IMPORT_KOL_BESPR  = 'Q';
export const IMPORT_KOL_INTERV = 'R';
export const IMPORT_KOL_OPM    = 'S';
export const IMPORT_KOLOM_NAAR_RADID = {
  'BL': 'L', 'KdP': 'P', 'HvV': 'V', 'GF': 'F',
  'SK': 'K', 'FvH': 'H', 'SF': 'S', 'BJ': 'J',
  'W5': 'W5', 'W4': 'W4', 'W3': 'W3', 'W2': 'W2', 'W1': 'W1',
};

// v3.30.0 (M3): vendor-first laden — lokale kopie in vendor/ heeft voorrang,
// CDN (versie-gepind) is fallback. Zie DEPLOY-FASE3.md.
let _xlsxPromise = null;
function laadSheetJS() {
  if (_xlsxPromise) return _xlsxPromise;
  _xlsxPromise = new Promise((resolve, reject) => {
    if (window.XLSX) return resolve(window.XLSX);
    const laad = (src, opFout) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve(window.XLSX);
      s.onerror = opFout;
      document.head.appendChild(s);
    };
    laad('vendor/xlsx.full.min.js', () => {
      laad('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
        () => reject(new Error('Kon SheetJS niet laden (offline en geen lokale vendor-kopie?).')));
    });
  });
  return _xlsxPromise;
}

function _parseDatumCel(v) {
  if (!v) return null;
  if (v instanceof Date) {
    return `${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')}`;
  }
  if (typeof v === 'number') {
    const ms = (v - 25569) * 86400000;
    const d = new Date(ms + 12 * 3600 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
  }
  if (typeof v === 'string') {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    const m2 = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (m2) return `${m2[3]}-${m2[2].padStart(2,'0')}-${m2[1].padStart(2,'0')}`;
  }
  return null;
}

function _celStr(cel) {
  if (!cel) return null;
  const v = cel.w !== undefined ? cel.w : cel.v;
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s || null;
}

function _celComment(cel) {
  if (!cel || !cel.c || !cel.c.length) return null;
  return cel.c.map(c => (c.t || '').trim()).filter(Boolean).join('\n') || null;
}

// Wens-matching komt uit helpers.js (wensMatcht) — één canonieke
// implementatie, gedeeld met save.js.

// Synchroniseer wens-statussen na import.
// Vergelijkt de geïmporteerde toewijzingen met state.wensen en werkt statussen bij:
//  - open wens die nu matcht → 'verwerkt'
//  - verwerkte wens die nu gebroken is → 'open'
// Retourneert { verwerkt: N, heropend: N } voor rapportage.
async function synchroniseerWensen(importDagen, importeerderUid, toelichting = 'Auto-verwerkt bij Excel-import') {
  // Bouw een map datum+radId → primaireCode vanuit de geïmporteerde data
  const nieuweToewijzingen = {}; // `${datum}|${radId}` → primaireCode
  for (const dag of importDagen) {
    for (const [radId, codes] of Object.entries(dag.toewijzingen || {})) {
      const prima = Array.isArray(codes) ? (codes[0] || '') : (codes || '');
      nieuweToewijzingen[`${dag.datum}|${radId}`] = prima;
    }
  }

  const datums = new Set(importDagen.map(d => d.datum));
  const relevanteWensen = state.wensen.filter(w => datums.has(w.datum));

  const updates = []; // { id, nieuweStatus }
  for (const w of relevanteWensen) {
    const sleutel = `${w.datum}|${w.radioloog_id}`;
    const primaireCode = nieuweToewijzingen[sleutel] ?? null;
    const huidigStatus = w.status || 'open';
    const matcht = wensMatcht(w.type, w.voorkeur_code, primaireCode);

    if (huidigStatus === 'open' && matcht) {
      updates.push({ id: w.id, nieuweStatus: 'verwerkt' });
    } else if (huidigStatus === 'verwerkt' && !matcht) {
      updates.push({ id: w.id, nieuweStatus: 'open' });
    }
  }

  let verwerkt = 0, heropend = 0;
  for (const upd of updates) {
    try {
      if (upd.nieuweStatus === 'verwerkt') {
        await updateDoc(doc(db, 'wensen', upd.id), {
          status: 'verwerkt',
          verwerkt_op: serverTimestamp(),
          verwerkt_door: importeerderUid,
          toelichting,
        });
        verwerkt++;
      } else {
        await updateDoc(doc(db, 'wensen', upd.id), {
          status: 'open',
          verwerkt_op: null,
          verwerkt_door: null,
          toelichting: null,
        });
        heropend++;
      }
    } catch (e) {
      console.warn('synchroniseerWensen: updateDoc mislukt voor', upd.id, e);
    }
  }
  return { verwerkt, heropend };
}

// Parse-functie wordt aangeroepen vanuit de Gebruikers-view; de view zelf
// re-rendert na elke statuswijziging via een callback (renderGebView).
export async function actImportFile(input, renderGebView) {
  const file = input?.files?.[0];
  if (!file) return;
  state.importBezig = true;
  state.importPreview = null;
  renderGebView();
  try {
    const XLSX = await laadSheetJS();
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { cellComments: true, cellDates: true });

    // ---- Sheetnaam bepalen --------------------------------------------------
    // Volgorde:
    // 1. Watermerk aanwezig (named range 'RoosterApp') → zoek sheet met Dag/Datum-header
    // 2. Klassiek patroon 'Indeling YYYY' → gebruik die sheet
    // 3. Geforceerd jaar via state.importJaar → gebruik die sheet
    // 4. Geen herkenning → foutmelding

    // SheetJS bewaart defined names in wb.Workbook.Names (niet wb.Defined —
    // dat veld bestaat niet en kon dus nooit true worden).
    const heeftWatermerk = wb.SheetNames.includes('_RoosterApp') ||
                           (wb.Workbook && Array.isArray(wb.Workbook.Names) &&
                            wb.Workbook.Names.some(d => d.Name === 'RoosterApp'));

    // v3.45.0 (K): wanneer is dit bestand uit de app gekomen? Staat in het
    // verborgen blad _RoosterApp, cel A3. Ontbreekt het, dan is het bestand
    // niet (of niet herkenbaar) uit de app geëxporteerd.
    const wmBlad = wb.Sheets['_RoosterApp'];
    const exportTijd = wmBlad ? leesExportTijd(_celStr(wmBlad['A3'])) : null;

    let sheetNaam = null;

    if (heeftWatermerk) {
      // Nieuw formaat: zoek in alle sheets naar de eerste met Dag/Datum-header
      for (const naam of wb.SheetNames) {
        const ws = wb.Sheets[naam];
        if (!ws || !ws['!ref']) continue;
        const range = XLSX.utils.decode_range(ws['!ref']);
        for (let r = range.s.r; r <= Math.min(range.s.r + 60, range.e.r); r++) {
          const aCel = ws[XLSX.utils.encode_cell({ c: 0, r })];
          const bCel = ws[XLSX.utils.encode_cell({ c: 1, r })];
          if (_celStr(aCel) === 'Dag' && _celStr(bCel) === 'Datum') {
            sheetNaam = naam;
            break;
          }
        }
        if (sheetNaam) break;
      }
      if (!sheetNaam) throw new Error('Rooster-bestand herkend (watermerk aanwezig) maar geen sheet met Dag/Datum-header gevonden.');
    } else {
      // Oud formaat of handmatig jaar: zoek op sheetnaam-patroon
      if (state.importJaar) {
        sheetNaam = IMPORT_SHEET.replace(/\d{4}/, state.importJaar);
      } else {
        sheetNaam = wb.SheetNames.find(n => /^Indeling \d{4}$/.test(n)) || IMPORT_SHEET;
      }
      if (!wb.Sheets[sheetNaam]) {
        throw new Error(`Sheet '${sheetNaam}' niet gevonden. Aanwezig: ${wb.SheetNames.join(', ')}\n\nTip: zorg dat het hoofdblad 'Indeling [jaar]' heet, of exporteer opnieuw vanuit de app.`);
      }
    }

    const ws = wb.Sheets[sheetNaam];
    const ref = ws['!ref'];
    const range = XLSX.utils.decode_range(ref);

    let headerRij = -1;
    for (let r = range.s.r; r <= Math.min(range.s.r + 60, range.e.r); r++) {
      const aCel = ws[XLSX.utils.encode_cell({ c: 0, r })];
      const bCel = ws[XLSX.utils.encode_cell({ c: 1, r })];
      if (_celStr(aCel) === 'Dag' && _celStr(bCel) === 'Datum') { headerRij = r; break; }
    }
    if (headerRij < 0) throw new Error("Header-rij ('Dag' / 'Datum') niet gevonden in sheet.");

    const waarschuwingen = [];

    // Verborgen kolom-mapping (code → stoel-id) zoals geldig bij export. Hiermee
    // koppelt de import elke kolom op de juiste, stabiele stoel — ook na een
    // wissel, los van wie er nu op die stoel zit. Ontbreekt deze sheet (vreemd/
    // oud bestand), dan valt de import terug op de code-mapping.
    const fileKolMap = {};
    const mapSheet = wb.Sheets['_kolommen'];
    if (mapSheet && mapSheet['!ref']) {
      const mr = XLSX.utils.decode_range(mapSheet['!ref']);
      for (let r = mr.s.r + 1; r <= mr.e.r; r++) {
        const code  = _celStr(mapSheet[XLSX.utils.encode_cell({ c: 0, r })]);
        const stoel = _celStr(mapSheet[XLSX.utils.encode_cell({ c: 1, r })]);
        if (code && stoel) fileKolMap[code] = stoel;
      }
    }
    const heeftFileMap = Object.keys(fileKolMap).length > 0;

    // Zoek Dienst/Bespr/Interv/Opm eerst op naam — die markeren het einde van de
    // radioloog-zone (kolommen C t/m vóór Dienst).
    // BELANGRIJK: eerste match wint en de scan stopt bij 'Aantal'. Rechts van
    // 'Aantal' staan de functie-indicatorkolommen, met losse functieletters
    // als header die kunnen samenvallen met de datakolom-headers P/Q/R/S
    // (bv. indicator 'S' van Saendelft vs. de Opmerking-kolom 'S'). Zonder
    // deze grens versprong kolOpm naar de indicatorkolom en werden alle
    // dag-opmerkingen bij import vervangen door formule-restwaarden.
    let kolDienst = -1, kolBespr = -1, kolInterv = -1, kolOpm = -1;
    for (let c = 2; c <= range.e.c; c++) {
      const h = _celStr(ws[XLSX.utils.encode_cell({ c, r: headerRij })]);
      if (h === 'Aantal') break;
      if      (kolDienst < 0 && h === IMPORT_KOL_DIENST) kolDienst = c;
      else if (kolBespr  < 0 && h === IMPORT_KOL_BESPR)  kolBespr  = c;
      else if (kolInterv < 0 && h === IMPORT_KOL_INTERV) kolInterv = c;
      else if (kolOpm    < 0 && h === IMPORT_KOL_OPM)    kolOpm    = c;
    }
    // Fallback naar vaste kolomposities als header niet gevonden
    if (kolDienst < 0) kolDienst = XLSX.utils.decode_col(IMPORT_KOL_DIENST);
    if (kolBespr  < 0) kolBespr  = XLSX.utils.decode_col(IMPORT_KOL_BESPR);
    if (kolInterv < 0) kolInterv = XLSX.utils.decode_col(IMPORT_KOL_INTERV);
    if (kolOpm    < 0) kolOpm    = XLSX.utils.decode_col(IMPORT_KOL_OPM);

    // Radioloog-kolommen: alleen de zone vóór de Dienst-kolom.
    const radZoneEind = (kolDienst >= 2 ? kolDienst : range.e.c + 1) - 1;
    // v3.30.0 (M5): kolom→stoel-mapping is nu drietraps configureerbaar:
    //  1. basis: de codes uit de stamgegevens (radiologen-collectie), met de
    //     hardcoded lijst enkel als fallback voor een lege database;
    //  2. overlay: instellingen/algemeen.import_kolom_mapping — een map
    //     { "EXCELKOP": "stoelId" } die in de Firestore-console beheerd kan
    //     worden zonder code-release (bv. bij een personeelswissel).
    const basisMap = Object.keys(kolomNaarRadId()).length > 0 ? kolomNaarRadId() : IMPORT_KOLOM_NAAR_RADID;
    const dynMap = { ...basisMap, ...(state.instellingen?.import_kolom_mapping || {}) };
    const kolNaarRadId = {};
    const gevondenCodes = new Set();
    for (let c = 2; c <= radZoneEind; c++) {
      const headerVal = _celStr(ws[XLSX.utils.encode_cell({ c, r: headerRij })]);
      if (!headerVal) continue;
      // Eerst stabiele stoel-id uit het bestand, anders code-fallback.
      const radId = fileKolMap[headerVal] || dynMap[headerVal];
      if (radId) {
        kolNaarRadId[c] = radId;
        gevondenCodes.add(headerVal);
      } else {
        waarschuwingen.push(`Kolom '${headerVal}' kon niet aan een stoel gekoppeld worden — die kolom is NIET geïmporteerd.`);
      }
    }
    // Bij een app-bestand: meld kolommen die volgens de mapping verwacht werden
    // maar ontbreken in het blad.
    if (heeftFileMap) {
      Object.keys(fileKolMap).forEach(code => {
        if (!gevondenCodes.has(code)) {
          waarschuwingen.push(`Verwachte kolom '${code}' (stoel ${fileKolMap[code]}) ontbreekt in het blad.`);
        }
      });
    }

    const dagen = [];
    let celOpmsAantal = 0, dagOpmsAantal = 0, dienstAantal = 0, besprAantal = 0, intervAantal = 0;

    // v3.32.6: het jaarfilter gooide regels stilzwijgend weg. Nu tellen we mee
    // hoeveel regels het filter overslaat en welke jaren er in het bestand
    // staan, zodat de gebruiker ziet wat er gebeurt in plaats van een lege
    // preview met een knop die niets doet.
    let gefilterdWeg = 0;
    const jarenInBestand = new Set();
    // v3.32.7: een datumcel zonder viercijferig jaartal (bv. de tekst "1-1" of
    // "01-01") levert geen datum op en werd stilzwijgend overgeslagen. Nu
    // tellen we die regels, zodat de preview ze kan melden. Volledig lege
    // datumcellen tellen niet mee — dat zijn gewoon lege regels onder de tabel.
    let geenDatumAantal = 0;
    const geenDatumVoorbeelden = [];

    for (let r = headerRij + 1; r <= range.e.r; r++) {
      const datumCel = ws[XLSX.utils.encode_cell({ c: 1, r })];
      const isoDatum = _parseDatumCel(datumCel?.v);
      if (!isoDatum) {
        const rauw = _celStr(datumCel);
        if (rauw) {
          geenDatumAantal++;
          if (geenDatumVoorbeelden.length < 5) {
            geenDatumVoorbeelden.push(`rij ${r + 1}: "${rauw}"`);
          }
        }
        continue;
      }
      jarenInBestand.add(isoDatum.slice(0, 4));
      if (state.importJaar && !isoDatum.startsWith(state.importJaar + '-')) { gefilterdWeg++; continue; }

      const d = new Date(isoDatum + 'T12:00:00');
      const dagNlIdx = d.getDay() === 0 ? 6 : d.getDay() - 1;

      const toewijzingen = {};
      const cel_opmerkingen = {};
      Object.entries(kolNaarRadId).forEach(([cStr, radId]) => {
        const c = parseInt(cStr, 10);
        const cel = ws[XLSX.utils.encode_cell({ c, r })];
        const code = _celStr(cel);
        if (code) {
          const codes = code.includes(',') ? code.split(',').map(x => x.trim()).filter(Boolean) : [code];
          toewijzingen[radId] = codes;
        }
        const opm = _celComment(cel);
        if (opm) {
          cel_opmerkingen[radId] = opm;
          celOpmsAantal++;
        }
      });

      const dienstStr = _celStr(ws[XLSX.utils.encode_cell({ c: kolDienst, r })]);
      const besprStr  = _celStr(ws[XLSX.utils.encode_cell({ c: kolBespr,  r })]);
      const intervStr = _celStr(ws[XLSX.utils.encode_cell({ c: kolInterv, r })]);
      const opmStr    = _celStr(ws[XLSX.utils.encode_cell({ c: kolOpm,    r })]);

      const docData = {
        datum: isoDatum,
        weeknr: isoWeekVan(isoDatum),
        dag: DAGEN_NL[dagNlIdx],
        toewijzingen,
        dienst: dienstStr ? { dag: dienstStr } : {},
        bespreking: besprStr || null,
        interventie: intervStr || null,
        opmerking: opmStr || null,
        cel_opmerkingen,
      };

      if (dienstStr) dienstAantal++;
      if (besprStr) besprAantal++;
      if (intervStr) intervAantal++;
      if (opmStr) dagOpmsAantal++;

      if (dienstStr && !state.radiologen.find(rr => rr.id === dienstStr)) {
        waarschuwingen.push(`${isoDatum}: dienst-id '${dienstStr}' niet bekend`);
      }

      dagen.push(docData);
    }

    // v3.32.6: filterde het jaarfilter álles weg, stop dan hier met een
    // duidelijke uitleg. Voorheen ontstond een preview met 0 dagen, waarna de
    // knop "Importeer" zonder melding niets deed (actImportSchrijven keert bij
    // een lege lijst meteen terug) — het leek dan alsof de import mislukte.
    if (dagen.length === 0 && gefilterdWeg > 0) {
      const jaren = [...jarenInBestand].sort().join(', ');
      throw new Error(
        `Er is niets ingelezen: het jaarfilter staat op ${state.importJaar}, ` +
        `maar het bestand bevat alleen datums in ${jaren} ` +
        `(${gefilterdWeg} regel${gefilterdWeg === 1 ? '' : 's'} overgeslagen).\n\n` +
        `Zet "Filter jaar" op (alle jaren) of op ${jaren.split(', ')[0]} en kies het bestand opnieuw.`
      );
    }

    // v3.29.0 (H2): zorg dat het datumvenster van de indeling-listener het
    // volledige bereik van het bestand dekt, anders vergelijkt de diff
    // hieronder tegen een onvolledige cache en lijkt álles gewijzigd.
    if (dagen.length > 0 && window.zorgIndelingVenster) {
      const datumsSorted = dagen.map(d => d.datum).sort();
      await window.zorgIndelingVenster(datumsSorted[0], datumsSorted[datumsSorted.length - 1]);
    }

    // K2 (v3.28.0): valideer de geparste dagen tegen de actieve validatie-
    // regels VOORDAT er geschreven wordt. Voorheen gold de regelvalidatie
    // alleen voor losse cel-bewerkingen in de app; een import kon blokkerende
    // conflicten stilzwijgend binnenbrengen.
    const regelConflicten = _valideerDagenTegenRegels(dagen);
    const regelBlokkades = regelConflicten.filter(c => c.ernst === 'blokkeren');
    const regelWaarschuwingen = regelConflicten.filter(c => c.ernst !== 'blokkeren');

    // Bereken wijzigingen t.o.v. huidige Firestore-data (voor preview)
    const vandaagPrev = vandaagIso();
    const grensPrev   = plusDagen(vandaagPrev, NABIJ_DAGEN);
    let totaalGewijzigd = 0;
    let nabijeCellen    = 0;
    const nabijeDatumsSet = new Set();
    for (const dag of dagen) {
      const bestaand      = state.indelingMap[dag.datum];
      const nieuweTwz     = dag.toewijzingen || {};
      const oudeTwz       = bestaand?.toewijzingen || {};
      // Verzamel alle radId's: zowel in Excel als in Firestore (om verwijderingen te vangen)
      const alleRadIds    = new Set([...Object.keys(nieuweTwz), ...Object.keys(oudeTwz)]);
      for (const radId of alleRadIds) {
        const nieuweCodes = nieuweTwz[radId] || [];
        const oudeCodes   = oudeTwz[radId]   || [];
        if (JSON.stringify(oudeCodes) !== JSON.stringify(nieuweCodes)) {
          totaalGewijzigd++;
          if (dag.datum >= vandaagPrev && dag.datum <= grensPrev) {
            nabijeCellen++;
            nabijeDatumsSet.add(dag.datum);
          }
        }
      }
    }
    // v3.45.0 (L): alle soorten verschillen — ook P, Q, R, de dagopmerking en
    // de opmerkingen bij een cel — met een leesbare lijst (hoogstens 200).
    const alle = alleVerschillen(dagen, state.indelingMap, 200);
    const verschillen = alle.verschillen;
    // v3.45.0 (J): hoeveel radiologen krijgen een melding voor een opmerking?
    const opmMeld = opmMeldingen(dagen, state.indelingMap, vandaagPrev, grensPrev);

    // v3.45.0 (K): is er in de app gewerkt sinds dit bestand gemaakt is?
    // Mislukt het nagaan, dan zeggen we dat ("niet na te gaan"), nooit "niets".
    let naExp;
    try {
      const logboek = await laadExportLog(200);
      let wijz = [];
      let wijzFout = false;
      if (exportTijd) {
        try {
          const snap = await getDocs(query(
            collection(db, 'wijzigingen'),
            where('wanneer', '>', Timestamp.fromMillis(Date.parse(exportTijd))),
            orderBy('wanneer', 'desc'),
            limit(2000),
          ));
          wijz = snap.docs.map(d => {
            const w = d.data();
            const ms = w.wanneer?.toMillis ? w.wanneer.toMillis() : (w.wanneer?.seconds ? w.wanneer.seconds * 1000 : 0);
            return { datum: w.datum, radioloog_id: w.radioloog_id, wanneerMs: ms };
          });
        } catch (e) {
          console.warn('wijzigingen sinds export niet te lezen', e && e.message);
          wijzFout = true;
        }
      }
      naExp = naExport({
        exportTijd, logboek, wijzigingen: wijz,
        datums: new Set(dagen.map(d => d.datum)), cellen: alle.cellen,
        bestandsnaam: file.name,
      });
      naExp.wijzFout = wijzFout;
    } catch (e) {
      console.warn('logboek niet te lezen', e && e.message);
      naExp = { fout: true };
    }

    state.importPreview = {
      bestandnaam: file.name,
      dagen,
      // v3.32.6: filterstand meesturen zodat de preview kan tonen waarop
      // gefilterd is en hoeveel regels daardoor buiten de import vallen.
      filterJaar: state.importJaar || '',
      gefilterdWeg,
      jarenInBestand: [...jarenInBestand].sort(),
      // v3.32.7: regels met een onleesbare datum (geen jaartal) expliciet melden.
      geenDatumAantal,
      geenDatumVoorbeelden,
      // v3.32.7: aantal dagen per jaar — de bevestiging vóór het wegschrijven
      // noemt hiermee precies welke jaren er vervangen worden.
      dagenPerJaar: dagen.reduce((acc, d) => {
        const j = d.datum.slice(0, 4);
        acc[j] = (acc[j] || 0) + 1;
        return acc;
      }, {}),
      celOpmsAantal, dagOpmsAantal, dienstAantal, besprAantal, intervAantal,
      waarschuwingen: waarschuwingen.slice(0, 25),
      waarschuwingenTotaal: waarschuwingen.length,
      totaalGewijzigd,
      // v3.45.0 (L, J, K)
      perSoort: alle.perSoort,
      totaalVerschillen: alle.totaal,
      opmMeld,
      exportTijd,
      uitApp: heeftWatermerk,
      naExport: naExp,
      nabijeCellen,
      nabijeDagen: nabijeDatumsSet.size,
      nabijeDagsList: [...nabijeDatumsSet].sort(),
      verschillen,
      regelBlokkades: regelBlokkades.slice(0, 50),
      regelBlokkadesTotaal: regelBlokkades.length,
      regelWaarschuwingen: regelWaarschuwingen.slice(0, 50),
      regelWaarschuwingenTotaal: regelWaarschuwingen.length,
    };
  } catch (e) {
    console.error('actImportFile', e);
    await meld('Bestand inlezen mislukt', String(e.message || e));
  } finally {
    state.importBezig = false;
    renderGebView();
  }
}

// K2 (v3.28.0): pas de actieve validatieregels toe op geparste import-dagen.
// Dekt de regeltypes limiet, conflict, uniciteit en bezetting — dezelfde
// semantiek als validatie.js/valideerWeek, maar dan op de Excel-data zelf
// (vóór het schrijven) i.p.v. op de al opgeslagen indeling.
// Returnt: [{ datum, radId, ernst, bericht }]
// v3.36.0: ook gebruikt door het publiceren op het tabblad Indelen.
export function valideerDagenTegenRegels(dagen) { return _valideerDagenTegenRegels(dagen); }
function _valideerDagenTegenRegels(dagen) {
  const conflicten = [];
  const actieveRegels = (state.validatieRegels || []).filter(r => r.actief !== false);
  if (actieveRegels.length === 0) return conflicten;

  for (const dag of dagen) {
    const dagNl = dag.dag;
    const isWeekend = dagNl === 'za' || dagNl === 'zo';
    const toewijzingen = dag.toewijzingen || {};

    // Per cel: limiet + conflict
    for (const [radId, codes] of Object.entries(toewijzingen)) {
      if (!codes || !codes.length) continue;
      const hoofd = codes.map(hoofdLetterCode);
      for (const regel of actieveRegels) {
        if (regel.type === 'limiet' && codes.length > (regel.max_codes || 2)) {
          conflicten.push({ datum: dag.datum, radId, ernst: regel.ernst, bericht: regel.bericht });
        }
        if (regel.type === 'conflict' && regel.code_blokkerend
            && hoofd.includes(regel.code_blokkerend) && codes.length > 1) {
          conflicten.push({ datum: dag.datum, radId, ernst: regel.ernst, bericht: regel.bericht });
        }
      }
    }

    // Per dag: uniciteit + bezetting
    for (const regel of actieveRegels) {
      if (regel.type === 'uniciteit') {
        const counts = {};
        for (const codes of Object.values(toewijzingen)) {
          (codes || []).forEach(c => {
            const h = hoofdLetterCode(c);
            if (regel.codes_uniek?.includes(h)) counts[h] = (counts[h] || 0) + 1;
          });
        }
        for (const [code, n] of Object.entries(counts)) {
          if (n > 1) {
            conflicten.push({
              datum: dag.datum, radId: null, ernst: regel.ernst,
              bericht: `${regel.bericht} (${n}× ${code})`,
            });
          }
        }
      }
      if (regel.type === 'bezetting' && regel.dag === dagNl && !isWeekend) {
        let aantalAanwezig = 0;
        for (const codes of Object.values(toewijzingen)) {
          if ((codes || []).some(c => hoofdLetterCode(c) === regel.code || c === regel.code)) {
            aantalAanwezig += 1;
          }
        }
        if (aantalAanwezig < regel.aantal) {
          conflicten.push({
            datum: dag.datum, radId: null, ernst: regel.ernst,
            bericht: `${regel.bericht} (nu ${aantalAanwezig})`,
          });
        }
      }
    }
  }
  return conflicten;
}

// v3.45.0 (K): de waarschuwing voor een bestand dat ouder is dan wat er in de
// app staat. Gebruikt in het voorbeeld (Beheer) én in het bevestigingsvenster.
// Geeft '' als er niets te melden is.
function _tijdNl(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso || '';
  return d.toLocaleString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function oudBestandTekst(p) {
  const n = p?.naExport;
  if (!n) return '';
  if (n.fout) return 'Niet na te gaan of er in de app gewerkt is sinds dit bestand gemaakt is (het logboek was niet te lezen).';
  if (!n.bekend) {
    const laatste = n.laatste
      ? ` Laatste ${n.laatste.soort === 'publicatie' ? 'publicatie' : n.laatste.soort === 'import' ? 'import' : 'terugdraaiing'} in de app: ${_tijdNl(n.laatste.wanneer)}${n.laatste.naam ? ' (' + n.laatste.naam + ')' : ''}.`
      : '';
    return 'Dit bestand komt niet uit de app, dus de app kan niet zien hoe oud het is. ' +
      'Alles wat in de app is veranderd en niet in dit bestand staat, wordt teruggezet.' + laatste;
  }
  const delen = [];
  if (n.publicaties) delen.push(`${n.publicaties} keer gepubliceerd vanuit Indelen`);
  if (n.importsAnders) delen.push(`${n.importsAnders} keer een ander bestand geïmporteerd`);
  if (n.terugdraaiingen) delen.push(`${n.terugdraaiingen} keer teruggedraaid`);
  if (n.gewijzigdeCellen) delen.push(`${n.gewijzigdeCellen} cel${n.gewijzigdeCellen === 1 ? '' : 'len'} gewijzigd`);
  const sinds = `Dit bestand is op ${_tijdNl(p.exportTijd)} uit de app gehaald.`;
  if (!delen.length) {
    return n.wijzFout
      ? `${sinds} Sindsdien is er niet gepubliceerd of geïmporteerd; of er losse cellen zijn gewijzigd, was niet na te gaan.`
      : `${sinds} Sindsdien is er in de app niets aan het rooster gewijzigd.`;
  }
  let tekst = `LET OP: ${sinds} Sindsdien is er in de app ${delen.join(', ')}. ` +
    'Deze import zet dat terug waar dit bestand iets anders zegt.';
  if (n.teruggezet && n.teruggezet.length) {
    tekst += ` Zeker teruggezet: ${n.teruggezet.length} cel${n.teruggezet.length === 1 ? '' : 'len'}` +
      ` (${n.teruggezet.slice(0, 5).map(k => { const [d, st] = k.split('|'); return `${d.slice(8, 10)}-${d.slice(5, 7)} ${stoelCode(st, d)}`; }).join(', ')}${n.teruggezet.length > 5 ? ', …' : ''}).`;
  }
  tekst += ' Twijfel je, maak dan eerst een nieuwe export.';
  return tekst;
}

// Stoel-id → code zoals in het rooster op die datum (val terug op het id).
export function stoelCode(stoelId, datum) {
  try {
    const l = bezetterLabelOpDatum(stoelId, datum);
    return (l && l.code) || stoelId;
  } catch (e) { return stoelId; }
}

export async function actImportSchrijven(renderGebView) {
  const p = state.importPreview;
  if (!p || !p.dagen.length) return;
  // Rol-check i.p.v. permissie-check: de Firestore-rules staan indeling-writes
  // alleen toe aan de rol 'beheerder'. Een gebruiker met alleen de
  // mag_gebruikers-permissie zou anders halverwege de batch stranden met een
  // half geïmporteerde staat.
  if (state.profiel?.rol !== 'beheerder') {
    await meld('Geen rechten', 'Alleen een beheerder kan een import wegschrijven (Firestore-rechten).');
    return;
  }
  // v3.33.2: één schrijfactie tegelijk. Voorheen kon een import starten terwijl
  // een terugdraaiing nog liep — beide schreven dan over dezelfde dagen en won
  // degene die toevallig als laatste klaar was.
  if (schrijfactieBezig()) {
    await meld('Even wachten', 'Er loopt al een import of terugdraaiing. Wacht tot die klaar is.');
    return;
  }
  // Tel wijzigingen binnen de 30-dagengrens vóór bevestiging
  const vandaag = vandaagIso();
  const grens   = plusDagen(vandaag, NABIJ_DAGEN);
  let nabijeCellen = 0;
  const nabijeDatums = new Set();
  for (const dag of p.dagen) {
    if (dag.datum < vandaag || dag.datum > grens) continue;
    const bestaand = state.indelingMap[dag.datum];
    for (const [radId, nieuweCodes] of Object.entries(dag.toewijzingen || {})) {
      const oudeCodes = bestaand?.toewijzingen?.[radId] || [];
      if (JSON.stringify(oudeCodes) !== JSON.stringify(nieuweCodes)) {
        nabijeCellen++;
        nabijeDatums.add(dag.datum);
      }
    }
  }

  // v3.32.7: noem de jaren en aantallen die daadwerkelijk vervangen worden.
  // Zo zie je een ongewenst jaar op het laatste moment nog, ook als het
  // jaarfilter uit staat. Dit is de rem die het filter zelf nooit was.
  const perJaar = p.dagenPerJaar || p.dagen.reduce((acc, d) => {
    const j = d.datum.slice(0, 4);
    acc[j] = (acc[j] || 0) + 1;
    return acc;
  }, {});
  const jaarRegels = Object.keys(perJaar).sort()
    .map(j => `${perJaar[j]} dagen in ${j}`)
    .join('\n');

  const jaarDeel = state.importJaar ? `alle ${state.importJaar}-dagen` : `alle dagen in het bestand`;
  const nabijWaarschuwing = nabijeCellen > 0
    ? `\n\n⚠ LET OP: ${nabijeCellen} toewijzing${nabijeCellen === 1 ? '' : 'en'} worden gewijzigd binnen ${NABIJ_DAGEN} dagen (${nabijeDatums.size} dag${nabijeDatums.size === 1 ? '' : 'en'}). Betrokken radiologen krijgen een notificatie.`
    : '';

  // K2: blokkerende regelconflicten expliciet in de bevestiging benoemen
  const blokkadeWaarschuwing = (p.regelBlokkadesTotaal || 0) > 0
    ? `\n\n⛔ ${p.regelBlokkadesTotaal} BLOKKEREND regelconflict${p.regelBlokkadesTotaal === 1 ? '' : 'en'} in dit bestand (zie de rode lijst in de preview). Importeren negeert deze regels.`
    : '';

  // v3.45.0 (J): meldingen voor opmerkingen bij een cel — opnieuw geteld,
  // want het rooster kan sinds het inlezen veranderd zijn.
  const opmMeld = opmMeldingen(p.dagen, state.indelingMap, vandaag, grens);
  const opmWaarschuwing = opmMeld.aantal > 0
    ? `\n\n${opmMeld.aantal} opmerking${opmMeld.aantal === 1 ? '' : 'en'} bij een cel ${opmMeld.aantal === 1 ? 'verandert' : 'veranderen'} binnen ${NABIJ_DAGEN} dagen. ` +
      `${opmMeld.stoelen.length} ${opmMeld.stoelen.length === 1 ? 'radioloog' : 'radiologen'} ${opmMeld.stoelen.length === 1 ? 'krijgt' : 'krijgen'} daarvoor een melding. ` +
      `Is dat veel meer dan je verwacht, annuleer dan: dan is de tekst van de notities in Excel misschien veranderd.`
    : '';
  const oudBestand = oudBestandTekst(p);
  const ok = await bevestig(
    'Import bevestigen',
    `OVERSCHRIJVEN — ${jaarDeel} worden in Firestore vervangen door wat in '${p.bestandnaam}' staat.\n\n` +
    (oudBestand ? oudBestand + '\n\n' : '') +
    `Je vervangt:\n${jaarRegels}\n\n` +
    `${p.dagen.length} dagen, ${p.celOpmsAantal} cel-opmerkingen, ${p.dagOpmsAantal} dag-opmerkingen.\n\n` +
    `Wens-statussen worden automatisch bijgewerkt.` +
    nabijWaarschuwing +
    opmWaarschuwing +
    blokkadeWaarschuwing +
    `\n\nBestaande data in Firestore wordt vervangen. Doorgaan?`,
    'Importeer', 'Annuleren'
  );
  if (!ok) return;

  state.importBezig = true;
  zetSchrijfactie(true);
  renderGebView();
  try {
    // v3.36.0: de schrijfstappen zelf (terugdraai-punt, backup, wegschrijven,
    // meldingen, wensen) staan in schrijfDagenWeg(), zodat het publiceren
    // vanuit het tabblad Indelen exact dezelfde weg gaat.
    const uitkomst = await schrijfDagenWeg(p.dagen, {
      soort: 'import',
      bestandsnaam: p.bestandnaam,
      vandaag, grens,
    });
    if (!uitkomst) return; // afgebroken; de melding is al getoond
    const { geschreven, wijzigingenGeschreven, verwerkt, heropend, terugdraaiId } = uitkomst;

    // v3.33.0: import vastleggen in het logboek — wie, wanneer, welk bestand,
    // hoeveel dagen en gevulde cellen erin zaten en hoeveel er echt wijzigde.
    {
      const telling = tel(p.dagen);
      await legVast({
        soort: 'import',
        bestandsnaam: p.bestandnaam,
        jaar: Object.keys(telling.jaren).sort().join(', '),
        dagen: telling.dagen,
        gevulde_cellen: telling.gevuldeCellen,
        gevulde_dagen: telling.gevuldeDagen,
        per_kolom: telling.perKolom,
        dagen_per_jaar: telling.jaren,
        gewijzigde_cellen: p.totaalGewijzigd || 0,
        jaarfilter: p.filterJaar || '',
        snapshot_id: terugdraaiId || null,
      });
    }

    let berichtDelen = [`${geschreven} dagen weggeschreven.`];
    if (wijzigingenGeschreven > 0) berichtDelen.push(`${wijzigingenGeschreven} cel${wijzigingenGeschreven === 1 ? '' : 'len'} gemarkeerd als ongelezen voor betrokken radiologen.`);
    if (verwerkt > 0)  berichtDelen.push(`${verwerkt} wens${verwerkt === 1 ? '' : 'en'} automatisch verwerkt.`);
    if (heropend > 0)  berichtDelen.push(`${heropend} wens${heropend === 1 ? '' : 'en'} teruggezet naar 'open' (indeling klopt niet meer).`);
    await meld('Import klaar', berichtDelen.join('\n'));

    state.importPreview = null;
    vergeetLaatstePunt();
  } catch (e) {
    console.error('actImportSchrijven', e);
    await meld('Schrijven mislukt', String(e.message || e));
  } finally {
    state.importBezig = false;
    zetSchrijfactie(false);
    renderGebView();
  }
}

// ---- De gedeelde schrijfweg (v3.36.0) ---------------------------------------
// Tot v3.35 stonden deze stappen in actImportSchrijven. Sinds het tabblad
// Indelen kan er op twee manieren een stuk rooster in één keer naar de
// databank: de Excel-import en het publiceren van een concept. Beide gaan
// hierdoorheen, zodat ze dezelfde vangnetten hebben en niet uit elkaar kunnen
// groeien:
//   0a. terugdraai-punt (de vorige inhoud van precies deze dagen)
//   0b. online backup (live en test; mislukt = vragen, nooit stil doorgaan)
//   1.  de dagen wegschrijven, met behoud van app-only velden
//   2.  wijziging-meldingen voor radiologen (binnen NABIJ_DAGEN dagen)
//   3.  wens-statussen bijwerken
// Het logboek en de eindmelding doet de aanroeper zelf (die verschillen).
//
// `dagen`: lijst roosterdagen in het import-formaat
//   { datum, weeknr, dag, toewijzingen, dienst: { dag }, bespreking,
//     interventie, opmerking?, cel_opmerkingen? }
// Velden die ontbreken blijven op het bestaande document staan.
// De aanroeper zet het slot (zetSchrijfactie) en vangt fouten af.
// Geeft null terug als de gebruiker onderweg stopt (melding is dan getoond),
// anders { geschreven, wijzigingenGeschreven, verwerkt, heropend, terugdraaiId }.
const _WOORDEN = {
  import: {
    deze: 'deze import',
    afgebroken: 'Import afgebroken',
    doorgaanVraag: 'Wil je doorgaan met de import?',
    backupReden: 'voor-import',
    waarTerug: 'via het logboek',
    wensToelichting: 'Auto-verwerkt bij Excel-import',
  },
  publicatie: {
    deze: 'deze publicatie',
    afgebroken: 'Publiceren afgebroken',
    doorgaanVraag: 'Wil je doorgaan met publiceren?',
    backupReden: 'voor-publicatie',
    waarTerug: 'met de knop op het tabblad Indelen',
    wensToelichting: 'Auto-verwerkt bij publiceren (Indelen)',
  },
};

export async function schrijfDagenWeg(dagen, { soort = 'import', bestandsnaam = '', vandaag, grens }) {
  const w = _WOORDEN[soort] || _WOORDEN.import;
  vandaag = vandaag || vandaagIso();
  grens   = grens   || plusDagen(vandaag, NABIJ_DAGEN);

  // 0a. Terugdraai-punt (v3.33.1). Bewaart de huidige inhoud van precies de
  //     dagen die nu overschreven worden, in de database zelf. Daarmee is
  //     terugdraaien later een knop in plaats van een bestand met een
  //     wachtwoord op de computer van wie toevallig importeerde.
  //     Dit gebeurt vóór de backup, zodat het punt er ook is als de backup
  //     niet lukt.
  const terugdraaiId = await maakTerugdraaiPunt(dagen, bestandsnaam, soort);
  if (!terugdraaiId) {
    const doorgaan = await bevestig(
      'Terugdraai-punt niet gemaakt',
      'Het lukte niet om de huidige inhoud van deze dagen te bewaren.\n\n' +
      `Je kunt ${w.deze} dan later niet met één knop terugdraaien.\n\n` +
      'Wil je toch doorgaan?',
      'Toch doorgaan', 'Stoppen'
    );
    if (!doorgaan) {
      await meld(w.afgebroken, 'Er is niets gewijzigd.');
      return null;
    }
  }

  // 0b. Backup vóór schrijven — breed vangnet voor het grovere geval.
  //     v3.39.0: een ONLINE backup op de server (zonder wachtwoord, in live
  //     én test, elk in de eigen omgeving). Voorheen een download met een
  //     wachtwoord, alleen in live.
  //
  //     v3.33.1: een MISLUKTE backup liep hier stilzwijgend door — alleen een
  //     regel in de console, niets op het scherm. Zo kon een import zonder
  //     backup gebeuren zonder dat iemand het merkte. Nu wordt de vraag altijd
  //     gesteld, met de fout erbij en met de stand van het terugdraai-punt.
  {
    const vangnet = terugdraaiId
      ? `Het terugdraai-punt van ${w.deze} is er wél, dus je kunt hem ${w.waarTerug} terugdraaien.`
      : `Er is ook géén terugdraai-punt; ${w.deze} is straks niet met één knop ongedaan te maken.`;
    let backupFout = null;
    try {
      await maakOnlineBackup(w.backupReden);
    } catch (backupErr) {
      backupFout = backupErr;
      console.warn('Backup mislukt:', backupErr);
    }
    if (backupFout) {
      const doorgaan = await bevestig(
        'Geen backup gemaakt',
        `De automatische backup is mislukt: ${backupFout.message || backupFout}\n\n${vangnet}\n\n${w.doorgaanVraag}`,
        'Doorgaan', 'Stoppen'
      );
      if (!doorgaan) {
        // v3.32.7: eerder keerde de import hier zonder één woord terug —
        // niet te onderscheiden van een import die wél had gewerkt.
        await meld(w.afgebroken, 'Er is niets gewijzigd.');
        return null;
      }
    }
  }

  // 1. Indeling wegschrijven — met behoud van app-only velden.
  //    Excel bevat alleen toewijzingen, dienst.dag, bespreking, interventie,
  //    dag-opmerking en cel-opmerkingen. Alle overige velden op het
  //    bestaande indeling-doc (vakantie_v uit de Vakantie-tab,
  //    dienst.avond/nacht, en eventuele toekomstige velden) moeten een
  //    import overleven — vóór deze fix wiste een export→import-cyclus
  //    stilzwijgend een heel jaar aan vakantieregistraties.
  //
  //    ⚠ De vergelijking voor stap 2 gebeurt tegen de inhoud van vóór het
  //    schrijven. Die leggen we hier vast, want de realtime luisteraar werkt
  //    state.indelingMap bij zodra de eerste batch binnen is.
  const vooraf = {};
  dagen.forEach(d => { vooraf[d.datum] = state.indelingMap[d.datum]; });

  const BATCH = 400;
  let geschreven = 0;
  for (let i = 0; i < dagen.length; i += BATCH) {
    const batch = writeBatch(db);
    const slice = dagen.slice(i, i + BATCH);
    slice.forEach(d => {
      const { id: _id, ...bestaandDoc } = vooraf[d.datum] || {};
      const definitief = {
        ...bestaandDoc,  // app-only velden behouden (o.a. vakantie_v)
        ...d,            // Excel is leidend voor de geëxporteerde velden
        dienst: { ...(bestaandDoc.dienst || {}), dag: d.dienst?.dag || null },
      };
      batch.set(doc(db, 'indeling', d.datum), definitief);
    });
    await batch.commit();
    geschreven += slice.length;
  }

  // 2. Wijziging-docs schrijven voor gewijzigde cellen (gezien: false)
  let wijzigingenGeschreven = 0;
  const wijzWrites = [];
  for (const dag of dagen) {
    if (dag.datum < vandaag || dag.datum > grens) continue;
    const bestaand = vooraf[dag.datum];
    for (const [radId, nieuweCodes] of Object.entries(dag.toewijzingen || {})) {
      const oudeCodes = bestaand?.toewijzingen?.[radId] || [];
      if (JSON.stringify(oudeCodes) === JSON.stringify(nieuweCodes)) continue;
      wijzWrites.push({
        uid: state.user?.uid || 'import',
        email: state.profiel?.email || 'import',
        datum: dag.datum,
        radioloog_id: radId,
        van: oudeCodes,
        naar: nieuweCodes,
        wanneer: serverTimestamp(),
        gezien: false,
      });
    }
    // v3.45.0 (F): een nieuwe, gewijzigde of weggehaalde opmerking bij een cel
    // is ook een melding voor die radioloog (veld 'cel_opmerking', tekst).
    for (const w of celOpmWijzigingen(dag, bestaand)) {
      wijzWrites.push({
        uid: state.user?.uid || 'import',
        email: state.profiel?.email || 'import',
        datum: dag.datum,
        radioloog_id: w.radId,
        veld: 'cel_opmerking',
        van: w.van || null,
        naar: w.naar || null,
        wanneer: serverTimestamp(),
        gezien: false,
      });
    }
  }
  // Schrijf in échte batches van 400 (writeBatch met auto-id docs) —
  // atomair per chunk i.p.v. 400 losse addDoc-calls.
  for (let i = 0; i < wijzWrites.length; i += 400) {
    const slice = wijzWrites.slice(i, i + 400);
    const wBatch = writeBatch(db);
    slice.forEach(wz => wBatch.set(doc(collection(db, 'wijzigingen')), wz));
    await wBatch.commit();
    wijzigingenGeschreven += slice.length;
  }

  // 3. Wens-statussen synchroniseren
  const { verwerkt, heropend } = await synchroniseerWensen(
    dagen,
    state.user?.uid || 'import',
    w.wensToelichting
  );

  return { geschreven, wijzigingenGeschreven, verwerkt, heropend, terugdraaiId };
}

export function actImportAnnuleren(renderGebView) {
  state.importPreview = null;
  renderGebView();
}

export function actZetImportJaar(jaar) {
  state.importJaar = jaar || '';
}
