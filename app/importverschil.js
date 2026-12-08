// Verschillen tussen wat er geschreven gaat worden en wat er in het rooster
// staat — rekenwerk voor de import en het publiceren (v3.45.0).
//
// Geen afhankelijkheid op DOM of Firebase, zodat de unit-tests dit
// rechtstreeks kunnen controleren. Gebruikt door:
//   - import.js: het voorbeeld van de import (alle soorten verschillen, L),
//     het aantal meldingen voor opmerkingen (J), de waarschuwing voor een oud
//     bestand (K), en de meldingen zelf (schrijfDagenWeg);
//   - views/indelen.js: de zin bij Publiceren (E).

// ---- Opmerking bij een cel ---------------------------------------------------
// Een opmerking is tekst (meerdere regels mogen). Alleen regeleinde-soorten
// en spaties aan het begin of eind tellen niet als verschil.
export function normaliseerOpm(t) {
  return typeof t === 'string' ? t.replace(/\r\n?/g, '\n').trim() : '';
}

// Welke opmerkingen bij een cel veranderen als `nieuweDag` over `bestaandeDag`
// heen geschreven wordt? Alleen als de nieuwe dag het veld cel_opmerkingen
// heeft (een import heeft dat altijd; een publicatie alleen als er een
// opmerking in het concept stond). Geeft [{ radId, van, naar }] ('' = geen).
export function celOpmWijzigingen(nieuweDag, bestaandeDag) {
  if (!nieuweDag || !('cel_opmerkingen' in nieuweDag)) return [];
  const nieuw = nieuweDag.cel_opmerkingen || {};
  const oud = bestaandeDag?.cel_opmerkingen || {};
  const uit = [];
  new Set([...Object.keys(oud), ...Object.keys(nieuw)]).forEach(radId => {
    const van = normaliseerOpm(oud[radId]);
    const naar = normaliseerOpm(nieuw[radId]);
    if (van !== naar) uit.push({ radId, van, naar });
  });
  return uit.sort((a, b) => a.radId.localeCompare(b.radId));
}

// Opmerkingswijzigingen die een melding opleveren: dagen vanaf vandaag tot en
// met de grens (zelfde 30 dagen als bij codes). Geeft { aantal, stoelen }.
export function opmMeldingen(dagen, indelingMap, vandaag, grens) {
  let aantal = 0;
  const stoelen = new Set();
  (dagen || []).forEach(dag => {
    if (dag.datum < vandaag || dag.datum > grens) return;
    celOpmWijzigingen(dag, indelingMap[dag.datum]).forEach(w => {
      aantal++;
      stoelen.add(w.radId);
    });
  });
  return { aantal, stoelen: [...stoelen].sort() };
}

// ---- Alle verschillen voor het voorbeeld van de import (L) ---------------------
const _tekst = (v) => (v === null || v === undefined) ? '' : String(v).trim();
const _codes = (v) => Array.isArray(v) ? v.filter(Boolean) : (v ? [String(v)] : []);

export const SOORT_NAAM = {
  code: 'code',
  dienst: 'P (dienst)',
  bespreking: 'Q (bespreking)',
  interventie: 'R (interventie)',
  dagopmerking: 'dagopmerking',
  celopmerking: 'opmerking bij een cel',
};

