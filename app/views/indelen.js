// Tabblad Indelen (v3.36.0): indelen zoals in Excel, met een concept.
//
// Waarom: de indeler maakt het rooster in Excel, omdat hij daar een hele
// periode ziet, codes direct intypt en blokken kopieert. In de app ging dat
// cel voor cel via een venster. Dit tabblad doet het zoals Excel:
//   - het hele jaar onder elkaar, dezelfde kolommen en hulpkolommen als het
//     Excel-bestand (kolommen.js, gedeeld met de export);
//   - typen in de cel; Enter, Tab en de pijltjes; Delete maakt leeg;
//     kopiëren en plakken (ook uit en naar Excel); Ctrl+Z maakt ongedaan;
//   - wensen, vakantieplanning en regelconflicten zichtbaar in de cel.
// Wat hij typt is eerst een CONCEPT (concept.js): alleen beheerders zien het,
// het staat meteen in de databank en gaat pas met "Publiceren" het rooster in.
// Publiceren gebruikt precies dezelfde schrijfweg als de Excel-import
// (schrijfDagenWeg in import.js): terugdraai-punt, backup, meldingen, wensen.
//
// Alleen voor de rol beheerder (net als de import). Werkt op elk scherm
// (v3.36.1, besluit Sierk 30 okt): met muis en toetsenbord zoals Excel, met de
// vinger door te tikken — één tik kiest een cel, nog een tik opent het
// toetsenbord in de cel, Enter slaat op en gaat door naar de cel eronder.
//
// v3.37.0: naast typen een KEUZELIJST, in één van drie standen — menu bij de
// cel, balk boven het raster, onderblad (zoals Overzicht) — of uit. Apart in te
// stellen voor pc en telefoon/iPad (Beheer › Control › Overige instellingen);
// standaard het menu. Kopieer en Plak gebruiken het klembord van het toestel,
// zodat het ook op een iPhone werkt; lukt dat niet, dan onthoudt de app het
// gekopieerde zelf. "Blok vanaf hier" vervangt Shift voor wie geen toetsenbord heeft.
import { doc, onSnapshot, deleteField } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { setDoc, deleteDoc, magSchrijven, controleerVerbinding } from '../schrijven.js';
import { db } from '../firebase-init.js';
import { state, DAGEN_NL, INDELEN_STANDEN, INDELEN_STAND_STANDAARD } from '../state.js';
import {
  esc, fclass, vandaagIso, plusDagen, mandagVanIso, huidigKalenderJaar,
  bezettingOpDatum, isFeestdag, functieNaam, gangbareFuncties,
} from '../helpers.js';
import { openSheet, closeSheet } from '../sheets.js';
import { markeerOpmerkingenGelezen } from '../save.js';
import { valideerWeek } from '../validatie.js';
import { meld, bevestig, vraagOpmerking } from '../dialoog.js';
import { jaarKolommen, functieEisen, hulpKolommen } from '../kolommen.js';
import {
  EXTRA_KOLOMMEN, OPM_KOLOM, isExtraKolom, celSleutel, liveTekst, zichtbareTekst,
  conceptNaInvoer, indelingMetConcept, metIndelingMap, bouwPublicatie,
  leesKlembord, maakKlembord, splitsSleutel, tekstNaarCodes,
  isCelOpmKolom, celOpmKolom, stoelVanCelOpm,
} from '../concept.js';
import { opmMeldingen } from '../importverschil.js';
import { isPassendScherm, kolomGewichten, passendeMaten } from '../passend.js';
import {
  schrijfDagenWeg, valideerDagenTegenRegels, NABIJ_DAGEN,
} from '../import.js';
import {
  legVast, tel, schrijfactieBezig, zetSchrijfactie,
  laatsteTerugdraaiPunt, vergeetLaatstePunt,
} from '../logboek.js';
import { terugdraaiBlokHtml } from './gebruikers.js';
import { dubbelBannerHtml } from './samenvoegen.js';

export const CONCEPT_COLLECTIE = 'indeling_concept';
const OPSLAAN_NA_MS = 400;    // wacht even met opslaan, zodat snel typen één schrijfactie wordt

// ---- Toestand van dit scherm --------------------------------------------------
const ui = {
  jaar: null,
  // concept = wat de databank heeft, met de nog niet bevestigde wijzigingen
  // (onderweg + wachtrij) erover heen. Dat is wat het raster toont.
  server: {},            // cellen zoals de databank ze laatst meldde
  meta: null,            // { bijgewerkt_door, bijgewerkt_lokaal }
  onderweg: {},          // naar de databank gestuurd, nog niet bevestigd
  wachtrij: {},          // nog te sturen (sleutel -> regel, null = weghalen)
  concept: {},
  conceptGeladen: false,
  conceptFout: null,
  conceptJaar: null,
  conceptUnsub: null,
  opslaanTimer: null,
  opslaanBezig: null,    // Promise zolang er een schrijfactie loopt
  ongedaan: [],          // stapel acties: [{ sleutel, voor, na }]
  // raster
  kolommen: [],          // bewerkbare kolommen: { id, header, titel, extra }
  datums: [],
  td: [],                // td[r][c] na elke tekening
  actief: { r: 0, c: 0 },
  anker: { r: 0, c: 0 },
  slepen: false,
  bewerken: null,        // { r, c, modus: 'invoer' | 'wijzig', input }
  tekenGepland: false,
  uitgesteld: false,     // er kwam een hertekening binnen tijdens het typen
  publiceertBezig: false,
  vensterBezig: false,
  eersteKeer: true,
  gekozen: false,        // heeft de gebruiker zelf al een cel gekozen?
  aanwijzer: null,       // 'mouse' | 'touch' | 'pen' — hoe de laatste tik/klik kwam
  // v3.37.0 keuzelijst
  menuOpen: false,       // stand 'menu': het menu bij de cel staat open
  blokVan: null,         // "Blok vanaf hier": de eerste cel van het blok
  klembord: '',          // het laatst gekopieerde, voor als het toestel-klembord niet lukt
  bladKeuze: [],         // stand 'blad': de gekozen codes (max. 2)
  balkZichtbaar: false,
};

function isBeheerder() { return state.profiel?.rol === 'beheerder'; }
function el(id) { return document.getElementById(id); }

// Het toetsenbord en het klembord lopen via een onzichtbaar tekstvak. Een
// gewoon vak (div) krijgt in Safari geen plak-gebeurtenis; een tekstvak in
// elke browser wel. Zolang dit vak de focus heeft, "luistert" het raster.
function vangFocus() {
  if (isAanraken()) return;
  const v = el('ind-vang');
  if (v && document.activeElement !== v) v.focus({ preventScroll: true });
}

// Werkt de gebruiker met de vinger? Dan geen onzichtbaar tekstvak (dat zou bij
// elke tik het schermtoetsenbord openen, en Android meldt daar de getypte
// letters niet betrouwbaar), maar typen in een echt vakje in de cel.
function isAanraken() {
  if (ui.aanwijzer) return ui.aanwijzer !== 'mouse';
  return !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
}

// De keuzelijst-stand voor dit toestel: 'menu' | 'balk' | 'blad' | 'uit'.
function stand() {
  const v = state.instellingen?.[isAanraken() ? 'indelen_keuze_tik' : 'indelen_keuze_pc'];
  return INDELEN_STANDEN.some(st => st.id === v) ? v : INDELEN_STAND_STANDAARD;
}

