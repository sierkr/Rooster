// Overzicht-view (voorheen "Beheer"): hoofdraster met cellen per (datum × radioloog).
// Klik op cel = wijzigen (beheerders), opmerking lezen (lezers).
import { doc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db } from '../firebase-init.js';
import { state, DAGEN_NL } from '../state.js';
import {
  vasteRads, actieveInvallers, vasteRadsOpDatum, actieveInvallersOpDatum,
  radiologenMap, functiesMap, vandaagIso, bezetterLabelOpDatum,
  isoWeekVan, datumsVanWeek, weekRange, formatDatum, fclass, functieNaam,
  toewijzingVoor, hoofdLetterCode, magWijzigen, magOpmerkingen, magBeheerLezen,
  magAlleWensenZien, isFeestdag, isHoofd, esc,
  opmerkingStatus, ongelezenOpmerkingenInWeek, opmerkingenInWeek,
  eerderGelezenTekst, dagOpmerkingTekst, gangbareFuncties,
} from '../helpers.js';
import { openSheet, closeSheet } from '../sheets.js';
import { valideerWeek } from '../validatie.js';
import { dubbelBannerHtml } from './samenvoegen.js';
import {
  slaToewijzingOp, slaCelOpmerkingOp, slaOpmerkingOp, markeerOpmerkingGelezen,
} from '../save.js';