// Geeft { perSoort: { code, dienst, bespreking, interventie, dagopmerking,
// celopmerking }, totaal, verschillen: [{ datum, soort, stoel, oud, nieuw }]
// (hoogstens `max`), cellen: Set van "datum|stoel" met een ander code }.
// oud/nieuw zijn tekst; bij codes "E,M" zoals in het raster.
export function alleVerschillen(dagen, indelingMap, max = 200) {
  const perSoort = { code: 0, dienst: 0, bespreking: 0, interventie: 0, dagopmerking: 0, celopmerking: 0 };
  const verschillen = [];
  const cellen = new Set();
  const voegToe = (v) => { perSoort[v.soort]++; if (verschillen.length < max) verschillen.push(v); };

  (dagen || []).forEach(dag => {
    const best = indelingMap[dag.datum] || {};
    // Codes: ook stoelen die alleen in het rooster staan (die worden leeg).
    const nieuweTwz = dag.toewijzingen || {};
    const oudeTwz = best.toewijzingen || {};
    new Set([...Object.keys(oudeTwz), ...Object.keys(nieuweTwz)]).forEach(radId => {
      const oud = _codes(oudeTwz[radId]).join(',');
      const nieuw = _codes(nieuweTwz[radId]).join(',');
      if (oud !== nieuw) {
        cellen.add(`${dag.datum}|${radId}`);
        voegToe({ datum: dag.datum, soort: 'code', stoel: radId, oud, nieuw });
      }
    });
    // P, Q, R en de dagopmerking: alleen als de nieuwe dag het veld heeft.
    if ('dienst' in dag) {
      const oud = _tekst(best.dienst?.dag), nieuw = _tekst(dag.dienst?.dag);
      if (oud !== nieuw) voegToe({ datum: dag.datum, soort: 'dienst', stoel: null, oud, nieuw });
    }
    if ('bespreking' in dag) {
      const oud = _tekst(best.bespreking), nieuw = _tekst(dag.bespreking);
      if (oud !== nieuw) voegToe({ datum: dag.datum, soort: 'bespreking', stoel: null, oud, nieuw });
    }
    if ('interventie' in dag) {
      const oud = _tekst(best.interventie), nieuw = _tekst(dag.interventie);
      if (oud !== nieuw) voegToe({ datum: dag.datum, soort: 'interventie', stoel: null, oud, nieuw });
    }
    if ('opmerking' in dag) {
      const oud = normaliseerOpm(best.opmerking), nieuw = normaliseerOpm(dag.opmerking);
      if (oud !== nieuw) voegToe({ datum: dag.datum, soort: 'dagopmerking', stoel: null, oud, nieuw });
    }
    celOpmWijzigingen(dag, best).forEach(w => {
      cellen.add(`${dag.datum}|${w.radId}`);
      voegToe({ datum: dag.datum, soort: 'celopmerking', stoel: w.radId, oud: w.van, nieuw: w.naar });
    });
  });
  const totaal = Object.values(perSoort).reduce((a, b) => a + b, 0);
  return { perSoort, totaal, verschillen, cellen };
}

// ---- Een oud bestand (K) ----------------------------------------------------------
// Het tijdstip van de export staat in het verborgen blad _RoosterApp, cel A3:
// "geëxporteerd 2026-12-01T10:12:00.000Z". Geeft de ISO-tijd of null.
export function leesExportTijd(a3) {
  const m = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)/.exec(String(a3 || ''));
  if (!m) return null;
  const t = Date.parse(m[1]);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

// Wat is er in de app gebeurd sinds het bestand gemaakt is?
//   exportTijd  — ISO-tijd uit het bestand, of null (bestand niet uit de app)
//   logboek     — regels uit export_log: { soort, bestandsnaam, wanneer_lokaal, naam, email }
//   wijzigingen — regels uit wijzigingen: { datum, radioloog_id, wanneerMs }
//   datums      — Set van de datums in deze import
//   cellen      — Set "datum|stoel" waar deze import iets anders zet
//   bestandsnaam — naam van het bestand dat nu geïmporteerd wordt
// Geeft { bekend, publicaties, importsAnders, terugdraaiingen, gewijzigdeCellen,
//         teruggezet: [sleutel], laatste: { soort, wanneer, naam } | null }.
// Een import van hetzelfde bestand telt niet mee: dat is de indeler die
// zijn eigen bestand nog eens inleest.
export function naExport({ exportTijd, logboek, wijzigingen, datums, cellen, bestandsnaam }) {
  const sinds = exportTijd ? Date.parse(exportTijd) : null;
  const naTijd = (iso) => sinds === null || (Date.parse(iso || '') > sinds);
  const roosterSoorten = new Set(['publicatie', 'import', 'terugdraaien']);
  const relevant = (logboek || [])
    .filter(r => roosterSoorten.has(r.soort))
    .filter(r => !(r.soort === 'import' && r.bestandsnaam === bestandsnaam))
    .sort((a, b) => String(b.wanneer_lokaal || '').localeCompare(String(a.wanneer_lokaal || '')));
  const laatsteRegel = relevant[0] || null;
  const laatste = laatsteRegel
    ? { soort: laatsteRegel.soort, wanneer: laatsteRegel.wanneer_lokaal || '', naam: laatsteRegel.naam || laatsteRegel.email || '' }
    : null;
  if (sinds === null) {
    return { bekend: false, publicaties: 0, importsAnders: 0, terugdraaiingen: 0, gewijzigdeCellen: 0, teruggezet: [], laatste };
  }
  const na = relevant.filter(r => naTijd(r.wanneer_lokaal));
  const celSet = new Set();
  (wijzigingen || []).forEach(w => {
    if (!(w.wanneerMs > sinds)) return;
    if (datums && !datums.has(w.datum)) return;
    celSet.add(`${w.datum}|${w.radioloog_id}`);
  });
  const teruggezet = [...celSet].filter(k => !cellen || cellen.has(k)).sort();
  return {
    bekend: true,
    publicaties: na.filter(r => r.soort === 'publicatie').length,
    importsAnders: na.filter(r => r.soort === 'import').length,
    terugdraaiingen: na.filter(r => r.soort === 'terugdraaien').length,
    gewijzigdeCellen: celSet.size,
    teruggezet,
    laatste,
  };
}
