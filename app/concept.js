// Het concept van het tabblad Indelen — rekenwerk (v3.36.0).
//
// Een concept is een lijst cellen die de indeler heeft veranderd maar nog niet
// heeft gepubliceerd. Het staat in de databank (indeling_concept/{jaar}),
// zodat hij morgen, of op een andere pc, verder kan. Radiologen zien het niet:
// alleen een beheerder mag het lezen (firestore.rules).
//
// Per cel bewaren we twee dingen:
//   nieuw — wat de indeler intypte ("B", "E,M", "" = leeg gemaakt)
//   was   — wat er in het rooster stond toen hij de cel voor het eerst
//           veranderde. Wijkt het rooster bij het publiceren daarvan af, dan
//           heeft iemand anders de cel intussen gewijzigd; dat melden we.
// Typt hij de oude waarde terug, dan verdwijnt de cel uit het concept.
//
// Bij het publiceren gaan ALLEEN de veranderde cellen naar het rooster. De
// rest van de dag blijft zoals hij in het rooster staat. Een publicatie kan
// dus nooit per ongeluk een heel jaar leegmaken (anders dan een import, die
// bewust "Excel = waarheid" is).
//
// Geen afhankelijkheid op DOM of Firebase, zodat de unit-tests dit
// rechtstreeks kunnen controleren.
import { state, DAGEN_NL } from './state.js';
import { isoWeekVan } from './helpers.js';

// De kolommen rechts van de radiologen, zoals in Excel (P, Q, R, S).
// De id's beginnen met '_' zodat ze nooit samenvallen met een stoel-id
// (stoel "P" bestaat namelijk ook).
// v3.44.0: S = de dagopmerking (dezelfde als in de kalender van Overzicht).
// De kop is het hele woord: de kolom is precies zo breed als "Dagopmerking"
// (wens Sierk); een langere opmerking loopt uit op puntjes.
export const OPM_KOLOM = '_opm';
export const EXTRA_KOLOMMEN = [
  { id: '_dienst', header: 'P', titel: 'Dienst' },
  { id: '_bespr',  header: 'Q', titel: 'Bespreking' },
  { id: '_interv', header: 'R', titel: 'Interventie' },
  { id: OPM_KOLOM, header: 'Dagopmerking', titel: 'Dagopmerking (kolom S in Excel) — dezelfde als in de kalender van Overzicht' },
];
const EXTRA_IDS = new Set(EXTRA_KOLOMMEN.map(k => k.id));
export function isExtraKolom(kolomId) { return EXTRA_IDS.has(kolomId); }

// v3.45.0: de opmerking bij een cel (cel_opmerkingen.<stoel>) kan ook in het
// concept. Dat is geen kolom in het raster maar een eigen sleutel per cel:
// "<datum>|_celopm:<stoel>". Zo gaat hij via hetzelfde concept, dezelfde
// Ongedaan-knop en hetzelfde Publiceren als een code.
export const CELOPM_VOORVOEGSEL = '_celopm:';
export function isCelOpmKolom(kolomId) { return String(kolomId || '').startsWith(CELOPM_VOORVOEGSEL); }
export function celOpmKolom(stoelId) { return CELOPM_VOORVOEGSEL + stoelId; }
export function stoelVanCelOpm(kolomId) { return isCelOpmKolom(kolomId) ? String(kolomId).slice(CELOPM_VOORVOEGSEL.length) : null; }

export function celSleutel(datum, kolomId) { return `${datum}|${kolomId}`; }
export function splitsSleutel(sleutel) {
  const i = String(sleutel).indexOf('|');
  return { datum: sleutel.slice(0, i), kolomId: sleutel.slice(i + 1) };
}

// ---- Tekst ↔ codes ------------------------------------------------------------
// In het raster staat een cel als tekst, net als in Excel: "B", of "E,M" voor
// ochtend/middag. Bij het intypen mag ook "E/M", "E;M" of "E M"; dat wordt
// "E,M". Hoofdletters blijven zoals getypt (er bestaan kleine codes als "bo").
export function codesNaarTekst(codes) {
  if (Array.isArray(codes)) return codes.filter(Boolean).join(',');
  return codes ? String(codes) : '';
}