// Korte melding onderin beeld (kopiëren, plakken, blok kiezen).
let _meldTimer = null;
function toonMelding(tekst) {
  let t = el('ind-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'ind-toast';
    t.className = 'ind-toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = tekst;
  t.classList.add('zichtbaar');
  clearTimeout(_meldTimer);
  _meldTimer = setTimeout(() => t.classList.remove('zichtbaar'), 3500);
}

// ---- Concept: laden, bijwerken, opslaan ---------------------------------------

function _herberekenConcept() {
  const c = { ...ui.server };
  [ui.onderweg, ui.wachtrij].forEach(laag => {
    Object.entries(laag).forEach(([k, v]) => { if (v) c[k] = v; else delete c[k]; });
  });
  ui.concept = c;
}

function _stopConcept() {
  if (ui.conceptUnsub) { ui.conceptUnsub(); ui.conceptUnsub = null; }
  ui.conceptJaar = null;
  ui.server = {}; ui.meta = null; ui.onderweg = {}; ui.wachtrij = {};
  ui.concept = {}; ui.conceptGeladen = false; ui.conceptFout = null;
  ui.ongedaan = [];
}

function _volgConcept(jaar) {
  if (ui.conceptJaar === jaar && ui.conceptUnsub) return;
  _stopConcept();
  ui.conceptJaar = jaar;
  // Bij uitloggen moet deze luisteraar ook weg (main.js roept ze allemaal aan).
  if (!state.unsubscribers.includes(_stopConcept)) state.unsubscribers.push(_stopConcept);
  ui.conceptUnsub = onSnapshot(doc(db, CONCEPT_COLLECTIE, String(jaar)), (snap) => {
    const data = snap.exists() ? snap.data() : {};
    ui.server = data.cellen || {};
    ui.meta = snap.exists()
      ? { door: data.bijgewerkt_door || '', wanneer: data.bijgewerkt_lokaal || '' }
      : null;
    ui.conceptGeladen = true;
    ui.conceptFout = null;
    _herberekenConcept();
    planTekenen();
  }, (e) => {
    console.error('indeling_concept', e);
    ui.conceptFout = (e && (e.code || e.message)) || 'onbekend';
    ui.conceptGeladen = true;
    planTekenen();
  });
}

function _planOpslaan() {
  clearTimeout(ui.opslaanTimer);
  ui.opslaanTimer = setTimeout(() => { slaConceptOp(); }, OPSLAAN_NA_MS);
}

// Stuurt de wachtrij in één schrijfactie naar de databank. Wacht eerst op een
// vorige schrijfactie, zodat de volgorde klopt.
async function slaConceptOp() {
  clearTimeout(ui.opslaanTimer);
  if (ui.opslaanBezig) { await ui.opslaanBezig; }
  if (!Object.keys(ui.wachtrij).length) return;
  const jaar = ui.conceptJaar;
  const teSturen = ui.wachtrij;
  ui.wachtrij = {};
  ui.onderweg = { ...ui.onderweg, ...teSturen };
  const cellen = {};
  Object.entries(teSturen).forEach(([k, v]) => { cellen[k] = v ? v : deleteField(); });
  tekenStatus();
  ui.opslaanBezig = (async () => {
    try {
      await setDoc(doc(db, CONCEPT_COLLECTIE, String(jaar)), {
        jaar: String(jaar),
        cellen,
        bijgewerkt_door: state.profiel?.naam || state.profiel?.email || '',
        bijgewerkt_lokaal: new Date().toISOString(),
      }, { merge: true });
    } catch (e) {
      console.error('concept opslaan', e);
      // Wat niet aankwam, verdwijnt weer uit beeld: het scherm mag niet iets
      // tonen dat niet bewaard is.
      Object.keys(teSturen).forEach(k => { delete ui.onderweg[k]; });
      _herberekenConcept();
      planTekenen();
      await meld('Concept niet opgeslagen',
        `Je laatste wijziging${Object.keys(teSturen).length === 1 ? '' : 'en'} in het concept ` +
        `${Object.keys(teSturen).length === 1 ? 'is' : 'zijn'} niet bewaard en weer weggehaald.\n\n` +
        `Reden: ${e.message || e}`);
      return;
    } finally {
      ui.opslaanBezig = null;
    }
    Object.entries(teSturen).forEach(([k, v]) => { if (ui.onderweg[k] === v) delete ui.onderweg[k]; });
    _herberekenConcept();
    tekenStatus();
  })();
  await ui.opslaanBezig;
}

// Bij het sluiten van het venster: wat nog in de wachtrij staat meteen
// versturen. Firebase bewaart een verstuurde wijziging op het toestel tot hij
// aankomt, dus alleen de laatste 0,4 seconde kon nog verloren gaan.
window.addEventListener('pagehide', () => { if (Object.keys(ui.wachtrij).length) slaConceptOp(); });

// Verwerkt een lijst invoer [{ r, c, tekst }] in het concept.
// Geeft het aantal cellen terug dat echt veranderde.
function pasToe(lijst) {
  const sleutels = [];
  lijst.forEach(({ r, c, tekst }) => {
    const datum = ui.datums[r];
    const kol = ui.kolommen[c];
    if (datum && kol) sleutels.push({ datum, kolomId: kol.id, tekst });
  });
  return pasToeSleutels(sleutels);
}

// Zelfde, maar met datum en kolom-id; ook voor de opmerking bij een cel
// (v3.45.0), die geen kolom in het raster heeft.
function pasToeSleutels(lijst) {
  if (!magSchrijven()) {
    try { controleerVerbinding(); } catch (e) { /* venster staat al open */ }
    return 0;
  }
  const actie = [];
  lijst.forEach(({ datum, kolomId, tekst }) => {
    if (!datum || !kolomId) return;
    const { sleutel, voor, na } = conceptNaInvoer(ui.concept, state.indelingMap, datum, kolomId, tekst);
    if (JSON.stringify(voor) === JSON.stringify(na)) return;
    actie.push({ sleutel, voor, na });
    if (na) ui.concept[sleutel] = na; else delete ui.concept[sleutel];
    ui.wachtrij[sleutel] = na;
  });
  if (actie.length) {
    ui.ongedaan.push(actie);
    if (ui.ongedaan.length > 200) ui.ongedaan.shift();
    _planOpslaan();
    planTekenen();
  }
  return actie.length;
}

function maakOngedaan() {
  const actie = ui.ongedaan.pop();
  if (!actie) return;
  if (!magSchrijven()) {
    ui.ongedaan.push(actie);
    try { controleerVerbinding(); } catch (e) { /* venster staat al open */ }
    return;
  }
  actie.slice().reverse().forEach(({ sleutel, voor }) => {
    if (voor) ui.concept[sleutel] = voor; else delete ui.concept[sleutel];
    ui.wachtrij[sleutel] = voor;
  });
  // Selectie naar de eerste cel van de ongedaan gemaakte actie, zodat je ziet
  // wat er terugging.
  const { datum, kolomId } = splitsSleutel(actie[0].sleutel);
  const r = ui.datums.indexOf(datum);
  const kolId = stoelVanCelOpm(kolomId) || kolomId;
  const c = ui.kolommen.findIndex(k => k.id === kolId);
  if (r >= 0 && c >= 0) { ui.actief = { r, c }; ui.anker = { r, c }; }
  _planOpslaan();
  planTekenen();
}

// ---- Tekenen ------------------------------------------------------------------

export function renderIndView() {
  const container = el('view-ind');
  if (!container) return;

  if (!isBeheerder()) {
    container.innerHTML = '<div class="empty-state">Indelen is alleen voor beheerders.</div>';
    return;
  }
  if (!ui.jaar) ui.jaar = huidigKalenderJaar();
  const jaar = ui.jaar;

  // Het datumvenster van de rooster-luisteraar moet het hele jaar dekken.
  const venster = state.indelingVenster;
  const dekt = venster && venster.van <= `${jaar}-01-01` && venster.tot >= `${jaar}-12-31`;
  if (!dekt) {
    if (!ui.vensterBezig && window.zorgIndelingVenster) {
      ui.vensterBezig = true;
      window.zorgIndelingVenster(`${jaar}-01-01`, `${jaar}-12-31`)
        .catch(e => meld('Rooster niet geladen', String(e.message || e)))
        .finally(() => { ui.vensterBezig = false; planTekenen(); });
    }
    container.innerHTML = '<div class="empty-state">Rooster van ' + jaar + ' laden…</div>';
    container.dataset.skelet = '';
    return;
  }
  _volgConcept(jaar);

  // Het vaste kader (knoppen, schuifvak) één keer neerzetten; daarna alleen
  // de tabel en de status vervangen, zodat de schuifpositie en de focus blijven.
  if (container.dataset.skelet !== String(jaar)) {
    container.innerHTML = kaderHtml(jaar);
    container.dataset.skelet = String(jaar);
    koppelRaster();
    ui.eersteKeer = true;
  }
  if (ui.bewerken) { ui.uitgesteld = true; return; }
  tekenBalk();
  tekenTabel();
  tekenCelregel();
  tekenStatus();
  tekenTerugdraaiBlok();
  tekenDubbel();
}

// v3.38.0: staat iemand twee keer in de app? Waarschuwing boven het raster.
function tekenDubbel() {
  const vak = el('ind-dubbel');
  if (!vak) return;
  const html = dubbelBannerHtml();
  if (vak.dataset.html !== html) { vak.innerHTML = html; vak.dataset.html = html; }
}

export function planTekenen() {
  if (ui.tekenGepland) return;
  ui.tekenGepland = true;
  requestAnimationFrame(() => {
    ui.tekenGepland = false;
    if (state.huidigeView !== 'ind') return;
    renderIndView();
  });
}

function kaderHtml(jaar) {
  return `
    <div id="ind-dubbel"></div>
    <div class="ind-balk">
      <div class="ind-jaar">
        <button class="nav-btn" onclick="window.indJaar(-1)" title="Vorig jaar">‹</button>
        <span class="ind-jaartal">${jaar}</span>
        <button class="nav-btn" onclick="window.indJaar(1)" title="Volgend jaar">›</button>
      </div>
      <div id="ind-status" class="ind-status"></div>
      <div class="ind-knoppen">
        <button class="btn" id="ind-ongedaan" onclick="window.indOngedaan()" title="Ctrl+Z">↶ Ongedaan</button>
        <button class="btn" id="ind-weggooien" onclick="window.indConceptWeggooien()">Concept weggooien</button>
        <button class="btn btn-primary" id="ind-publiceer" onclick="window.indPubliceer()">Publiceren</button>
      </div>
    </div>
    <div class="ind-uitleg muted">
      <span class="ind-uitleg-pc">Klik een cel en typ een code (<b>E,M</b> = ochtend/middag). <b>Enter</b> omlaag, <b>Tab</b> naar rechts,
      pijltjes om te bewegen, <b>Shift</b> om een blok te kiezen. <b>Delete</b> maakt leeg,
      <b>Ctrl+C / Ctrl+V</b> kopieert en plakt (ook uit Excel), <b>Ctrl+Z</b> maakt ongedaan.</span>
      <span class="ind-uitleg-tik">Tik een cel om hem te kiezen (de keuzelijst opent als die aan staat); tik nog eens om zelf te typen
      (<b>E,M</b> = ochtend/middag). <b>Enter</b> slaat op en gaat naar de cel eronder; ergens anders tikken slaat ook op.</span>
      <span class="ind-leg"><span class="ind-leg-concept"></span> concept</span>
      <span class="ind-leg"><span class="ind-leg-fout"></span> regelconflict</span>
      <span class="ind-leg"><span class="wens-marker wens-marker-open" style="position:static;display:inline-block;"></span> wens</span>
      <span class="ind-leg"><span class="ind-vak" style="position:static;">V</span> vakantieplanning</span>
    </div>
    <div id="ind-codebalk"></div>
    <div id="ind-celregel" class="ind-celregel"></div>
    <div id="ind-scroll" class="ind-scroll"></div>
    <textarea id="ind-vang" class="ind-vang" aria-label="Indeelraster: typ een code" autocomplete="off" spellcheck="false"></textarea>
    <div id="ind-terug"></div>
  `;
}

function tekenStatus() {
  const s = el('ind-status');
  if (!s) return;
  const n = Object.keys(ui.concept).length;
  const bezigMetOpslaan = Object.keys(ui.wachtrij).length || Object.keys(ui.onderweg).length;
  let tekst;
  if (ui.conceptFout) {
    tekst = `<span style="color:#9c0006;">Concept niet te lezen (${esc(ui.conceptFout)})</span>`;
  } else if (!ui.conceptGeladen) {
    tekst = 'Concept laden…';
  } else if (n === 0) {
    tekst = 'Geen concept — alles wat je typt wordt eerst concept.';
  } else {
    tekst = `<b>Concept: ${n} cel${n === 1 ? '' : 'len'}</b> · ${bezigMetOpslaan ? 'opslaan…' : 'opgeslagen'}`;
    const ik = state.profiel?.naam || state.profiel?.email || '';
    if (ui.meta && ui.meta.door && ui.meta.door !== ik) {
      tekst += ` · laatst gewijzigd door ${esc(ui.meta.door)}`;
    }
  }
  s.innerHTML = tekst;
  const pub = el('ind-publiceer');
  if (pub) {
    pub.disabled = n === 0 || ui.publiceertBezig || !ui.conceptGeladen;
    pub.textContent = ui.publiceertBezig ? 'Publiceren…' : (n ? `Publiceren (${n})` : 'Publiceren');
  }
  const weg = el('ind-weggooien');
  if (weg) weg.disabled = n === 0 || ui.publiceertBezig;
  const ond = el('ind-ongedaan');
  if (ond) ond.disabled = ui.ongedaan.length === 0;
}

// laatsteTerugdraaiPunt() onthoudt het punt zelf tot een import, publicatie of
// terugdraaiing het vergeet; dit kost dus geen leesactie per hertekening.
async function tekenTerugdraaiBlok() {
  let punt = null;
  try { punt = await laatsteTerugdraaiPunt(); } catch (e) { punt = null; }
  const vak = el('ind-terug');
  if (vak) vak.innerHTML = terugdraaiBlokHtml(punt);
}

// Alles wat per cel en per rij getoond wordt, in één keer berekend.
function berekenRaster(jaar) {
  const datums = [];
  for (let d = `${jaar}-01-01`; d <= `${jaar}-12-31`; d = plusDagen(d, 1)) datums.push(d);
  const dagen = datums.map(d => state.indelingMap[d]).filter(Boolean);
  const radKolommen = jaarKolommen(jaar, dagen);
  const kolommen = [
    ...radKolommen.map(k => ({ id: k.id, header: k.header, titel: k.notitie || '', extra: false })),
    ...EXTRA_KOLOMMEN.map(k => ({ id: k.id, header: k.header, titel: k.titel, extra: true })),
  ];

  // Regelcontrole op het rooster mét concept, met de gewone regels van de app.
  const map = indelingMetConcept(ui.concept, state.indelingMap);
  const celStatus = {}; // `${datum}|${radId}` -> { ernst, berichten[] }
  const dagFouten = {}; // datum -> berichten[] (blokkerend, hele dag)
  const dagMeldingen = {};
  metIndelingMap(map, () => {
    for (let ma = mandagVanIso(`${jaar}-01-01`); ma <= `${jaar}-12-31`; ma = plusDagen(ma, 7)) {
      valideerWeek(ma).forEach(cf => {
        if (cf.datum < `${jaar}-01-01` || cf.datum > `${jaar}-12-31`) return;
        if (cf.radId) {
          const k = `${cf.datum}|${cf.radId}`;
          const s = celStatus[k] || (celStatus[k] = { ernst: 'waarschuwing', berichten: [] });
          if (cf.ernst === 'blokkeren') s.ernst = 'blokkeren';
          s.berichten.push(cf.bericht);
        } else {
          (dagMeldingen[cf.datum] = dagMeldingen[cf.datum] || []).push(cf.bericht);
          if (cf.ernst === 'blokkeren') (dagFouten[cf.datum] = dagFouten[cf.datum] || []).push(cf.bericht);
        }
      });
    }
  });

  const wensen = {};
  (state.wensen || []).forEach(w => {
    if (!w.datum || !w.datum.startsWith(String(jaar))) return;
    wensen[`${w.datum}|${w.radioloog_id}`] = w;
  });

  return { datums, kolommen, radKolommen, celStatus, dagFouten, dagMeldingen, wensen, eisen: functieEisen() };
}

const WENS_TYPE = { vakantie: 'Vakantie', niet_beschikbaar: 'Niet beschikbaar', voorkeur: 'Voorkeur' };
const WENS_STATUS = { open: 'nog niet behandeld', verwerkt: 'goedgekeurd', afgewezen: 'afgewezen' };

function vakCode(waarde) {
  if (!waarde) return '';
  if (waarde === true) return 'V';
  if (typeof waarde === 'string') return waarde;
  if (typeof waarde === 'object' && waarde.code) return waarde.code;
  return '';
}

function tekenTabel() {
  const scroll = el('ind-scroll');
  if (!scroll) return;
  const jaar = ui.jaar;
  if (!(state.radiologen || []).length || !(state.functies || []).length) {
    scroll.innerHTML = '<div class="empty-state">Radiologen en functies laden…</div>';
    return;
  }
  const R = berekenRaster(jaar);
  ui.datums = R.datums;
  ui.kolommen = R.kolommen;
  _begrensSelectie();
  const sel = _selectie();
  const vandaag = vandaagIso();
  const nRad = R.radKolommen.length;

  const kop = `
    <tr>
      <th class="ind-dag ind-vast">Dag</th>
      <th class="ind-datum ind-vast2">Datum</th>
      ${R.kolommen.map((k, i) => `<th class="${i === nRad ? 'ind-scheiding' : ''}" title="${esc(k.titel || k.header)}">${esc(k.header)}</th>`).join('')}
      <th class="ind-scheiding" title="Werkvloerbezetting (zoals de kolom Aantal in Excel)">Aantal</th>
      ${R.eisen.functieLetters.map(l => `<th class="ind-ind" title="${esc(functieNaam(l) || l)} — staat hier als hij die dag nog ontbreekt">${esc(l)}</th>`).join('')}
    </tr>`;

  // v3.46.0: soort per kolom, in de volgorde van de kop (voor pasBreedteAan).
  ui.kolSoorten = ['dag', 'datum',
    ...R.kolommen.map(k => k.id === OPM_KOLOM ? 'opm' : k.id === '_interv' ? 'interv' : k.extra ? 'extra' : 'rad'),
    'aantal', ...R.eisen.functieLetters.map(() => 'ind')];

  const rijen = R.datums.map((datum, r) => {
    const d = new Date(datum + 'T12:00:00');
    const dagIdx = d.getDay() === 0 ? 6 : d.getDay() - 1;
    const weekend = dagIdx >= 5;
    const live = state.indelingMap[datum];
    const teksten = [];
    const cellen = R.kolommen.map((k, c) => {
      const sleutel = celSleutel(datum, k.id);
      const concept = ui.concept[sleutel];
      const tekst = zichtbareTekst(ui.concept, state.indelingMap, datum, k.id);
      if (!k.extra) teksten.push(tekst);
      const klassen = ['ind-cel'];
      const titels = [];
      let markers = '';
      if (!k.extra) {
        const eerste = tekst.split(',')[0];
        klassen.push(eerste ? fclass(eerste) : 'ind-leeg');
        const bez = bezettingOpDatum(k.id, datum);
        if (!bez) { klassen.push('ind-onbezet'); titels.push('Stoel op deze datum niet bezet'); }
        else if (bez.code && bez.code !== k.header) titels.push(`Op deze datum: ${bez.code}`);
        const st = R.celStatus[`${datum}|${k.id}`];
        if (st) {
          klassen.push(st.ernst === 'blokkeren' ? 'ind-fout' : 'ind-waarsch');
          titels.push(...st.berichten);
        }
        const wens = R.wensen[`${datum}|${k.id}`];
        if (wens) {
          const status = wens.status || 'open';
          markers += `<span class="wens-marker wens-marker-${esc(status)}"></span>`;
          titels.push(`Wens: ${WENS_TYPE[wens.type] || wens.type}${wens.voorkeur_code ? ' (' + wens.voorkeur_code + ')' : ''} — ${WENS_STATUS[status] || status}${wens.opmerking ? ' — ' + wens.opmerking : ''}`);
        }
        const vak = vakCode(live?.vakantie_v?.[k.id]);
        if (vak) { markers += `<span class="ind-vak">${esc(vak)}</span>`; titels.push(`Vakantieplanning: ${vak}`); }
        // v3.45.0 (D): staat de opmerking in het concept, dan is het
        // driehoekje paars (ook als hij weggehaald wordt).
        const opmConcept = ui.concept[celSleutel(datum, celOpmKolom(k.id))];
        const opm = live?.cel_opmerkingen?.[k.id];
        if (opmConcept) {
          markers += '<span class="opm-marker opm-marker-concept"></span>';
          titels.push(opmConcept.nieuw ? `Opmerking (concept): ${opmConcept.nieuw}` : 'Opmerking weggehaald (concept)');
          if (opmConcept.was) titels.push(`Opmerking in het rooster: ${opmConcept.was}`);
        } else if (opm) { markers += '<span class="opm-marker"></span>'; titels.push(`Opmerking: ${opm}`); }
      } else {
        klassen.push('ind-extra');
        if (c === nRad) klassen.push('ind-scheiding');
        if (k.id === OPM_KOLOM) klassen.push('ind-opm');
      }
      if (k.extra && tekst) titels.push(tekst); // de hele tekst (P, Q, R, Dagopmerking; v3.46.0 ook P, Q, R)
      if (concept) {
        klassen.push('ind-concept');
        titels.unshift(`Concept — in het rooster: ${concept.was || '(leeg)'}`);
      }
      if (r >= sel.r1 && r <= sel.r2 && c >= sel.c1 && c <= sel.c2) klassen.push('ind-sel');
      if (r === ui.actief.r && c === ui.actief.c) klassen.push('ind-actief');
      const titel = titels.length ? ` title="${esc(titels.join('\n'))}"` : '';
      // Dagopmerking: de tekst in een eigen vakje dat niet meetelt voor de
      // breedte. Zo bepaalt de kop ("Dagopmerking") hoe breed de kolom is, en
      // loopt een langere opmerking uit op puntjes.
      // v3.46.1: kolom R ook (hooguit zo breed als Dagopmerking, ook op een
      // telefoon); de breedte zet pasBreedteAan().
      const inhoud = k.id === OPM_KOLOM ? `<span class="ind-opm-tekst">${esc(tekst)}</span>`
        : k.id === '_interv' ? `<span class="ind-r-tekst">${esc(tekst)}</span>` : esc(tekst);
      return `<td class="${klassen.join(' ')}" data-r="${r}" data-c="${c}"${titel}>${inhoud}${markers}</td>`;
    }).join('');

    const h = hulpKolommen(datum, teksten, R.eisen);
    const dagMeld = R.dagMeldingen[datum] || [];
    const dagFout = R.dagFouten[datum] || [];
    const feest = isFeestdag(datum);
    const rijKlassen = [weekend ? 'ind-weekend' : '', datum === vandaag ? 'ind-vandaag' : '', feest ? 'ind-feest' : ''].join(' ');
    const datumKlasse = h.tekort ? 'ind-tekort' : '';
    const aantalKlasse = h.werkdag ? (h.tekort ? 'ind-tekort' : 'ind-genoeg') : '';
    const dagTitel = [feest ? 'Feestdag' : '', live?.opmerking ? 'Opmerking: ' + live.opmerking : '', ...dagMeld].filter(Boolean).join('\n');
    return `
      <tr class="${rijKlassen}">
        <td class="ind-dag ind-vast"${dagTitel ? ` title="${esc(dagTitel)}"` : ''}>${DAGEN_NL[dagIdx]}${dagFout.length ? '<span class="ind-dagfout">!</span>' : ''}${live?.opmerking ? '<span class="opm-marker"></span>' : ''}</td>
        <td class="ind-datum ind-vast2 ${datumKlasse}">${datum.slice(8, 10)}-${datum.slice(5, 7)}<span class="ind-jj">-${datum.slice(0, 4)}</span></td>
        ${cellen}
        <td class="ind-aantal ind-scheiding ${aantalKlasse}">${h.aantal}</td>
        ${R.eisen.functieLetters.map(l => `<td class="ind-ind ${h.ontbrekend.includes(l) ? 'ind-ontbreekt' : ''}">${h.ontbrekend.includes(l) ? esc(l) : ''}</td>`).join('')}
      </tr>`;
  }).join('');

  scroll.innerHTML = `<table class="ind-tabel"><thead>${kop}</thead><tbody>${rijen}</tbody></table>`;

  // Snelle verwijzing naar elke bewerkbare cel (voor selectie zonder hertekenen).
  ui.td = [];
  scroll.querySelectorAll('td[data-c]').forEach(td => {
    const r = +td.dataset.r, c = +td.dataset.c;
    (ui.td[r] = ui.td[r] || [])[c] = td;
  });
  // De selectie staat al in de nieuwe tabel; onthoud díe cellen, anders blijft
  // een oude selectie blauw staan na de volgende muisklik.
  _vorigeSelectie = [...scroll.querySelectorAll('td.ind-sel, td.ind-actief')];

  pasHoogteAan();
  tekenMenu();
  if (ui.eersteKeer) {
    ui.eersteKeer = false;
    // Begin bij vandaag als dat in dit jaar valt, anders bovenaan.
    const r = ui.datums.indexOf(vandaag);
    if (r >= 0 && !ui.gekozen) { ui.actief = { r, c: 0 }; ui.anker = { r, c: 0 }; tekenSelectie(); }
    toonActief(true);
    vangFocus();
  }
}

// Het schuifvak vult de rest van het zichtbare scherm (bouwnorm E1: meet het
// écht zichtbare deel, niet 100vh).
// v3.46.0: op een pc past het rooster in de breedte van het venster, ook als
// er kolommen bijkomen (wens Sierk, 10 dec 2026). Het rekenwerk staat in
// app/passend.js; hier alleen meten en neerzetten. Een telefoon (ook
// liggend) blijft zoals hij was. Pas onder de ondergrens komt het schuiven
// terug.
let _meetVak = null;
function langsteInterventiePx(tabel) {
  if (!ui.kolommen.some(k => k.id === '_interv')) return 0;
  _meetVak = _meetVak || document.createElement('canvas').getContext('2d');
  if (!_meetVak) return 0;
  _meetVak.font = `400 12px ${getComputedStyle(tabel).fontFamily}`;
  let langst = 0;
  for (const datum of ui.datums) {
    const t = zichtbareTekst(ui.concept, state.indelingMap, datum, '_interv');
    if (t) langst = Math.max(langst, _meetVak.measureText(String(t)).width);
  }
  return langst ? langst + 10 : 0;
}

function pasBreedteAan() {
  const scroll = el('ind-scroll');
  const tabel = scroll && scroll.querySelector('.ind-tabel');
  if (!tabel) return;
  const app = document.querySelector('.app');
  if (app) app.style.removeProperty('--ind-max');
  const maten = isPassendScherm(window.innerWidth, window.screen?.width, window.screen?.height)
    ? passendeMaten(kolomGewichten(ui.kolSoorten || [], langsteInterventiePx(tabel)), scroll.clientWidth)
    : null;
  let cg = tabel.querySelector('colgroup');
  const koppen = tabel.querySelectorAll('thead th');
  const rKop = koppen[(ui.kolSoorten || []).indexOf('interv')];
  if (!maten) {
    if (cg) cg.remove();
    tabel.classList.remove('ind-passend');
    tabel.style.removeProperty('width');
    tabel.style.removeProperty('--ind-l');
    tabel.style.removeProperty('--ind-links');
    // v3.46.1: ook op een telefoon is R zo breed als de langste tekst, hooguit
    // zo breed als Dagopmerking (de tekst zelf telt niet mee: .ind-r-tekst).
    const sKop = koppen[(ui.kolSoorten || []).indexOf('opm')];
    if (rKop && sKop) {
      const breed = Math.min(langsteInterventiePx(tabel), sKop.getBoundingClientRect().width);
      if (breed > 0) { rKop.style.width = breed + 'px'; rKop.style.minWidth = breed + 'px'; }
      else { rKop.style.removeProperty('width'); rKop.style.removeProperty('min-width'); }
    }
    return;
  }
  if (rKop) { rKop.style.removeProperty('width'); rKop.style.removeProperty('min-width'); }
  if (!cg) { cg = document.createElement('colgroup'); tabel.prepend(cg); }
  cg.innerHTML = maten.kolommen.map(b => `<col style="width:${b}px">`).join('');
  tabel.style.width = maten.tabelBreedte + 'px';
  tabel.style.setProperty('--ind-l', maten.letter.toFixed(3));
  tabel.style.setProperty('--ind-links', (maten.kolommen[0] || 34) + 'px');
  tabel.classList.add('ind-passend');
  // Heel breed scherm: het rooster wordt niet groter dan de bovengrens; de
  // tabbladen en de regel erboven worden dan even breed als het rooster.
  if (maten.smaller && app) {
    app.style.setProperty('--ind-max', (app.clientWidth - scroll.clientWidth + maten.tabelBreedte) + 'px');
  }
}

function pasHoogteAan() {
  const scroll = el('ind-scroll');
  if (!scroll) return;
  pasBreedteAan();
  const boven = scroll.getBoundingClientRect().top;
  const hoogte = Math.max(240, window.innerHeight - Math.max(boven, 0) - 16);
  scroll.style.height = hoogte + 'px';
}
window.addEventListener('resize', () => {
  // Niet tijdens het typen: op een telefoon verandert de hoogte als het
  // schermtoetsenbord opengaat, en dan moet het vak blijven staan.
  if (state.huidigeView !== 'ind' || ui.bewerken) return;
  pasHoogteAan();
});

// ---- Selectie -----------------------------------------------------------------

function _begrensSelectie() {
  const maxR = Math.max(0, ui.datums.length - 1);
  const maxC = Math.max(0, ui.kolommen.length - 1);
  const b = p => ({ r: Math.min(Math.max(p.r, 0), maxR), c: Math.min(Math.max(p.c, 0), maxC) });
  ui.actief = b(ui.actief);
  ui.anker = b(ui.anker);
}

function _selectie() {
  return {
    r1: Math.min(ui.anker.r, ui.actief.r), r2: Math.max(ui.anker.r, ui.actief.r),
    c1: Math.min(ui.anker.c, ui.actief.c), c2: Math.max(ui.anker.c, ui.actief.c),
  };
}

let _vorigeSelectie = [];
function tekenSelectie() {
  _vorigeSelectie.forEach(td => td.classList.remove('ind-sel', 'ind-actief'));
  _vorigeSelectie = [];
  const s = _selectie();
  for (let r = s.r1; r <= s.r2; r++) {
    for (let c = s.c1; c <= s.c2; c++) {
      const td = ui.td[r]?.[c];
      if (td) { td.classList.add('ind-sel'); _vorigeSelectie.push(td); }
    }
  }
  const a = ui.td[ui.actief.r]?.[ui.actief.c];
  if (a) { a.classList.add('ind-actief'); _vorigeSelectie.push(a); }
  tekenCelregel();
}

// ---- De regel boven het raster (v3.45.0, B) ---------------------------------------
// Toont de opmerking bij de gekozen cel, ook op een telefoon (daar werkt "met
// de muis erboven" niet), met de knop om hem te wijzigen. Staat er altijd,
// zodat het raster niet verspringt.
function _celNaam(kol, datum) {
  const bez = bezettingOpDatum(kol.id, datum);
  return (bez && bez.code) || kol.header;
}

function tekenCelregel() {
  const vak = el('ind-celregel');
  if (!vak) return;
  const kol = ui.kolommen[ui.actief.c];
  const datum = ui.datums[ui.actief.r];
  let html;
  if (!ui.gekozen || !kol || !datum) {
    html = '<span class="muted ind-celregel-tekst">Kies een cel van een radioloog om de opmerking te zien of te wijzigen.</span>';
  } else if (!_isEnkel()) {
    html = '<span class="muted ind-celregel-tekst">Kies één cel om de opmerking te zien of te wijzigen.</span>';
  } else if (kol.extra) {
    // v3.46.1: staat er tekst in P, Q, R of Dagopmerking, dan staat die hier
    // (op een telefoon werkt "muis erboven" niet). Past hij niet op de regel,
    // dan opent "Hele tekst" een venster; de regel zelf blijft één regel hoog,
    // zodat het raster niet verspringt.
    const tekst = zichtbareTekst(ui.concept, state.indelingMap, datum, kol.id);
    if (!tekst) {
      html = `<span class="muted ind-celregel-tekst">${esc(kol.header)}, ${_dagLabel(datum)}: in deze kolom typ je in de cel zelf.</span>`;
    } else {
      const c = ui.concept[celSleutel(datum, kol.id)];
      const conceptTekst = c ? ' <span class="ind-celregel-concept">(concept)</span>' : '';
      html = `<span class="ind-celregel-tekst"><b>${esc(kol.header)}</b> ${_dagLabel(datum)} &nbsp;<span class="muted">${esc(_extraNaam(kol))}:</span> ${esc(String(tekst).replace(/\s*\n\s*/g, ' '))}${conceptTekst}</span>` +
        '<button type="button" class="btn ind-celregel-heel" onclick="window.indCelTekst()">Hele tekst</button>';
    }
  } else {
    const kolomId = celOpmKolom(kol.id);
    const c = ui.concept[celSleutel(datum, kolomId)];
    const tekst = c ? c.nieuw : liveTekst(state.indelingMap[datum], kolomId);
    const inhoud = tekst ? esc(tekst.replace(/\s*\n\s*/g, ' ')) : '<span class="muted">geen</span>';
    const conceptTekst = c ? ` <span class="ind-celregel-concept">(concept${c.nieuw ? '' : ', weggehaald'})</span>` : '';
    html = `<span class="ind-celregel-tekst"><b>${esc(_celNaam(kol, datum))}</b> ${_dagLabel(datum)} &nbsp;<span class="muted">Opmerking:</span> ${inhoud}${conceptTekst}</span>` +
      `<button type="button" class="btn" onclick="window.indCelOpm()">${tekst ? 'Wijzig' : 'Opmerking erbij'}</button>`;
  }
  if (vak.dataset.html !== html) { vak.innerHTML = html; vak.dataset.html = html; }
  const heel = vak.querySelector('.ind-celregel-heel');
  const regelTekst = vak.querySelector('.ind-celregel-tekst');
  if (heel && regelTekst) {
    heel.hidden = true;
    heel.hidden = !(regelTekst.scrollWidth > regelTekst.clientWidth + 1);
  }
}

// v3.46.1: korte naam van P, Q, R en Dagopmerking voor de regel en het venster.
function _extraNaam(kol) {
  return kol.id === OPM_KOLOM ? 'Dagopmerking' : (kol.titel || kol.header);
}

// v3.46.1: de hele tekst van een cel in P, Q, R of Dagopmerking (alleen lezen).
window.indCelTekst = function() {
  const kol = ui.kolommen[ui.actief.c];
  const datum = ui.datums[ui.actief.r];
  if (!kol || !kol.extra || !datum) return;
  const tekst = zichtbareTekst(ui.concept, state.indelingMap, datum, kol.id);
  meld(`${_extraNaam(kol)}, ${_dagLabel(datum)}`, tekst || '(leeg)').then(() => vangFocus());
};

// C: het venster met de hele opmerking. Opslaan zet hem in het concept.
window.indCelOpm = async function() {
  if (ui.bewerken) stopBewerken(true);
  ui.menuOpen = false;
  tekenMenu();
  const kol = ui.kolommen[ui.actief.c];
  const datum = ui.datums[ui.actief.r];
  if (!kol || kol.extra || !datum) return;
  if (!magSchrijven()) { try { controleerVerbinding(); } catch (e) { /* venster staat al open */ } return; }
  const kolomId = celOpmKolom(kol.id);
  const huidig = zichtbareTekst(ui.concept, state.indelingMap, datum, kolomId);
  const uit = await vraagOpmerking(
    `Opmerking bij ${_celNaam(kol, datum)}, ${_dagLabel(datum)}`,
    'Gaat eerst in het concept. Publiceren zet hem in het rooster.',
    huidig,
  );
  if (!uit) { vangFocus(); return; }
  const tekst = uit.actie === 'leeg' ? '' : uit.tekst;
  // Een handeling die niets doet, zegt dat.
  if (!pasToeSleutels([{ datum, kolomId, tekst }])) toonMelding('Niets veranderd: de opmerking was al zo.');
  tekenCelregel();
  vangFocus();
};

// Schuift het vak zó dat de actieve cel zichtbaar is — en alleen het vak, niet
// de hele pagina. De vaste kop en de vaste datumkolommen mogen de cel niet
// bedekken.
function toonActief(midden = false) {
  const td = ui.td[ui.actief.r]?.[ui.actief.c];
  const scroll = el('ind-scroll');
  if (!td || !scroll) return;
  const sr = scroll.getBoundingClientRect();
  const tr = td.getBoundingClientRect();
  const kop = scroll.querySelector('thead');
  const kopH = kop ? kop.getBoundingClientRect().height : 0;
  const vast = scroll.querySelector('tbody td.ind-vast2');
  const vastB = vast ? (vast.getBoundingClientRect().right - sr.left) : 0;
  const top = tr.top - sr.top + scroll.scrollTop;
  const links = tr.left - sr.left + scroll.scrollLeft;
  if (midden) {
    scroll.scrollTop = Math.max(0, top - scroll.clientHeight / 2);
  } else if (top - kopH < scroll.scrollTop) {
    scroll.scrollTop = top - kopH;
  } else if (top + tr.height > scroll.scrollTop + scroll.clientHeight) {
    scroll.scrollTop = top + tr.height - scroll.clientHeight;
  }
  if (links - vastB < scroll.scrollLeft) {
    scroll.scrollLeft = Math.max(0, links - vastB);
  } else if (links + tr.width > scroll.scrollLeft + scroll.clientWidth) {
    scroll.scrollLeft = links + tr.width - scroll.clientWidth;
  }
}

function zet(r, c, uitbreiden = false) {
  ui.actief = { r, c };
  if (!uitbreiden) ui.anker = { r, c };
  _begrensSelectie();
  ui.gekozen = true;
  tekenSelectie();
  toonActief();
  if (ui.balkZichtbaar) tekenBalk();
}

function beweeg(dr, dc, uitbreiden = false) {
  zet(ui.actief.r + dr, ui.actief.c + dc, uitbreiden);
}

// ---- Bewerken in de cel ---------------------------------------------------------

// opties.aanraken: typen met het schermtoetsenbord (telefoon/iPad).
// opties.alles: de bestaande tekst geselecteerd, zodat typen hem vervangt.
function startBewerken(modus, beginTekst, opties = {}) {
  if (ui.menuOpen) { ui.menuOpen = false; tekenMenu(); }
  const { r, c } = ui.actief;
  const td = ui.td[r]?.[c];
  if (!td) return;
  if (!magSchrijven()) {
    try { controleerVerbinding(); } catch (e) { /* venster staat al open */ }
    return;
  }
  ui.anker = { r, c };
  tekenSelectie();
  const kolId = ui.kolommen[c].id;
  const opm = kolId === OPM_KOLOM;
  // Een invoervakje kan geen regeleindes bevatten (de browser zou ze
  // weghalen en de woorden aan elkaar plakken): daarom eerst een spatie.
  const huidig = normaliseerVoorInvoer(zichtbareTekst(ui.concept, state.indelingMap, ui.datums[r], kolId), kolId);
  const input = document.createElement('input');
  // Dagopmerking: een breder vak, links uitgelijnd, gewone letters — de kolom
  // zelf is maar zo breed als het woord "Dagopmerking".
  input.className = opm ? 'ind-invoer ind-invoer-opm' : 'ind-invoer';
  input.value = beginTekst !== undefined ? beginTekst : huidig;
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('autocapitalize', opm ? 'sentences' : 'characters');
  input.setAttribute('enterkeyhint', 'next');
  td.appendChild(input);
  ui.bewerken = { r, c, modus, input, aanraken: !!opties.aanraken };
  input.focus({ preventScroll: true });
  if (opties.alles) input.select();
  else input.setSelectionRange(input.value.length, input.value.length);
  toonActief();
  if (opm) toonInvoer(input);
  input.addEventListener('keydown', invoerToets);
  input.addEventListener('blur', () => { if (ui.bewerken && ui.bewerken.input === input) stopBewerken(true); });
}

function normaliseerVoorInvoer(tekst, kolomId) {
  return kolomId === OPM_KOLOM ? String(tekst || '').replace(/\s*[\r\n]+\s*/g, ' ') : tekst;
}

// Het brede invoervak van de dagopmerking steekt rechts buiten de cel uit.
// Op een smal scherm wordt het niet breder dan de ruimte naast de vaste
// kolommen Dag en Datum; daarna schuift het vak (niet de pagina) zo dat het
// helemaal te zien is, zonder onder die vaste kolommen te verdwijnen.
function toonInvoer(input) {
  const scroll = el('ind-scroll');
  if (!scroll || !input) return;
  const sr = scroll.getBoundingClientRect();
  const vast = scroll.querySelector('tbody td.ind-vast2');
  const vastRechts = vast ? vast.getBoundingClientRect().right : sr.left;
  const ruimte = sr.left + scroll.clientWidth - vastRechts;
  const cel = input.parentNode.getBoundingClientRect().width;
  if (input.getBoundingClientRect().width > ruimte) input.style.width = Math.max(cel, ruimte) + 'px';
  // v3.46.0: past het rooster in de breedte, dan mag het vak er rechts niet
  // buiten steken (anders verschijnt er alsnog een schuifbalk).
  if (scroll.querySelector('.ind-tabel.ind-passend')) {
    const rechts = sr.left + scroll.clientWidth - input.getBoundingClientRect().left;
    if (input.getBoundingClientRect().width > rechts) input.style.width = Math.max(cel, rechts) + 'px';
  }
  const ir = input.getBoundingClientRect();
  const teVer = ir.right - (sr.left + scroll.clientWidth);
  if (teVer > 0) scroll.scrollLeft += teVer;
}

function stopBewerken(opslaan) {
  const b = ui.bewerken;
  if (!b) return;
  ui.bewerken = null;
  const waarde = b.input.value;
  if (b.input.parentNode) b.input.parentNode.removeChild(b.input);
  vangFocus();
  if (opslaan) pasToe([{ r: b.r, c: b.c, tekst: waarde }]);
  werkCelBij(b.r, b.c);
  if (ui.uitgesteld) { ui.uitgesteld = false; planTekenen(); }
}

// Met de vinger: Enter slaat op en opent meteen de cel eronder, zodat het
// schermtoetsenbord open blijft en je een kolom kunt doortypen. Het nieuwe
// vakje krijgt de focus vóórdat het oude verdwijnt; anders klapt het
// toetsenbord dicht. De hele tabel wordt pas opnieuw getekend als je stopt;
// tot dan wordt alleen de net ingevulde cel bijgewerkt.
function doorNaarVolgende(dr, dc) {
  const oud = ui.bewerken;
  ui.bewerken = null;
  const waarde = oud.input.value;
  zet(oud.r + dr, oud.c + dc);
  startBewerken('wijzig', undefined, { aanraken: true, alles: true });
  if (oud.input.parentNode) oud.input.parentNode.removeChild(oud.input);
  pasToe([{ r: oud.r, c: oud.c, tekst: waarde }]);
  werkCelBij(oud.r, oud.c);
}

// Werkt één cel bij zonder de tabel opnieuw te tekenen (tekst, kleur, concept).
function werkCelBij(r, c) {
  const td = ui.td[r]?.[c];
  const kol = ui.kolommen[c];
  if (!td || !kol) return;
  const datum = ui.datums[r];
  const tekst = zichtbareTekst(ui.concept, state.indelingMap, datum, kol.id);
  const opmVak = kol.id === OPM_KOLOM ? td.querySelector('.ind-opm-tekst')
    : kol.id === '_interv' ? td.querySelector('.ind-r-tekst') : null;
  if (opmVak) {
    opmVak.textContent = tekst;
    const c = ui.concept[celSleutel(datum, kol.id)];
    const t = [c ? `Concept — in het rooster: ${c.was || '(leeg)'}` : '', tekst].filter(Boolean).join('\n');
    if (t) td.title = t; else td.removeAttribute('title');
  } else {
    const tekstKnoop = [...td.childNodes].find(n => n.nodeType === 3);
    if (tekstKnoop) tekstKnoop.textContent = tekst;
    else td.insertBefore(document.createTextNode(tekst), td.firstChild);
  }
  [...td.classList].filter(k => /^f-/.test(k) || k === 'ind-leeg').forEach(k => td.classList.remove(k));
  if (!kol.extra) td.classList.add(tekst ? fclass(tekst.split(',')[0]) : 'ind-leeg');
  td.classList.toggle('ind-concept', !!ui.concept[celSleutel(datum, kol.id)]);
}

function invoerToets(ev) {
  const b = ui.bewerken;
  if (!b) return;
  const k = ev.key;
  if (b.aanraken && k === 'Enter') {
    ev.preventDefault(); ev.stopPropagation();
    const volgende = Math.min(b.r + (ev.shiftKey ? -1 : 1), ui.datums.length - 1);
    if (volgende === b.r) { stopBewerken(true); return; } // laatste dag van het jaar
    doorNaarVolgende(ev.shiftKey ? -1 : 1, 0);
    return;
  }
  const afsluiten = (dr, dc) => { ev.preventDefault(); ev.stopPropagation(); stopBewerken(true); beweeg(dr, dc); };
  if (k === 'Enter') return afsluiten(ev.shiftKey ? -1 : 1, 0);
  if (k === 'Tab') return afsluiten(0, ev.shiftKey ? -1 : 1);
  if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); stopBewerken(false); return; }
  if (k === 'ArrowUp') return afsluiten(-1, 0);
  if (k === 'ArrowDown') return afsluiten(1, 0);
  if (b.modus === 'invoer' && k === 'ArrowLeft') return afsluiten(0, -1);
  if (b.modus === 'invoer' && k === 'ArrowRight') return afsluiten(0, 1);
  ev.stopPropagation();
}

