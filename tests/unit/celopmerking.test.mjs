// Unit-tests v3.45.0: de opmerking bij een cel in het concept van Indelen,
// en het rekenwerk voor import en publiceren (importverschil.js):
// meldingen voor opmerkingen (F, J), alle verschillen (L) en het oude
// bestand (K).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../app/state.js';
import {
  normaliseer, liveTekst, zichtbareTekst, conceptNaInvoer, dagMetConcept,
  bouwPublicatie, celSleutel, splitsSleutel,
  isCelOpmKolom, celOpmKolom, stoelVanCelOpm, isExtraKolom,
} from '../../app/concept.js';
import {
  normaliseerOpm, celOpmWijzigingen, opmMeldingen, alleVerschillen,
  leesExportTijd, naExport,
} from '../../app/importverschil.js';

beforeEach(() => {
  state.radiologen = [];
  state.functies = [];
  state.validatieRegels = [];
  state.indelingMap = {};
});

const dag = (datum, velden = {}) => ({
  datum, toewijzingen: {}, dienst: {}, bespreking: null, interventie: null,
  opmerking: null, cel_opmerkingen: {}, ...velden,
});

// ---- Concept -------------------------------------------------------------------

test('sleutel voor een opmerking bij een cel', () => {
  const k = celOpmKolom('J');
  assert.equal(k, '_celopm:J');
  assert.equal(isCelOpmKolom(k), true);
  assert.equal(isCelOpmKolom('J'), false);
  assert.equal(isExtraKolom(k), false);
  assert.equal(stoelVanCelOpm(k), 'J');
  assert.equal(stoelVanCelOpm('J'), null);
  // Een stoel-id met een streepje of cijfers blijft heel.
  assert.deepEqual(splitsSleutel(celSleutel('2026-12-21', celOpmKolom('VSmtr05qqh'))),
    { datum: '2026-12-21', kolomId: '_celopm:VSmtr05qqh' });
});

test('normaliseer houdt regeleindes van een opmerking, maar haalt randspaties weg', () => {
  const k = celOpmKolom('J');
  assert.equal(normaliseer('  Fransen:\r\nclinix  ', k), 'Fransen:\nclinix');
  assert.equal(normaliseer('', k), '');
});

test('liveTekst en zichtbareTekst lezen cel_opmerkingen', () => {
  const map = { '2026-12-21': dag('2026-12-21', { cel_opmerkingen: { J: 'Fransen:\nclinix' } }) };
  const k = celOpmKolom('J');
  assert.equal(liveTekst(map['2026-12-21'], k), 'Fransen:\nclinix');
  assert.equal(liveTekst(map['2026-12-21'], celOpmKolom('L')), '');
  const concept = { [celSleutel('2026-12-21', k)]: { nieuw: 'clinix', was: 'Fransen:\nclinix' } };
  assert.equal(zichtbareTekst(concept, map, '2026-12-21', k), 'clinix');
});

test('conceptNaInvoer: wijzigen, terugzetten en leegmaken', () => {
  const map = { '2026-12-21': dag('2026-12-21', { cel_opmerkingen: { J: 'Fransen:\nclinix' } }) };
  const k = celOpmKolom('J');
  const a = conceptNaInvoer({}, map, '2026-12-21', k, 'clinix');
  assert.deepEqual(a.na, { nieuw: 'clinix', was: 'Fransen:\nclinix' });
  // Dezelfde tekst (ook met \r\n) → niet in het concept.
  const b = conceptNaInvoer({}, map, '2026-12-21', k, 'Fransen:\r\nclinix ');
  assert.equal(b.na, null);
  const c = conceptNaInvoer({}, map, '2026-12-21', k, '');
  assert.deepEqual(c.na, { nieuw: '', was: 'Fransen:\nclinix' });
});

test('dagMetConcept zet cel_opmerkingen alleen als er een opmerking in het concept staat', () => {
  const live = dag('2026-12-21', { toewijzingen: { J: ['O'] }, cel_opmerkingen: { J: 'Fransen:\nclinix', S: 'blijft' } });
  const zonder = dagMetConcept('2026-12-21', live, [{ kolomId: 'J', nieuw: 'B' }]);
  assert.ok(!('cel_opmerkingen' in zonder));
  const met = dagMetConcept('2026-12-21', live, [{ kolomId: celOpmKolom('J'), nieuw: 'clinix' }]);
  assert.deepEqual(met.cel_opmerkingen, { J: 'clinix', S: 'blijft' });
  assert.deepEqual(met.toewijzingen, { J: ['O'] }); // de code blijft
  const weg = dagMetConcept('2026-12-21', live, [{ kolomId: celOpmKolom('J'), nieuw: '' }]);
  assert.deepEqual(weg.cel_opmerkingen, { S: 'blijft' });
  const nieuw = dagMetConcept('2026-12-21', live, [{ kolomId: celOpmKolom('L'), nieuw: 'nieuw' }]);
  assert.deepEqual(nieuw.cel_opmerkingen, { J: 'Fransen:\nclinix', S: 'blijft', L: 'nieuw' });
});