export function renderBehView() {
  const container = document.getElementById('view-beh');
  const wkMa = state.weekMaandag;
  // Datum-aware bezetting: kolomnamen tonen wie er die week op de stoel zit.
  const vasteRadsList = vasteRadsOpDatum(wkMa);
  if (vasteRadsList.length === 0) { container.innerHTML = '<div class="empty-state">Laden…</div>'; return; }
  const wkNr = isoWeekVan(wkMa);
  const datums = datumsVanWeek(wkMa);
  const vandaag = vandaagIso();

  const alleenOpmerkingen = !magWijzigen() && magOpmerkingen();
  const alleenLezen = !magWijzigen() && !magOpmerkingen();

  const toonW = state.toonWeekRads;
  const invallers = toonW ? actieveInvallersOpDatum(wkMa) : [];
  const allKolommen = [
    ...vasteRadsList.map(r => ({ id: r.id, label: r.code, isSlot: false })),
    ...invallers.map(r => ({ id: r.id, label: r.code || r.id, isSlot: true })),
  ];
  const kolBreedte = toonW ? 'minmax(28px, 1fr)' : 'minmax(0, 1fr)';
  const gridCols = `34px repeat(${allKolommen.length}, ${kolBreedte})${toonW ? ' 32px' : ''}`;

  const tellenCodes = (window.TELLEN_CODES || ['B','E','M','D','O','S','W']);
  function telPerDag(datum) {
    let n = 0;
    [...vasteRadsList, ...invallers].forEach(r => {
      const codes = toewijzingVoor(datum, r.id);
      if (codes.some(c => tellenCodes.includes(hoofdLetterCode(c)))) n++;
    });
    return n;
  }
  function telKleur(n) {
    if (n <= 4) return '#c0392b';
    if (n === 5) return '#5dcaa5';
    return '#2e7d50';
  }

  const conflicten = valideerWeek(wkMa);
  const fouten = conflicten.filter(c => c.ernst === 'blokkeren');
  const warnings = conflicten.filter(c => c.ernst === 'waarschuwing');

  const celStatus = {};
  conflicten.forEach(c => {
    if (c.radId) {
      const k = `${c.datum}|${c.radId}`;
      const huidig = celStatus[k];
      if (c.ernst === 'blokkeren') celStatus[k] = 'error';
      else if (!huidig) celStatus[k] = 'warn';
    }
  });

  const wensenIndex = {};
  // Beheerder of gebruiker met "Wensen van iedereen zien" → alle stippen.
  // Anders: alleen de eigen wensen.
  const eigenRadId = state.profiel?.radioloog_id;
  const alleZien = magAlleWensenZien();
  state.wensen.forEach(w => {
    if (!datums.includes(w.datum)) return;
    if (!alleZien && w.radioloog_id !== eigenRadId) return;
    const k = `${w.datum}|${w.radioloog_id}`;
    wensenIndex[k] = w.status || 'open';
  });

  // Ongelezen wijzigingen-index: datum|radId → meest recente wijziging-doc
  // Alleen zichtbaar voor de eigen radioloog (niet voor beheerders).
  // v3.45.0: een gewijzigde opmerking (veld 'cel_opmerking') staat apart:
  // die laat het rode driehoekje knipperen, een gewijzigde code het oranje.
  const wijzigingenIndex = {};
  const opmWijzIndex = {};
  if (!magWijzigen() && eigenRadId) {
    (state.wijzigingen || []).forEach(w => {
      if (!datums.includes(w.datum)) return;
      const k = `${w.datum}|${w.radioloog_id}`;
      const index = w.veld === 'cel_opmerking' ? opmWijzIndex : wijzigingenIndex;
      // Bewaar de meest recente (hoogste wanneer)
      const bestaand = index[k];
      if (!bestaand || (w.wanneer?.seconds || 0) > (bestaand.wanneer?.seconds || 0)) {
        index[k] = w;
      }
    });
  }

  let bannerHtml = '';
  if (fouten.length > 0) {
    bannerHtml = `<div class="validatie-banner validatie-banner-error" onclick="window.toonConflictenSheet('${wkMa}')">
      <div class="validatie-icon validatie-icon-error">!</div>
      <div><b>${fouten.length} conflict${fouten.length===1?'':'en'}</b> deze week${warnings.length ? `, en ${warnings.length} waarschuwing${warnings.length===1?'':'en'}` : ''} — tik voor details</div>
    </div>`;
  } else if (warnings.length > 0) {
    bannerHtml = `<div class="validatie-banner validatie-banner-warn" onclick="window.toonConflictenSheet('${wkMa}')">
      <div class="validatie-icon validatie-icon-warn">!</div>
      <div><b>${warnings.length} waarschuwing${warnings.length===1?'':'en'}</b> deze week — tik voor details</div>
    </div>`;
  } else if (state.validatieRegels.length > 0) {
    bannerHtml = `<div class="validatie-banner validatie-banner-ok">
      <div class="validatie-icon validatie-icon-ok">✓</div>
      <div>Geen conflicten of waarschuwingen deze week</div>
    </div>`;
  }

  // v3.32.0: aparte balk voor dag-opmerkingen, direct onder de indelings-
  // waarschuwing. Bewust een eigen kleur: dit is géén roosterconflict, en de
  // twee mogen niet met elkaar verward worden. Telt uitsluitend de zichtbare
  // week, dus maximaal zeven.
  //
  // v3.32.1: de balk blijft staan zolang er in die week opmerkingen zijn, ook
  // als je ze allemaal gelezen hebt — zo zie je altijd dát er iets staat. Wel
  // in twee toestanden: blauw met een teller zolang er nog iets te lezen is,
  // daarna gedempt grijs zodat hij geen aandacht meer trekt.
  // v3.32.3: beide toestanden eindigen op "tik voor details". De kleur en het
  // vinkje maken al duidelijk dát alles gelezen is; de tekst hoeft dan vooral
  // te vertellen dat je er nog steeds op kunt tikken om terug te lezen.
  const opmDagen       = opmerkingenInWeek(wkMa);
  const ongelezenDagen = ongelezenOpmerkingenInWeek(wkMa);
  let opmBannerHtml = '';
  if (opmDagen.length > 0) {
    const totaal    = opmDagen.length;
    const ongelezen = ongelezenDagen.length;
    opmBannerHtml = ongelezen > 0
      ? `<div class="validatie-banner validatie-banner-opm" onclick="window.toonWeekOpmerkingen('${wkMa}')">
          <div class="validatie-icon validatie-icon-opm">!</div>
          <div><b>${ongelezen} van ${totaal} opmerking${totaal === 1 ? '' : 'en'}</b> niet gelezen — tik voor details</div>
        </div>`
      : `<div class="validatie-banner validatie-banner-opm-ok" onclick="window.toonWeekOpmerkingen('${wkMa}')">
          <div class="validatie-icon validatie-icon-opm-ok">✓</div>
          <div><b>${totaal} opmerking${totaal === 1 ? '' : 'en'}</b> deze week — tik voor details</div>
        </div>`;
  }

  // v3.38.0: staat iemand twee keer in de app? Waarschuwing voor beheerders.
  let html = dubbelBannerHtml() + `
    <div class="card">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
        <button class="nav-btn" onclick="window.navigeerWeek(-1)">‹</button>
        <div class="wk-datum-wrap" style="flex: 1; text-align: center;" title="Kies een datum">
          <div style="font-size: 15px; font-weight: 500; text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 3px;">Week ${wkNr}</div>
          <div class="muted">${weekRange(wkMa)}</div>
          <input type="date" class="wk-datum-input" value="${wkMa}" onchange="window.weekKiezerWissel(this)">
        </div>
        <button class="nav-btn" onclick="window.navigeerWeek(1)">›</button>
        <button class="nav-btn today" onclick="window.naarVandaag()">Nu</button>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px;">
        <p class="muted" style="margin: 0;">${alleenLezen ? 'Alleen-lezen — tik ▲ voor opmerking' : (alleenOpmerkingen ? 'Tik op een dag voor opmerking' : 'Tik op een cel om te wijzigen')}</p>
        <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; cursor: pointer;">
          <span class="muted">W-slots</span>
          <span class="toggle-switch ${toonW ? 'aan' : ''}" onclick="window.toggleWeekRads()"></span>
        </label>
      </div>
    </div>

    ${bannerHtml}
    ${opmBannerHtml}

    <div class="grid-wrap">
      <div class="plan-grid" style="grid-template-columns: ${gridCols}; min-width: ${toonW ? '500' : '330'}px;">
        <div class="grid-head"></div>
        ${allKolommen.map((k, i) => {
          const sep = (i === vasteRadsList.length && toonW) ? 'border-left: 1px solid rgba(0,0,0,0.15); padding-left: 4px;' : '';
          return `<div class="grid-head" style="${sep}">${k.label}</div>`;
        }).join('')}
        ${toonW ? `<div class="grid-head" style="border-left: 1px solid rgba(0,0,0,0.15); padding-left: 4px;" title="Aantal radiologen actief op tellende functies">∑</div>` : ''}
        ${datums.map(datum => {
          const d = new Date(datum + 'T12:00:00');
          const isVandaag = datum === vandaag;
          const isFeest = isFeestdag(datum);
          const dagNaamKort = DAGEN_NL[d.getDay() === 0 ? 6 : d.getDay() - 1];
          const dagNummer = d.getDate();
          const dagLabel = `<span>${dagNaamKort}</span><span>${dagNummer}</span>`;
          const dagOpm = state.indelingMap[datum]?.opmerking;
          let dagOnclick, dagCursor;
          if (alleenLezen) {
            dagOnclick = dagOpm ? `onclick="window.toonDagOpmerking('${datum}')"` : '';
            dagCursor = dagOpm ? 'pointer' : 'default';
          } else {
            dagOnclick = `onclick="window.opmerkingBewerken('${datum}')"`;
            dagCursor = 'pointer';
          }
          // v3.32.0: ongelezen dag-opmerking krijgt een grotere, pulserende
          // driehoek. Zodra de gebruiker hem bevestigt valt de markering terug
          // op de bestaande weergave (klein, statisch).
          const opmStatus = opmerkingStatus(datum);
          const opmOngelezen = (opmStatus === 'nieuw' || opmStatus === 'gewijzigd');
          const opmTitel = opmOngelezen
            ? (opmStatus === 'gewijzigd'
                ? 'Opmerking gewijzigd sinds je hem las — tik om te lezen'
                : 'Nieuwe opmerking — tik om te lezen')
            : (dagOpm + '');
          const dagOpmMarker = dagOpm
            ? `<span class="opm-marker ${opmOngelezen ? 'opm-marker-nieuw' : ''}" title="${opmTitel.replace(/"/g,'&quot;')}"></span>`
            : '';
          // Extra ruimte links, anders loopt de vergrote driehoek over het
          // dag-label heen.
          const dagPadding = opmOngelezen ? 'padding-left: 12px;' : '';
          return `
            <div class="grid-day ${isVandaag ? 'grid-day-active' : ''} ${isFeest ? 'feestdag-cel' : ''}" ${dagOnclick} style="cursor: ${dagCursor}; position: relative; display: flex; justify-content: space-between; align-items: baseline; padding-right: 4px; ${dagPadding}">${dagLabel}${dagOpmMarker}</div>
            ${allKolommen.map((k, i) => {
              const codes = toewijzingVoor(datum, k.id);
              const code1 = codes[0] || '';
              const code2 = codes[1] || '';
              const isDuo = !!code2;
              // Bij duo: gebruik kleur van eerste code als hoofdkleur
              const cls = code1 ? fclass(code1) : 'grid-cell-empty';
              const celOpm = state.indelingMap[datum]?.cel_opmerkingen?.[k.id];
              const opmWijz = opmWijzIndex[`${datum}|${k.id}`];
              let onclick, readonly;
              if (alleenOpmerkingen || alleenLezen) {
                if (celOpm || opmWijz) {
                  onclick = `onclick="window.toonCelDetail('${datum}', '${k.id}')"`;
                  readonly = '';
                } else {
                  onclick = '';
                  readonly = 'grid-cell-readonly';
                }
              } else {
                onclick = `onclick="window.openCell('${datum}', '${k.id}')"`;
                readonly = '';
              }
              const status = celStatus[`${datum}|${k.id}`];
              const statusCls = status === 'error' ? 'grid-cell-conflict-error' : (status === 'warn' ? 'grid-cell-conflict-warn' : '');
              const sep = (i === vasteRadsList.length && toonW) ? 'border-left: 1px solid rgba(0,0,0,0.15);' : '';
              const wens = wensenIndex[`${datum}|${k.id}`];
              const wensTitels = { open: 'Wens: nog niet behandeld', verwerkt: 'Wens: goedgekeurd', afgewezen: 'Wens: afgewezen' };
              const wensMarker = wens ? `<span class="wens-marker wens-marker-${wens}" title="${wensTitels[wens] || wens}"></span>` : '';
              // v3.45.0 (G): nieuwe, gewijzigde of weggehaalde opmerking op je
              // eigen cel → het rode driehoekje wordt groter en knippert (ook
              // als de opmerking weg is, tot je op Gezien tikt).
              const opmMarker = opmWijz
                ? `<span class="opm-marker opm-marker-nieuw" title="Opmerking gewijzigd — tik voor details"></span>`
                : (celOpm ? `<span class="opm-marker" title="${(celOpm+'').replace(/"/g,'&quot;')}"></span>` : '');
              // Ongelezen wijziging van de code (oranje driehoek rechtsboven,
              // alleen eigen cel; knippert sinds v3.45.0)
              const wijz = wijzigingenIndex[`${datum}|${k.id}`];
              const wijzMarker = wijz ? `<span class="wijz-marker" title="Je rooster is gewijzigd — klik voor details"></span>` : '';
              // Gewijzigde eigen cel is altijd klikbaar, ook voor readonly-gebruikers
              let effectiefOnclick = onclick;
              if ((wijz || opmWijz) && (alleenOpmerkingen || alleenLezen)) {
                effectiefOnclick = `onclick="window.toonCelDetail('${datum}', '${k.id}')"`;
              }
              // Duo-weergave: codes met ' / ' tussen, bv. "B / M".
              const inhoud = isDuo
                ? `${code1} / ${code2}`
                : (code1 || '·');
              return `<div class="grid-cell ${cls} ${readonly} ${statusCls}" style="${sep}" ${effectiefOnclick}>${inhoud}${wensMarker}${opmMarker}${wijzMarker}</div>`;
            }).join('')}
            ${toonW ? (() => {
              const n = telPerDag(datum);
              return `<div class="grid-cell" style="border-left: 1px solid rgba(0,0,0,0.15); background: transparent; color: ${telKleur(n)}; font-weight: 600;">${n}</div>`;
            })() : ''}
          `;
        }).join('')}
      </div>
    </div>

    <div class="legend">
      <div class="legend-label">Legenda</div>
      <div class="legend-items">
        ${(state.functies).filter(isHoofd).sort((a,b) => (a.code||a.id).localeCompare(b.code||b.id)).map(f => {
          const c = f.code || f.id;
          const naam = f.naam ? f.naam.split('/')[0] : c;
          return `<span class="legend-item f-${c}">${c} ${naam}</span>`;
        }).join('')}
      </div>
    </div>
  `;
  container.innerHTML = html;
}