// ---- Toetsenbord, muis, klembord op het raster -----------------------------------

function _dialoogOpen() {
  return !!document.querySelector('.dlg-bg') || !!document.querySelector('.sheet.open');
}

function rasterToets(ev) {
  if (ui.bewerken || _dialoogOpen()) return;
  const k = ev.key;
  if (ui.menuOpen) {
    ui.menuOpen = false;
    tekenMenu();
    if (k === 'Escape') return;
  }
  if (k === 'Escape' && ui.blokVan) { ui.blokVan = null; tekenBalk(); return; }
  const mod = ev.ctrlKey || ev.metaKey;
  if (mod && (k === 'z' || k === 'Z')) { ev.preventDefault(); maakOngedaan(); return; }
  if (mod && /^[cxCX]$/.test(k)) {
    // Het gekozen blok als tekst in het tekstvak zetten en selecteren: dan
    // kopieert de browser het zelf, ook als hij de kopieer-gebeurtenis niet
    // doorgeeft. De gebeurtenis zelf (hieronder) zet hetzelfde klaar.
    const v = el('ind-vang');
    v.value = maakKlembord(_selectieTekst());
    v.select();
    return;
  }
  if (mod) return; // Ctrl+V: de browser plakt in het tekstvak, zie 'paste' hieronder
  if (k === 'ArrowUp')    { ev.preventDefault(); beweeg(-1, 0, ev.shiftKey); return; }
  if (k === 'ArrowDown')  { ev.preventDefault(); beweeg(1, 0, ev.shiftKey); return; }
  if (k === 'ArrowLeft')  { ev.preventDefault(); beweeg(0, -1, ev.shiftKey); return; }
  if (k === 'ArrowRight') { ev.preventDefault(); beweeg(0, 1, ev.shiftKey); return; }
  if (k === 'PageDown')   { ev.preventDefault(); beweeg(15, 0, ev.shiftKey); return; }
  if (k === 'PageUp')     { ev.preventDefault(); beweeg(-15, 0, ev.shiftKey); return; }
  if (k === 'Enter')      { ev.preventDefault(); beweeg(ev.shiftKey ? -1 : 1, 0); return; }
  if (k === 'Tab')        { ev.preventDefault(); beweeg(0, ev.shiftKey ? -1 : 1); return; }
  if (k === 'Escape')     { ui.anker = { ...ui.actief }; tekenSelectie(); return; }
  if (k === 'F2')         { ev.preventDefault(); startBewerken('wijzig'); return; }
  if (k === 'Delete' || k === 'Backspace') {
    ev.preventDefault();
    const s = _selectie();
    const lijst = [];
    for (let r = s.r1; r <= s.r2; r++) for (let c = s.c1; c <= s.c2; c++) lijst.push({ r, c, tekst: '' });
    pasToe(lijst);
    return;
  }
  if (k.length === 1 && !ev.altKey) {
    ev.preventDefault();
    startBewerken('invoer', k);
  }
}