export function tekstNaarCodes(tekst) {
  return String(tekst || '').split(/[,/;\s]+/).map(x => x.trim()).filter(Boolean);
}

// Een dagopmerking staat in de cel op één regel: regeleindes worden een spatie.
// (Een invoervakje kan geen regeleindes bevatten; in de kalender wel.)
export function normaliseer(tekst, kolomId) {
  if (kolomId === OPM_KOLOM) return String(tekst || '').replace(/\s*[\r\n]+\s*/g, ' ').trim();
  // Een opmerking bij een cel mag meerdere regels hebben (zoals een notitie in Excel).
  if (isCelOpmKolom(kolomId)) return String(tekst || '').replace(/\r\n?/g, '\n').trim();
  if (isExtraKolom(kolomId)) return String(tekst || '').trim();
  return tekstNaarCodes(tekst).join(',');
}

// Wat er nu in het rooster staat (als tekst).
export function liveTekst(dag, kolomId) {
  if (!dag) return '';
  if (kolomId === '_dienst') return dag.dienst?.dag ? String(dag.dienst.dag) : '';
  if (kolomId === '_bespr')  return dag.bespreking ? String(dag.bespreking) : '';
  if (kolomId === '_interv') return dag.interventie ? String(dag.interventie) : '';
  if (kolomId === OPM_KOLOM) return typeof dag.opmerking === 'string' ? dag.opmerking : '';
  if (isCelOpmKolom(kolomId)) {
    const t = dag.cel_opmerkingen?.[stoelVanCelOpm(kolomId)];
    return typeof t === 'string' ? t : '';
  }
  return codesNaarTekst(dag.toewijzingen?.[kolomId]);
}

// Wat het raster toont: het concept als de cel erin staat, anders het rooster.
export function zichtbareTekst(concept, indelingMap, datum, kolomId) {
  const c = concept[celSleutel(datum, kolomId)];
  if (c) return c.nieuw;
  return liveTekst(indelingMap[datum], kolomId);
}

// Eén invoer verwerken. Geeft { sleutel, voor, na } terug; `na` = null
// betekent: de cel gaat uit het concept (hij is weer gelijk aan het rooster).
// `voor` is de vorige concept-regel (of null) — nodig voor ongedaan maken.
export function conceptNaInvoer(concept, indelingMap, datum, kolomId, invoer) {
  const sleutel = celSleutel(datum, kolomId);
  const tekst = normaliseer(invoer, kolomId);
  const voor = concept[sleutel] || null;
  const was = voor ? voor.was : liveTekst(indelingMap[datum], kolomId);
  // Gelijk aan het rooster (ook als alleen de regeleindes van een
  // dagopmerking verschillen) → de cel gaat uit het concept.
  const na = (tekst === was || tekst === normaliseer(was, kolomId)) ? null : { nieuw: tekst, was };
  return { sleutel, voor, na };
}

