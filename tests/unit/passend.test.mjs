// Unit-tests: Indelen past op een pc in de breedte (v3.46.0, app/passend.js).
// Draaien met: node --test tests/unit/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GEWICHT, GRENZEN, isPassendScherm, interventieGewicht, kolomGewichten, passendeMaten,
} from '../../app/passend.js';

// Het jaarblad van nu: Dag, Datum, 10 stoelen, P, Q, R, Dagopmerking, Aantal,
// 10 hulpkolommen (A B C D E M O S T W) — 27 kolommen, zoals op de foto van
// Sierk (10 dec 2026).
function soorten(stoelen = 10, hulp = 10) {
  return ['dag', 'datum', ...Array(stoelen).fill('rad'), 'extra', 'extra', 'interv', 'opm',
    'aantal', ...Array(hulp).fill('ind')];
}
const som = (a) => a.reduce((x, y) => x + y, 0);

// ---- Welk scherm --------------------------------------------------------------

test('pc en tablet: passend; telefoon staand en liggend: niet', () => {
  assert.equal(isPassendScherm(1536, 1536, 864), true);   // laptop
  assert.equal(isPassendScherm(1024, 1024, 768), true);   // iPad liggend
  assert.equal(isPassendScherm(768, 768, 1024), true);    // iPad staand
  assert.equal(isPassendScherm(390, 390, 844), false);    // iPhone staand
  assert.equal(isPassendScherm(844, 844, 390), false);    // iPhone liggend
  assert.equal(isPassendScherm(560, 1920, 1080), false);  // smal venster op een pc
  assert.equal(isPassendScherm(1536, undefined, undefined), false); // onbekend scherm: zoals het was
});

// ---- Kolom R --------------------------------------------------------------------

test('R: leeg of kort = even smal als P en Q', () => {
  assert.equal(interventieGewicht(0), GEWICHT.extra);
  assert.equal(interventieGewicht(undefined), GEWICHT.extra);
  assert.equal(interventieGewicht(20), GEWICHT.extra);
});

test('R: groeit mee met de langste tekst', () => {
  assert.equal(interventieGewicht(70.2), 71);
});

test('R: nooit breder dan Dagopmerking', () => {
  assert.equal(interventieGewicht(500), GEWICHT.opm);
  const g = kolomGewichten(soorten(), 5000);
  const s = soorten();
  assert.equal(g[s.indexOf('interv')], g[s.indexOf('opm')]);
});

test('onbekende soort telt als een stoel', () => {
  assert.deepEqual(kolomGewichten(['raar']), [GEWICHT.rad]);
});

// ---- Passend maken --------------------------------------------------------------

test('laptop van 1536 breed: het rooster vult precies de breedte, letters groter', () => {
  const m = passendeMaten(kolomGewichten(soorten()), 1504);
  assert.equal(m.past, true);
  assert.equal(m.smaller, false);
  assert.equal(m.tabelBreedte, 1504);
  assert.equal(m.letter, GRENZEN.maxLetter);
  assert.ok(m.schaal > 1.4 && m.schaal < 1.6, `schaal ${m.schaal}`);
});

test('de kolommen zijn samen nooit breder dan de tabel (geen schuifbalk door afronden)', () => {
  for (let ruimte = 700; ruimte <= 2400; ruimte += 37) {
    for (const stoelen of [8, 10, 13, 25, 40]) {
      const m = passendeMaten(kolomGewichten(soorten(stoelen), 90), ruimte);
      assert.ok(som(m.kolommen) <= m.tabelBreedte + 1e-9, `ruimte ${ruimte}, stoelen ${stoelen}`);
      if (m.past && !m.smaller) assert.equal(m.tabelBreedte, ruimte);
    }
  }
});

test('een kolom erbij: alles iets smaller, het rooster blijft passen', () => {
  const a = passendeMaten(kolomGewichten(soorten(10)), 1504);
  const b = passendeMaten(kolomGewichten(soorten(11)), 1504);
  assert.equal(b.past, true);
  assert.equal(b.tabelBreedte, 1504);
  assert.ok(b.schaal < a.schaal);
});

test('tot 4 stoelen erbij blijven de letters op 1536 breed even groot (R op zijn breedst)', () => {
  const m = passendeMaten(kolomGewichten(soorten(14), 9999), 1504);
  assert.equal(m.letter, GRENZEN.maxLetter);
});

test('letters nooit kleiner dan de ondergrens; daaronder schuiven', () => {
  const m = passendeMaten(kolomGewichten(soorten(60)), 1504);
  assert.equal(m.past, false);
  assert.equal(m.letter, GRENZEN.minLetter);
  assert.equal(m.schaal, GRENZEN.minSchaal);
  assert.ok(m.tabelBreedte > 1504);
});

test('grens op 1536 breed (R op zijn breedst): 28 stoelen erbij past, 29 niet', () => {
  assert.equal(passendeMaten(kolomGewichten(soorten(38), 9999), 1504).past, true);
  assert.equal(passendeMaten(kolomGewichten(soorten(39), 9999), 1504).past, false);
});

test('heel breed scherm: hooguit 1,6 keer, dan smaller dan het venster', () => {
  const g = kolomGewichten(soorten());
  const m = passendeMaten(g, 3800);
  assert.equal(m.smaller, true);
  assert.equal(m.schaal, GRENZEN.maxSchaal);
  assert.equal(m.tabelBreedte, Math.ceil(som(g) * GRENZEN.maxSchaal));
  assert.ok(m.tabelBreedte < 3800);
});

test('geen kolommen of geen ruimte: niets doen', () => {
  assert.equal(passendeMaten([], 1000), null);
  assert.equal(passendeMaten(kolomGewichten(soorten()), 0), null);
  assert.equal(passendeMaten(null, 1000), null);
});