function celVan(doel) {
  const td = doel && doel.closest ? doel.closest('td[data-c]') : null;
  if (!td) return null;
  return { r: +td.dataset.r, c: +td.dataset.c };
}

function koppelRaster() {
  const scroll = el('ind-scroll');
  const vang = el('ind-vang');
  if (!scroll || !vang) return;
  vang.addEventListener('keydown', rasterToets);
  vang.addEventListener('copy', bijKopieren);
  vang.addEventListener('cut', bijKnippen);
  vang.addEventListener('paste', bijPlakken);
  // Hoe kwam de tik of klik? pointerdown komt altijd vóór de (nagebootste)
  // muisgebeurtenissen, dus daarmee onderscheiden we vinger en muis.
  scroll.addEventListener('pointerdown', (ev) => { ui.aanwijzer = ev.pointerType || 'mouse'; });
  scroll.addEventListener('mousedown', (ev) => {
    if (ui.aanwijzer !== 'mouse') return; // vinger: zie 'click' hieronder
    if (ev.button !== 0) return;
    if (ev.target.classList && ev.target.classList.contains('ind-invoer')) return;
    const p = celVan(ev.target);
    if (!p) return;
    ev.preventDefault();
    if (ui.bewerken) stopBewerken(true);
    if (ui.menuOpen) { ui.menuOpen = false; tekenMenu(); }
    vangFocus();
    if (ui.blokVan && !ev.shiftKey) {
      ui.anker = ui.blokVan; ui.blokVan = null;
      zet(p.r, p.c, true);
    } else {
      zet(p.r, p.c, ev.shiftKey);
    }
    ui.slepen = true;
  });
  scroll.addEventListener('mouseover', (ev) => {
    if (!ui.slepen) return;
    const p = celVan(ev.target);
    if (p && (p.r !== ui.actief.r || p.c !== ui.actief.c)) {
      ui.actief = p;
      tekenSelectie();
    }
  });
  scroll.addEventListener('dblclick', (ev) => {
    if (ui.aanwijzer !== 'mouse') return;
    if (_dialoogOpen()) closeSheet();
    const p = celVan(ev.target);
    if (!p) return;
    zet(p.r, p.c);
    startBewerken('wijzig');
  });
  // Vinger: eerste tik kiest de cel, tweede tik op dezelfde cel opent het
  // toetsenbord. (Schuiven met de vinger geeft geen tik, dus dat blijft vrij.)
  scroll.addEventListener('click', (ev) => {
    if (ui.aanwijzer === 'mouse') return;
    if (ev.target.classList && ev.target.classList.contains('ind-invoer')) return;
    const p = celVan(ev.target);
    if (!p) return;
    if (ui.bewerken) {
      if (ui.bewerken.r === p.r && ui.bewerken.c === p.c) return;
      stopBewerken(true);
    }
    if (ui.blokVan) {
      ui.anker = ui.blokVan; ui.blokVan = null;
      zet(p.r, p.c, true);
      naKiezen();
      return;
    }
    const s = _selectie();
    const alGekozen = p.r === ui.actief.r && p.c === ui.actief.c && s.r1 === s.r2 && s.c1 === s.c2 && ui.gekozen;
    const st = stand();
    if (alGekozen && st === 'menu' && !ui.menuOpen) { openMenu(); return; }
    if (alGekozen) { startBewerken('wijzig', undefined, { aanraken: true, alles: true }); return; }
    zet(p.r, p.c);
    naKiezen();
  });

  // De balk: knoppen houden de focus niet vast (dan blijft typen werken).
  const balk = el('ind-codebalk');
  balk.addEventListener('mousedown', (ev) => ev.preventDefault());
  balk.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    doeActie(b.dataset.actie, b.dataset.code);
  });
}
// Klaar met klikken of slepen: de keuzelijst openen voor wat er gekozen is.
document.addEventListener('mouseup', () => {
  if (!ui.slepen) return;
  ui.slepen = false;
  if (state.huidigeView === 'ind') naKiezen();
});