test('bouwPublicatie: een opmerking telt niet als toewijzing binnen 30 dagen', () => {
  const map = { '2026-12-21': dag('2026-12-21', { cel_opmerkingen: { J: 'oud' } }) };
  const concept = { [celSleutel('2026-12-21', celOpmKolom('J'))]: { nieuw: 'nieuw', was: 'oud' } };
  const pub = bouwPublicatie(concept, map, '2026-12-08', '2027-01-07');
  assert.equal(pub.cellen.length, 1);
  assert.equal(pub.nabij, 0);
  assert.deepEqual(pub.dagen[0].cel_opmerkingen, { J: 'nieuw' });
  // Al zo in het rooster → niets te publiceren.
  const gelijk = bouwPublicatie({ [celSleutel('2026-12-21', celOpmKolom('J'))]: { nieuw: 'oud', was: 'x' } }, map, '2026-12-08', '2027-01-07');
  assert.equal(gelijk.cellen.length, 0);
});

// ---- Meldingen voor opmerkingen (F, J) --------------------------------------------

test('celOpmWijzigingen: alleen als de nieuwe dag cel_opmerkingen heeft', () => {
  const oud = dag('2026-12-21', { cel_opmerkingen: { J: 'Fransen:\nclinix' } });
  assert.deepEqual(celOpmWijzigingen({ datum: '2026-12-21', toewijzingen: {} }, oud), []);
  assert.deepEqual(celOpmWijzigingen({ cel_opmerkingen: { J: 'Fransen:\r\nclinix ' } }, oud), []);
  assert.deepEqual(celOpmWijzigingen({ cel_opmerkingen: { J: 'clinix', L: 'nieuw' } }, oud), [
    { radId: 'J', van: 'Fransen:\nclinix', naar: 'clinix' },
    { radId: 'L', van: '', naar: 'nieuw' },
  ]);
  assert.deepEqual(celOpmWijzigingen({ cel_opmerkingen: {} }, oud), [
    { radId: 'J', van: 'Fransen:\nclinix', naar: '' },
  ]);
  assert.deepEqual(celOpmWijzigingen({ cel_opmerkingen: { J: 'x' } }, undefined), [
    { radId: 'J', van: '', naar: 'x' },
  ]);
});

test('opmMeldingen telt alleen vandaag tot en met de grens', () => {
  const map = {
    '2026-12-07': dag('2026-12-07', { cel_opmerkingen: { J: 'a' } }),
    '2026-12-21': dag('2026-12-21', { cel_opmerkingen: { J: 'a' } }),
    '2027-02-01': dag('2027-02-01', { cel_opmerkingen: { J: 'a' } }),
  };
  const dagen = [
    { datum: '2026-12-07', cel_opmerkingen: { J: 'b' } },   // verleden
    { datum: '2026-12-21', cel_opmerkingen: { J: 'b', S: 'c' } },
    { datum: '2027-02-01', cel_opmerkingen: {} },           // na de grens
  ];
  assert.deepEqual(opmMeldingen(dagen, map, '2026-12-08', '2027-01-07'), { aantal: 2, stoelen: ['J', 'S'] });
  assert.equal(normaliseerOpm(null), '');
});

// ---- Alle verschillen (L) ----------------------------------------------------------

test('alleVerschillen telt codes, P, Q, R, dagopmerking en opmerkingen apart', () => {
  const map = {
    '2026-12-21': dag('2026-12-21', {
      toewijzingen: { J: ['O'], L: ['E'] }, dienst: { dag: 'L' }, bespreking: 'Q1',
      interventie: null, opmerking: 'oud', cel_opmerkingen: { J: 'Fransen:\nclinix' },
    }),
  };
  const dagen = [{
    datum: '2026-12-21', toewijzingen: { J: ['B'], L: ['E'] }, dienst: { dag: 'K' },
    bespreking: 'Q1', interventie: 'R1', opmerking: 'nieuw', cel_opmerkingen: { J: 'clinix' },
  }];
  const v = alleVerschillen(dagen, map);
  assert.deepEqual(v.perSoort, { code: 1, dienst: 1, bespreking: 0, interventie: 1, dagopmerking: 1, celopmerking: 1 });
  assert.equal(v.totaal, 5);
  assert.ok(v.cellen.has('2026-12-21|J'));
  assert.ok(!v.cellen.has('2026-12-21|L'));
  const code = v.verschillen.find(x => x.soort === 'code');
  assert.deepEqual(code, { datum: '2026-12-21', soort: 'code', stoel: 'J', oud: 'O', nieuw: 'B' });
  const opm = v.verschillen.find(x => x.soort === 'celopmerking');
  assert.deepEqual(opm, { datum: '2026-12-21', soort: 'celopmerking', stoel: 'J', oud: 'Fransen:\nclinix', nieuw: 'clinix' });
});