// ---- Rooster met het concept erover heen ---------------------------------------
// Bouwt de dag zoals hij na publiceren zou zijn, in het formaat van de import
// (zodat dezelfde schrijfweg hem kan wegschrijven). Velden die het concept niet
// raakt — cel-opmerkingen, vakantieplanning, avond- en nachtdienst — komen er
// niet in en blijven dus staan zoals ze in het rooster staan. De dagopmerking
// (v3.44.0) komt er alleen in als hij in het concept staat; anders blijft hij
// ook staan zoals hij is.
export function dagMetConcept(datum, liveDag, conceptCellen) {
  const toewijzingen = {};
  Object.entries(liveDag?.toewijzingen || {}).forEach(([k, v]) => {
    const codes = Array.isArray(v) ? v.filter(Boolean) : (v ? [String(v)] : []);
    if (codes.length) toewijzingen[k] = codes;
  });
  let dienst      = liveTekst(liveDag, '_dienst');
  let bespreking  = liveTekst(liveDag, '_bespr');
  let interventie = liveTekst(liveDag, '_interv');
  let opmerking; // undefined = niet in het concept → niet aanraken
  let celOpm;    // idem (v3.45.0): alleen als er een opmerking bij een cel in het concept staat

  (conceptCellen || []).forEach(({ kolomId, nieuw }) => {
    if (kolomId === '_dienst')      dienst = nieuw;
    else if (kolomId === '_bespr')  bespreking = nieuw;
    else if (kolomId === '_interv') interventie = nieuw;
    else if (kolomId === OPM_KOLOM) opmerking = nieuw;
    else if (isCelOpmKolom(kolomId)) {
      if (!celOpm) {
        celOpm = {};
        Object.entries(liveDag?.cel_opmerkingen || {}).forEach(([k, v]) => { if (v) celOpm[k] = v; });
      }
      const stoel = stoelVanCelOpm(kolomId);
      if (nieuw) celOpm[stoel] = nieuw; else delete celOpm[stoel];
    }
    else {
      const codes = tekstNaarCodes(nieuw);
      if (codes.length) toewijzingen[kolomId] = codes;
      else delete toewijzingen[kolomId];
    }
  });

  const d = new Date(datum + 'T12:00:00');
  const uit = {
    datum,
    weeknr: isoWeekVan(datum),
    dag: DAGEN_NL[d.getDay() === 0 ? 6 : d.getDay() - 1],
    toewijzingen,
    dienst: dienst ? { dag: dienst } : {},
    bespreking: bespreking || null,
    interventie: interventie || null,
  };
  if (opmerking !== undefined) uit.opmerking = opmerking || null;
  // De hele map: het rooster van dit moment met de wijzigingen uit het concept
  // erin. Opmerkingen bij andere cellen blijven dus zoals ze nu zijn.
  if (celOpm !== undefined) uit.cel_opmerkingen = celOpm;
  return uit;
}

// Groepeert het concept per datum: { datum: [{ sleutel, kolomId, nieuw, was }] }
export function conceptPerDatum(concept) {
  const per = {};
  Object.entries(concept || {}).forEach(([sleutel, c]) => {
    if (!c) return;
    const { datum, kolomId } = splitsSleutel(sleutel);
    (per[datum] = per[datum] || []).push({ sleutel, kolomId, nieuw: c.nieuw, was: c.was });
  });
  return per;
}

// Kopie van de indelingMap met het concept erover heen — voor de regelcontrole
// in het raster (die leest state.indelingMap).
export function indelingMetConcept(concept, indelingMap) {
  const map = { ...indelingMap };
  Object.entries(conceptPerDatum(concept)).forEach(([datum, cellen]) => {
    const live = indelingMap[datum];
    map[datum] = { ...(live || {}), ...dagMetConcept(datum, live, cellen) };
  });
  return map;
}

// Voert fn uit terwijl state.indelingMap tijdelijk `map` is. De regelcontrole
// (validatie.js) leest de state; zo controleert hij het rooster mét concept,
// zonder een tweede kopie van de regels. fn moet synchroon zijn.
export function metIndelingMap(map, fn) {
  const oud = state.indelingMap;
  state.indelingMap = map;
  try { return fn(); } finally { state.indelingMap = oud; }
}