function _selectieTekst() {
  const s = _selectie();
  const rijen = [];
  for (let r = s.r1; r <= s.r2; r++) {
    const rij = [];
    for (let c = s.c1; c <= s.c2; c++) {
      rij.push(zichtbareTekst(ui.concept, state.indelingMap, ui.datums[r], ui.kolommen[c].id));
    }
    rijen.push(rij);
  }
  return rijen;
}

function bijKopieren(ev) {
  if (ui.bewerken) return;
  ev.clipboardData.setData('text/plain', maakKlembord(_selectieTekst()));
  ev.preventDefault();
}

// Knippen = kopiëren en daarna leegmaken (zoals in de meeste web-tabellen).
function bijKnippen(ev) {
  if (ui.bewerken) return;
  bijKopieren(ev);
  const s = _selectie();
  const lijst = [];
  for (let r = s.r1; r <= s.r2; r++) for (let c = s.c1; c <= s.c2; c++) lijst.push({ r, c, tekst: '' });
  pasToe(lijst);
}

function bijPlakken(ev) {
  if (ui.bewerken) return;
  ev.preventDefault();
  el('ind-vang').value = '';
  plakTekst(ev.clipboardData.getData('text/plain'));
}

// Zet een blok tekst (tabs tussen cellen, regeleinde per rij) neer vanaf de
// gekozen cel. Eén waarde op een gekozen blok vult het hele blok (zoals Excel).
function plakTekst(tekst) {
  const blok = leesKlembord(tekst);
  if (!blok.length) return;
  const s = _selectie();
  const lijst = [];
  let buiten = 0;
  const enkel = blok.length === 1 && blok[0].length === 1;
  if (enkel && (s.r1 !== s.r2 || s.c1 !== s.c2)) {
    // Eén waarde op een gekozen blok: het hele blok krijgt die waarde (zoals Excel).
    for (let r = s.r1; r <= s.r2; r++) for (let c = s.c1; c <= s.c2; c++) lijst.push({ r, c, tekst: blok[0][0] });
  } else {
    blok.forEach((rij, dr) => rij.forEach((tekst, dc) => {
      const r = s.r1 + dr, c = s.c1 + dc;
      if (r >= ui.datums.length || c >= ui.kolommen.length) { buiten++; return; }
      lijst.push({ r, c, tekst });
    }));
    const breedte = Math.max(...blok.map(x => x.length));
    ui.anker = { r: s.r1, c: s.c1 };
    ui.actief = {
      r: Math.min(s.r1 + blok.length - 1, ui.datums.length - 1),
      c: Math.min(s.c1 + breedte - 1, ui.kolommen.length - 1),
    };
  }
  pasToe(lijst);
  tekenSelectie();
  if (buiten > 0) {
    meld('Niet alles geplakt',
      `${buiten} waarde${buiten === 1 ? '' : 'n'} viel${buiten === 1 ? '' : 'en'} buiten het raster ` +
      `(voorbij de laatste kolom of de laatste dag van ${ui.jaar}) en ${buiten === 1 ? 'is' : 'zijn'} niet geplakt.`);
  }
}

