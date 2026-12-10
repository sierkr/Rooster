// v3.46.0 — Indelen past op een pc in de breedte van het venster.
// Wens Sierk (10 dec 2026): "te veel uitgerekt" en "voorkomen dat er
// horizontaal geschoven moet worden, ook als er in de toekomst nog een kolom
// bij komt". De kolommen verdelen samen de hele breedte; is er ruimte over,
// dan worden letters en vakjes iets groter, komt er een kolom bij, dan wordt
// alles een tikje smaller. Pas onder een ondergrens komt het schuiven terug.
// Kolom R (Interventie) is zo breed als zijn langste tekst, hooguit zo breed
// als Dagopmerking ("Geef meteen kolom R een maximale breedte", 10 dec 2026).
//
// Zuiver rekenwerk (geen DOM), met unit-tests in tests/unit/passend.test.mjs.

// Gewicht per soort kolom = de breedte in pixels bij gewone grootte.
export const GEWICHT = Object.freeze({
  dag: 34,      // ma, di, …
  datum: 90,    // 10-03-2027
  rad: 38,      // een stoel (radioloog of waarnemer)
  extra: 38,    // P en Q
  opm: 100,     // Dagopmerking
  aantal: 50,   // Aantal
  ind: 24,      // de hulpkolommen A, B, D, …
});

export const GRENZEN = Object.freeze({
  minSchaal: 0.7,   // daaronder: schuiven (anders wordt het onleesbaar)
  maxSchaal: 1.6,   // daarboven: het rooster staat in het midden
  minLetter: 0.8,   // letters 12 → niet kleiner dan 9,6
  maxLetter: 1.2,   // letters 12 → niet groter dan 14,4
  minScherm: 600,   // een telefoon (ook liggend) blijft zoals hij was
});

const begrens = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Een telefoon blijft zoals hij was, ook liggend: daarom telt ook de korte
// kant van het scherm, niet alleen de breedte van het venster.
export function isPassendScherm(vensterBreedte, schermBreedte, schermHoogte) {
  const kort = Math.min(Number(schermBreedte) || 0, Number(schermHoogte) || 0);
  return Number(vensterBreedte) > GRENZEN.minScherm && kort > GRENZEN.minScherm;
}

// Kolom R: zo breed als de langste tekst (in pixels bij gewone grootte, met
// wat ruimte erbij), minstens zo breed als P en Q, hooguit als Dagopmerking.
export function interventieGewicht(langstePx) {
  const w = Math.ceil(Number(langstePx) || 0);
  return begrens(w, GEWICHT.extra, GEWICHT.opm);
}

// soorten: per kolom 'dag' | 'datum' | 'rad' | 'extra' | 'interv' | 'opm' |
// 'aantal' | 'ind'. Onbekend telt als een stoel.
export function kolomGewichten(soorten, langsteInterventiePx = 0) {
  return (soorten || []).map(s => s === 'interv'
    ? interventieGewicht(langsteInterventiePx)
    : (GEWICHT[s] ?? GEWICHT.rad));
}

// gewichten: uit kolomGewichten; ruimte: de binnenbreedte van het schuifvak.
// Geeft:
//   schaal        hoeveel keer de gewone breedte (tussen min- en maxSchaal)
//   letter        hoeveel keer de gewone lettergrootte
//   kolommen      breedte per kolom in pixels (naar beneden afgerond, zodat
//                 de som nooit groter is dan de tabel)
//   tabelBreedte  de breedte van de tabel in pixels
//   past          true = geen horizontaal schuiven nodig
//   smaller       true = het rooster is smaller dan het venster (heel breed
//                 scherm); de rest van het tabblad wordt dan even smal
export function passendeMaten(gewichten, ruimte) {
  const totaal = (gewichten || []).reduce((a, b) => a + b, 0);
  const r = Math.floor(Number(ruimte) || 0);
  if (!(totaal > 0) || !(r > 0)) return null;
  const ruw = r / totaal;
  const schaal = begrens(ruw, GRENZEN.minSchaal, GRENZEN.maxSchaal);
  const letter = begrens(schaal, GRENZEN.minLetter, GRENZEN.maxLetter);
  const past = ruw >= GRENZEN.minSchaal;
  const smaller = ruw > GRENZEN.maxSchaal;
  const tabelBreedte = (past && !smaller) ? r : Math.ceil(totaal * schaal);
  const kolommen = gewichten.map(g => Math.floor(g * schaal * 100) / 100);
  return { schaal, letter, kolommen, tabelBreedte, past, smaller };
}