// ==== Handlers ===============================================================

window.toonConflictenSheet = function(weekId) {
  const conflicten = valideerWeek(weekId);
  const fouten = conflicten.filter(c => c.ernst === 'blokkeren');
  const warnings = conflicten.filter(c => c.ernst === 'waarschuwing');
  const wkLabel = typeof weekId === 'string' ? `Week ${isoWeekVan(weekId)}` : `Week ${weekId}`;

  document.getElementById('sheetTitle').textContent = `${wkLabel} — controle`;
  document.getElementById('sheetSub').textContent = `${fouten.length} conflict${fouten.length===1?'':'en'}, ${warnings.length} waarschuwing${warnings.length===1?'':'en'}`;

  let body = '';
  if (fouten.length === 0 && warnings.length === 0) {
    body = `<div class="empty-state"><div class="empty-state-icon">✓</div>Alles in orde</div>`;
  } else {
    if (fouten.length > 0) {
      body += `<div style="font-size: 12px; font-weight: 500; margin-bottom: 6px; color: #501313;">Conflicten</div>`;
      fouten.forEach(c => {
        const radNaam = c.radId ? bezetterLabelOpDatum(c.radId, c.datum).code : '';
        body += `<div class="conflict-item conflict-error">
          <div>${esc(c.bericht)}</div>
          <div class="conflict-meta">${formatDatum(c.datum, 'kort')}${radNaam ? ' · ' + radNaam : ''} ${c.codes?.join(',') ? '· ' + c.codes.join(',') : ''}</div>
        </div>`;
      });
    }
    if (warnings.length > 0) {
      body += `<div style="font-size: 12px; font-weight: 500; margin: 12px 0 6px; color: #412402;">Waarschuwingen</div>`;
      warnings.forEach(c => {
        const radNaam = c.radId ? bezetterLabelOpDatum(c.radId, c.datum).code : '';
        body += `<div class="conflict-item conflict-warn">
          <div>${esc(c.bericht)}</div>
          <div class="conflict-meta">${formatDatum(c.datum, 'kort')}${radNaam ? ' · ' + radNaam : ''} ${c.codes?.join(',') ? '· ' + c.codes.join(',') : ''}</div>
        </div>`;
      });
    }
  }
  body += `<button class="btn" style="width: 100%; margin-top: 1rem;" onclick="window.closeSheet()">Sluiten</button>`;
  document.getElementById('sheetBody').innerHTML = body;
  openSheet();
};