// ---- Keuzelijst (v3.37.0) -----------------------------------------------------------
// Drie standen naast typen: 'menu' (bij de cel), 'balk' (boven het raster) en
// 'blad' (onderblad zoals Overzicht); 'uit' = alleen typen. De handelingen
// (code invullen, leeg, kopieer, plak, blok vanaf hier) zijn voor alle standen
// dezelfde functies; alleen waar de knoppen staan verschilt.

function _isEnkel() { const s = _selectie(); return s.r1 === s.r2 && s.c1 === s.c2; }

// Alleen de kolommen P, Q, R en Dagopmerking gekozen? Daar staan geen functiecodes in.
function _alleenExtra() {
  const s = _selectie();
  for (let c = s.c1; c <= s.c2; c++) if (!ui.kolommen[c]?.extra) return false;
  return true;
}

function _dagLabel(datum) {
  const d = new Date(datum + 'T12:00:00');
  return `${DAGEN_NL[d.getDay() === 0 ? 6 : d.getDay() - 1]} ${datum.slice(8, 10)}-${datum.slice(5, 7)}`;
}

function codeKnoppenHtml(uit) {
  return gangbareFuncties().map(f => {
    const code = f.code || f.id;
    return `<button type="button" class="ind-code f-${esc(code)}" data-code="${esc(code)}" title="${esc(f.naam || code)}"${uit ? ' disabled' : ''}>${esc(code)}</button>`;
  }).join('');
}

// Na het kiezen van een cel (klik of tik): de keuzelijst van de stand openen.
function naKiezen() {
  const st = stand();
  if (st === 'menu') openMenu();
  else if (st === 'blad') { if (_isEnkel()) openBlad(); }
  else if (st === 'balk') tekenBalk();
}

function doeActie(actie, code) {
  if (code !== undefined && code !== null && code !== '') { vulMetCode(code); return; }
  if (actie === 'sluit') { ui.menuOpen = false; tekenMenu(); vangFocus(); return; }
  if (actie === 'typen') {
    ui.menuOpen = false; tekenMenu();
    startBewerken('wijzig', undefined, { aanraken: isAanraken(), alles: isAanraken() });
    return;
  }
  if (actie === 'leeg') { leegSelectie(); vangFocus(); return; }
  if (actie === 'kopieer') { kopieerSelectie(); ui.menuOpen = false; tekenMenu(); vangFocus(); return; }
  if (actie === 'plak') { ui.menuOpen = false; tekenMenu(); plakSelectie(); vangFocus(); return; }
  if (actie === 'blok') {
    if (ui.blokVan) { ui.blokVan = null; tekenBalk(); return; }
    blokVanafHier();
  }
}

function vulMetCode(code) {
  if (ui.bewerken) stopBewerken(true);
  const s = _selectie();
  const enkel = _isEnkel();
  const lijst = [];
  for (let r = s.r1; r <= s.r2; r++) {
    for (let c = s.c1; c <= s.c2; c++) {
      if (!ui.kolommen[c]?.extra) lijst.push({ r, c, tekst: code });
    }
  }
  if (!lijst.length) return;
  pasToe(lijst);
  if (enkel) {
    beweeg(1, 0);        // door naar de cel eronder: zo tik je een kolom vol
    tekenMenu();         // het menu verhuist mee
  } else {
    ui.menuOpen = false;
    tekenMenu();
    toonMelding(`${lijst.length} cellen: ${code}`);
  }
  vangFocus();
}

function leegSelectie() {
  const s = _selectie();
  const lijst = [];
  for (let r = s.r1; r <= s.r2; r++) for (let c = s.c1; c <= s.c2; c++) lijst.push({ r, c, tekst: '' });
  pasToe(lijst);
  if (!_isEnkel()) { ui.menuOpen = false; tekenMenu(); }
}

function kopieerSelectie() {
  const tekst = maakKlembord(_selectieTekst());
  ui.klembord = tekst;
  const s = _selectie();
  const n = (s.r2 - s.r1 + 1) * (s.c2 - s.c1 + 1);
  // Meteen (nog binnen de tik) naar het klembord van het toestel: iOS staat
  // het alleen dan toe. Lukt het niet, dan heeft de app het zelf onthouden.
  try { if (navigator.clipboard?.writeText) navigator.clipboard.writeText(tekst).catch(() => {}); } catch (e) { /* zie hierboven */ }
  toonMelding(`${n} cel${n === 1 ? '' : 'len'} gekopieerd`);
}