// ---- Publiceren ---------------------------------------------------------------
// Zet het concept om in wat er gepubliceerd wordt.
// `vandaag` en `grens` begrenzen "binnen 30 dagen" (dan krijgt de radioloog een
// melding). Geeft:
//   dagen        — de dagen in import-formaat (alleen dagen met een echte wijziging)
//   cellen       — elke cel die echt verandert: { datum, kolomId, rooster, nieuw, was }
//   intussen     — de cellen uit `cellen` waarvan het rooster sinds het
//                  concept is veranderd (rooster ≠ was)
//   nabij        — aantal radioloogcellen binnen [vandaag, grens]
//   nabijeDagen  — aantal dagen daarvan
//   opruimen     — alle concept-sleutels die na het publiceren weg mogen,
//                  met de waarde die gepubliceerd is ({ sleutel: nieuw })
export function bouwPublicatie(concept, indelingMap, vandaag, grens) {
  const per = conceptPerDatum(concept);
  const dagen = [];
  const cellen = [];
  const intussen = [];
  const opruimen = {};
  let nabij = 0;
  const nabijeDagen = new Set();

  Object.keys(per).sort().forEach(datum => {
    const live = indelingMap[datum];
    const echt = [];
    per[datum].forEach(c => {
      opruimen[c.sleutel] = c.nieuw;
      const rooster = liveTekst(live, c.kolomId);
      // Staat er al zo — niets te doen. (Een dagopmerking die alleen in zijn
      // regeleindes verschilt, laten we ook staan: niet onnodig plat slaan.)
      if (rooster === c.nieuw || normaliseer(rooster, c.kolomId) === c.nieuw) return;
      const cel = { datum, kolomId: c.kolomId, rooster, nieuw: c.nieuw, was: c.was };
      echt.push(c);
      cellen.push(cel);
      if (rooster !== c.was) intussen.push(cel);
      if (!isExtraKolom(c.kolomId) && !isCelOpmKolom(c.kolomId) && datum >= vandaag && datum <= grens) {
        nabij++;
        nabijeDagen.add(datum);
      }
    });
    if (echt.length) dagen.push(dagMetConcept(datum, live, per[datum]));
  });

  return { dagen, cellen, intussen, nabij, nabijeDagen: nabijeDagen.size, opruimen };
}

// ---- Plakken --------------------------------------------------------------------
// Tekst van het klembord (uit Excel of uit het raster zelf) → rijen × kolommen.
// Excel zet tabs tussen de cellen en een regeleinde na elke rij (ook na de
// laatste). Een cel met een regeleinde, tab of aanhalingsteken erin zet Excel
// tussen aanhalingstekens (en "" voor een aanhalingsteken in de cel).
// v3.44.0: zo'n cel wordt nu als één cel gelezen. Tot 3.43.0 werd eerst op
// regeleindes gesplitst, zodat een opmerking van twee regels uit Excel de rest
// van het geplakte blok een rij opschoof.
export function leesKlembord(tekst) {
  const s = String(tekst || '').replace(/\r\n?/g, '\n');
  const rijen = [];
  let rij = [];
  let cel = '';
  let i = 0;
  let celBegin = true;
  while (i < s.length) {
    const ch = s[i];
    if (celBegin && ch === '"') {
      // Cel tussen aanhalingstekens: lezen tot het afsluitende teken.
      let j = i + 1;
      let inhoud = '';
      let dicht = false;
      while (j < s.length) {
        if (s[j] === '"') {
          if (s[j + 1] === '"') { inhoud += '"'; j += 2; continue; }
          dicht = true; j++; break;
        }
        inhoud += s[j]; j++;
      }
      if (dicht && (j >= s.length || s[j] === '\t' || s[j] === '\n')) {
        cel = inhoud; i = j; celBegin = false; continue;
      }
      // Geen nette cel tussen aanhalingstekens: gewoon als tekst lezen.
    }
    celBegin = false;
    if (ch === '\t') { rij.push(cel); cel = ''; celBegin = true; i++; continue; }
    if (ch === '\n') { rij.push(cel); rijen.push(rij); rij = []; cel = ''; celBegin = true; i++; continue; }
    cel += ch; i++;
  }
  if (!celBegin || cel !== '' || rij.length) { rij.push(cel); rijen.push(rij); }
  if (!rijen.length) rijen.push(['']);
  return rijen.map(r => r.map(c => c.trim()));
}

// Een cel met een tab, regeleinde of aanhalingsteken gaat tussen
// aanhalingstekens, zoals Excel het doet — dan leest Excel (en leesKlembord)
// hem terug als één cel.
export function maakKlembord(rijen) {
  const cel = (c) => {
    const t = String(c ?? '');
    return /[\t\n\r"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return rijen.map(r => r.map(cel).join('\t')).join('\n');
}