// ==== Ongelezen dag-opmerkingen (v3.32.0) ====================================

// Waarschuwingsblok bovenaan een paneel. Bij een gewijzigde opmerking tonen we
// de vorige én de huidige tekst naast elkaar: alleen "er is iets veranderd" is
// niet genoeg om een subtiele aanpassing op te merken.
function opmerkingWijzigingBlok(datum) {
  const status = opmerkingStatus(datum);
  if (status === 'gewijzigd') {
    const was = eerderGelezenTekst(datum);
    return `
      <div class="opm-wijz-blok">
        <div class="opm-wijz-kop">⚠ Aangepast sinds je hem las</div>
        <div class="opm-wijz-label">Was</div>
        <div class="opm-wijz-tekst opm-wijz-was">${was ? esc(was) : '(leeg)'}</div>
        <div class="opm-wijz-label">Nu</div>
        <div class="opm-wijz-tekst">${esc(dagOpmerkingTekst(datum))}</div>
      </div>`;
  }
  if (status === 'nieuw') {
    return `<div class="opm-wijz-blok">
        <div class="opm-wijz-kop">⚠ Nieuwe opmerking — nog niet bevestigd</div>
      </div>`;
  }
  return '';
}

function isOngelezenOpm(datum) {
  const s = opmerkingStatus(datum);
  return s === 'nieuw' || s === 'gewijzigd';
}