async function plakSelectie() {
  if (!magSchrijven()) { try { controleerVerbinding(); } catch (e) { /* venster staat al open */ } return; }
  let tekst = '';
  let toestelLuktNiet = false;
  try {
    if (navigator.clipboard?.readText) tekst = await navigator.clipboard.readText();
    else toestelLuktNiet = true;
  } catch (e) { toestelLuktNiet = true; }
  if (!tekst && toestelLuktNiet && ui.klembord) {
    tekst = ui.klembord;
    toonMelding('Het klembord van het toestel was niet te lezen; het laatst in de app gekopieerde is geplakt.');
  }
  if (!tekst) { toonMelding('Er is niets om te plakken.'); return; }
  plakTekst(tekst);
}

function blokVanafHier() {
  ui.blokVan = { ...ui.actief };
  ui.menuOpen = false;
  tekenMenu();
  tekenBalk();
  toonMelding(isAanraken() ? 'Tik nu de laatste cel van het blok.' : 'Klik nu de laatste cel van het blok.');
}

// ---- Stand 'menu': het menu bij de cel ----

function openMenu() {
  if (stand() !== 'menu' || ui.bewerken) return;
  ui.menuOpen = true;
  tekenMenu();
}

function tekenMenu() {
  const scroll = el('ind-scroll');
  let m = el('ind-menu');
  if (!scroll || !ui.menuOpen || stand() !== 'menu' || ui.bewerken || !ui.td.length) {
    if (m) m.remove();
    return;
  }
  if (!m || m.parentNode !== scroll) {
    if (m) m.remove();
    m = document.createElement('div');
    m.id = 'ind-menu';
    m.className = 'ind-menu';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-label', 'Keuzelijst');
    m.addEventListener('mousedown', (ev) => ev.preventDefault());
    m.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b || b.disabled) return;
      doeActie(b.dataset.actie, b.dataset.code);
    });
    scroll.appendChild(m);
  }
  const s = _selectie();
  const enkel = _isEnkel();
  const kol = ui.kolommen[ui.actief.c];
  const kop = enkel
    ? `${esc(kol.header)} · ${_dagLabel(ui.datums[ui.actief.r])}`
    : `Blok: ${s.r2 - s.r1 + 1} dag${s.r2 === s.r1 ? '' : 'en'} × ${s.c2 - s.c1 + 1} kolom${s.c2 === s.c1 ? '' : 'men'}`;
  const codes = _alleenExtra()
    ? `<div class="muted ind-menu-noot">In deze kolom typ je zelf.</div>`
    : `<div class="ind-menu-codes">${codeKnoppenHtml(false)}</div>`;
  m.innerHTML = `
    <div class="ind-menu-kop"><b>${kop}</b><button type="button" class="ind-menu-x" data-actie="sluit" aria-label="Menu sluiten">✕</button></div>
    ${codes}
    <div class="ind-menu-acties">
      ${enkel ? '<button type="button" class="btn" data-actie="typen">Typen</button>' : ''}
      <button type="button" class="btn" data-actie="leeg">Leeg</button>
      <button type="button" class="btn" data-actie="kopieer">Kopieer</button>
      <button type="button" class="btn" data-actie="plak">Plak</button>
    </div>
    ${enkel ? '<button type="button" class="btn ind-menu-blok" data-actie="blok">Blok kiezen vanaf hier</button>' : ''}
  `;
  plaatsMenu(m);
}

// Waar het menu komt: liefst NAAST de gekozen cel(len), zodat de kolom eronder
// zichtbaar en aanklikbaar blijft (daar gaat het menu na een code heen). Past
// dat niet (telefoon), dan eronder, of erboven als daar in beeld geen plaats
// is. Het menu staat in het schuifvak, dus het schuift met het raster mee.
function plaatsMenu(m) {
  const scroll = el('ind-scroll');
  const s = _selectie();
  const boven = ui.td[s.r1]?.[s.c1];
  const onder = ui.td[s.r2]?.[s.c2];
  const actief = ui.td[ui.actief.r]?.[ui.actief.c];
  if (!boven || !onder || !actief) return;
  const sr = scroll.getBoundingClientRect();
  const kop = scroll.querySelector('thead');
  const kopH = kop ? kop.getBoundingClientRect().height : 0;
  const vast = scroll.querySelector('tbody td.ind-vast2');
  const vastB = vast ? (vast.getBoundingClientRect().right - sr.left) : 0;
  const naarInhoud = (r) => ({
    top: r.top - sr.top + scroll.scrollTop, bottom: r.bottom - sr.top + scroll.scrollTop,
    left: r.left - sr.left + scroll.scrollLeft, right: r.right - sr.left + scroll.scrollLeft,
  });
  const b = naarInhoud(boven.getBoundingClientRect());
  const o = naarInhoud(onder.getBoundingClientRect());
  const a = naarInhoud(actief.getBoundingClientRect());
  const mh = m.offsetHeight, mw = m.offsetWidth;
  const zichtBoven = scroll.scrollTop + kopH, zichtOnder = scroll.scrollTop + scroll.clientHeight;
  const zichtLinks = scroll.scrollLeft + vastB, zichtRechts = scroll.scrollLeft + scroll.clientWidth;
  let top, links;
  if (o.right + 6 + mw <= zichtRechts) {               // rechts ernaast
    links = o.right + 6;
    top = Math.min(Math.max(b.top, zichtBoven + 4), zichtOnder - mh - 4);
  } else if (b.left - 6 - mw >= zichtLinks) {          // links ernaast
    links = b.left - 6 - mw;
    top = Math.min(Math.max(b.top, zichtBoven + 4), zichtOnder - mh - 4);
  } else {                                             // eronder of erboven
    links = a.left + (a.right - a.left) / 2 - mw / 2;
    links = Math.max(scroll.scrollLeft + 4, Math.min(links, zichtRechts - mw - 4));
    top = o.bottom + 4;
    if (top + mh > zichtOnder && b.top - 4 - mh >= zichtBoven) top = b.top - 4 - mh;
  }
  m.style.top = Math.max(0, top) + 'px';
  m.style.left = Math.max(0, links) + 'px';
  if (top + mh > zichtOnder) scroll.scrollTop = top + mh - scroll.clientHeight + 4;
}

// ---- Stand 'balk': knoppen boven het raster ----

function tekenBalk() {
  const vak = el('ind-codebalk');
  if (!vak) return;
  const zichtbaar = stand() === 'balk';
  if (!zichtbaar) {
    if (ui.balkZichtbaar) { vak.innerHTML = ''; ui.balkZichtbaar = false; pasHoogteAan(); }
    return;
  }
  vak.innerHTML = `
    <div class="ind-codebalk">
      <button type="button" class="btn ${ui.blokVan ? 'ind-aan' : ''}" data-actie="blok" aria-pressed="${ui.blokVan ? 'true' : 'false'}">Blok</button>
      <button type="button" class="btn" data-actie="kopieer">Kopieer</button>
      <button type="button" class="btn" data-actie="plak">Plak</button>
      <button type="button" class="btn" data-actie="leeg">Leeg</button>
      <span class="ind-scheid" aria-hidden="true"></span>
      ${codeKnoppenHtml(ui.kolommen.length ? _alleenExtra() : false)}
    </div>`;
  if (!ui.balkZichtbaar) { ui.balkZichtbaar = true; pasHoogteAan(); }
}

// ---- Stand 'blad': het onderblad zoals in Overzicht ----

function openBlad() {
  const kol = ui.kolommen[ui.actief.c];
  if (!kol || kol.extra) return false; // P, Q, R, Dagopmerking: zelf typen
  ui.anker = { ...ui.actief };
  tekenSelectie();
  ui.bladKeuze = tekstNaarCodes(zichtbareTekst(ui.concept, state.indelingMap, ui.datums[ui.actief.r], kol.id)).slice(0, 2);
  tekenBlad();
  openSheet();
  // Het blad bedekt de onderkant van het scherm: zet de gekozen rij bovenin.
  const scroll = el('ind-scroll');
  const td = ui.td[ui.actief.r]?.[ui.actief.c];
  if (scroll && td) {
    const sr = scroll.getBoundingClientRect();
    const kop = scroll.querySelector('thead');
    const kopH = kop ? kop.getBoundingClientRect().height : 0;
    scroll.scrollTop = Math.max(0, td.getBoundingClientRect().top - sr.top + scroll.scrollTop - kopH - 8);
  }
  return true;
}

function tekenBlad() {
  const kol = ui.kolommen[ui.actief.c];
  const keuze = ui.bladKeuze;
  document.getElementById('sheetTitle').textContent = `${kol.header} · ${_dagLabel(ui.datums[ui.actief.r])}`;
  document.getElementById('sheetSub').textContent = 'Tik 1 code (hele dag) of 2 codes (ochtend/middag)';
  const keuzeTekst = keuze.length === 0
    ? '<span class="muted" style="font-style: italic;">Geen code gekozen</span>'
    : keuze.length === 1
      ? `<b>Hele dag:</b> ${esc(keuze[0])} · ${esc(functieNaam(keuze[0]))}`
      : `<b>Ochtend:</b> ${esc(keuze[0])} · ${esc(functieNaam(keuze[0]))}<br><b>Middag:</b> ${esc(keuze[1])} · ${esc(functieNaam(keuze[1]))}`;
  const vol = keuze.length >= 2;
  const knoppen = gangbareFuncties().map(f => {
    const code = f.code || f.id;
    const i = keuze.indexOf(code);
    const uit = vol && i < 0;
    return `<button type="button" class="picker-option f-${esc(code)} ${i >= 0 ? 'selected' : ''}" ${uit ? 'disabled style="opacity:0.35;"' : ''}
      onclick="window.indBlad('code', '${esc(code)}')">${esc(code)}${i === 0 ? ' <sup style="font-size:9px">①</sup>' : i === 1 ? ' <sup style="font-size:9px">②</sup>' : ''}
      <div class="picker-label">${esc((f.naam || '').split('/')[0])}</div></button>`;
  }).join('');
  document.getElementById('sheetBody').innerHTML = `
    <div style="font-size: 13px; margin-bottom: 10px;">${keuzeTekst}</div>
    <div class="picker-grid">${knoppen}</div>
    <div style="display: flex; gap: 6px; margin-bottom: 12px;">
      <button type="button" class="btn" style="flex: 1;" onclick="window.indBlad('leeg')">Leeg</button>
      <button type="button" class="btn" style="flex: 1;" onclick="window.indBlad('kopieer')">Kopieer</button>
      <button type="button" class="btn" style="flex: 1;" onclick="window.indBlad('plak')">Plak</button>
    </div>
    <div style="display: flex; gap: 8px;">
      <button type="button" class="btn" style="flex: 1;" onclick="window.indBlad('sluit')">Sluiten</button>
      <button type="button" class="btn btn-primary" style="flex: 2;" onclick="window.indBlad('opslaan')">Opslaan, volgende ↓</button>
    </div>
  `;
}