test('alleVerschillen: een stoel die alleen in het rooster staat wordt leeg', () => {
  const map = { '2026-12-21': dag('2026-12-21', { toewijzingen: { J: ['O'] } }) };
  const v = alleVerschillen([{ datum: '2026-12-21', toewijzingen: {} }], map);
  assert.equal(v.perSoort.code, 1);
  assert.equal(v.verschillen[0].nieuw, '');
  // Velden die de nieuwe dag niet heeft, tellen niet (een publicatie zonder P).
  assert.equal(v.perSoort.dienst, 0);
});

test('alleVerschillen houdt de lijst kort maar telt alles', () => {
  const map = {};
  const dagen = [];
  for (let i = 1; i <= 9; i++) dagen.push({ datum: `2026-12-0${i}`, toewijzingen: { J: ['B'] } });
  const v = alleVerschillen(dagen, map, 3);
  assert.equal(v.totaal, 9);
  assert.equal(v.verschillen.length, 3);
});

// ---- Oud bestand (K) -----------------------------------------------------------------

test('leesExportTijd leest A3 van het watermerk', () => {
  assert.equal(leesExportTijd('geëxporteerd 2026-12-01T10:12:00.000Z'), '2026-12-01T10:12:00.000Z');
  assert.equal(leesExportTijd('geëxporteerd 2026-12-01T10:12:00Z'), '2026-12-01T10:12:00.000Z');
  assert.equal(leesExportTijd('versie 3.44.0'), null);
  assert.equal(leesExportTijd(''), null);
  assert.equal(leesExportTijd(undefined), null);
});

test('naExport: niets gebeurd sinds de export', () => {
  const n = naExport({
    exportTijd: '2026-12-01T10:00:00.000Z',
    logboek: [{ soort: 'publicatie', wanneer_lokaal: '2026-11-30T09:00:00.000Z', naam: 'gerwin' }],
    wijzigingen: [{ datum: '2026-12-21', radioloog_id: 'J', wanneerMs: Date.parse('2026-11-30T09:00:00Z') }],
    datums: new Set(['2026-12-21']), cellen: new Set(['2026-12-21|J']), bestandsnaam: 'a.xlsx',
  });
  assert.equal(n.bekend, true);
  assert.equal(n.publicaties, 0);
  assert.equal(n.gewijzigdeCellen, 0);
  assert.deepEqual(n.teruggezet, []);
});

test('naExport: publicaties, andere imports en gewijzigde cellen ná de export', () => {
  const na = (u) => Date.parse(`2026-12-0${u}T12:00:00Z`);
  const n = naExport({
    exportTijd: '2026-12-01T10:00:00.000Z',
    logboek: [
      { soort: 'publicatie', wanneer_lokaal: '2026-12-02T09:00:00.000Z', naam: 'gerwin' },
      { soort: 'publicatie', wanneer_lokaal: '2026-12-03T09:00:00.000Z', naam: 'sierk' },
      { soort: 'import', bestandsnaam: 'a.xlsx', wanneer_lokaal: '2026-12-04T09:00:00.000Z' }, // zelfde bestand: telt niet
      { soort: 'import', bestandsnaam: 'b.xlsx', wanneer_lokaal: '2026-12-04T10:00:00.000Z' },
      { soort: 'export', wanneer_lokaal: '2026-12-05T10:00:00.000Z' },                       // geen roosterwijziging
    ],
    wijzigingen: [
      { datum: '2026-12-21', radioloog_id: 'J', wanneerMs: na(2) },
      { datum: '2026-12-21', radioloog_id: 'J', wanneerMs: na(3) },   // zelfde cel: één keer
      { datum: '2026-12-22', radioloog_id: 'S', wanneerMs: na(3) },   // gewijzigd, maar bestand zegt hetzelfde
      { datum: '2027-03-01', radioloog_id: 'S', wanneerMs: na(3) },   // niet in deze import
    ],
    datums: new Set(['2026-12-21', '2026-12-22']),
    cellen: new Set(['2026-12-21|J']),
    bestandsnaam: 'a.xlsx',
  });
  assert.equal(n.publicaties, 2);
  assert.equal(n.importsAnders, 1);
  assert.equal(n.gewijzigdeCellen, 2);
  assert.deepEqual(n.teruggezet, ['2026-12-21|J']);
  assert.equal(n.laatste.soort, 'import');
});

test('naExport: bestand niet uit de app → onbekend, met de laatste activiteit', () => {
  const n = naExport({
    exportTijd: null,
    logboek: [{ soort: 'publicatie', wanneer_lokaal: '2026-12-03T09:00:00.000Z', naam: 'gerwin' }],
    wijzigingen: [], datums: new Set(), cellen: new Set(), bestandsnaam: 'x.xlsm',
  });
  assert.equal(n.bekend, false);
  assert.deepEqual(n.laatste, { soort: 'publicatie', wanneer: '2026-12-03T09:00:00.000Z', naam: 'gerwin' });
});