// Bevestigen is altijd een expliciete handeling: openen en wegklikken telt
// bewust niet als gelezen.
//
// terugNaarWeek wordt meegegeven vanuit de lijst: die blijft dan open, zodat
// je meerdere opmerkingen achter elkaar kunt afwerken én ziet dat de regel
// omslaat naar "Gelezen". Vanuit een los dagpaneel (geen weekId) sluit het
// paneel gewoon.
window.bevestigOpmerkingGelezen = async function(datum, terugNaarWeek) {
  await markeerOpmerkingGelezen(datum);
  if (typeof window.__rooster_render === 'function') window.__rooster_render();
  if (terugNaarWeek && opmerkingenInWeek(terugNaarWeek).length > 0) {
    window.toonWeekOpmerkingen(terugNaarWeek);
  } else {
    closeSheet();
  }
};

// Overzicht van ALLE dag-opmerkingen in de zichtbare week (v3.32.1), niet
// alleen de ongelezen: zo kun je ook iets teruglezen dat je eerder al hebt
// bevestigd. De tekst staat voluit in de lijst, zodat bevestigen hier betekent
// dat je hem ook werkelijk gelezen hebt. Bewust géén "alles bevestigen"-knop.
window.toonWeekOpmerkingen = function(weekId) {
  const dagen     = opmerkingenInWeek(weekId);
  const ongelezen = ongelezenOpmerkingenInWeek(weekId).length;
  document.getElementById('sheetTitle').textContent = `Week ${isoWeekVan(weekId)} — opmerkingen`;
  document.getElementById('sheetSub').textContent = ongelezen > 0
    ? `${ongelezen} van ${dagen.length} niet gelezen`
    : `${dagen.length} opmerking${dagen.length === 1 ? '' : 'en'} — alle gelezen`;

  let body = '';
  if (dagen.length === 0) {
    body = `<div class="muted" style="font-style: italic;">Geen opmerkingen deze week.</div>`;
  } else {
    body = dagen.map(d => {
      const status = opmerkingStatus(d);
      const isNieuw     = status === 'nieuw';
      const isGewijzigd = status === 'gewijzigd';
      const merk = isGewijzigd ? ' · aangepast' : (isNieuw ? ' · nieuw' : '');
      const was  = isGewijzigd ? eerderGelezenTekst(d) : null;
      return `
      <div class="summary">
        <div class="summary-label">${formatDatum(d, 'lang')}${merk}</div>
        <div class="summary-text" style="white-space: pre-wrap;">${esc(dagOpmerkingTekst(d))}</div>
        ${was ? `<div class="opm-wijz-label" style="margin-top: 6px;">Was</div>
             <div class="opm-wijz-tekst opm-wijz-was">${esc(was)}</div>` : ''}
        ${(isNieuw || isGewijzigd)
          ? `<button class="btn btn-primary" style="width: 100%; margin-top: 8px;"
                     onclick="window.bevestigOpmerkingGelezen('${d}', '${weekId}')">Gelezen ✓</button>`
          : `<div class="opm-gelezen-label">✓ Gelezen</div>`}
      </div>`;
    }).join('');
  }
  body += `<button class="btn" style="width: 100%; margin-top: 1rem;" onclick="window.closeSheet()">Sluiten</button>`;
  document.getElementById('sheetBody').innerHTML = body;
  openSheet();
};