window.indBlad = async function(actie, code) {
  const kol = ui.kolommen[ui.actief.c];
  if (!kol) return;
  if (actie === 'code') {
    const i = ui.bladKeuze.indexOf(code);
    if (i >= 0) ui.bladKeuze.splice(i, 1);
    else if (ui.bladKeuze.length < 2) ui.bladKeuze.push(code);
    tekenBlad();
    return;
  }
  if (actie === 'leeg') { ui.bladKeuze = []; tekenBlad(); return; }
  if (actie === 'kopieer') { kopieerSelectie(); return; }
  if (actie === 'plak') {
    await plakSelectie();
    ui.bladKeuze = tekstNaarCodes(zichtbareTekst(ui.concept, state.indelingMap, ui.datums[ui.actief.r], kol.id)).slice(0, 2);
    tekenBlad();
    return;
  }
  if (actie === 'sluit') { closeSheet(); vangFocus(); return; }
  if (actie === 'opslaan') {
    const { r, c } = ui.actief;
    if (!magSchrijven()) { try { controleerVerbinding(); } catch (e) { /* venster staat al open */ } return; }
    pasToe([{ r, c, tekst: ui.bladKeuze.join(',') }]);
    if (r >= ui.datums.length - 1) { closeSheet(); return; }
    zet(r + 1, c);
    openBlad(); // het blad blijft open, nu voor de cel eronder
  }
};

// ---- Knoppen ----------------------------------------------------------------------

window.indJaar = async function(delta) {
  if (ui.bewerken) stopBewerken(true);
  await slaConceptOp();
  ui.jaar = (ui.jaar || huidigKalenderJaar()) + delta;
  ui.gekozen = false;
  ui.actief = { r: 0, c: 0 }; ui.anker = { r: 0, c: 0 };
  renderIndView();
};

window.indOngedaan = function() {
  if (ui.bewerken) stopBewerken(true);
  maakOngedaan();
};

window.indConceptWeggooien = async function() {
  const n = Object.keys(ui.concept).length;
  if (!n) return;
  const ok = await bevestig('Concept weggooien',
    `Je gooit het hele concept van ${ui.jaar} weg: ${n} cel${n === 1 ? '' : 'len'}, ook wat andere beheerders erin zetten.\n\n` +
    'Het rooster zelf verandert niet.',
    'Weggooien', 'Annuleren');
  if (!ok) return;
  try {
    clearTimeout(ui.opslaanTimer);
    if (ui.opslaanBezig) await ui.opslaanBezig;
    ui.wachtrij = {};
    await deleteDoc(doc(db, CONCEPT_COLLECTIE, String(ui.jaar)));
    ui.ongedaan = [];
    await meld('Concept weggegooid', `Het concept van ${ui.jaar} is leeg. Het rooster is niet veranderd.`);
  } catch (e) {
    await meld('Weggooien mislukt', String(e.message || e));
  }
  planTekenen();
};

function _kolomNaam(kolomId) {
  const stoel = stoelVanCelOpm(kolomId);
  const k = ui.kolommen.find(x => x.id === (stoel || kolomId));
  const naam = k ? k.header : (stoel || kolomId);
  return stoel ? `opmerking ${naam}` : naam;
}
function _kortDatum(datum) { return `${datum.slice(8, 10)}-${datum.slice(5, 7)}`; }

window.indPubliceer = async function() {
  if (ui.bewerken) stopBewerken(true);
  if (!isBeheerder()) { await meld('Geen rechten', 'Alleen een beheerder kan publiceren.'); return; }
  if (schrijfactieBezig()) {
    await meld('Even wachten', 'Er loopt al een import, publicatie of terugdraaiing. Wacht tot die klaar is.');
    return;
  }
  if (!magSchrijven()) { try { controleerVerbinding(); } catch (e) { /* venster staat al open */ } return; }

  await slaConceptOp();
  const jaar = ui.jaar;
  const vandaag = vandaagIso();
  const grens = plusDagen(vandaag, NABIJ_DAGEN);
  const pub = bouwPublicatie(ui.concept, state.indelingMap, vandaag, grens);

  if (!pub.cellen.length) {
    // Alles in het concept staat al zo in het rooster. Opruimen en zeggen.
    await _ruimConceptOp(pub.opruimen);
    await meld('Niets te publiceren', 'Alles in het concept staat al zo in het rooster. Het concept is opgeruimd.');
    planTekenen();
    return;
  }

  const conflicten = valideerDagenTegenRegels(pub.dagen);
  const blokkades = conflicten.filter(c => c.ernst === 'blokkeren');
  const nCellen = pub.cellen.length;
  const delen = [
    `${nCellen} cel${nCellen === 1 ? '' : 'len'} op ${pub.dagen.length} dag${pub.dagen.length === 1 ? '' : 'en'} gaan het rooster van ${jaar} in. ` +
    'De rest van het rooster blijft zoals het is.',
  ];
  if (pub.nabij > 0) {
    delen.push(`⚠ ${pub.nabij} toewijzing${pub.nabij === 1 ? '' : 'en'} binnen ${NABIJ_DAGEN} dagen ` +
      `(${pub.nabijeDagen} dag${pub.nabijeDagen === 1 ? '' : 'en'}). Betrokken radiologen krijgen een melding.`);
  }
  // v3.44.0: dagopmerkingen. Radiologen zien een nieuwe of gewijzigde
  // opmerking (vanaf vandaag) als ongelezen, net als vanuit de kalender.
  const opmCellen = pub.cellen.filter(c => c.kolomId === OPM_KOLOM);
  const opmNieuw = opmCellen.filter(c => c.nieuw && c.datum >= vandaag).length;
  if (opmCellen.length) {
    delen.push(`${opmCellen.length} dagopmerking${opmCellen.length === 1 ? '' : 'en'} gewijzigd.` +
      (opmNieuw ? ` Radiologen zien er ${opmNieuw} als nieuw (ongelezen).` : ''));
  }
  // v3.45.0 (E): opmerkingen bij een cel, en wie daarvoor een melding krijgt.
  const celOpmCellen = pub.cellen.filter(c => isCelOpmKolom(c.kolomId));
  if (celOpmCellen.length) {
    const opmMeld = opmMeldingen(pub.dagen, state.indelingMap, vandaag, grens);
    const namen = opmMeld.stoelen.map(st => { const k = ui.kolommen.find(x => x.id === st); return k ? k.header : st; });
    const voorbeelden = celOpmCellen.slice(0, 3).map(c => `${_kolomNaam(c.kolomId).replace(/^opmerking /, '')} ${_kortDatum(c.datum)}`).join(', ');
    delen.push(`${celOpmCellen.length} opmerking${celOpmCellen.length === 1 ? '' : 'en'} bij een cel gewijzigd (${voorbeelden}${celOpmCellen.length > 3 ? ', …' : ''}). ` +
      (opmMeld.aantal
        ? `Binnen ${NABIJ_DAGEN} dagen; ${namen.join(', ')} ${namen.length === 1 ? 'krijgt' : 'krijgen'} een melding.`
        : `Niet binnen ${NABIJ_DAGEN} dagen, dus geen melding.`));
  }
  if (pub.intussen.length) {
    const voorbeelden = pub.intussen.slice(0, 8).map(c =>
      `• ${_kortDatum(c.datum)} ${_kolomNaam(c.kolomId)}: was "${c.was || 'leeg'}", nu in het rooster "${c.rooster || 'leeg'}", concept "${c.nieuw || 'leeg'}"`
    ).join('\n');
    delen.push(`⚠ ${pub.intussen.length} cel${pub.intussen.length === 1 ? ' is' : 'len zijn'} in het rooster gewijzigd nadat je ze in het concept zette. ` +
      `Publiceren zet de waarde uit het concept neer:\n${voorbeelden}${pub.intussen.length > 8 ? '\n• …' : ''}`);
  }
  if (blokkades.length) {
    delen.push(`⛔ ${blokkades.length} blokkerend regelconflict${blokkades.length === 1 ? '' : 'en'} op deze dagen ` +
      `(rood omrand in het raster). Publiceren negeert deze regels.`);
  }
  delen.push('Vóór het wegschrijven bewaart de app de huidige inhoud van deze dagen, zodat je dit met één knop kunt terugdraaien.');

  const ok = await bevestig('Publiceren', delen.join('\n\n'), 'Publiceren', 'Annuleren');
  if (!ok) return;

  ui.publiceertBezig = true;
  zetSchrijfactie(true);
  tekenStatus();
  try {
    const bestandsnaam = `Indelen ${jaar} (publicatie)`;
    const uitkomst = await schrijfDagenWeg(pub.dagen, { soort: 'publicatie', bestandsnaam, vandaag, grens });
    if (!uitkomst) return; // afgebroken; de melding is al getoond
    const { wijzigingenGeschreven, verwerkt, heropend, terugdraaiId } = uitkomst;

    const telling = tel(pub.dagen);
    await legVast({
      soort: 'publicatie',
      bestandsnaam,
      jaar: String(jaar),
      dagen: telling.dagen,
      gevulde_cellen: telling.gevuldeCellen,
      gevulde_dagen: telling.gevuldeDagen,
      per_kolom: telling.perKolom,
      dagen_per_jaar: telling.jaren,
      gewijzigde_cellen: nCellen,
      snapshot_id: terugdraaiId || null,
    });

    await _ruimConceptOp(pub.opruimen);
    ui.ongedaan = [];

    // Wat je zelf publiceert heb je gelezen — net als bij opslaan in de
    // kalender. Anders krijgt de indeler zijn eigen opmerkingen als "nieuw".
    if (opmCellen.length) {
      await markeerOpmerkingenGelezen(opmCellen.map(c => ({ datum: c.datum, tekst: c.nieuw })));
    }

    const bericht = [`${nCellen} cel${nCellen === 1 ? '' : 'len'} op ${pub.dagen.length} dag${pub.dagen.length === 1 ? '' : 'en'} gepubliceerd.`];
    if (wijzigingenGeschreven > 0) bericht.push(`${wijzigingenGeschreven} cel${wijzigingenGeschreven === 1 ? '' : 'len'} gemarkeerd als ongelezen voor betrokken radiologen.`);
    if (verwerkt > 0) bericht.push(`${verwerkt} wens${verwerkt === 1 ? '' : 'en'} automatisch verwerkt.`);
    if (heropend > 0) bericht.push(`${heropend} wens${heropend === 1 ? '' : 'en'} teruggezet naar 'open' (indeling klopt niet meer).`);
    await meld('Gepubliceerd', bericht.join('\n'));
  } catch (e) {
    console.error('indPubliceer', e);
    await meld('Publiceren mislukt', String(e.message || e));
  } finally {
    ui.publiceertBezig = false;
    zetSchrijfactie(false);
    vergeetLaatstePunt();
    planTekenen();
  }
};

// Haalt de gepubliceerde cellen uit het concept — alleen als ze intussen niet
// opnieuw zijn veranderd (een andere beheerder kan tegelijk doorwerken).
async function _ruimConceptOp(opruimen) {
  const cellen = {};
  Object.entries(opruimen).forEach(([k, nieuw]) => {
    const huidig = ui.concept[k];
    if (huidig && huidig.nieuw === nieuw && !(k in ui.wachtrij)) cellen[k] = deleteField();
  });
  if (!Object.keys(cellen).length) return;
  try {
    await setDoc(doc(db, CONCEPT_COLLECTIE, String(ui.jaar)), {
      cellen,
      bijgewerkt_door: state.profiel?.naam || state.profiel?.email || '',
      bijgewerkt_lokaal: new Date().toISOString(),
    }, { merge: true });
  } catch (e) {
    console.error('concept opruimen', e);
    await meld('Concept niet opgeruimd',
      'Het publiceren is gelukt, maar de gepubliceerde cellen staan nog in het concept. ' +
      'Ze zijn gelijk aan het rooster; bij de volgende keer publiceren worden ze opgeruimd.\n\n' +
      `Reden: ${e.message || e}`);
  }
}