// Read-only weergave dag-opmerking (voor non-wijzigers)
window.toonDagOpmerking = function(datum) {
  const opm = dagOpmerkingTekst(datum);
  const ongelezen = isOngelezenOpm(datum);
  document.getElementById('sheetTitle').textContent = formatDatum(datum, 'lang');
  document.getElementById('sheetSub').textContent = 'Dag-opmerking';
  document.getElementById('sheetBody').innerHTML = `
    ${opmerkingWijzigingBlok(datum)}
    ${opm
      ? `<div class="summary"><div class="summary-label">Opmerking</div><div class="summary-text" style="white-space: pre-wrap;">${esc(opm)}</div></div>`
      : `<div class="muted" style="font-style: italic;">Geen dag-opmerking</div>`}
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Sluiten</button>
      ${ongelezen ? `<button class="btn btn-primary" style="flex: 1;" onclick="window.bevestigOpmerkingGelezen('${datum}')">Gelezen ✓</button>` : ''}
    </div>
  `;
  openSheet();
};

// Read-only weergave cel-detail (voor lezers/secretariaat/radiologen)
window.toonCelDetail = function(datum, radId) {
  // Datum-canoniek: toon wie op DIE dag op de stoel zit, niet de top-level
  // (die na een toekomstige wissel/→Vast al de nieuwe bezetter bevat).
  const l = bezetterLabelOpDatum(radId, datum);
  const label = l.achternaam ? `${l.code} · ${esc(l.achternaam)}` : l.code;
  const codes = toewijzingVoor(datum, radId);
  const huidigCode = codes[0] || '';
  const dag = state.indelingMap[datum];
  const celOpm = dag?.cel_opmerkingen?.[radId] || '';

  document.getElementById('sheetTitle').textContent = `${label} · ${formatDatum(datum, 'kort')}`;
  let subTekst;
  if (codes.length === 0) subTekst = 'Geen toewijzing';
  else if (codes.length === 1) subTekst = `${codes[0]} · ${functieNaam(codes[0])}`;
  else subTekst = `Ochtend ${codes[0]} · ${functieNaam(codes[0])} — Middag ${codes[1]} · ${functieNaam(codes[1])}`;
  document.getElementById('sheetSub').textContent = subTekst;

  const opmHtml = celOpm
    ? `<div class="summary"><div class="summary-label">Opmerking</div><div class="summary-text" style="white-space: pre-wrap;">${esc(celOpm)}</div></div>`
    : `<div class="muted" style="font-style: italic;">Geen opmerking</div>`;

  // Ongelezen wijziging voor deze cel?
  // v3.45.0: code en opmerking apart. Van de code de nieuwste wijziging (zoals
  // altijd); van de opmerking wat er stond vóór de eerste ongelezen wijziging,
  // naast wat er nu staat — zo zie je in één keer wat er veranderd is.
  const eigenRadId = state.profiel?.radioloog_id;
  const ongelezen = (state.wijzigingen || [])
    .filter(w => w.datum === datum && w.radioloog_id === radId)
    .sort((a, b) => (b.wanneer?.seconds || 0) - (a.wanneer?.seconds || 0));
  const codeOngelezen = ongelezen.filter(w => w.veld !== 'cel_opmerking');
  const opmOngelezen = ongelezen.filter(w => w.veld === 'cel_opmerking');
  const recentste = codeOngelezen[0];
  const wanneerVan = (w) => w?.wanneer?.toDate
    ? w.wanneer.toDate().toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'onbekend tijdstip';
  const alsCodes = (v) => Array.isArray(v) ? v.filter(Boolean).join(', ') : (v ? String(v) : '');

  let wijzHtml = '';
  if (recentste) {
    const vanStr = alsCodes(recentste.van) || '(leeg)';
    const naarStr = alsCodes(recentste.naar) || '(leeg)';
    wijzHtml = `
      <div style="background: #faeeda; border-left: 3px solid #ef9f27; border-radius: 6px; padding: 10px 12px; margin-bottom: 14px;">
        <div style="font-weight: 600; font-size: 13px; margin-bottom: 4px;">⚠ Je rooster is gewijzigd</div>
        <div style="font-size: 13px;">Was: <b>${esc(vanStr)}</b> &rarr; Nu: <b>${esc(naarStr)}</b></div>
        <div style="font-size: 11px; color: #5f5e5a; margin-top: 3px;">Gewijzigd op ${wanneerVan(recentste)}</div>
      </div>`;
  }
  if (opmOngelezen.length) {
    const oudste = opmOngelezen[opmOngelezen.length - 1];
    const was = typeof oudste.van === 'string' ? oudste.van.trim() : '';
    const nu = String(celOpm || '').trim();
    const kop = !was && nu ? 'Nieuwe opmerking' : (was && !nu ? 'Opmerking weggehaald' : 'Opmerking gewijzigd');
    wijzHtml += `
      <div style="background: #fbe9e7; border-left: 3px solid #c0392b; border-radius: 6px; padding: 10px 12px; margin-bottom: 14px;">
        <div style="font-weight: 600; font-size: 13px; margin-bottom: 6px;">${kop}</div>
        <div style="font-size: 11px; color: #5f5e5a;">Was</div>
        <div style="font-size: 13px; white-space: pre-wrap; margin-bottom: 6px;${was ? ' text-decoration: line-through; color: #5f5e5a;' : ''}">${was ? esc(was) : '(geen)'}</div>
        <div style="font-size: 11px; color: #5f5e5a;">Nu</div>
        <div style="font-size: 13px; font-weight: 600; white-space: pre-wrap;">${nu ? esc(nu) : '(geen)'}</div>
        <div style="font-size: 11px; color: #5f5e5a; margin-top: 6px;">Gewijzigd op ${wanneerVan(opmOngelezen[0])}</div>
      </div>`;
  }

  const gezienKnop = ongelezen.length
    ? `<button class="btn btn-primary" style="flex: 1;" onclick="window.markeerWijzigingenGezien('${datum}', '${radId}')">Gezien ✓</button>`
    : '';

  document.getElementById('sheetBody').innerHTML = `
    ${wijzHtml}
    ${opmHtml}
    ${dag?.opmerking ? `<div class="summary"><div class="summary-label">Dag-opmerking</div><div class="summary-text" style="white-space: pre-wrap;">${esc(dag.opmerking)}</div></div>` : ''}
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Sluiten</button>
      ${gezienKnop}
    </div>
  `;
  openSheet();
};

// Tijdelijke staat voor de picker — wat de gebruiker nu heeft geselecteerd.
// Wordt bij elke openCell opnieuw geïnitialiseerd vanuit de huidige toewijzing.
let _pickerCodes = [];
let _pickerCtx   = { datum: null, radId: null };

window.openCell = function(datum, radId) {
  if (!magWijzigen()) return;
  // Datum-canoniek label (zie toonCelDetail).
  const label = bezetterLabelOpDatum(radId, datum).code;
  const codes = toewijzingVoor(datum, radId);
  _pickerCodes = [...codes].slice(0, 2);
  _pickerCtx = { datum, radId };

  const dag = state.indelingMap[datum];
  const huidigOpm = dag?.cel_opmerkingen?.[radId] || '';

  const wens = state.wensen.find(w => w.datum === datum && w.radioloog_id === radId);
  let wensInfo = '';
  if (wens) {
    const typeLabel = { vakantie: 'Vakantie', niet_beschikbaar: 'Niet beschikbaar', voorkeur: 'Voorkeur' }[wens.type] || wens.type;
    const voorkeur = wens.voorkeur_code ? ` (${wens.voorkeur_code})` : '';
    const opm = wens.opmerking ? ` — ${esc(wens.opmerking)}` : '';
    wensInfo = `<div class="form-info" style="margin-bottom: 1rem;">💬 Wens: <b>${typeLabel}${voorkeur}</b>${opm}</div>`;
  }

  document.getElementById('sheetTitle').textContent = `${label} · ${formatDatum(datum, 'kort')}`;
  document.getElementById('sheetSub').textContent = 'Tik 1 code (hele dag) of 2 codes (ochtend/middag)';

  const opmEsc = esc(huidigOpm);

  document.getElementById('sheetBody').innerHTML = `
    ${wensInfo}
    <div id="pickerSelectie" style="margin-bottom: 10px;"></div>
    <div class="picker-grid" id="pickerGrid"></div>
    <div style="display: flex; gap: 6px; margin-top: 8px; margin-bottom: 12px;">
      <button class="btn" style="flex: 1; font-size: 12px; padding: 8px;" onclick="window.pickerLeegmaken()">Leegmaken</button>
    </div>
    <textarea class="input" id="celOpm" rows="2" placeholder="Opmerking…" style="resize: vertical; font-size: 13px; width: 100%; margin-bottom: 10px;">${opmEsc}</textarea>
    <div style="display: flex; gap: 8px;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.pickerOpslaan()">Opslaan</button>
    </div>
  `;
  pickerHertekenen();
  openSheet();
};

// Hertekenen van de picker-grid en selectie-indicator op basis van _pickerCodes
function pickerHertekenen() {
  // v3.37.0: dezelfde lijst als de keuzelijst in Indelen (helpers.js).
  const fs = gangbareFuncties();
  const codes = _pickerCodes;
  const grid = document.getElementById('pickerGrid');
  const sel  = document.getElementById('pickerSelectie');
  if (!grid || !sel) return;

  // Selectie-indicator
  if (codes.length === 0) {
    sel.innerHTML = '<div class="muted" style="font-size: 12px; font-style: italic;">Geen code geselecteerd</div>';
  } else if (codes.length === 1) {
    sel.innerHTML = `<div style="font-size: 13px;"><b>Hele dag:</b> ${codes[0]} · ${functieNaam(codes[0])}</div>`;
  } else {
    sel.innerHTML = `<div style="font-size: 13px;"><b>Ochtend:</b> ${codes[0]} · ${functieNaam(codes[0])}<br><b>Middag:</b> ${codes[1]} · ${functieNaam(codes[1])}</div>`;
  }

  // Picker-knoppen
  const vol = codes.length >= 2;
  grid.innerHTML = fs.map(f => {
    const idx = codes.indexOf(f.code);
    const isGekozen = idx !== -1;
    const isUitgegrijsd = vol && !isGekozen;
    const positie = isGekozen ? (idx === 0 ? '①' : '②') : '';
    return `<div class="picker-option f-${f.code} ${isGekozen ? 'selected' : ''}"
              style="${isUitgegrijsd ? 'opacity:0.35; cursor:not-allowed;' : ''}"
              onclick="window.pickerToggle('${f.code}')">
              ${f.code}${positie ? ` <sup style="font-size:9px">${positie}</sup>` : ''}
              <div class="picker-label">${f.naam.split('/')[0]}</div>
            </div>`;
  }).join('');
}

// Toggle een code: aan/uit/negeer (als al 2 staan en deze niet gekozen).
window.pickerToggle = function(code) {
  const idx = _pickerCodes.indexOf(code);
  if (idx !== -1) {
    // Code zit er al → eruit halen
    _pickerCodes.splice(idx, 1);
  } else if (_pickerCodes.length < 2) {
    // Plek vrij → toevoegen
    _pickerCodes.push(code);
  } else {
    // Al 2 codes en dit is een nieuwe → negeer (optie 3)
    return;
  }
  pickerHertekenen();
};

window.pickerLeegmaken = function() {
  _pickerCodes = [];
  pickerHertekenen();
};

window.pickerOpslaan = async function() {
  const opm = (document.getElementById('celOpm')?.value || '').trim();
  const { datum, radId } = _pickerCtx;
  const codesArr = [..._pickerCodes];
  window.closeSheet();
  await slaToewijzingOp(datum, radId, codesArr, opm);
};

// Behouden voor compat (oude callsites die selecteerCode aanroepen)
window.selecteerCode = async function(datum, radId, code) {
  const opm = (document.getElementById('celOpm')?.value || '').trim();
  window.closeSheet();
  await slaToewijzingOp(datum, radId, code, opm);
};

window.slaCelOpmerkingAlleen = async function(datum, radId) {
  const opm = (document.getElementById('celOpm')?.value || '').trim();
  window.closeSheet();
  await slaCelOpmerkingOp(datum, radId, opm);
};

window.opmerkingBewerken = function(datum) {
  // v3.32.0: wie geen dag-opmerkingen mag schrijven krijgt voortaan het
  // lees-paneel in plaats van niets. Voorheen deed een tik op de dag bij zo
  // iemand stilletjes niets — met een knipperende markering ernaast is dat
  // geen houdbare uitkomst.
  if (!magOpmerkingen()) { window.toonDagOpmerking(datum); return; }
  const dag = state.indelingMap[datum];
  const huidig = dag?.opmerking || '';
  const ongelezen = isOngelezenOpm(datum);

  document.getElementById('sheetTitle').textContent = formatDatum(datum, 'lang');
  document.getElementById('sheetSub').textContent = 'Opmerking voor deze dag';
  // De bevestigknop staat boven het invoerveld en niet in de knoppenrij:
  // je leest en bevestigt eerst, daarna pas bewerk je. Sla je zelf iets op,
  // dan markeert slaOpmerkingOp de dag sowieso als gelezen.
  document.getElementById('sheetBody').innerHTML = `
    ${opmerkingWijzigingBlok(datum)}
    ${ongelezen ? `<button class="btn btn-primary" style="width: 100%; margin-bottom: 12px;" onclick="window.bevestigOpmerkingGelezen('${datum}')">Gelezen ✓</button>` : ''}
    <textarea class="input" id="opmInput" rows="4" style="font-family: inherit;">${esc(huidig)}</textarea>
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.opslaanOpmerking('${datum}')">Opslaan</button>
    </div>
  `;
  openSheet();
};

window.opslaanOpmerking = async function(datum) {
  const nieuw = document.getElementById('opmInput').value.trim();
  window.closeSheet();
  await slaOpmerkingOp(datum, nieuw);
};

// Markeer alle ongelezen wijzigingen voor datum+radId als gezien
window.markeerWijzigingenGezien = async function(datum, radId) {
  const ongelezen = (state.wijzigingen || []).filter(
    w => w.datum === datum && w.radioloog_id === radId
  );
  try {
    await Promise.all(
      ongelezen.map(w => updateDoc(doc(db, 'wijzigingen', w.id), { gezien: true }))
    );
  } catch (e) {
    console.error('markeerWijzigingenGezien', e);
  }
  closeSheet();
};
