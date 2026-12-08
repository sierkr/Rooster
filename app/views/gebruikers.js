// Gebruikers-view: gebruikers beheren, parttime, waarnemers, Excel-import.
import { collection, doc, getDocs, query, where, deleteField } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { setDoc, updateDoc, writeBatch, deleteDoc } from '../schrijven.js';
import { db, fnGebruikerAanmaken, fnGebruikerVerwijderen, fnGebruikerResetWachtwoord, IS_TEST_DB } from '../firebase-init.js';
import { state, SLOTS, VASTE_RAD_IDS, VASTE_BEHEERDER_EMAIL, INDELEN_STANDEN, INDELEN_STAND_STANDAARD } from '../state.js';

// v3.30.0 (M5): het beschermde hoofdbeheerder-adres is nu configureerbaar via
// instellingen/algemeen.vaste_beheerder_email (Firestore-console); de
// hardcoded constante blijft als fallback.
function vasteBeheerderEmail() {
  return String(state.instellingen?.vaste_beheerder_email || VASTE_BEHEERDER_EMAIL).toLowerCase();
}
import { esc,
  vasteRads, vasteRadsOpDatum, actieveInvallers, radiologenMap, parttimeFactor, defaultPermissies,
  magGebruikersBeheren, magRegelsBeheren, genereerWachtwoord, bezettingOpDatum, vandaagIso, plusDagen, formatDatum,
  alleVasteStoelIds, isVasteStoel, nieuwPersoonId, laatsteEntry, clipHistorieVoorWissel,
  assertBezettingGeldig, controleerAlleBezettingen,
} from '../helpers.js';
import { renderRegView } from './regels.js';
import { STANDAARD_WACHTWOORD, inlogNaam } from '../helpers.js';
import { openSheet, closeSheet } from '../sheets.js';
import { IMPORT_SHEET, actImportFile, actImportSchrijven, actImportAnnuleren, actZetImportJaar, oudBestandTekst, stoelCode } from '../import.js';
import { SOORT_NAAM } from '../importverschil.js';
import { actExportJaar } from '../export.js';
import { maakClientBackup, herstelClientBackup, maakOnlineBackup, laadOnlineBackups, zetOnlineBackupTerug } from '../backup-client.js';
// v3.33.0: logboek-scherm (audit_log + export_log).
import { renderLogboek } from './logboek.js';
// v3.33.2: de terugdraai-knop hoort bij de import, niet in het logboek — wie
// zich vergist heeft staat op de Excel-tab.
import {
  laatsteTerugdraaiPunt, laadTerugdraaiPunt, draaiTerug, tijdTekst,
  schrijfactieBezig, zetSchrijfactie, vergeetLaatstePunt, laadExportLog,
} from '../logboek.js';
import { meld as dlgMeld, bevestig as dlgBevestig, vraagTekst as dlgVraagTekst } from '../dialoog.js';
import {
  laadBezettingMutaties, snapshotStoelen, registreerMutatie, renderRecenteMutaties,
  impactVanaf, impactTekst,
} from '../bezetting-mutaties.js';
// v3.38.0: één persoon op twee stoelen — waarschuwing, samenvoegen, voorkomen.
import { dubbelBannerHtml, openSamenvoegenVoor, stoelNaam, datumJ } from './samenvoegen.js';
import { zelfdePersoonElders } from '../dubbel.js';

// v3.32.7: deze ophaalactie had als enige in de Beheer-tab geen vangnet.
// Mislukte hij één keer — vlak na een nieuwe versie waarschijnlijk, want dan
// haalt de app al zijn bestanden opnieuw op — dan stopte renderGebView
// halverwege en bleef het hele tabblad leeg, zonder melding en zonder nieuwe
// poging. Nu blijven de vorige gegevens staan en meldt de aanroeper de fout.
export async function laadGebruikers() {
  if (!magGebruikersBeheren()) return true;
  try {
    const snap = await getDocs(collection(db, 'gebruikers'));
    state.gebruikers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    return true;
  } catch (e) {
    console.warn('laadGebruikers', e && e.message);
    return false;
  }
}

// Onthoudt de laatst gekozen (sub-)tab binnen Beheer, zodat een her-render
// (bv. na het kiezen van een importbestand) niet terugspringt naar de eerste tab.
let _behTab1 = null;
const _behTab2 = { geb: 'rad', ctl: 'regels' };

// Bepaalt de bezetting die in het beheer-raster van een W-slot getoond moet
// worden: de lopende bezetter van vandaag, of — als het slot vandaag leeg is —
// de eerstvolgende geplande bezetter (bv. een waarnemer die woensdag begint).
// Retourneert { code, achternaam, van, tot, persoon_id, toekomstig } of null als
// er geen lopende én geen geplande bezetter is.
function huidigeOfGeplandeBezetting(slotId) {
  const vandaag = vandaagIso();
  const nu = bezettingOpDatum(slotId, vandaag);
  if (nu) return { ...nu, toekomstig: false };
  const stoel = state.radiologen.find(r => r.id === slotId);
  const hist = Array.isArray(stoel?.bezetting_historie) ? stoel.bezetting_historie : [];
  const toekomst = hist
    .filter(e => e.van && e.van > vandaag && (!e.tot || e.tot >= e.van))
    .sort((a, b) => (a.van < b.van ? -1 : 1))[0];
  if (!toekomst) return null;
  return {
    slotId,
    voornaam: toekomst.voornaam || '',
    achternaam: toekomst.achternaam || '',
    code: toekomst.code || slotId,
    vakantierecht: typeof toekomst.vakantierecht === 'number' ? toekomst.vakantierecht : 40,
    parttime_factor: typeof toekomst.parttime_factor === 'number' ? toekomst.parttime_factor : 1,
    in_dienst: toekomst.in_dienst || null,
    van: toekomst.van || null,
    tot: toekomst.tot || null,
    persoon_id: toekomst.persoon_id || null,
    toekomstig: true,
  };
}

// v3.32.7: schil om het tekenen van de Beheer-tab. Deze tab is de enige die
// tijdens het tekenen zelf nog gegevens ophaalt; ging daar iets mis, dan bleef
// het tabblad leeg achter zonder melding en zonder nieuwe poging. Nu staat er
// altijd iets: eerst "Bezig met laden…", en bij een fout een melding met een
// knop om het opnieuw te proberen.
export async function renderGebView() {
  const container = document.getElementById('view-geb');
  if (!container) return;
  if (!container.innerHTML.trim()) {
    container.innerHTML = '<div class="empty-state">Bezig met laden…</div>';
  }
  try {
    await _tekenGebView(container);
  } catch (e) {
    console.error('renderGebView', e);
    container.innerHTML = `
      <div class="card">
        <p style="font-size:17px; font-weight:500; margin:0 0 6px;">Beheer</p>
        <p class="muted" style="margin:0 0 12px;">Deze tab kon niet geladen worden. Meestal is dat een haperende verbinding, vaak vlak na een nieuwe versie.</p>
        <button class="btn btn-primary" style="width:100%;" onclick="window.herlaadBeheerTab()">Opnieuw proberen</button>
      </div>`;
  }
}

async function _tekenGebView(container) {
  const canGeb = magGebruikersBeheren();
  const canReg = magRegelsBeheren() || canGeb;
  if (!canGeb && !canReg) { container.innerHTML = '<div class="empty-state">Geen toegang</div>'; return; }

  const gebOk = canGeb ? await laadGebruikers() : true;
  const terugPunt = canGeb ? await laatsteTerugdraaiPunt() : null;
  if (canGeb) await laadBezettingMutaties();
  const rads = radiologenMap();

  let htmlBezetting = '';
  let htmlOverig = '';
  let htmlExcel  = '';
  let htmlBackup = '';

  // ---- App gebruikers: accounts gesplitst per soort medewerker -------------
  // Categorie bepaalt de onder-tab; alleen radiologen kunnen aan een stoel
  // gekoppeld worden. Een radioloog met beheerrechten krijgt de dubbele titel
  // "Radioloog, beheerder". Onderliggende rol/permissies blijven ongewijzigd.
  const accountRij = (g) => {
    const rad = g.radioloog_id ? rads[g.radioloog_id] : null;
    const eff = g.permissies || defaultPermissies(g.rol);
    const isAdmin = g.rol === 'beheerder' || eff.mag_gebruikers === true;
    let cat;
    if (g.rol === 'technician' || g.rol === 'lezer') cat = 'tech';
    else if (g.rol === 'secretariaat') cat = 'sec';
    else cat = 'rad';
    let titel;
    if (cat === 'tech') titel = 'Technicus';
    else if (cat === 'sec') titel = 'Secretariaat';
    else if (g.rol === 'beheerder') titel = g.radioloog_id ? 'Radioloog, beheerder' : 'Beheerder';
    else titel = isAdmin ? 'Radioloog, beheerder' : 'Radioloog';
    const html = `
      <div class="gebruiker-item">
        <div class="gebruiker-hoofd">
          <div style="flex: 1; min-width: 0;">
            <div style="font-weight: 500; overflow: hidden; text-overflow: ellipsis;">${esc(g.naam || g.email)}</div>
            ${g.email ? `<div class="muted" style="overflow: hidden; text-overflow: ellipsis;">Inlognaam: ${esc(inlogNaam(g.email))}</div>` : ''}
            ${rad ? `<div class="muted">${rad.code} · ${esc(rad.achternaam)}</div>` : ''}
          </div>
          <span class="rol-badge rol-${g.rol}">${titel}</span>
        </div>
        <div style="margin-top: 10px; display: flex; gap: 6px;">
          <button class="btn" style="flex: 1; font-size: 12px; padding: 6px;" onclick="window.gebruikerBewerken('${g.id}')">Rol wijzigen</button>
          <button class="btn" style="font-size: 12px; padding: 6px 10px;" onclick="window.gebruikerWachtwoordReset('${g.id}', '${esc(g.naam || g.email)}')">🔑</button>
          ${(g.id !== state.user.uid && (g.email||'').toLowerCase() !== vasteBeheerderEmail()) ? `<button class="btn" style="font-size: 12px; padding: 6px 10px; color: #501313;" onclick="window.gebruikerVerwijderen('${g.id}', '${esc(g.naam || g.email)}')">🗑</button>` : ''}
        </div>
      </div>
    `;
    return { cat, html };
  };

  let radRows = '', techRows = '', secRows = '';
  if (canGeb) {
    state.gebruikers.forEach(g => {
      const r = accountRij(g);
      if (r.cat === 'tech') techRows += r.html;
      else if (r.cat === 'sec') secRows += r.html;
      else radRows += r.html;
    });
  }

  // v3.38.0: staat iemand twee keer in de app? Dan bovenaan een waarschuwing.
  htmlBezetting += dubbelBannerHtml();

  // Vaste radiologen — parttime-percentage en vakantierecht
  htmlBezetting += `
    <div style="margin-top: 1.5rem;">
      <div class="summary-label" style="margin-bottom: 6px;">Vaste radiologen — parttime &amp; vakantierecht</div>
      <div class="card">
        <p class="muted" style="margin: 0 0 10px;">Parttime: percentage van fulltime (default 100%). Vakantierecht: aantal V-dagen per jaar (default 40). Tik <b>Wissel</b> om een NIEUWE persoon (zonder eigen indeling) op deze stoel te zetten vanaf een datum. Nieuwe radioloog, nog geen stoel of waarnemer-plek? Gebruik <b>+ Nieuwe stoel aanmaken</b> hieronder. Bestaande waarnemer vast in dienst nemen mét behoud van diens indeling? Gebruik <b>→ Vast</b> bij die waarnemer.</p>
        <div class="bez-kop">
          <div>Code</div>
          <div>Naam</div>
          <div style="text-align: center;">In dienst</div>
          <div style="text-align: center;">Parttime</div>
          <div style="text-align: center;">Vakantie</div>
          <div></div>
        </div>
        ${vasteRads().map(r => {
          const pf = parttimeFactor(r.id);
          const pct = Math.round(pf * 100);
          const vrecht = (typeof r.vakantierecht === 'number') ? r.vakantierecht : 40;
          const stoel = state.radiologen.find(x => x.id === r.id);
          const hist = Array.isArray(stoel?.bezetting_historie) ? stoel.bezetting_historie : [];
          const open = hist.find(e => !e.tot);
          // In-dienst (anciënniteit) bepaalt de kolomvolgorde (oudste = links).
          // Placeholder behoudt de huidige vaste volgorde tot je echte data invult.
          const idx = VASTE_RAD_IDS.indexOf(r.id);
          const indienstPlaceholder = idx < 0 ? '9999-01-01' : `${2000 + idx}-01-01`;
          const indienstWaarde = open?.in_dienst || stoel?.in_dienst || indienstPlaceholder;
          // Gepland vertrek: de bezetter van vandaag heeft een einddatum (tot) in
          // de toekomst. De stoel is dan nog zichtbaar tot die datum.
          const geplandVertrek = r.tot ? plusDagen(r.tot, 1) : null;
          // Opvolging: staat er per de dag ná de einddatum al een opvolger klaar?
          // Dan is het geen "vertrek" maar een overname — niet als vertrek tonen.
          const opvolger = geplandVertrek ? hist.find(e => e.van === geplandVertrek) : null;
          return `
            <div class="bez-rij">
              <div style="font-weight: 500;">${r.code}</div>
              <div style="min-width: 0;">
                <div class="muted" style="font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(r.achternaam || '')}</div>
                ${geplandVertrek ? (opvolger
                  ? `<div style="font-size: 10px; color: #9c5700;">opgevolgd door ${(opvolger.code || '').replace(/"/g, '&quot;')} per ${formatDatum(geplandVertrek, 'kort')}</div>`
                  : `<div style="font-size: 10px; color: #b3261e;">vertrekt per ${formatDatum(geplandVertrek, 'kort')}</div>`) : ''}
              </div>
              <div class="bez-velden">
              <div>
                <span class="bez-veldkop">In dienst</span>
                <input type="date" class="input" id="id_${r.id}" value="${indienstWaarde}" oninput="window.gebMarkDirty('vast')" style="padding: 6px 4px; font-size: 12px; width: 100%;">
              </div>
              <div>
                <span class="bez-veldkop">Parttime</span>
                <div style="display: flex; align-items: center; gap: 2px;">
                  <input type="number" class="input" id="pf_${r.id}" value="${pct}" min="10" max="100" step="1" oninput="window.gebMarkDirty('vast')" style="padding: 6px 4px; font-size: 13px; text-align: right;">
                  <span class="muted" style="font-size: 11px;">%</span>
                </div>
              </div>
              <div>
                <span class="bez-veldkop">Vakantie</span>
                <input type="number" class="input" id="vr_${r.id}" value="${vrecht}" min="0" max="100" step="1" oninput="window.gebMarkDirty('vast')" style="padding: 6px 4px; font-size: 13px; text-align: right; width: 100%;">
              </div>
              </div>
              <div class="bez-knoppen">
                <button class="btn" style="font-size: 11px; padding: 6px 4px;" onclick="window.openWisselSheet('${r.id}')">Wissel</button>
                <button class="btn" style="font-size: 11px; padding: 6px 4px;" onclick="window.toonStoelTijdlijn('${r.id}')" title="Tijdlijn van deze stoel">Tijdlijn</button>
                ${geplandVertrek
                  ? (opvolger
                      ? ''
                      : `<button class="btn" style="font-size: 11px; padding: 6px 4px;" onclick="window.vertrekIntrekken('${r.id}')" title="Gepland vertrek intrekken">Intrekken</button>`)
                  : `<button class="btn" style="font-size: 11px; padding: 6px 4px;" onclick="window.openVertrekSheet('${r.id}')" title="Stoel laten vertrekken per datum">Vertrek</button>`}
              </div>
            </div>
          `;
        }).join('')}
        <button id="btnOpslaanVast" class="btn" disabled style="width: 100%; margin-top: 10px; opacity: 0.5; cursor: not-allowed;" onclick="window.opslaanParttime()">Opslaan</button>
        <button class="btn" style="width: 100%; margin-top: 6px; font-size: 12px;" onclick="window.openNieuweStoelSheet()">➕ Nieuwe stoel aanmaken</button>
        <button class="btn" style="width: 100%; margin-top: 6px; font-size: 11px; opacity: 0.85;" onclick="window.initialiseerPersoonIds()" title="Eenmalig: ken persoon-id's toe aan de huidige bezetters">Persoon-id's toekennen</button>
        <button class="btn" style="width: 100%; margin-top: 6px; font-size: 11px; opacity: 0.85;" onclick="window.controleerBezetting()" title="Controleer alle stoel-tijdlijnen op overlap of dubbele lopende periodes">🔎 Controleer bezetting</button>
      </div>
    </div>
  `;

  // Vertrokken stoelen — stoelen met historie maar zonder actieve bezetter
  // vandaag (vertrekdatum al gepasseerd). Herstellen zet de bezetting weer open.
  const vertrokken = alleVasteStoelIds().map(id => {
    const st = state.radiologen.find(r => r.id === id);
    if (!st || bezettingOpDatum(id, vandaagIso())) return null;
    const h = Array.isArray(st.bezetting_historie) ? st.bezetting_historie : [];
    if (h.length === 0) return null;
    const e = laatsteEntry(h);
    if (!e || !e.tot) return null;
    return { id, code: e.code || id, achternaam: e.achternaam || '', tot: e.tot };
  }).filter(Boolean);

  if (vertrokken.length > 0) {
    htmlBezetting += `
      <div style="margin-top: 1.5rem;">
        <div class="summary-label" style="margin-bottom: 6px;">Vertrokken stoelen</div>
        <div class="card">
          <p class="muted" style="margin: 0 0 10px;">De bezetter is vertrokken en de kolom is verdwenen. <b>Herstellen</b> trekt het vertrek in: de stoel wordt weer doorlopend actief en de kolom komt terug.</p>
          ${vertrokken.map(v => `
            <div style="display: grid; grid-template-columns: 50px 1fr 110px; gap: 6px; align-items: center; padding: 8px 0; border-bottom: 1px solid rgba(0,0,0,0.06);">
              <div style="font-weight: 500;">${v.code}</div>
              <div class="muted" style="font-size: 13px;">${esc(v.achternaam)} <span style="font-size: 11px;">· weg sinds ${formatDatum(plusDagen(v.tot, 1), 'kort')}</span></div>
              <button class="btn" style="font-size: 11px; padding: 6px 4px;" onclick="window.vertrekIntrekken('${v.id}')">Herstellen</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Waarnemers-sectie
  htmlBezetting += `
    <div style="margin-top: 1.5rem;">
      <div class="summary-label" style="margin-bottom: 6px;">Waarnemers (W-slots)</div>
      <div class="card">
        <p class="muted" style="margin: 0 0 10px;">Het schuifje staat <b>aan</b> zolang er een lopende óf geplande waarnemer op dit W-slot zit. Tik het schuifje om een waarnemer te <b>activeren</b> (met startdatum) of te laten <b>stoppen</b> (met einddatum) — jij bepaalt de datum. <b>Wissel</b> zet een NIEUWE waarnemer op dit W-slot vanaf een datum. <b>→ Vast</b> maakt de huidige waarnemer per datum de bezetter van een vaste stoel, mét behoud van diens indeling, wensen en diensten.</p>
        ${SLOTS.map(slotId => {
          // Weergave via de werkelijke bezetting: de lopende bezetter van vandaag,
          // en anders de eerstvolgende geplande bezetter (bv. "begint woensdag").
          // Zo staat het schuifje aan zodra er een waarnemer lopend óf gepland is —
          // ook als de startdatum in de toekomst ligt of een →Vast een einddatum
          // in de toekomst heeft. De ruwe top-level actief-vlag wordt hiervoor
          // NIET meer gebruikt (die kon "uit" staan terwijl er nog een waarnemer was).
          const bez = huidigeOfGeplandeBezetting(slotId);
          const code = bez?.code || '';
          const naam = bez?.achternaam || '';
          const isActief = !!bez;
          const isLeeg = !bez;
          const datumInfo = bez
            ? (bez.toekomstig
                ? ` <span class="muted" style="font-size:11px;">(vanaf ${formatDatum(bez.van, 'kort')})</span>`
                : (bez.tot ? ` <span class="muted" style="font-size:11px;">(t/m ${formatDatum(bez.tot, 'kort')})</span>` : ''))
            : '';
          return `
            <div class="wnr-rij">
              <div style="font-weight: 500; color: #5f5e5a;">${slotId}${datumInfo}</div>
              <div class="wnr-velden">
                <input type="text" class="input" id="inv_code_${slotId}" placeholder="Code" maxlength="4" value="${code.replace(/"/g,'&quot;')}" oninput="window.gebMarkDirty('wnr')" style="padding: 6px 8px; font-size: 13px;">
                <input type="text" class="input" id="inv_naam_${slotId}" placeholder="Achternaam" value="${naam.replace(/"/g,'&quot;')}" oninput="window.gebMarkDirty('wnr')" style="padding: 6px 8px; font-size: 13px;">
              </div>
              <span class="toggle-switch ${isActief ? 'aan' : ''}" id="inv_act_${slotId}" onclick="window.wnrToggle('${slotId}')" title="${isActief ? 'Waarnemer laten stoppen per datum' : 'Waarnemer activeren per datum'}"></span>
              <div class="wnr-knoppen">
                <button class="btn" style="font-size: 11px; padding: 6px 4px;" onclick="window.openWisselSheet('${slotId}')">Wissel</button>
                <button class="btn" style="font-size: 11px; padding: 6px 4px; ${isLeeg ? 'opacity:0.4; cursor:not-allowed;' : ''}" ${isLeeg ? 'disabled' : ''} onclick="window.openMaakVastSheet('${slotId}')" title="Maak vast in een vaste-stoel">→ Vast</button>
              </div>
            </div>
          `;
        }).join('')}
        <button id="btnOpslaanWnr" class="btn" disabled style="width: 100%; margin-top: 10px; opacity: 0.5; cursor: not-allowed;" onclick="window.opslaanInvallers()">Waarnemers opslaan</button>
      </div>
    </div>
  `;

  htmlBezetting += renderRecenteMutaties();

  // ---- Excel-tab (v3.32.2) ---------------------------------------------
  // Export en import stonden voorheen weggestopt onder Control > Overige
  // instellingen. Ze hebben nu een eigen tab. Export staat boven import:
  // export is de dagelijkse handeling, import vervangt bestaande dagen en
  // hoort daarom niet als eerste onder de duim.
  // Excel-export sectie
  htmlExcel += `
    <div style="margin-top: 1rem;">
      <div class="summary-label" style="margin-bottom: 6px;">Excel-export</div>
      <div class="card">
        <p class="muted" style="margin: 0 0 10px;">Exporteer de Firestore-indeling van een jaar naar een <code>.xlsx</code> in hetzelfde formaat als de import.</p>
        <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
          <select class="select" id="expJaar" style="width: auto; padding: 6px 8px; font-size: 13px;"
            onchange="document.getElementById('btnExportJaar').textContent = '⬇ Exporteer ' + this.value">
            ${[2024,2025,2026,2027,2028,2029,2030].map(j => `<option value="${j}" ${j===new Date().getFullYear()?'selected':''}>${j}</option>`).join('')}
          </select>
          <input type="text" id="expBestandsnaam" class="input" placeholder="Bestandsnaam (optioneel)"
            style="width: 220px; padding: 6px 8px; font-size: 13px;" value="" />
          <button class="btn" id="btnExportJaar" onclick="window.actExportJaar(document.getElementById('expJaar').value, document.getElementById('expBestandsnaam').value.trim())">⬇ Exporteer ${new Date().getFullYear()}</button>
        </div>
        <p class="muted" style="margin: 6px 0 0; font-size: 12px;">Laat leeg voor de standaardnaam met exportdatum (<code>Indeling_[jaar]_[dd-mm-jjjj].xlsx</code>) — elke export krijgt zo vanzelf een eigen naam.</p>
      </div>
    </div>
  `;

  // Excel-import sectie
  const p = state.importPreview;
  const bezig = state.importBezig;
  htmlExcel += `
    <div style="margin-top: 1.5rem;">
      <div class="summary-label" style="margin-bottom: 6px;">Excel-import</div>
      <div class="card">
        <p class="muted" style="margin: 0 0 10px;">Lees een <code>.xlsm</code>/<code>.xlsx</code>-bestand en zet de inhoud van het sheet '${IMPORT_SHEET}' over naar Firestore. <b>Excel = waarheid</b> — bestaande dagen in Firestore worden vervangen.</p>
        <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 8px; flex-wrap: wrap;">
          <label class="muted" style="font-size: 12px;">Filter jaar:</label>
          <select class="select" id="impJaar" onchange="window.actZetImportJaar(this.value)" ${p?'disabled':''} style="width: auto; padding: 6px 8px; font-size: 13px;">
            <option value="" ${!state.importJaar?'selected':''}>(alle jaren)</option>
            ${[2024,2025,2026,2027,2028,2029,2030].map(j => `<option value="${j}" ${state.importJaar==String(j)?'selected':''}>${j}</option>`).join('')}
          </select>
          ${p ? '<span class="muted" style="font-size: 11px;">Annuleer hieronder om het filter te wijzigen.</span>' : ''}
        </div>
        ${!p ? `
          <input type="file" accept=".xlsx,.xlsm,.xls" id="impFile" onchange="window.actImportFile(this)" ${bezig?'disabled':''} style="font-size: 13px;">
          ${bezig ? '<div style="margin-top: 10px; display: flex; align-items: center; gap: 8px;"><span class="loader"></span><span class="muted">Bezig met inlezen…</span></div>' : ''}
        ` : `
          <div class="form-info" style="margin-bottom: 10px; font-size: 12px;">
            <b>${p.bestandnaam}</b><br>
            ${p.dagen.length} dagen · ${p.celOpmsAantal} cel-opmerkingen · ${p.dagOpmsAantal} dag-opmerkingen<br>
            ${p.dienstAantal} dienst-toewijzingen · ${p.besprAantal} besprekingen · ${p.intervAantal} interventies<br>
            Jaarfilter: <b>${p.filterJaar || 'alle jaren'}</b>${(p.jarenInBestand && p.jarenInBestand.length) ? ` · in het bestand: ${p.jarenInBestand.join(', ')}` : ''}
          </div>
          ${(p.gefilterdWeg || 0) > 0 ? `
            <div style="background: #fff4e0; color: #6b3a00; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px; border-left: 3px solid #f0a020;">
              ⚠ Het jaarfilter staat op <b>${p.filterJaar}</b>: <b>${p.gefilterdWeg} regel${p.gefilterdWeg === 1 ? '' : 's'}</b> uit het bestand valt buiten deze import.
              Wil je het hele bestand? Annuleer, zet het filter op (alle jaren) en kies het bestand opnieuw.
            </div>
          ` : ''}
          ${(() => {
            // v3.45.0 (K): is dit bestand ouder dan wat er in de app staat?
            const t = oudBestandTekst(p);
            if (!t) return '';
            const let_op = t.startsWith('LET OP') || !p.uitApp || (p.naExport && p.naExport.fout);
            return `<div style="background: ${let_op ? '#fff4e0' : '#eefaf2'}; color: ${let_op ? '#6b3a00' : '#1a4a2a'}; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px;${let_op ? ' border-left: 3px solid #f0a020;' : ''}">${esc(t)}</div>`;
          })()}
          ${(p.totaalVerschillen || 0) > 0 ? `
            <div style="background: #eef4ff; color: #1a3a6b; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px;">
              <b>${p.totaalVerschillen} verschil${p.totaalVerschillen === 1 ? '' : 'len'}</b> met wat er nu in de app staat:
              ${Object.entries(p.perSoort || {}).filter(([, n]) => n > 0).map(([soort, n]) => `${n}× ${esc(SOORT_NAAM[soort] || soort)}`).join(', ')}
            </div>
          ` : `
            <div style="background: #eefaf2; color: #1a4a2a; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px;">
              Geen verschillen met wat er nu in de app staat.
            </div>
          `}
          ${(p.verschillen && p.verschillen.length) ? `
            <details style="margin-bottom: 8px;">
              <summary class="muted" style="cursor: pointer; font-size: 12px;">Toon verschillen (${p.totaalVerschillen})</summary>
              <div style="font-size: 11px; max-height: 220px; overflow: auto; margin-top: 6px; border: 1px solid rgba(0,0,0,0.08); border-radius: 4px;">
                ${p.verschillen.map(v => {
                  const wat = v.soort === 'code' ? stoelCode(v.stoel, v.datum)
                    : v.soort === 'celopmerking' ? 'opmerking ' + stoelCode(v.stoel, v.datum)
                    : (SOORT_NAAM[v.soort] || v.soort);
                  const kort = (t) => t ? esc(String(t).replace(/\s*\n\s*/g, ' / ')) : '<i>leeg</i>';
                  return `<div style="padding: 3px 8px; border-bottom: 1px solid rgba(0,0,0,0.05);">${v.datum} · <b>${esc(wat)}</b>: ${kort(v.oud)} wordt ${kort(v.nieuw)}</div>`;
                }).join('')}
                ${p.totaalVerschillen > p.verschillen.length ? `<div class="muted" style="padding: 3px 8px;">… en ${p.totaalVerschillen - p.verschillen.length} meer</div>` : ''}
              </div>
            </details>
          ` : ''}
          ${(p.opmMeld && p.opmMeld.aantal > 0) ? `
            <div style="background: #fff4e0; color: #6b3a00; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px; border-left: 3px solid #f0a020;">
              <b>${p.opmMeld.aantal} opmerking${p.opmMeld.aantal === 1 ? '' : 'en'} bij een cel</b> ${p.opmMeld.aantal === 1 ? 'verandert' : 'veranderen'} binnen 30 dagen.
              ${p.opmMeld.stoelen.length} ${p.opmMeld.stoelen.length === 1 ? 'radioloog' : 'radiologen'} ${p.opmMeld.stoelen.length === 1 ? 'krijgt' : 'krijgen'} daarvoor een melding.
              Veel meer dan je verwacht? Annuleer: dan is de tekst van de notities in Excel misschien veranderd.
            </div>
          ` : ''}
          ${p.nabijeCellen > 0 ? `
            <div style="background: #fff4e0; color: #6b3a00; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px; border-left: 3px solid #f0a020;">
              ⚠ <b>${p.nabijeCellen} toewijzing${p.nabijeCellen === 1 ? '' : 'en'}</b> gewijzigd binnen 30 dagen
              (${p.nabijeDagen} dag${p.nabijeDagen === 1 ? '' : 'en'}:
              ${p.nabijeDagsList.slice(0, 5).map(d => d.slice(5)).join(', ')}${p.nabijeDagen > 5 ? ' …' : ''}).
              Betrokken radiologen krijgen een notificatie.
            </div>
          ` : ''}
          ${p.waarschuwingen.length ? `
            <div style="background: #faeeda; color: #412402; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 10px;">
              <b>Waarschuwingen (${p.waarschuwingenTotaal}):</b><br>
              ${p.waarschuwingen.map(w => `• ${w}`).join('<br>')}
              ${p.waarschuwingenTotaal > p.waarschuwingen.length ? `<br>… en ${p.waarschuwingenTotaal - p.waarschuwingen.length} meer` : ''}
            </div>
          ` : ''}
          ${(p.regelBlokkadesTotaal || 0) > 0 ? `
            <div style="background: #fbe9e9; color: #6b1414; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 10px; border-left: 3px solid #c0392b;">
              <b>⛔ Blokkerende regelconflicten (${p.regelBlokkadesTotaal}):</b><br>
              ${p.regelBlokkades.map(c => `• ${c.datum}${c.radId ? ' · ' + String(c.radId).replace(/</g,'&lt;') : ''}: ${String(c.bericht || '').replace(/</g,'&lt;')}`).join('<br>')}
              ${p.regelBlokkadesTotaal > p.regelBlokkades.length ? `<br>… en ${p.regelBlokkadesTotaal - p.regelBlokkades.length} meer` : ''}
            </div>
          ` : ''}
          ${(p.regelWaarschuwingenTotaal || 0) > 0 ? `
            <details style="margin-bottom: 10px;">
              <summary class="muted" style="cursor: pointer; font-size: 12px;">Regel-waarschuwingen (${p.regelWaarschuwingenTotaal})</summary>
              <div style="font-size: 11px; max-height: 180px; overflow: auto; margin-top: 6px; border: 1px solid rgba(0,0,0,0.08); border-radius: 4px;">
                ${p.regelWaarschuwingen.map(c => `<div style="padding: 3px 8px; border-bottom: 1px solid rgba(0,0,0,0.05);">${c.datum}${c.radId ? ' · <b>' + String(c.radId).replace(/</g,'&lt;') + '</b>' : ''}: ${String(c.bericht || '').replace(/</g,'&lt;')}</div>`).join('')}
                ${p.regelWaarschuwingenTotaal > p.regelWaarschuwingen.length ? `<div class="muted" style="padding: 3px 8px;">… en ${p.regelWaarschuwingenTotaal - p.regelWaarschuwingen.length} meer</div>` : ''}
              </div>
            </details>
          ` : ''}
          ${(p.geenDatumAantal || 0) > 0 ? `
            <div style="background: #faeeda; color: #412402; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 10px;">
              <b>${p.geenDatumAantal} regel${p.geenDatumAantal === 1 ? '' : 's'} zonder leesbare datum overgeslagen.</b>
              De datum moet een jaartal bevatten (bijvoorbeeld 01-01-2027).<br>
              ${(p.geenDatumVoorbeelden || []).map(x => `• ${String(x).replace(/</g,'&lt;')}`).join('<br>')}
            </div>
          ` : ''}
          <details style="margin-bottom: 10px;">
            <summary class="muted" style="cursor: pointer; font-size: 12px;">Voorbeeld eerste 3 dagen</summary>
            <pre style="font-size: 10px; overflow-x: auto; background: rgba(0,0,0,0.03); padding: 8px; border-radius: 4px; margin-top: 6px;">${(p.dagen.slice(0, 3).map(d => JSON.stringify(d, null, 2)).join('\n\n')).replace(/</g,'&lt;')}</pre>
          </details>
          <div style="background: #eef4ff; color: #1a3a6b; padding: 8px 10px; border-radius: 6px; font-size: 12px; margin-bottom: 8px; border-left: 3px solid #4a7fd4;">
            <b>Er is nog niets opgeslagen.</b> Dit is alleen een voorbeeld van wat er in het bestand staat.
            Druk op <b>Importeer</b> hieronder om het echt weg te schrijven.
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn" style="flex: 1;" ${bezig?'disabled':''} onclick="window.actImportAnnuleren()">Annuleren</button>
            <button class="btn btn-primary" style="flex: 1;" ${bezig?'disabled':''} onclick="window.actImportSchrijven()">${bezig ? 'Schrijven…' : 'Importeer (vervangt Firestore)'}</button>
          </div>
        `}
      </div>
    </div>
  `;

  // v3.33.2: terugdraai-blok, direct onder de import. Er is precies één punt —
  // dat van de laatste import (sinds v3.36.0: of publicatie) — dus er valt
  // niets te kiezen en er kan niet per ongeluk verder terug gegrepen worden.
  htmlExcel += terugdraaiBlokHtml(terugPunt);

  // Database-backup sectie — v3.39.0: online, zonder wachtwoord. De lijst
  // zelf wordt pas opgehaald als je de tab Backup opent (renderOnlineBackups).
  if (magGebruikersBeheren()) {
    const _lb     = state.instellingen?.laatste_backup;
    const _uurOud = _lb ? (Date.now() - new Date(_lb).getTime()) / 3600000 : null;
    const _dagOud = _uurOud === null ? null : Math.floor(_uurOud / 24);
    const _lbDag  = _dagOud === 0 ? 'vandaag' : _dagOud === 1 ? 'gisteren' : _dagOud + ' dagen geleden';
    const _lbTxt  = _dagOud === null ? 'Nog geen backup gemaakt' : 'Laatste backup: ' + _lbDag + ' · ' + new Date(_lb).toLocaleDateString('nl-NL');
    const _lbRed  = state.instellingen?.laatste_backup_reden || '';
    const _lbRStr = _lbRed ? ' (' + (BACKUP_REDEN_LABEL[_lbRed] || _lbRed) + ')' : '';
    // In live hoort er elke nacht een backup bij te komen. Is de laatste ouder
    // dan twee dagen, dan loopt die niet — dat is precies wat je wilt zien.
    const _waarschuw = !IS_TEST_DB && (_uurOud === null || _uurOud > 50);
    const _wHtml = _waarschuw
      ? `<div class="backup-melding backup-melding-let">⚠ ${_uurOud === null ? 'Er is nog geen backup.' : `De laatste backup is ${_dagOud} dagen oud.`}
           Elke nacht hoort er automatisch een bij te komen. Gebeurt dat niet, dan staat de opslag (Storage) in Firebase
           misschien nog niet aan, of is de server-kant nog niet uitgerold. Maak intussen met de knop hieronder een backup.</div>`
      : '';

    // Geschiedenis van gedownloade bestanden (met wachtwoord)
    const _gesch  = (state.instellingen?.backup_geschiedenis || []);
    const _geschHtml = _gesch.length === 0
      ? ''
      : '<div style="margin-top:10px;">'
        + '<div style="font-size:11px;color:#5f5e5a;margin-bottom:4px;font-weight:500;">Eerder gedownload (terugzetten door het bestand te kiezen):</div>'
        + '<div style="display:flex;flex-direction:column;gap:4px;">'
        + _gesch.map((e) => {
            const _d  = new Date(e.tijdstip);
            const _dd = _d.toLocaleDateString('nl-NL') + ' ' + _d.toLocaleTimeString('nl-NL', {hour:'2-digit',minute:'2-digit'});
            const _r  = BACKUP_REDEN_LABEL[e.reden] || e.reden || '';
            const _fn = e.bestandsnaam || '';
            return '<div class="backup-rij backup-rij-klein">'
              + '<span>' + _dd + (_r ? ' <span class="muted">(' + esc(_r) + ')</span>' : '') + '</span>'
              + '<span class="muted" style="font-family:monospace;font-size:10px;">' + esc(_fn) + '</span>'
              + '</div>';
          }).join('')
        + '</div></div>';

    // v3.38.0: eigen tab (Beheer › Control › Backup) i.p.v. onder Overige instellingen.
    htmlBackup += `
      <div style="margin-top: 1rem;">
        <div class="summary-label" style="margin-bottom: 6px;">Database-backup</div>
        <div class="card">
          ${_wHtml}
          <div style="font-size:12px;color:#5f5e5a;margin-bottom:8px;">${_lbTxt}${_lbRStr}</div>
          <div style="font-size:12px;color:#5f5e5a;margin-bottom:10px;">
            ${IS_TEST_DB
              ? `Hier maak je een backup van de <b>testgegevens</b>. Je kunt ook een <b>live-backup in test zetten</b> om met echte gegevens te oefenen; andersom kan niet.`
              : `Elke nacht maakt de app automatisch een backup, en ook vóór elke import, publicatie en terugzetting.`}
            Backups staan online in Firebase en blijven 30 dagen bewaard (de nieuwste vijf altijd).
            Geen wachtwoord nodig: alleen een ingelogde beheerder kan ze zien en terugzetten.
          </div>
          <button class="btn btn-primary" id="btnOnlineBackup" onclick="window.actOnlineBackup()">Nu backup maken</button>
          <div id="onlineBackups" style="margin-top:12px;"></div>
        </div>
      </div>
      <div style="margin-top: 1rem;">
        <div class="summary-label" style="margin-bottom: 6px;">Kopie op je eigen computer</div>
        <div class="card">
          <div style="font-size:12px;color:#5f5e5a;margin-bottom:10px;">
            Wil je ook een kopie buiten Google? Download dan een bestand. Dat wordt versleuteld met een
            wachtwoord dat je zelf kiest; zonder dat wachtwoord is het niet te openen.
            ${IS_TEST_DB ? '<br><b>In de testomgeving kan geen bestand gedownload worden.</b>' : ''}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${IS_TEST_DB ? '' : '<button class="btn" onclick="window.actMaakBackup()">⬇ Downloaden met wachtwoord</button>'}
            <button class="btn" onclick="document.getElementById('herstelFileInput').click()">↩ Bestand terugzetten</button>
            <input type="file" accept=".json" id="herstelFileInput" style="display:none;" onchange="window.actHerstelBackup(this)">
          </div>
          <p class="muted" style="margin:8px 0 0;font-size:11px;">Inloggegevens zitten nooit in een backup; die blijven bewaard bij Firebase.</p>
          ${_geschHtml}
        </div>
      </div>
    `;
  }

  // Gegevensbeheer sectie (alleen beheerder)
  if (magGebruikersBeheren()) {
    htmlOverig += `
      <div style="margin-top: 1rem;">
        <div class="summary-label" style="margin-bottom: 6px;">App-instellingen</div>
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div style="font-size: 13px; font-weight: 500;">Jaaroverzicht-tab</div>
              <div class="muted" style="font-size: 12px;">Compact weekraster per radioloog voor het hele jaar</div>
            </div>
            <span class="toggle-switch ${window.TOON_JAAROVERZICHT ? 'aan' : ''}" onclick="window.toggleJaaroverzicht()"></span>
          </div>
          <div style="border-top: 1px solid rgba(0,0,0,0.06); margin-top: 12px; padding-top: 12px;">
            <div style="font-size: 13px; font-weight: 500;">Indelen – keuzelijst</div>
            <div class="muted" style="font-size: 12px; margin-bottom: 8px;">Hoe je in de tab Indelen een code kiest. Typen werkt altijd. Geldt voor alle beheerders.</div>
            ${[['pc', 'Op de pc'], ['tik', 'Op telefoon en iPad']].map(([soort, label]) => {
              const huidig = state.instellingen?.['indelen_keuze_' + soort] || INDELEN_STAND_STANDAARD;
              return `
              <label style="display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 6px; font-size: 13px;">
                <span>${label}</span>
                <select class="select" style="width: auto; max-width: 60%;" onchange="window.zetIndelenKeuze('${soort}', this.value)">
                  ${INDELEN_STANDEN.map(st => `<option value="${st.id}" ${st.id === huidig ? 'selected' : ''}>${esc(st.label)}${st.id === INDELEN_STAND_STANDAARD ? ' (standaard)' : ''}</option>`).join('')}
                </select>
              </label>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }
  if (magGebruikersBeheren()) {
    const tweeJaarGeleden = new Date();
    tweeJaarGeleden.setFullYear(tweeJaarGeleden.getFullYear() - 2);
    const grensdatum = tweeJaarGeleden.toISOString().slice(0, 10);
    const vandaag = vandaagIso();

    htmlOverig += `
      <div style="margin-top: 1rem;">
        <div class="summary-label" style="margin-bottom: 6px;">Gegevensbeheer</div>
        <div class="card">
          <p class="muted" style="margin: 0 0 12px;">Verwijder verlopen of verouderde gegevens conform de gebruikersovereenkomst.</p>
          <div style="display: flex; flex-direction: column; gap: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div>
                <div style="font-size: 13px; font-weight: 500;">Verlopen wensen</div>
                <div class="muted" style="font-size: 12px;">Wensen met datum vóór vandaag (${formatDatum(vandaag, 'kort')})</div>
              </div>
              <button class="btn" style="white-space: nowrap; flex-shrink: 0;" onclick="window.verwijderVerlopenWensen()">Opruimen</button>
            </div>
            <div style="border-top: 1px solid rgba(0,0,0,0.06); padding-top: 8px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div>
                <div style="font-size: 13px; font-weight: 500;">Gegevens ouder dan 2 jaar</div>
                <div class="muted" style="font-size: 12px;">Indeling en wensen vóór ${formatDatum(grensdatum, 'kort')} — conform AVG-bewaarplicht</div>
              </div>
              <button class="btn" style="white-space: nowrap; flex-shrink: 0; color: #501313;" onclick="window.verwijderOudeGegevens()">Verwijderen</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---- Assemblage: Beheer met vier sub-tabs ---------------------------------
  // v3.32.2: Excel is een eigen tab geworden, tussen App gebruikers en Control.
  // Zichtbaar voor dezelfde groep die de secties voorheen onder Overige
  // instellingen zag (mag_gebruikers), zodat er niets aan rechten verandert.
  const v = window.APP_VERSIE || '?';
  const showBez = canGeb, showGeb = canGeb, showExc = canGeb, showCtl = canReg;
  const beschikbareTabs = [showBez && 'bezetting', showGeb && 'gebruikers', showExc && 'excel', showCtl && 'control'].filter(Boolean);
  const eersteTab = (_behTab1 && beschikbareTabs.includes(_behTab1)) ? _behTab1 : beschikbareTabs[0];
  const disp = (id) => id === eersteTab ? 'block' : 'none';
  const tab1 = (id, label) => `<button class="beh-tab1 ${id===eersteTab?'active':''}" data-t="${id}" onclick="window.gebTab1('${id}')">${label}</button>`;
  const tab2 = (scope, id, label, active) => `<button class="beh-tab2 ${active?'active':''}" data-scope="${scope}" data-t="${id}" onclick="window.gebTab2('${scope}','${id}')">${label}</button>`;

  let tabs1 = '';
  if (showBez) tabs1 += tab1('bezetting', 'Stoel bezetting');
  if (showGeb) tabs1 += tab1('gebruikers', 'App gebruikers');
  if (showExc) tabs1 += tab1('excel', 'Excel');
  if (showCtl) tabs1 += tab1('control', 'Control');

  // App gebruikers-paneel met onder-tabs Radiologen / Technici / Secretariaat
  const gebPanel = `
    <div class="beh-tabs2">
      ${tab2('geb','rad','Radiologen',true)}
      ${tab2('geb','tech','Technici',false)}
      ${tab2('geb','sec','Secretariaat',false)}
    </div>
    <div id="gebsub-rad" class="gebsub">
      <div class="card">
        <p class="muted" style="margin:0 0 10px;">Alleen radiologen kunnen aan een stoel gekoppeld worden. Een radioloog die ook beheerder is, staat als <b>Radioloog, beheerder</b>.</p>
        <button class="btn btn-primary" style="width:100%;" onclick="window.nieuweGebruiker('radioloog')">+ Nieuwe radioloog</button>
      </div>
      ${radRows || '<div class="empty-state">Nog geen radiologen</div>'}
    </div>
    <div id="gebsub-tech" class="gebsub" style="display:none;">
      <div class="card">
        <p class="muted" style="margin:0 0 10px;">Technici hebben een account met beperktere toegang en krijgen geen stoel.</p>
        <button class="btn btn-primary" style="width:100%;" onclick="window.nieuweGebruiker('technician')">+ Nieuwe technicus</button>
      </div>
      ${techRows || '<div class="empty-state">Nog geen technici</div>'}
    </div>
    <div id="gebsub-sec" class="gebsub" style="display:none;">
      <div class="card">
        <p class="muted" style="margin:0 0 10px;">Secretariaat heeft een account met beperktere toegang en krijgt geen stoel.</p>
        <button class="btn btn-primary" style="width:100%;" onclick="window.nieuweGebruiker('secretariaat')">+ Nieuw secretariaat</button>
      </div>
      ${secRows || '<div class="empty-state">Nog geen secretariaat</div>'}
    </div>
  `;

  // Control-paneel met onder-tabs Regels + Overige instellingen
  const regelsDefault = canReg;
  const controlPanel = `
    <div class="beh-tabs2">
      ${canReg ? tab2('ctl','regels','Regels',true) : ''}
      ${canGeb ? tab2('ctl','overig','Overige instellingen',!regelsDefault) : ''}
      ${canGeb ? tab2('ctl','logboek','Logboek',false) : ''}
      ${canGeb ? tab2('ctl','backup','Backup',false) : ''}
    </div>
    ${canReg ? `<div id="ctlsub-regels" class="ctlsub"><div id="view-reg" class="view"></div></div>` : ''}
    ${canGeb ? `<div id="ctlsub-overig" class="ctlsub" style="${regelsDefault?'display:none;':''}">${htmlOverig}</div>` : ''}
    ${canGeb ? `<div id="ctlsub-logboek" class="ctlsub" style="display:none;"><div id="view-logboek"></div></div>` : ''}
    ${canGeb ? `<div id="ctlsub-backup" class="ctlsub" style="display:none;">${htmlBackup}</div>` : ''}
  `;

  container.innerHTML = `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <p style="font-size:17px; font-weight:500; margin:0;">Beheer</p>
          <p class="muted" style="margin:2px 0 0;">Stoel bezetting, app gebruikers, Excel en instellingen</p>
        </div>
        <span class="muted" style="font-size:11px;">v${v}</span>
      </div>
    </div>
    ${gebOk ? '' : `
      <div style="background:#faeeda; color:#412402; padding:8px 10px; border-radius:6px; font-size:12px; margin-bottom:8px;">
        ⚠ De app-gebruikers konden niet opgehaald worden; je ziet mogelijk verouderde accountgegevens.
        <button class="btn" style="margin-left:6px; padding:2px 8px; font-size:12px;" onclick="window.herlaadBeheerTab()">Opnieuw proberen</button>
      </div>`}
    <div class="beh-tabs1">${tabs1}</div>
    ${showBez ? `<div id="behpanel-bezetting" class="behpanel" style="display:${disp('bezetting')};">${htmlBezetting}</div>` : ''}
    ${showGeb ? `<div id="behpanel-gebruikers" class="behpanel" style="display:${disp('gebruikers')};">${gebPanel}</div>` : ''}
    ${showExc ? `<div id="behpanel-excel" class="behpanel" style="display:${disp('excel')};">${htmlExcel}</div>` : ''}
    ${showCtl ? `<div id="behpanel-control" class="behpanel" style="display:${disp('control')};">${controlPanel}</div>` : ''}
  `;

  // Regels-view in het Control-paneel renderen (vult #view-reg dat hierboven is
  // aangemaakt). Alleen als de gebruiker regels mag beheren.
  if (canReg) renderRegView();

  // Herstel de eerder gekozen (sub-)tab na opnieuw tekenen, zodat je na bv. het
  // kiezen van een importbestand op dezelfde plek blijft i.p.v. terug te
  // springen naar Stoel bezetting.
  if (_behTab1 && beschikbareTabs.includes(_behTab1)) window.gebTab1(_behTab1);
  if (showGeb) window.gebTab2('geb', _behTab2.geb);
  if (showCtl) window.gebTab2('ctl', _behTab2.ctl);
}

// Sub-tab-navigatie binnen Beheer (niveau 1: Stoel bezetting / App gebruikers /
// Excel / Control). Panelen blijven in de DOM en worden alleen getoond of
// verborgen, zodat ingevulde formuliervelden en knop-statussen behouden
// blijven — o.a. het gekozen importbestand en de preview.
window.gebTab1 = function(id) {
  _behTab1 = id;
  ['bezetting','gebruikers','excel','control'].forEach(k => {
    const el = document.getElementById('behpanel-' + k);
    if (el) el.style.display = (k === id) ? 'block' : 'none';
  });
  document.querySelectorAll('.beh-tab1').forEach(b => b.classList.toggle('active', b.dataset.t === id));
};

// Sub-tab-navigatie niveau 2. scope 'geb' = App gebruikers (rad/tech/sec),
// scope 'ctl' = Control (regels/overig).
window.gebTab2 = function(scope, id) {
  _behTab2[scope] = id;
  const prefix = scope === 'geb' ? 'gebsub-' : 'ctlsub-';
  const keys = scope === 'geb' ? ['rad','tech','sec'] : ['regels','overig','logboek','backup'];
  keys.forEach(k => {
    const el = document.getElementById(prefix + k);
    if (el) el.style.display = (k === id) ? 'block' : 'none';
  });
  document.querySelectorAll('.beh-tab2[data-scope="' + scope + '"]').forEach(b => b.classList.toggle('active', b.dataset.t === id));
  // v3.33.0: het logboek pas ophalen als je het opent — het zijn losse
  // Firestore-leesacties die niemand hoeft te betalen zolang het dicht is.
  if (scope === 'ctl' && id === 'logboek') renderLogboek();
  // v3.39.0: zelfde voor de lijst met online backups (een vraag aan de server).
  if (scope === 'ctl' && id === 'backup') renderOnlineBackups();
};

// ==== Handlers ===============================================================

// Maakt de Opslaan-knop van een sectie zichtbaar/actief zodra er iets wijzigt.
// 'vast' = vaste radiologen, 'wnr' = waarnemers.
window.gebMarkDirty = function(sectie) {
  const btn = document.getElementById(sectie === 'wnr' ? 'btnOpslaanWnr' : 'btnOpslaanVast');
  if (!btn) return;
  btn.disabled = false;
  btn.classList.add('btn-primary');
  btn.style.opacity = '1';
  btn.style.cursor = 'pointer';
};

// Eenmalig: ken een persoon_id toe aan alle huidige bezetters die er nog geen
// hebben. Idempotent — bestaande persoon_id's blijven ongemoeid. Vaste stoelen
// via hun bezetting-entries (+ top-level), W-stoelen via top-level.
window.initialiseerPersoonIds = async function() {
  const teDoen = [];
  (state.radiologen || []).forEach(stoel => {
    const hist = Array.isArray(stoel.bezetting_historie) ? stoel.bezetting_historie.map(e => ({ ...e })) : [];
    let gewijzigd = false;
    let topPid = stoel.persoon_id || null;
    if (hist.length > 0) {
      const perKey = {};
      hist.forEach(e => {
        // Alleen entries met een echte naam zijn een persoon. Lege/kale entries
        // (bv. een vrijgekomen stoel) krijgen géén persoon-id.
        if (!e.persoon_id && (e.achternaam || '').trim()) {
          const k = `${(e.achternaam || '').toLowerCase()}|${(e.code || '').toLowerCase()}`;
          if (!perKey[k]) perKey[k] = nieuwPersoonId();
          e.persoon_id = perKey[k];
          gewijzigd = true;
        }
      });
      const opn = hist.find(e => !e.tot) || hist[hist.length - 1];
      if (opn && opn.persoon_id && stoel.persoon_id !== opn.persoon_id) { topPid = opn.persoon_id; gewijzigd = true; }
    } else if ((stoel.achternaam || '').trim() && !stoel.persoon_id) {
      // Stoel zonder historie (bv. W-stoel): alleen als er een echte bezetter
      // is. Een leeg slot waarvan de 'code' standaard de slotnaam is, telt niet.
      topPid = nieuwPersoonId();
      gewijzigd = true;
    }
    if (gewijzigd) {
      const upd = { persoon_id: topPid };
      if (hist.length > 0) upd.bezetting_historie = hist;
      teDoen.push({ id: stoel.id, upd });
    }
  });
  if (teDoen.length === 0) { await dlgMeld('Niets te doen', "Alle bezetters met een naam hebben al een persoon-id."); return; }
  if (!(await dlgBevestig('Weet je het zeker?', `${teDoen.length} bezetter(s) krijgen een persoon-id. Doorgaan?`))) return;
  try {
    for (const t of teDoen) {
      await setDoc(doc(db, 'radiologen', t.id), t.upd, { merge: true });
    }
    await dlgMeld('Gelukt', `Persoon-id's toegekend aan ${teDoen.length} bezetter(s).`);
    renderGebView();
  } catch (e) {
    await dlgMeld('Mislukt', (e.message || e));
  }
};

// Handmatige integriteitscontrole van alle stoel-tijdlijnen. Toont eventuele
// overlap/dubbel-open problemen; groen als alles klopt. Puur lezend.
window.controleerBezetting = function() {
  const problemen = controleerAlleBezettingen();
  if (problemen.length === 0) {
    dlgMeld('Gelukt', '✓ Alle stoel-tijdlijnen zijn in orde: geen overlap, geen dubbele lopende periodes.');
    return;
  }
  const tekst = problemen.map(p => `• ${p.code} (${p.id}):\n    - ${p.problemen.join('\n    - ')}`).join('\n\n');
  dlgMeld('Let op', `⚠ ${problemen.length} stoel(en) met een probleem in de tijdlijn:\n\n${tekst}\n\nCorrigeer dit via Wissel/Vertrek of neem contact op met de beheerder.`);
};

window.opslaanParttime = async function() {
  try {
    for (const r of vasteRads()) {
      const elPf = document.getElementById('pf_' + r.id);
      const elVr = document.getElementById('vr_' + r.id);
      const elId = document.getElementById('id_' + r.id);
      const update = {};
      if (elPf) {
        const pct = Math.max(10, Math.min(100, parseInt(elPf.value, 10) || 100));
        update.parttime_factor = pct / 100;
      }
      if (elVr) {
        const dgn = Math.max(0, Math.min(100, parseInt(elVr.value, 10) || 40));
        update.vakantierecht = dgn;
      }
      // In-dienst (anciënniteit) op de open bezetting-entry zetten; die bepaalt
      // de kolomvolgorde (oudste = links). Geen historie? Dan maken we een open
      // entry aan uit de top-level velden.
      if (elId && elId.value) {
        const stoel = state.radiologen.find(x => x.id === r.id);
        const hist = Array.isArray(stoel?.bezetting_historie)
          ? stoel.bezetting_historie.map(e => ({ ...e }))
          : [];
        // Doel-entry: de open (lopende) entry, of — bij een gepland vertrek
        // zonder open entry — de laatste entry. Zo voorkomen we een dubbele
        // open entry.
        let doel = hist.find(e => !e.tot);
        if (!doel && hist.length > 0) doel = laatsteEntry(hist);
        if (doel) {
          doel.in_dienst = elId.value;
        } else {
          hist.push({
            voornaam: stoel?.voornaam || '',
            achternaam: stoel?.achternaam || '',
            code: stoel?.code || r.id,
            vakantierecht: typeof stoel?.vakantierecht === 'number' ? stoel.vakantierecht : 40,
            parttime_factor: typeof stoel?.parttime_factor === 'number' ? stoel.parttime_factor : 1,
            in_dienst: elId.value,
            persoon_id: stoel?.persoon_id || nieuwPersoonId(),
            van: null, tot: null,
          });
        }
        update.bezetting_historie = hist;
        update.in_dienst = elId.value;
      }
      if (Object.keys(update).length > 0) {
        await setDoc(doc(db, 'radiologen', r.id), update, { merge: true });
      }
    }
    await dlgMeld('Gelukt', 'Parttime, vakantierecht en in-dienst opgeslagen.');
  } catch (e) {
    await dlgMeld('Opslaan mislukt', e.message);
  }
};

// "Waarnemers opslaan" is nu uitsluitend een RENAME: het werkt alleen de
// code/achternaam bij van de reeds lopende óf geplande waarnemer per W-slot.
// Het maakt, verplaatst of sluit NOOIT periodes af — dat gebeurt uitsluitend via
// het schuifje + datumkiezer (activeren/stoppen). Zo kan bulk-opslaan een lopende
// of geplande →Vast nooit stilzwijgend overschrijven of dubbelboeken.
window.opslaanInvallers = async function() {
  try {
    const vandaag = vandaagIso();
    for (const slotId of SLOTS) {
      const codeEl = document.getElementById('inv_code_' + slotId);
      const naamEl = document.getElementById('inv_naam_' + slotId);
      if (!codeEl || !naamEl) continue;
      const code = codeEl.value.trim();
      const achternaam = naamEl.value.trim();
      const stoel = state.radiologen.find(r => r.id === slotId);
      const hist = Array.isArray(stoel?.bezetting_historie) ? stoel.bezetting_historie.map(e => ({ ...e })) : [];

      // Relevante entry: de lopende bezetter van vandaag, anders de eerstvolgende
      // geplande. Precies dezelfde entry die het raster toont.
      let entry = hist.find(e => (!e.van || e.van <= vandaag) && (!e.tot || e.tot >= vandaag));
      if (!entry) {
        entry = hist
          .filter(e => e.van && e.van > vandaag && (!e.tot || e.tot >= e.van))
          .sort((a, b) => (a.van < b.van ? -1 : 1))[0] || null;
      }

      if (entry) {
        if (!code) {
          await dlgMeld('Niet mogelijk', `Waarnemer ${slotId} is actief; een lege code kan niet. Gebruik het schuifje om de waarnemer per datum te laten stoppen.`);
          return;
        }
        entry.code = code;
        entry.achternaam = achternaam || '';
        if (!entry.persoon_id) entry.persoon_id = stoel?.persoon_id || nieuwPersoonId();
        assertBezettingGeldig(hist, slotId);
        await setDoc(doc(db, 'radiologen', slotId), {
          id: slotId, isSlot: true, code, achternaam: achternaam || '',
          persoon_id: entry.persoon_id, bezetting_historie: hist,
        }, { merge: true });
      } else if (!hist.length && !code) {
        // Leeg slot, niks ingevuld → overslaan.
        continue;
      } else if (code) {
        // Leeg slot met ingetypte code maar geen periode: activeren hoort via het
        // schuifje (met startdatum), zodat de waarnemer een geldige periode krijgt.
        await dlgMeld('Controleer de invoer', `Zet het schuifje bij ${slotId} aan om ${code} te activeren met een startdatum.`);
        return;
      }
    }
    await dlgMeld('Gelukt', 'Waarnemers opgeslagen.');
    renderGebView();
  } catch (e) {
    await dlgMeld('Opslaan mislukt', e.message);
  }
};

// ==== Waarnemer activeren / stoppen via schuifje + datumkiezer ===============
// Het schuifje bij een W-slot opent een sheet. Staat het slot leeg → activeren
// (code + naam + startdatum). Zit er een lopende/geplande waarnemer → stoppen
// (einddatum). Beide schrijven direct, met canonieke clipping, zodat er nooit
// overlappende periodes ontstaan.
window.wnrToggle = function(slotId) {
  const bez = huidigeOfGeplandeBezetting(slotId);
  if (bez) window.openWnrStopSheet(slotId);
  else window.openWnrActiveerSheet(slotId);
};

window.openWnrActiveerSheet = function(slotId) {
  const codeEl = document.getElementById('inv_code_' + slotId);
  const naamEl = document.getElementById('inv_naam_' + slotId);
  const codeNu = codeEl ? codeEl.value.trim() : '';
  const naamNu = naamEl ? naamEl.value.trim() : '';
  const defDatum = vandaagIso();
  document.getElementById('sheetTitle').textContent = `Waarnemer activeren op ${slotId}`;
  document.getElementById('sheetSub').textContent = 'Vanaf welke datum is deze waarnemer actief?';
  document.getElementById('sheetBody').innerHTML = `
    <div class="form-field"><label class="form-label">Code</label>
      <input type="text" class="input" id="waCode" maxlength="4" value="${codeNu.replace(/"/g,'&quot;')}" placeholder="bv. JD"></div>
    <div class="form-field"><label class="form-label">Achternaam</label>
      <input type="text" class="input" id="waNaam" value="${naamNu.replace(/"/g,'&quot;')}" placeholder="Achternaam"></div>
    <div class="form-field"><label class="form-label">Actief vanaf</label>
      <input type="date" class="input" id="waDatum" value="${defDatum}"></div>
    <div style="display:flex; gap:8px; margin-top:1rem;">
      <button class="btn" style="flex:1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex:1;" onclick="window.wnrActiveerDoorvoeren('${slotId}')">Doorvoeren</button>
    </div>`;
  openSheet();
};

window.wnrActiveerDoorvoeren = async function(slotId) {
  const code = document.getElementById('waCode').value.trim();
  const achternaam = document.getElementById('waNaam').value.trim();
  const datum = document.getElementById('waDatum').value;
  if (!code) { await dlgMeld('Controleer de invoer', 'Vul een code in.'); return; }
  if (!datum) { await dlgMeld('Controleer de invoer', 'Kies een ingangsdatum.'); return; }
  const stoel = state.radiologen.find(r => r.id === slotId);
  const hist = Array.isArray(stoel?.bezetting_historie) ? stoel.bezetting_historie.map(e => ({ ...e })) : [];
  // Clip bestaande periodes per de ingangsdatum en voeg de nieuwe open periode toe.
  const geclipt = clipHistorieVoorWissel(hist, datum);
  const pid = stoel?.persoon_id || nieuwPersoonId();
  geclipt.push({
    voornaam: '', achternaam: achternaam || '', code,
    vakantierecht: typeof stoel?.vakantierecht === 'number' ? stoel.vakantierecht : 40,
    parttime_factor: typeof stoel?.parttime_factor === 'number' ? stoel.parttime_factor : 1,
    in_dienst: null, persoon_id: pid, van: datum, tot: null,
  });
  const btn = document.querySelector('#sheetBody .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span>'; }
  try {
    assertBezettingGeldig(geclipt, slotId);
    await setDoc(doc(db, 'radiologen', slotId), {
      id: slotId, isSlot: true, actief: true, code, achternaam: achternaam || '',
      voornaam: '', persoon_id: pid, bezetting_historie: geclipt,
    }, { merge: true });
    closeSheet();
    await dlgMeld('Gelukt', `${code} is waarnemer op ${slotId} vanaf ${formatDatum(datum, 'kort')}.`);
    renderGebView();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Doorvoeren'; }
    await dlgMeld('Activeren mislukt', (e.message || e));
  }
};

window.openWnrStopSheet = function(slotId) {
  const bez = huidigeOfGeplandeBezetting(slotId);
  const defDatum = vandaagIso();
  document.getElementById('sheetTitle').textContent = `Waarnemer ${bez?.code || slotId} stopt`;
  document.getElementById('sheetSub').textContent = 'Vanaf welke datum is deze waarnemer geen waarnemer meer?';
  document.getElementById('sheetBody').innerHTML = `
    <div class="form-info" style="margin-bottom:12px; font-size:12px;">
      <b>${bez?.code || ''}</b> · ${esc(bez?.achternaam || '')} is waarnemer op ${slotId}. Vanaf de opgegeven datum verdwijnt de waarnemer uit het rooster en de tellingen. De historie ervóór blijft behouden.
    </div>
    <div class="form-field"><label class="form-label">Geen waarnemer meer vanaf</label>
      <input type="date" class="input" id="wdDatum" value="${defDatum}"></div>
    <div style="display:flex; gap:8px; margin-top:1rem;">
      <button class="btn" style="flex:1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex:1;" onclick="window.wnrStopDoorvoeren('${slotId}')">Doorvoeren</button>
    </div>`;
  openSheet();
};

window.wnrStopDoorvoeren = async function(slotId) {
  const datum = document.getElementById('wdDatum').value;
  if (!datum) { await dlgMeld('Controleer de invoer', 'Kies een datum.'); return; }
  const stoel = state.radiologen.find(r => r.id === slotId);
  const hist = Array.isArray(stoel?.bezetting_historie) ? stoel.bezetting_historie.map(e => ({ ...e })) : [];
  // Sluit lopende/overlappende periodes af per de dag vóór de stopdatum en laat
  // periodes die volledig ná de stopdatum beginnen vervallen (dezelfde canonieke
  // clipping als bij een wissel).
  const nieuw = clipHistorieVoorWissel(hist, datum);
  const vandaag = vandaagIso();
  const nogActief = nieuw.some(e => !e.tot || e.tot >= vandaag);
  const btn = document.querySelector('#sheetBody .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span>'; }
  try {
    assertBezettingGeldig(nieuw, slotId);
    const upd = { id: slotId, isSlot: true, bezetting_historie: nieuw };
    // Geen lopende bezetter meer over → ook de top-level als leeg markeren.
    if (!nogActief) {
      upd.actief = false; upd.code = ''; upd.achternaam = ''; upd.voornaam = ''; upd.persoon_id = null;
    }
    await setDoc(doc(db, 'radiologen', slotId), upd, { merge: true });
    closeSheet();
    await dlgMeld('Gelukt', `Waarnemer op ${slotId} stopt per ${formatDatum(datum, 'kort')}.`);
    renderGebView();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Doorvoeren'; }
    await dlgMeld('Wijzigen mislukt', (e.message || e));
  }
};

window.nieuweGebruiker = function(preRol) {
  document.getElementById('sheetTitle').textContent = 'Nieuwe gebruiker';
  document.getElementById('sheetSub').textContent = 'Vul de gegevens in';
  const rads = vasteRads();
  const waarnemers = actieveInvallers();
  const sel = (r) => preRol === r ? ' selected' : '';
  document.getElementById('sheetBody').innerHTML = `
    <div class="form-field"><label class="form-label">Naam</label><input type="text" class="input" id="nuNaam" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="voornaam.achternaam"></div>
    <div class="form-field"><label class="form-label">Tijdelijk wachtwoord</label><input type="text" class="input" id="nuPw" value="${genereerWachtwoord()}"><div class="muted" style="font-size:11px; margin-top:3px;">Willekeurig gegenereerd (v3.30.0) — noteer het vóór opslaan; de gebruiker kiest bij eerste login zelf een nieuw wachtwoord.</div></div>
    <div class="form-field"><label class="form-label">Rol</label>
      <select class="select" id="nuRol" onchange="window.nuRolWissel()">
        <option value="radioloog"${sel('radioloog')}>Radioloog</option>
        <option value="beheerder"${sel('beheerder')}>Beheerder</option>
        <option value="secretariaat"${sel('secretariaat')}>Secretariaat</option>
        <option value="technician"${sel('technician')}>Technician</option>
      </select>
    </div>
    <div class="form-field" id="nuKoppelVeld" style="display: ${['radioloog','beheerder'].includes(preRol) ? 'block' : 'none'};"><label class="form-label">Gekoppeld aan (optioneel)</label>
      <select class="select" id="nuRadId">
        <option value="">— geen —</option>
        <optgroup label="Vaste radiologen">
          ${rads.map(r => `<option value="${r.id}">${r.code} · ${esc(r.achternaam)}</option>`).join('')}
        </optgroup>
        ${waarnemers.length ? `<optgroup label="Waarnemers">
          ${waarnemers.map(r => `<option value="${r.id}">${r.id} — ${r.code} · ${esc(r.achternaam)}</option>`).join('')}
        </optgroup>` : ''}
      </select>
    </div>
    <div class="form-info" style="font-size: 12px;">De gebruiker logt de eerste keer in met dit wachtwoord en wordt dan gevraagd een eigen wachtwoord te kiezen.</div>
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.opslaanNieuweGebruiker()">Aanmaken</button>
    </div>
  `;
  openSheet();
};

// Toon de stoel-koppeling alleen voor rollen die een stoel kunnen bezetten
// (radioloog of radioloog-tevens-beheerder); technici/secretariaat nooit.
window.nuRolWissel = function() {
  const rol = document.getElementById('nuRol')?.value;
  const veld = document.getElementById('nuKoppelVeld');
  if (veld) veld.style.display = ['radioloog','beheerder'].includes(rol) ? 'block' : 'none';
};

window.opslaanNieuweGebruiker = async function() {
  const naam = document.getElementById('nuNaam').value.trim();
  const pw = document.getElementById('nuPw').value;
  const rol = document.getElementById('nuRol').value;
  let radId = document.getElementById('nuRadId').value;
  // Vangnet: alleen radioloog/beheerder kan aan een stoel gekoppeld zijn.
  if (!['radioloog','beheerder'].includes(rol)) radId = '';

  if (!naam || !pw) { await dlgMeld('Controleer de invoer', 'Vul naam en wachtwoord in'); return; }
  if (pw.length < 6) { await dlgMeld('Controleer de invoer', 'Wachtwoord min. 6 tekens'); return; }

  // Genereer e-mailadres op basis van naam; voeg teller toe bij duplicaat.
  const basis = naam.toLowerCase().replace(/\s+/g, '.') + '@rooster.intern';
  let email = basis;
  let teller = 2;
  while (state.gebruikers.some(g => g.email === email)) {
    email = naam.toLowerCase().replace(/\s+/g, '.') + teller + '@rooster.intern';
    teller++;
  }

  const btn = document.querySelector('#sheetBody .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span>'; }

  try {
    await fnGebruikerAanmaken({ email, naam, wachtwoord: pw, rol, radioloog_id: radId || null, omgeving: window.APP_ENV });
    closeSheet();
    await dlgMeld('Gelukt', `Gebruiker aangemaakt.\nNaam: ${naam}\nWachtwoord: ${pw}\n\nNoteer dit; het wachtwoord is nu niet meer op te vragen.`);
    await laadGebruikers();
    renderGebView();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Aanmaken'; }
    await dlgMeld('Aanmaken mislukt', (e.message || 'Onbekende fout'));
  }
};

window.gebruikerBewerken = function(uid) {
  const g = state.gebruikers.find(x => x.id === uid);
  if (!g) return;
  const rads = vasteRads();
  const waarnemers = actieveInvallers();
  // Toon ook de huidige koppeling als die naar een inactieve W-stoel wijst
  // of naar een onbekende slot — anders verdwijnt de selectie uit de lijst.
  const huidigeId = g.radioloog_id || '';
  if (huidigeId && !rads.some(r => r.id === huidigeId) && !waarnemers.some(r => r.id === huidigeId)) {
    const stoel = state.radiologen.find(r => r.id === huidigeId);
    if (stoel) waarnemers.push(stoel);
  }
  const isEigenAccount = uid === state.user.uid;
  const isVasteBeheerder = (g.email || '').toLowerCase() === vasteBeheerderEmail();

  const huidigePerm = g.permissies || defaultPermissies(g.rol);

  const permissies = [
    { id: 'mag_beheer', label: 'Overzicht — wijzigen' },
    { id: 'mag_beheer_lezen', label: 'Overzicht — bekijken' },
    { id: 'mag_regels', label: 'Regels' },
    { id: 'mag_gebruikers', label: 'Gebruikers' },
    { id: 'mag_wensen_alle', label: 'Wensen van iedereen zien' },
    { id: 'mag_vakantie', label: 'Vakantie-tab zien' },
  ];

  document.getElementById('sheetTitle').textContent = g.naam || g.email;
  document.getElementById('sheetSub').textContent = 'Rol, koppeling en permissies';
  document.getElementById('sheetBody').innerHTML = `
    ${isVasteBeheerder ? `<div class="form-info" style="margin-bottom: 1rem; font-size: 12px;">🔒 Hoofdbeheerder-account. De rol staat vast.</div>` : ''}
    ${(isEigenAccount && !isVasteBeheerder) ? `<div class="form-info" style="margin-bottom: 1rem; font-size: 12px;">⚠ Eigen account. "Gebruikers" kan niet uitgezet worden om lockout te voorkomen.</div>` : ''}
    <div class="form-field"><label class="form-label">Rol${isVasteBeheerder?' 🔒':''}</label>
      <select class="select" id="wzRol" onchange="window.wzRolWissel()" ${isVasteBeheerder?'disabled':''}>
        <option value="radioloog" ${g.rol==='radioloog'?'selected':''}>Radioloog</option>
        <option value="beheerder" ${g.rol==='beheerder'?'selected':''}>Beheerder</option>
        <option value="secretariaat" ${g.rol==='secretariaat'?'selected':''}>Secretariaat</option>
        <option value="technician" ${(g.rol==='technician' || g.rol==='lezer')?'selected':''}>Technician</option>
      </select>
    </div>
    <div class="form-field" id="wzKoppelVeld" style="display: ${(isVasteBeheerder || ['radioloog','beheerder'].includes(g.rol)) ? 'block' : 'none'};"><label class="form-label">Gekoppeld aan</label>
      <select class="select" id="wzRadId">
        <option value="" ${!g.radioloog_id?'selected':''}>— geen —</option>
        <optgroup label="Vaste radiologen">
          ${rads.map(r => `<option value="${r.id}" ${g.radioloog_id===r.id?'selected':''}>${r.code} · ${esc(r.achternaam)}</option>`).join('')}
        </optgroup>
        ${waarnemers.length ? `<optgroup label="Waarnemers">
          ${waarnemers.map(r => `<option value="${r.id}" ${g.radioloog_id===r.id?'selected':''}>${r.id} — ${r.code || ''} · ${esc(r.achternaam || '')}</option>`).join('')}
        </optgroup>` : ''}
      </select>
    </div>
    <div class="form-field">
      <label class="form-label">Permissies</label>
      <div style="display: flex; flex-direction: column; gap: 6px;">
        ${permissies.map(p => {
          const vergrendeld = isEigenAccount && p.id === 'mag_gebruikers';
          const checked = vergrendeld ? true : huidigePerm[p.id];
          return `
            <label style="display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 6px; background: rgba(0,0,0,0.03); cursor: ${vergrendeld?'not-allowed':'pointer'}; ${vergrendeld?'opacity:0.7;':''}">
              <input type="checkbox" id="perm_${p.id}" ${checked ? 'checked' : ''} ${vergrendeld?'disabled':''}>
              <span style="font-size: 14px;">${p.label}${vergrendeld?' 🔒':''}</span>
            </label>
          `;
        }).join('')}
      </div>
    </div>
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.opslaanGebruikerUpdate('${uid}')">Opslaan</button>
    </div>
  `;
  openSheet();
};

window.wzRolWissel = function() {
  const rol = document.getElementById('wzRol')?.value;
  const veld = document.getElementById('wzKoppelVeld');
  if (veld) veld.style.display = ['radioloog','beheerder'].includes(rol) ? 'block' : 'none';
};

window.wzPermissiesReset = function() {
  const rol = document.getElementById('wzRol').value;
  const def = defaultPermissies(rol);
  ['mag_beheer','mag_beheer_lezen','mag_regels','mag_gebruikers','mag_wensen_alle'].forEach(p => {
    const el = document.getElementById('perm_' + p);
    if (el && !el.disabled) el.checked = !!def[p];
  });
};

window.opslaanGebruikerUpdate = async function(uid) {
  const g = state.gebruikers.find(x => x.id === uid);
  const isVasteBeheerder = (g?.email || '').toLowerCase() === vasteBeheerderEmail();

  const rol = isVasteBeheerder ? 'beheerder' : document.getElementById('wzRol').value;
  // v3.35.2: bij de hoofdbeheerder staat alleen de rol vast, niet de koppeling
  // aan een radioloog (besluit Sierk, 1 oktober 2026). Een koppeling kan niemand
  // buitensluiten; zonder koppeling kon hij geen eigen wens indienen.
  let radId = document.getElementById('wzRadId')?.value ?? (g.radioloog_id || '');
  // Vangnet: alleen radioloog/beheerder kan aan een stoel gekoppeld zijn.
  if (!['radioloog','beheerder'].includes(rol)) radId = '';
  const permissies = {};
  ['mag_beheer','mag_beheer_lezen','mag_regels','mag_gebruikers','mag_wensen_alle'].forEach(p => {
    const el = document.getElementById('perm_' + p);
    if (el) permissies[p] = el.checked;
  });

  const heeftMagGebruikers = (g, nieuw) => {
    if (g.id === uid) return !!nieuw.permissies.mag_gebruikers;
    const eff = g.permissies || defaultPermissies(g.rol);
    return !!eff.mag_gebruikers;
  };
  const aantalMet = state.gebruikers.filter(g => heeftMagGebruikers(g, { permissies })).length;
  if (aantalMet === 0) {
    await dlgMeld('Niet mogelijk', 'Kan niet opslaan: er moet minstens één gebruiker zijn met "Gebruikers"-permissie.');
    return;
  }

  try {
    await updateDoc(doc(db, 'gebruikers', uid), { rol, radioloog_id: radId || null, permissies });
    closeSheet();
    await laadGebruikers();
    renderGebView();
  } catch (e) {
    await dlgMeld('Wijzigen mislukt', e.message);
  }
};

// v3.30.0 (H3): de reset genereert server-side een willekeurig tijdelijk
// wachtwoord (geen vast standaardwachtwoord meer) en toont dat eenmalig.
window.gebruikerWachtwoordReset = async function(uid, email) {
  if (!(await dlgBevestig('Weet je het zeker?', `Wachtwoord van ${email} resetten?\n\nEr wordt een willekeurig tijdelijk wachtwoord gegenereerd dat je eenmalig te zien krijgt. De gebruiker moet daarna bij de eerste login zelf een nieuw wachtwoord kiezen.`))) return;
  try {
    const res = await fnGebruikerResetWachtwoord({ uid, omgeving: window.APP_ENV });
    const tijdelijk = res?.data?.tijdelijkWachtwoord;
    if (tijdelijk) {
      await dlgVraagTekst('Tijdelijk wachtwoord',
        `Tijdelijk wachtwoord voor ${email} — noteer of kopieer het nu; het is later niet meer op te vragen:`,
        { waarde: tijdelijk, alleenTonen: true });
    } else {
      await dlgMeld('Gelukt', `Wachtwoord van ${email} is gereset.`);
    }
  } catch (e) {
    await dlgMeld('Reset mislukt', (e.message || 'onbekende fout'));
  }
};

window.gebruikerVerwijderen = async function(uid, email) {
  if ((email || '').toLowerCase() === vasteBeheerderEmail()) {
    await dlgMeld('Niet mogelijk', 'Hoofdbeheerder-account kan niet verwijderd worden.');
    return;
  }
  const overigen = state.gebruikers.filter(g => g.id !== uid);
  const aantalMet = overigen.filter(g => {
    const eff = g.permissies || defaultPermissies(g.rol);
    return !!eff.mag_gebruikers;
  }).length;
  if (aantalMet === 0) {
    await dlgMeld('Niet mogelijk', 'Kan niet verwijderen: er moet minstens één gebruiker met "Gebruikers"-permissie overblijven.');
    return;
  }
  if (!(await dlgBevestig('Weet je het zeker?', `Gebruiker ${email} verwijderen?\n\nDit verwijdert zowel het account als het profiel.`))) return;
  try {
    await fnGebruikerVerwijderen({ uid, omgeving: window.APP_ENV });
    await laadGebruikers();
    renderGebView();
  } catch (e) {
    await dlgMeld('Verwijderen mislukt', (e.message || 'onbekende fout'));
  }
};

// Excel-import handlers — delegeer naar import.js, met renderGebView als callback
// v3.32.7: knop "Opnieuw proberen" op de Beheer-tab. Maakt het vak eerst leeg
// zodat de schil weer "Bezig met laden…" toont en het opnieuw probeert.
window.herlaadBeheerTab     = () => {
  const el = document.getElementById('view-geb');
  if (el) el.innerHTML = '';
  renderGebView();
};

// v3.36.0: het terugdraai-blok staat op twee plekken — onder de Excel-import
// en op het tabblad Indelen (bij Publiceren) — want de knop hoort bij de
// handeling (bouwnorm F3). Er is nog steeds precies één punt: dat van de
// laatste import óf publicatie. Eén functie, zodat de twee plekken altijd
// hetzelfde zeggen.
function _isPublicatie(punt) { return punt && punt.soort === 'publicatie'; }

export function terugdraaiBlokHtml(terugPunt) {
  const wat    = _isPublicatie(terugPunt) ? 'publicatie' : 'import';
  const gedaan = _isPublicatie(terugPunt) ? 'Gepubliceerd' : 'Geïmporteerd';
  return `
    <div style="margin-top: 1.5rem;">
      <div class="summary-label" style="margin-bottom: 6px;">Laatste import of publicatie terugdraaien</div>
      <div class="card">
        ${!terugPunt ? `
          <p class="muted" style="margin:0; font-size:12px;">
            Er is nog niets om terug te draaien. Bij elke import en elke publicatie
            bewaart de app de vorige inhoud van de betrokken dagen; alleen de
            laatste kan teruggedraaid worden.
          </p>
        ` : terugPunt.teruggedraaid ? `
          <p style="margin:0 0 4px; font-size:13px;">
            <b>${esc(terugPunt.bestandsnaam || 'onbekend bestand')}</b> · ${esc(terugPunt.jaren || '')} · ${terugPunt.aantal_dagen || 0} dagen
          </p>
          <p class="muted" style="margin:0; font-size:12px;">
            Al teruggedraaid op ${esc(tijdTekst(terugPunt.teruggedraaid_op))}${terugPunt.teruggedraaid_door ? ' door ' + esc(terugPunt.teruggedraaid_door) : ''}.
          </p>
        ` : `
          <p style="margin:0 0 4px; font-size:13px;">
            <b>${esc(terugPunt.bestandsnaam || 'onbekend bestand')}</b> · ${esc(terugPunt.jaren || '')} · ${terugPunt.aantal_dagen || 0} dagen
          </p>
          <p class="muted" style="margin:0 0 10px; font-size:12px;">
            ${gedaan} op ${esc(tijdTekst(terugPunt.wanneer || terugPunt.wanneer_lokaal))}${terugPunt.naam || terugPunt.email ? ' door ' + esc(terugPunt.naam || terugPunt.email) : ''}.
            Terugdraaien zet precies deze dagen terug naar hoe ze vlak vóór die ${wat} waren.
          </p>
          <button class="btn" style="width:100%;" onclick="window.draaiLaatsteImportTerug()">↩ Deze ${wat} terugdraaien</button>
        `}
      </div>
    </div>
  `;
}

// v3.33.2: de laatste import terugdraaien. Het venster verschijnt meteen uit de
// gegevens die al op het scherm staan; de database wordt pas aangeraakt nadat
// je bevestigt. Voorheen werd er eerst gelezen en gebeurde er ondertussen
// zichtbaar niets.
window.draaiLaatsteImportTerug = async () => {
  const punt = await laatsteTerugdraaiPunt();
  if (!punt) { await dlgMeld('Niets om terug te draaien', 'Er is geen terugdraai-punt bewaard.'); return; }
  const wat = _isPublicatie(punt) ? 'publicatie' : 'import';
  if (punt.teruggedraaid) { await dlgMeld('Al teruggedraaid', `Deze ${wat} is al teruggedraaid.`); return; }
  if (schrijfactieBezig()) {
    await dlgMeld('Even wachten', 'Er loopt al een import of terugdraaiing. Wacht tot die klaar is.');
    return;
  }

  const ok = await dlgBevestig(
    wat === 'publicatie' ? 'Publicatie terugdraaien' : 'Import terugdraaien',
    `Je zet ${punt.aantal_dagen || 0} dagen (${punt.jaren || '?'}) terug naar hoe ze waren vlak vóór de ${wat} van '${punt.bestandsnaam || 'onbekend bestand'}' van ${tijdTekst(punt.wanneer || punt.wanneer_lokaal)}.\n\n` +
    `Alles wat sinds die ${wat} op déze dagen is gewijzigd, gaat daarmee verloren. Dagen die vóór de ${wat} niet bestonden worden verwijderd.\n\n` +
    `Andere dagen en de rest van de database blijven onaangeroerd.`,
    'Terugdraaien', 'Annuleren'
  );
  if (!ok) return;

  zetSchrijfactie(true);
  const knop = document.querySelector('[onclick="window.draaiLaatsteImportTerug()"]');
  if (knop) { knop.disabled = true; knop.textContent = 'Bezig met terugdraaien…'; }
  try {
    const { hersteld, verwijderd } = await draaiTerug(punt.id);
    await dlgMeld('Teruggedraaid', `${hersteld} dagen hersteld, ${verwijderd} dagen verwijderd.`);
  } catch (e) {
    console.error('draaiLaatsteImportTerug', e);
    await dlgMeld('Terugdraaien mislukt', String(e.message || e));
  } finally {
    zetSchrijfactie(false);
    vergeetLaatstePunt();
    // v3.36.0: de knop staat ook op het tabblad Indelen; teken het scherm
    // opnieuw dat nu openstaat (render() kiest zelf; op Beheer is dat
    // renderGebView, precies als voorheen).
    if (window.__rooster_render) window.__rooster_render(); else renderGebView();
  }
};

window.actImportFile        = (input) => actImportFile(input, renderGebView);

// ---- Online backup (v3.39.0) -------------------------------------------------
const BACKUP_REDEN_LABEL = {
  nacht: 'nacht, automatisch', handmatig: 'handmatig', 'voor-import': 'vóór import',
  'voor-publicatie': 'vóór publicatie', 'voor-terugzetten': 'vóór terugzetten',
};
function _backupWanneer(iso) {
  if (!iso) return 'onbekend';
  const d = new Date(iso);
  return d.toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    + ' ' + d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
}
function _backupGrootte(n) {
  if (!n) return '';
  return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' kB';
}

async function renderOnlineBackups() {
  const vak = document.getElementById('onlineBackups');
  if (!vak) return;
  vak.innerHTML = '<div class="muted" style="font-size:12px;">Lijst met backups laden…</div>';
  let lijst;
  try {
    lijst = await laadOnlineBackups();
  } catch (e) {
    vak.innerHTML = `<div class="backup-melding backup-melding-fout">De lijst met backups kon niet worden opgehaald: ${esc(e.message)}</div>`;
    return;
  }
  const blok = (omg, titel) => {
    const l = lijst[omg];
    if (!Array.isArray(l)) return '';
    const kop = titel ? `<div class="backup-kop">${titel}</div>` : '';
    if (!l.length) return kop + '<div class="muted" style="font-size:12px;font-style:italic;margin-bottom:8px;">Nog geen backups.</div>';
    return kop + l.map(b => `
      <div class="backup-rij">
        <div style="min-width:0;">
          <div style="font-size:13px;font-weight:500;">${esc(_backupWanneer(b.tijdstip))}</div>
          <div class="muted" style="font-size:11px;">${esc(BACKUP_REDEN_LABEL[b.reden] || b.reden || '')}${b.grootte ? ' · ' + _backupGrootte(b.grootte) : ''}${b.door && b.door !== 'automatisch' ? ' · ' + esc(b.door) : ''}</div>
        </div>
        <button class="btn" style="font-size:12px;padding:6px 10px;flex-shrink:0;" onclick="window.actOnlineTerug('${esc(b.pad)}','${omg}','${esc(b.tijdstip || '')}')">Terugzetten</button>
      </div>`).join('');
  };
  vak.innerHTML = IS_TEST_DB
    ? blok('test', 'Test') + blok('prod', 'Live — in test zetten om te oefenen')
    : blok('prod', '');
}

window.actOnlineBackup = async function() {
  const knop = document.getElementById('btnOnlineBackup');
  if (knop) { knop.disabled = true; knop.textContent = 'Bezig…'; }
  try {
    const r = await maakOnlineBackup('handmatig');
    await dlgMeld('Backup gemaakt', `De backup staat online in Firebase${r.grootte ? ' (' + _backupGrootte(r.grootte) + ')' : ''}. Je vindt hem in de lijst.`);
  } catch (e) {
    await dlgMeld('Backup mislukt', e.message);
  }
  renderGebView();
};

window.actOnlineTerug = async function(pad, omg, tijdstip) {
  const wanneer = _backupWanneer(tijdstip);
  const wat = (IS_TEST_DB && omg === 'prod')
    ? `Je zet de LIVE-backup van ${wanneer} in de TESTomgeving. Live verandert niet.`
    : `De gegevens gaan terug naar de stand van ${wanneer}.`;
  if (!(await dlgBevestig('Backup terugzetten',
    `${wat}\n\nEerst maakt de app automatisch een backup van nu, zodat je dit weer ongedaan kunt maken. Inloggegevens veranderen niet.\n\nDoorgaan?`,
    'Terugzetten', 'Annuleren'))) return;
  try {
    await maakOnlineBackup('voor-terugzetten');
  } catch (e) {
    if (!(await dlgBevestig('Geen backup van nu', `De backup van nu lukte niet: ${e.message}\n\nToch terugzetten?`, 'Toch terugzetten', 'Stoppen'))) return;
  }
  const meldingen = [];
  try {
    await zetOnlineBackupTerug(pad, (t) => meldingen.push(t));
    await dlgMeld('Teruggezet', meldingen.join('\n'));
  } catch (e) {
    await dlgMeld('Terugzetten mislukt', e.message + (meldingen.length ? '\n\n' + meldingen.join('\n') : ''));
  }
  renderGebView();
};

window.actMaakBackup = async function() {
  if (IS_TEST_DB) {
    await dlgMeld('Niet mogelijk', 'In de testomgeving kan geen backup gemaakt worden.\n\nMaak een backup in de live-agenda; die kun je desgewenst in de testomgeving terugzetten om met actuele data te oefenen.');
    return;
  }
  try {
    const knop = document.querySelector('[onclick="window.actMaakBackup()"]');
    if (knop) { knop.disabled = true; knop.textContent = 'Bezig\u2026'; }
    const r = await maakClientBackup('handmatig');
    if (r) await dlgMeld('Gelukt', 'Backup gedownload. Bewaar dit bestand op een veilige plek, en onthoud het wachtwoord.');
  } catch (e) {
    await dlgMeld('Backup mislukt', e.message);
  } finally {
    renderGebView();
  }
};

window.actHerstelBackup = async function(input) {
  const file = input?.files?.[0];
  if (!file) return;
  if (!(await dlgBevestig('Weet je het zeker?', 'WAARSCHUWING: Dit overschrijft alle Firestore-data met de inhoud van de backup.\n\n' +
    'Auth-accounts (wachtwoorden) worden NIET aangetast.\n\n' +
    'Doorgaan?'))) return;
  const meldingen = [];
  try {
    await herstelClientBackup(file, (t) => meldingen.push(t));
    await dlgMeld('Restore voltooid', meldingen.join('\n'));
  } catch (e) {
    await dlgMeld('Restore mislukt', e.message + '\n\n' + meldingen.join('\n'));
  }
  input.value = '';
};

window.actImportSchrijven   = ()      => actImportSchrijven(renderGebView);
window.actImportAnnuleren   = ()      => actImportAnnuleren(renderGebView);
window.actZetImportJaar     = (jaar)  => actZetImportJaar(jaar);
window.actExportJaar        = (jaar, naam)  => actExportJaar(jaar, naam);

// ==== Bezetting wisselen (zelfde stoel, nieuwe persoon) =====================

// Sheet: vervang persoon op een stoel vanaf een datum. Geen data-migratie
// nodig (toewijzingen blijven onder dezelfde slot-id), wel een nieuwe entry
// in bezetting_historie en update van top-level velden.
window.openWisselSheet = function(slotId) {
  const stoel = state.radiologen.find(r => r.id === slotId);
  const isWaarnemer = SLOTS.includes(slotId);
  const huidigB = bezettingOpDatum(slotId, vandaagIso());
  const defDatum = vandaagIso();

  document.getElementById('sheetTitle').textContent = `Wissel persoon op ${slotId}`;
  document.getElementById('sheetSub').textContent = isWaarnemer
    ? 'Nieuwe waarnemer per datum'
    : 'Nieuwe radioloog op deze vaste stoel per datum';

  document.getElementById('sheetBody').innerHTML = `
    ${huidigB ? `<div class="form-info" style="margin-bottom: 12px; font-size: 12px;">Huidig: <b>${huidigB.code}</b> · ${esc(huidigB.achternaam || '')}${huidigB.van ? ` (sinds ${formatDatum(huidigB.van, 'kort')})` : ''}</div>` : `<div class="form-info" style="margin-bottom: 12px; font-size: 12px;">Stoel is leeg.</div>`}
    <div class="form-field"><label class="form-label">Code (initialen, max 4)</label><input type="text" class="input" id="wsCode" maxlength="4" placeholder="bv. AV"></div>
    <div class="form-field"><label class="form-label">Voornaam</label><input type="text" class="input" id="wsVoornaam" placeholder="Anna"></div>
    <div class="form-field"><label class="form-label">Achternaam</label><input type="text" class="input" id="wsAchternaam" placeholder="de Vries"></div>
    <div style="display: flex; gap: 12px;">
      <div class="form-field" style="flex: 1;"><label class="form-label">Parttime %</label><input type="number" class="input" id="wsPf" value="100" min="10" max="100" step="1"></div>
      <div class="form-field" style="flex: 1;"><label class="form-label">Vakantierecht</label><input type="number" class="input" id="wsVr" value="40" min="0" max="100" step="1"></div>
    </div>
    <div class="form-field"><label class="form-label">Ingangsdatum</label><input type="date" class="input" id="wsDatum" value="${defDatum}"></div>
    <div class="form-field"><label class="form-label">In dienst / senioriteit <span class="muted" style="font-weight:400;">(bepaalt kolomvolgorde, oudste = links)</span></label><input type="date" class="input" id="wsInDienst" value="${defDatum}"></div>
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.opslaanWissel('${slotId}')">Doorvoeren</button>
    </div>
  `;
  openSheet();
};

window.opslaanWissel = async function(slotId) {
  const code = document.getElementById('wsCode').value.trim();
  const voornaam = document.getElementById('wsVoornaam').value.trim();
  const achternaam = document.getElementById('wsAchternaam').value.trim();
  const pf = Math.max(10, Math.min(100, parseInt(document.getElementById('wsPf').value, 10) || 100)) / 100;
  const vr = Math.max(0, Math.min(100, parseInt(document.getElementById('wsVr').value, 10) || 40));
  const datum = document.getElementById('wsDatum').value;
  const inDienst = document.getElementById('wsInDienst').value || datum;
  if (!code || !achternaam) { await dlgMeld('Controleer de invoer', 'Code en achternaam zijn verplicht.'); return; }
  if (!datum) { await dlgMeld('Controleer de invoer', 'Kies een ingangsdatum.'); return; }

  const stoel = state.radiologen.find(r => r.id === slotId);
  const oudeHist = Array.isArray(stoel?.bezetting_historie) ? [...stoel.bezetting_historie] : [];
  // Zorg dat er een entry voor de huidige bezetting bestaat (lazy-init).
  if (oudeHist.length === 0 && (stoel?.code || stoel?.achternaam)) {
    oudeHist.push({
      voornaam: stoel.voornaam || '',
      achternaam: stoel.achternaam || '',
      code: stoel.code || slotId,
      vakantierecht: typeof stoel.vakantierecht === 'number' ? stoel.vakantierecht : 40,
      parttime_factor: typeof stoel.parttime_factor === 'number' ? stoel.parttime_factor : 1,
      in_dienst: stoel.in_dienst || null,
      van: null, tot: null,
    });
  }
  // Sluit én clip alle bestaande entries per de dag vóór de ingangsdatum:
  // open entries worden gesloten, gesloten entries die tot op/ná de
  // ingangsdatum doorlopen worden geclipt, en entries die volledig op/ná de
  // ingangsdatum beginnen vervallen. Zo kan een oude periode de nieuwe
  // bezetter nooit meer overschaduwen (de "W1"-shadowing-bug).
  const nieuweHist = clipHistorieVoorWissel(oudeHist, datum);
  // Nieuwe persoon op deze stoel = nieuwe identiteit → vers persoon_id.
  const nieuwPid = nieuwPersoonId();
  // Voeg nieuwe entry toe.
  nieuweHist.push({
    voornaam, achternaam, code,
    vakantierecht: vr,
    parttime_factor: pf,
    in_dienst: inDienst || null,
    persoon_id: nieuwPid,
    van: datum,
    tot: null,
  });

  // Planner helpen: laat zien wat er vanaf de ingangsdatum al op deze stoel
  // gepland staat (blijft staan, maar hoort daarna bij de nieuwe persoon).
  // v3.29.0 (H2): eerst het datumvenster uitbreiden tot de laatste bestaande
  // roosterdag, anders telt de impact-preview alleen het geladen venster.
  if (window.zorgIndelingVensterTotEinde) await window.zorgIndelingVensterTotEinde(datum);
  const impW = impactVanaf(datum, [slotId]);
  if (impW.toew || impW.vak || impW.dienst || impW.wensen) {
    let msg = `Let op: vanaf ${formatDatum(datum, 'kort')} staat op stoel ${slotId} al gepland: ${impactTekst(impW)}.\n`
      + `Dat blijft op de stoel staan, maar hoort daarna bij ${code}.`;
    if (impW.nabij) msg += `\n\n⚠ ${impW.nabijeDagen.length} dag(en) hiervan liggen binnenkort.`;
    msg += `\n\nDoorvoeren?`;
    if (!(await dlgBevestig('Weet je het zeker?', msg))) return;
  }
  const voorSnap = snapshotStoelen([slotId]);
  try {
    assertBezettingGeldig(nieuweHist, slotId);
    await setDoc(doc(db, 'radiologen', slotId), {
      id: slotId,
      code, voornaam, achternaam,
      vakantierecht: vr,
      parttime_factor: pf,
      in_dienst: inDienst || null,
      persoon_id: nieuwPid,
      actief: true,
      isSlot: SLOTS.includes(slotId),
      bezetting_historie: nieuweHist,
    }, { merge: true });
    await registreerMutatie({
      type: 'wissel', stoelen: [slotId], voor: { [slotId]: voorSnap[slotId] }, ingangsdatum: datum,
      beschrijving: `Wissel op ${slotId}: ${code} · ${achternaam} per ${formatDatum(datum, 'kort')}`,
    });
    closeSheet();
    await dlgMeld('Gelukt', `Bezetting van ${slotId} aangepast: ${code} · ${achternaam} per ${formatDatum(datum, 'kort')}.`);
    if (window.__herlaadBeheer) await window.__herlaadBeheer();
  } catch (e) {
    await dlgMeld('Opslaan mislukt', e.message);
  }
};

// ==== Nieuwe stoel: losse actie, los van Wissel en →Vast =====================
// Expliciete, vindbare manier om een gloednieuwe vaste stoel aan te maken voor
// een radioloog die nog nergens in de app staat (geen bestaande waarnemer, geen
// bestaande stoel). Voorheen kon dit alleen impliciet via de "➕ Nieuwe stoel"-
// optie in de →Vast-dropdown van een waarnemer — verwarrend, want dat vereiste
// eerst een waarnemer aan te maken. Voor een bestaande waarnemer die je vast in
// dienst wilt nemen mét behoud van diens indeling/wensen, blijft →Vast (met de
// "➕ Nieuwe stoel"-optie erin) de juiste weg.
window.openNieuweStoelSheet = function() {
  const defDatum = vandaagIso();
  document.getElementById('sheetTitle').textContent = 'Nieuwe stoel aanmaken';
  document.getElementById('sheetSub').textContent = 'Een vaste stoel met een nieuwe radioloog, per ingangsdatum';
  document.getElementById('sheetBody').innerHTML = `
    <div class="form-info" style="margin-bottom: 12px; font-size: 12px;">
      Er komt een nieuwe kolom bij in het overzicht, zonder gekoppelde indeling of historie. Wil je in plaats daarvan een bestaande waarnemer vast in dienst nemen mét behoud van diens indeling, wensen en diensten? Gebruik dan <b>→ Vast</b> bij die waarnemer in de Waarnemers-sectie hieronder.
    </div>
    <div class="form-field"><label class="form-label">Code (initialen, max 4)</label><input type="text" class="input" id="nsCode" maxlength="4" placeholder="bv. AV"></div>
    <div class="form-field"><label class="form-label">Voornaam</label><input type="text" class="input" id="nsVoornaam" placeholder="Anna"></div>
    <div class="form-field"><label class="form-label">Achternaam</label><input type="text" class="input" id="nsAchternaam" placeholder="de Vries"></div>
    <div style="display: flex; gap: 12px;">
      <div class="form-field" style="flex: 1;"><label class="form-label">Parttime %</label><input type="number" class="input" id="nsPf" value="100" min="10" max="100" step="1"></div>
      <div class="form-field" style="flex: 1;"><label class="form-label">Vakantierecht</label><input type="number" class="input" id="nsVr" value="40" min="0" max="100" step="1"></div>
    </div>
    <div class="form-field"><label class="form-label">Ingangsdatum</label><input type="date" class="input" id="nsDatum" value="${defDatum}"></div>
    <div class="form-field"><label class="form-label">In dienst / senioriteit <span class="muted" style="font-weight:400;">(bepaalt kolomvolgorde, oudste = links)</span></label><input type="date" class="input" id="nsInDienst" value="${defDatum}"></div>
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.nieuweStoelDoorvoeren()">Aanmaken</button>
    </div>
  `;
  openSheet();
};

window.nieuweStoelDoorvoeren = async function() {
  const code = document.getElementById('nsCode').value.trim();
  const voornaam = document.getElementById('nsVoornaam').value.trim();
  const achternaam = document.getElementById('nsAchternaam').value.trim();
  const pf = Math.max(10, Math.min(100, parseInt(document.getElementById('nsPf').value, 10) || 100)) / 100;
  const vr = Math.max(0, Math.min(100, parseInt(document.getElementById('nsVr').value, 10) || 40));
  const datum = document.getElementById('nsDatum').value;
  const inDienst = document.getElementById('nsInDienst').value || datum;
  if (!code || !achternaam) { await dlgMeld('Controleer de invoer', 'Code en achternaam zijn verplicht.'); return; }
  if (!datum) { await dlgMeld('Controleer de invoer', 'Kies een ingangsdatum.'); return; }

  // Max 12 gelijktijdig actieve vaste stoelen (op de ingangsdatum) — zelfde
  // grens als bij →Vast met "➕ Nieuwe stoel".
  if (vasteRadsOpDatum(datum).length >= 12) {
    await dlgMeld('Niet mogelijk', 'Er zijn al 12 actieve stoelen op die datum — dat is het maximum. Hef eerst een stoel op (Vertrek).');
    return;
  }

  // v3.38.0: zit iemand met deze code en achternaam op of na de ingangsdatum
  // al op een andere stoel? Dan is het vrijwel zeker dezelfde persoon, en geeft
  // een nieuwe stoel hem een tweede plek in de app (zo ontstond GJG dubbel).
  const elders = zelfdePersoonElders({ code, achternaam, datum });
  if (elders) {
    const zelfde = await dlgBevestig('Zelfde persoon?',
      `${elders.code} · ${elders.achternaam} staat al op ${stoelNaam(elders.stoelId)} (${elders.van ? 'sinds ' + datumJ(elders.van) : 'vanaf het begin'}${elders.tot ? ', t/m ' + datumJ(elders.tot) : ''}).\n\nIs dit dezelfde persoon?`,
      'Ja, zelfde persoon', 'Nee, iemand anders');
    if (zelfde) {
      if (SLOTS.includes(elders.stoelId)) {
        closeSheet();
        await dlgMeld('Gebruik → Vast', `Dan maken we geen losse nieuwe stoel, maar zetten we ${elders.code} via → Vast op een nieuwe stoel. Zijn indeling, vakantie-V, diensten, wensen en account gaan dan mee, en hij staat maar één keer in de app.`);
        window.openMaakVastSheet(elders.stoelId, { naar: '__NIEUW__', datum, inDienst });
      } else {
        await dlgMeld('Geen nieuwe stoel nodig', `${elders.code} zit al op ${stoelNaam(elders.stoelId)}. Een tweede stoel zou hem twee keer in de app zetten. Er is niets aangemaakt.`);
      }
      return;
    }
  }

  if (!(await dlgBevestig('Weet je het zeker?', `Nieuwe stoel aanmaken voor ${code} · ${achternaam} per ${formatDatum(datum, 'kort')}?

Er komt een kolom bij in het overzicht.`))) return;

  const btn = document.querySelector('#sheetBody .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span>'; }

  try {
    // Vers, uniek stoel-id (nooit hergebruikt) — zelfde patroon als bij een
    // nieuwe stoel via →Vast.
    const nieuweId = 'VS' + Date.now().toString(36);
    const pid = nieuwPersoonId();
    await setDoc(doc(db, 'radiologen', nieuweId), {
      id: nieuweId, vaste_stoel: true, isSlot: false, type: 'radioloog',
      actief: true, code, voornaam, achternaam,
      vakantierecht: vr, parttime_factor: pf,
      in_dienst: inDienst || null,
      persoon_id: pid,
      bezetting_historie: [{
        voornaam, achternaam, code,
        vakantierecht: vr, parttime_factor: pf,
        in_dienst: inDienst || null,
        persoon_id: pid,
        van: datum, tot: null,
      }],
    }, { merge: true });
    await registreerMutatie({
      type: 'nieuweStoel', stoelen: [nieuweId], voor: { [nieuweId]: null }, ingangsdatum: datum,
      beschrijving: `Nieuwe stoel ${code} · ${achternaam} per ${formatDatum(datum, 'kort')}`,
    });
    closeSheet();
    await dlgMeld('Gelukt', `Nieuwe stoel aangemaakt: ${code} · ${achternaam} per ${formatDatum(datum, 'kort')}.`);
    renderGebView();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Aanmaken'; }
    await dlgMeld('Aanmaken mislukt', (e.message || e));
  }
};

// ==== Maak vast: waarnemer wordt vaste rad in stoel X =======================

// Preview: wat verschuift er als we W-slot per datum naar vaste stoel migreren?
function previewMigratie(vanSlot, naarSlot, datum) {
  let toew = 0, vakantie = 0, dienstD = 0, wensen = 0;
  Object.values(state.indelingMap).forEach(dag => {
    if (!dag?.datum || dag.datum < datum) return;
    if (dag.toewijzingen && dag.toewijzingen[vanSlot]) toew++;
    if (dag.vakantie_v && (vanSlot in dag.vakantie_v)) vakantie++;
    if (dag.dienst) {
      ['dag','avond','nacht'].forEach(s => {
        if (dag.dienst[s] === vanSlot) dienstD++;
      });
    }
  });
  (state.wensen || []).forEach(w => {
    if (w.radioloog_id === vanSlot && w.datum >= datum) wensen++;
  });
  const gebruikersGekoppeld = state.gebruikers.filter(g => g.radioloog_id === vanSlot).length;
  return { toew, vakantie, dienstD, wensen, gebruikersGekoppeld };
}

// vooraf (v3.38.0): { naar, datum, inDienst } — vooraf ingevuld, bv. vanuit
// "Nieuwe stoel" als blijkt dat het om deze waarnemer gaat.
window.openMaakVastSheet = function(wSlotId, vooraf = null) {
  const stoel = state.radiologen.find(r => r.id === wSlotId);
  if (!stoel || stoel.actief === false || !stoel.code) { dlgMeld('Niet mogelijk', 'Deze W-stoel is leeg.'); return; }

  const huidig = bezettingOpDatum(wSlotId, vandaagIso());
  const defDatum = vandaagIso();
  const opties = vasteRadsOpDatum(vandaagIso()).map(r => {
    return `<option value="${r.id}">${r.code || r.id} · ${esc(r.achternaam || '')} (vervangen)</option>`;
  }).join('') + `<option value="__NIEUW__">➕ Nieuwe stoel (kolom erbij)</option>`;

  document.getElementById('sheetTitle').textContent = `Maak ${huidig?.code || wSlotId} vast`;
  document.getElementById('sheetSub').textContent = `${esc(huidig?.achternaam || '')} verhuist van ${wSlotId} naar een vaste stoel`;

  document.getElementById('sheetBody').innerHTML = `
    <div class="form-info" style="margin-bottom: 12px; font-size: 12px;">
      <b>${huidig?.code || ''}</b> · ${esc(huidig?.achternaam || '')} (nu in ${wSlotId}) wordt per datum de bezetter van een vaste stoel. Toewijzingen, vakantie-V, diensten en wensen vanaf die datum verhuizen mee. Historie van vóór de datum blijft op ${wSlotId}.
    </div>
    <div class="form-field"><label class="form-label">Welke vaste stoel?</label>
      <select class="select" id="mvSlot">${opties}</select>
    </div>
    <div class="form-field"><label class="form-label">Ingangsdatum</label>
      <input type="date" class="input" id="mvDatum" value="${defDatum}" onchange="window.mvUpdatePreview('${wSlotId}')">
    </div>
    <div class="form-field"><label class="form-label">In dienst / senioriteit <span class="muted" style="font-weight:400;">(bepaalt kolomvolgorde, oudste = links)</span></label>
      <input type="date" class="input" id="mvInDienst" value="${huidig?.in_dienst || defDatum}">
    </div>
    <div id="mvPreview" class="form-info" style="font-size: 12px; margin-bottom: 12px;">Tik <b>Preview</b> om te zien wat er verschuift.</div>
    <div style="display: flex; gap: 8px;">
      <button class="btn" style="flex: 1;" onclick="window.mvUpdatePreview('${wSlotId}')">Preview</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.maakVastDoorvoeren('${wSlotId}')">Doorvoeren</button>
    </div>
    <button class="btn" style="width: 100%; margin-top: 8px;" onclick="window.closeSheet()">Annuleren</button>
  `;
  openSheet();
  if (vooraf) {
    const sel = document.getElementById('mvSlot');
    if (vooraf.naar && sel && [...sel.options].some(o => o.value === vooraf.naar)) sel.value = vooraf.naar;
    if (vooraf.datum) document.getElementById('mvDatum').value = vooraf.datum;
    if (vooraf.inDienst) document.getElementById('mvInDienst').value = vooraf.inDienst;
  }
};

window.mvUpdatePreview = async function(wSlotId) {
  const naarSlot = document.getElementById('mvSlot').value;
  const datum = document.getElementById('mvDatum').value;
  const el = document.getElementById('mvPreview');
  if (!datum || !naarSlot) { el.textContent = 'Kies stoel en datum.'; return; }
  // v3.29.0 (H2): venster uitbreiden zodat de preview alle roosterdata telt
  if (window.zorgIndelingVensterTotEinde) await window.zorgIndelingVensterTotEinde(datum);
  const p = previewMigratie(wSlotId, naarSlot, datum);
  const huidigDoel = bezettingOpDatum(naarSlot, datum);
  el.innerHTML = `
    Vanaf <b>${formatDatum(datum, 'kort')}</b> verhuizen:
    <ul style="margin: 6px 0 0 18px; padding: 0;">
      <li>${p.toew} toewijzingen</li>
      <li>${p.vakantie} vakantie-V markeringen</li>
      <li>${p.dienstD} dienst-velden</li>
      <li>${p.wensen} wensen</li>
      <li>${p.gebruikersGekoppeld} gekoppelde gebruiker(s)</li>
    </ul>
    ${huidigDoel ? `<div style="margin-top: 6px;">Huidige bezetter van <b>${naarSlot}</b> (${huidigDoel.code} · ${esc(huidigDoel.achternaam || '')}) wordt afgesloten op ${formatDatum(plusDagen(datum, -1), 'kort')}.</div>` : ''}
  `;
};

window.maakVastDoorvoeren = async function(wSlotId) {
  let naarSlot = document.getElementById('mvSlot').value;
  const datum = document.getElementById('mvDatum').value;
  const inDienst = document.getElementById('mvInDienst').value || datum;
  if (!datum || !naarSlot) { await dlgMeld('Controleer de invoer', 'Kies stoel en datum.'); return; }

  const nieuweStoel = (naarSlot === '__NIEUW__');
  if (!nieuweStoel && !isVasteStoel(naarSlot)) { await dlgMeld('Controleer de invoer', 'Ongeldige doel-stoel.'); return; }

  // Max 12 gelijktijdig actieve vaste stoelen (op de ingangsdatum).
  if (nieuweStoel && vasteRadsOpDatum(datum).length >= 12) {
    await dlgMeld('Niet mogelijk', 'Er zijn al 12 actieve stoelen op die datum — dat is het maximum. Hef eerst een stoel op (Vertrek).');
    return;
  }

  // v3.38.0: zit deze waarnemer op of na de datum al op een andere stoel
  // (bv. via "Nieuwe stoel")? Dan niet overnemen — dat kan zijn indeling daar
  // wissen — maar samenvoegen, stap voor stap.
  const wPersoon = (() => {
    const st = state.radiologen.find(r => r.id === wSlotId);
    const h = Array.isArray(st?.bezetting_historie) ? st.bezetting_historie : [];
    return h.find(e => !e.tot) || laatsteEntry(h) || st || {};
  })();
  const elders = zelfdePersoonElders({
    pid: wPersoon.persoon_id || null, code: wPersoon.code, achternaam: wPersoon.achternaam, datum, behalve: wSlotId,
  });
  if (elders) {
    const doen = await dlgBevestig('Staat al op een stoel',
      `${elders.code} · ${elders.achternaam} staat al op ${stoelNaam(elders.stoelId)} (${elders.van ? 'sinds ' + datumJ(elders.van) : 'vanaf het begin'}).\n\n`
      + `Overnemen zou hem twee keer in de app zetten, of zijn indeling daar wissen. Samenvoegen doet het goed: je ziet stap voor stap wat er gebeurt en er gaat niets verloren.`,
      'Samenvoegen', 'Annuleren');
    if (doen) { closeSheet(); await openSamenvoegenVoor(wSlotId, elders.stoelId, datum); }
    return;
  }

  const bevestiging = nieuweStoel
    ? `Maak ${wSlotId} vast op een NIEUWE stoel per ${formatDatum(datum, 'kort')}?\n\nEr komt een kolom bij. Toewijzingen, vakantie-V, diensten, wensen en gebruikerskoppeling vanaf die datum verhuizen mee.`
    : `Maak ${wSlotId} vast in ${naarSlot} per ${formatDatum(datum, 'kort')}?\n\nDe doelstoel toont vanaf die datum uitsluitend de indeling van ${wSlotId} (eventuele resten van de vorige bezetter worden gewist). Toewijzingen, vakantie-V, diensten, wensen en gebruikerskoppeling verhuizen mee. Niet ongedaan te maken zonder handmatig terugdraaien.`;
  if (!(await dlgBevestig('Weet je het zeker?', bevestiging))) return;

  const btn = document.querySelector('#sheetBody .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span>'; }

  try {
    // Snapshot vóór de migratie voor terugdraaien: wSlot bestaat al; de doelstoel
    // bestaat alleen als het GÉÉN nieuwe stoel is (bij nieuw = null → terugdraaien
    // verwijdert die stoel weer).
    const voor = { [wSlotId]: snapshotStoelen([wSlotId])[wSlotId] };
    if (nieuweStoel) {
      // Vers, uniek stoel-id (nooit hergebruikt). Eerst het lege stoel-document
      // met de vaste-stoel-markering aanmaken, daarna de persoon erop migreren.
      naarSlot = 'VS' + Date.now().toString(36);
      voor[naarSlot] = null;
      await setDoc(doc(db, 'radiologen', naarSlot), {
        id: naarSlot, vaste_stoel: true, isSlot: false, type: 'radioloog',
        actief: true, code: '', voornaam: '', achternaam: '', bezetting_historie: [],
      }, { merge: true });
    } else {
      voor[naarSlot] = snapshotStoelen([naarSlot])[naarSlot];
    }
    const inv = await migreerBezetting(wSlotId, naarSlot, datum, inDienst);
    await registreerMutatie({
      type: 'maakVast', stoelen: [wSlotId, naarSlot], voor, ingangsdatum: datum,
      roosterInvers: inv.roosterInvers, wensenInvers: inv.wensenInvers, gebruikersInvers: inv.gebruikersInvers,
      beschrijving: `→ Vast: ${wSlotId} → ${naarSlot} per ${formatDatum(datum, 'kort')}`,
    });
    closeSheet();
    await dlgMeld('Gelukt', nieuweStoel
      ? `${wSlotId} → nieuwe stoel doorgevoerd per ${formatDatum(datum, 'kort')}.`
      : `${wSlotId} → ${naarSlot} doorgevoerd per ${formatDatum(datum, 'kort')}.`);
    renderGebView();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Doorvoeren'; }
    await dlgMeld('Migratie mislukt', (e.message || e));
  }
};

// ==== Vertrek: vaste stoel verdwijnt per datum =============================

window.openVertrekSheet = function(slotId) {
  const huidig = bezettingOpDatum(slotId, vandaagIso());
  const defDatum = vandaagIso();
  document.getElementById('sheetTitle').textContent = `Vertrek ${huidig?.code || slotId}`;
  document.getElementById('sheetSub').textContent = 'De stoel verdwijnt vanaf de opgegeven datum';
  document.getElementById('sheetBody').innerHTML = `
    <div class="form-info" style="margin-bottom: 12px; font-size: 12px;">
      <b>${huidig?.code || ''}</b> · ${esc(huidig?.achternaam || '')} verlaat de stoel. Vanaf de vertrekdatum verdwijnt de kolom uit het overzicht; de historie van vóór die datum blijft zichtbaar.
    </div>
    <div class="form-field"><label class="form-label">Vertrekdatum <span class="muted" style="font-weight:400;">(vanaf deze dag is de stoel weg)</span></label>
      <input type="date" class="input" id="vtDatum" value="${defDatum}">
    </div>
    <div style="display: flex; gap: 8px; margin-top: 1rem;">
      <button class="btn" style="flex: 1;" onclick="window.closeSheet()">Annuleren</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="window.vertrekDoorvoeren('${slotId}')">Doorvoeren</button>
    </div>
  `;
  openSheet();
};

window.vertrekDoorvoeren = async function(slotId) {
  const datum = document.getElementById('vtDatum').value;
  if (!datum) { await dlgMeld('Controleer de invoer', 'Kies een vertrekdatum.'); return; }
  const stoel = state.radiologen.find(r => r.id === slotId);
  if (!stoel) { await dlgMeld('Niet mogelijk', 'Stoel niet gevonden.'); return; }
  if (!(await dlgBevestig('Weet je het zeker?', `Laat stoel ${slotId} vertrekken per ${formatDatum(datum, 'kort')}?\n\nDe kolom verdwijnt vanaf die datum. De historie ervóór blijft behouden.`))) return;

  // Planner helpen: wat staat er vanaf de vertrekdatum nog op deze stoel?
  // v3.29.0 (H2): eerst het datumvenster uitbreiden tot de laatste bestaande
  // roosterdag, anders telt de impact-preview alleen het geladen venster.
  if (window.zorgIndelingVensterTotEinde) await window.zorgIndelingVensterTotEinde(datum);
  const impV = impactVanaf(datum, [slotId]);
  if (impV.toew || impV.vak || impV.dienst || impV.wensen) {
    let msg = `Let op: vanaf ${formatDatum(datum, 'kort')} staat op stoel ${slotId} nog gepland: ${impactTekst(impV)}.\n`
      + `Na vertrek verdwijnt de kolom; die geplande gegevens blijven in de historie maar horen bij niemand meer.`;
    if (impV.nabij) msg += `\n\n⚠ ${impV.nabijeDagen.length} dag(en) hiervan liggen binnenkort.`;
    msg += `\n\nDoorvoeren?`;
    if (!(await dlgBevestig('Weet je het zeker?', msg))) return;
  }
  const voorSnap = snapshotStoelen([slotId]);
  // De bezetter is actief t/m de dag vóór de vertrekdatum.
  const dagVoor = plusDagen(datum, -1);
  const hist = Array.isArray(stoel.bezetting_historie) ? stoel.bezetting_historie.map(e => ({ ...e })) : [];
  if (hist.length === 0) {
    // Oud datamodel: maak een entry uit de top-level velden en sluit hem af.
    hist.push({
      voornaam: stoel.voornaam || '', achternaam: stoel.achternaam || '',
      code: stoel.code || slotId,
      vakantierecht: typeof stoel.vakantierecht === 'number' ? stoel.vakantierecht : 40,
      parttime_factor: typeof stoel.parttime_factor === 'number' ? stoel.parttime_factor : 1,
      in_dienst: stoel.in_dienst || null,
      persoon_id: stoel.persoon_id || null,
      van: null, tot: dagVoor,
    });
  } else {
    const open = hist.find(e => !e.tot);
    if (open) open.tot = dagVoor;
  }

  const btn = document.querySelector('#sheetBody .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span>'; }
  try {
    assertBezettingGeldig(hist, slotId);
    await setDoc(doc(db, 'radiologen', slotId), { bezetting_historie: hist }, { merge: true });
    closeSheet();
    await registreerMutatie({
      type: 'vertrek', stoelen: [slotId], voor: { [slotId]: voorSnap[slotId] }, ingangsdatum: datum,
      beschrijving: `Vertrek ${slotId} per ${formatDatum(datum, 'kort')}`,
    });
    await dlgMeld('Gelukt', `Stoel ${slotId} vertrekt per ${formatDatum(datum, 'kort')}.`);
    renderGebView();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Doorvoeren'; }
    await dlgMeld('Opslaan mislukt', (e.message || e));
  }
};

window.vertrekIntrekken = async function(slotId) {
  const stoel = state.radiologen.find(r => r.id === slotId);
  if (!stoel) { await dlgMeld('Niet mogelijk', 'Stoel niet gevonden.'); return; }
  const hist = Array.isArray(stoel.bezetting_historie) ? stoel.bezetting_historie.map(e => ({ ...e })) : [];
  if (hist.length === 0) { await dlgMeld('Niet mogelijk', 'Geen bezetting om te herstellen.'); return; }
  // Laatste (meest recente) entry zoeken via de canonieke helper.
  const e = laatsteEntry(hist);
  const li = e ? hist.indexOf(e) : -1;
  if (li < 0 || !e.tot) { await dlgMeld('Niet mogelijk', 'Deze stoel heeft geen vertrek om in te trekken.'); return; }
  if (!(await dlgBevestig('Weet je het zeker?', `Vertrek van ${e.code || slotId} (${esc(e.achternaam || '')}) intrekken?\n\nDe stoel wordt weer doorlopend actief en de kolom komt terug.`))) return;
  hist[li] = { ...e, tot: null };
  try {
    await setDoc(doc(db, 'radiologen', slotId), { bezetting_historie: hist }, { merge: true });
    await dlgMeld('Gelukt', `Vertrek van ${slotId} ingetrokken.`);
    renderGebView();
  } catch (err) {
    await dlgMeld('Herstellen mislukt', (err.message || err));
  }
};

// Doet de daadwerkelijke batch-migratie. Schrijft in <500-doc batches om
// firestore-limieten te respecteren.
async function migreerBezetting(vanSlot, naarSlot, datum, inDienst) {
  // v3.29.0 (H2): de migratie-loop hieronder itereert over state.indelingMap
  // vanaf `datum`. Zorg dat het datumvenster tot de laatste bestaande
  // roosterdag reikt, anders zou roosterdata buiten het venster stilzwijgend
  // niet meeverhuizen.
  if (window.zorgIndelingVensterTotEinde) await window.zorgIndelingVensterTotEinde(datum);
  // 1. Bezetting van vanSlot ophalen
  const vanStoel = state.radiologen.find(r => r.id === vanSlot);
  const vanHist = Array.isArray(vanStoel?.bezetting_historie) ? [...vanStoel.bezetting_historie] : [];
  if (vanHist.length === 0 && vanStoel) {
    vanHist.push({
      voornaam: vanStoel.voornaam || '',
      achternaam: vanStoel.achternaam || '',
      code: vanStoel.code || vanSlot,
      vakantierecht: typeof vanStoel.vakantierecht === 'number' ? vanStoel.vakantierecht : 40,
      parttime_factor: typeof vanStoel.parttime_factor === 'number' ? vanStoel.parttime_factor : 1,
      in_dienst: vanStoel.in_dienst || null,
      persoon_id: vanStoel.persoon_id || null,
      van: null, tot: null,
    });
  }
  const persoon = vanHist.find(e => !e.tot) || vanHist[vanHist.length - 1];
  if (!persoon) throw new Error('Geen persoon gevonden in ' + vanSlot);
  // Persoon_id loopt mee zodat de persoon over stoelen heen herleidbaar blijft.
  const pid = persoon.persoon_id || vanStoel?.persoon_id || nieuwPersoonId();

  // 2. Bezetting van naarSlot
  const naarStoel = state.radiologen.find(r => r.id === naarSlot);
  const naarHist = Array.isArray(naarStoel?.bezetting_historie) ? [...naarStoel.bezetting_historie] : [];
  if (naarHist.length === 0 && naarStoel) {
    naarHist.push({
      voornaam: naarStoel.voornaam || '',
      achternaam: naarStoel.achternaam || '',
      code: naarStoel.code || naarSlot,
      vakantierecht: typeof naarStoel.vakantierecht === 'number' ? naarStoel.vakantierecht : 40,
      parttime_factor: typeof naarStoel.parttime_factor === 'number' ? naarStoel.parttime_factor : 1,
      van: null, tot: null,
    });
  }

  // Sluit én clip alle entries op vanSlot en naarSlot per de dag vóór de
  // ingangsdatum (zelfde canonieke clipping als bij een Wissel), zodat er
  // nooit overlappende periodes achterblijven die de nieuwe bezetter
  // overschaduwen.
  const vanHistNieuw = clipHistorieVoorWissel(vanHist, datum);
  const naarHistNieuw = clipHistorieVoorWissel(naarHist, datum);
  // Voeg persoon toe als nieuwe open entry op naarSlot.
  naarHistNieuw.push({
    voornaam: persoon.voornaam || '',
    achternaam: persoon.achternaam || '',
    code: persoon.code || vanSlot,
    vakantierecht: typeof persoon.vakantierecht === 'number' ? persoon.vakantierecht : 40,
    parttime_factor: typeof persoon.parttime_factor === 'number' ? persoon.parttime_factor : 1,
    in_dienst: inDienst || persoon.in_dienst || null,
    persoon_id: pid,
    van: datum, tot: null,
  });

  // Invariant-bewaking vóór het wegschrijven: beide tijdlijnen moeten geldig
  // zijn (geen overlap, hooguit één lopende periode). Zo kan een bug in de
  // migratie de database nooit corrumperen.
  assertBezettingGeldig(naarHistNieuw, naarSlot);
  assertBezettingGeldig(vanHistNieuw, vanSlot);

  // 3. Update beide stoel-records
  const batch1 = writeBatch(db);
  batch1.set(doc(db, 'radiologen', naarSlot), {
    id: naarSlot,
    code: persoon.code || vanSlot,
    voornaam: persoon.voornaam || '',
    achternaam: persoon.achternaam || '',
    vakantierecht: persoon.vakantierecht ?? 40,
    parttime_factor: persoon.parttime_factor ?? 1,
    in_dienst: inDienst || persoon.in_dienst || null,
    persoon_id: pid,
    bezetting_historie: naarHistNieuw,
  }, { merge: true });
  batch1.set(doc(db, 'radiologen', vanSlot), {
    id: vanSlot,
    code: '', voornaam: '', achternaam: '',
    actief: false,
    in_dienst: null,
    persoon_id: null,
    isSlot: SLOTS.includes(vanSlot),
    bezetting_historie: vanHistNieuw,
  }, { merge: true });
  await batch1.commit();

  // 4. Migreer indelingen vanaf datum. "Schoon overnemen": de doelstoel toont
  // vanaf de ingangsdatum uitsluitend de indeling van de nieuwe bezetter.
  // - Had de waarnemer (vanSlot) op een dag een toewijzing → die verhuist naar
  //   de doelstoel (overschrijft een eventuele rest van de vertrekker).
  // - Had de waarnemer niets, maar de doelstoel wél (rest van de vertrekker) →
  //   die rest wordt gewist. Zo blijven er geen mengvormen staan.
  // Bij een nieuwe (lege) stoel is dit automatisch een no-op.
  const updates = [];
  // roosterInvers: per gewijzigde dag de ORIGINELE waarden van precies de
  // aangeraakte velden, zodat "Terugdraaien" de indeling exact herstelt.
  const roosterInvers = [];
  Object.values(state.indelingMap).forEach(dag => {
    if (!dag?.datum || dag.datum < datum) return;
    const upd = { datum: dag.datum };
    const herstel = {};
    let raak = false;

    const vanToew  = dag.toewijzingen && dag.toewijzingen[vanSlot];
    const naarToew = dag.toewijzingen && (naarSlot in dag.toewijzingen);
    if (vanToew) {
      upd[`toewijzingen.${naarSlot}`] = dag.toewijzingen[vanSlot];
      upd[`toewijzingen.${vanSlot}`] = deleteField();
      herstel[`toewijzingen.${vanSlot}`] = dag.toewijzingen[vanSlot];
      herstel[`toewijzingen.${naarSlot}`] = (naarSlot in dag.toewijzingen) ? dag.toewijzingen[naarSlot] : '__DEL__';
      raak = true;
    } else if (naarToew) {
      upd[`toewijzingen.${naarSlot}`] = deleteField();
      herstel[`toewijzingen.${naarSlot}`] = dag.toewijzingen[naarSlot];
      raak = true;
    }

    const vanVk  = dag.vakantie_v && (vanSlot in dag.vakantie_v);
    const naarVk = dag.vakantie_v && (naarSlot in dag.vakantie_v);
    if (vanVk) {
      upd[`vakantie_v.${naarSlot}`] = dag.vakantie_v[vanSlot];
      upd[`vakantie_v.${vanSlot}`] = deleteField();
      herstel[`vakantie_v.${vanSlot}`] = dag.vakantie_v[vanSlot];
      herstel[`vakantie_v.${naarSlot}`] = (naarSlot in dag.vakantie_v) ? dag.vakantie_v[naarSlot] : '__DEL__';
      raak = true;
    } else if (naarVk) {
      upd[`vakantie_v.${naarSlot}`] = deleteField();
      herstel[`vakantie_v.${naarSlot}`] = dag.vakantie_v[naarSlot];
      raak = true;
    }

    if (dag.dienst) {
      ['dag','avond','nacht'].forEach(s => {
        if (dag.dienst[s] === vanSlot) {
          upd[`dienst.${s}`] = naarSlot;
          herstel[`dienst.${s}`] = vanSlot;
          raak = true;
        }
      });
    }
    if (raak) { updates.push(upd); roosterInvers.push({ datum: dag.datum, herstel }); }
  });

  // Schrijf in chunks van 400 documenten per batch (Firestore-limiet 500).
  for (let i = 0; i < updates.length; i += 400) {
    const chunk = updates.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach(u => {
      const datumKey = u.datum;
      const data = { ...u };
      delete data.datum;
      batch.update(doc(db, 'indeling', datumKey), data);
    });
    await batch.commit();
  }

  // 5. Wensen migreren
  const wensUpdates = (state.wensen || []).filter(w => w.radioloog_id === vanSlot && w.datum >= datum);
  const wensenInvers = wensUpdates.map(w => ({ id: w.id, radioloog_id: vanSlot }));
  for (let i = 0; i < wensUpdates.length; i += 400) {
    const chunk = wensUpdates.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach(w => {
      batch.update(doc(db, 'wensen', w.id), { radioloog_id: naarSlot });
    });
    await batch.commit();
  }

  // 6. Gebruikers koppeling van vanSlot naar naarSlot
  const gebruikersUpdates = state.gebruikers.filter(g => g.radioloog_id === vanSlot);
  const gebruikersInvers = gebruikersUpdates.map(g => ({ id: g.id, radioloog_id: vanSlot }));
  for (const g of gebruikersUpdates) {
    await updateDoc(doc(db, 'gebruikers', g.id), { radioloog_id: naarSlot });
  }

  return { roosterInvers, wensenInvers, gebruikersInvers };
}
// Herlaad-hook voor de mutatie-module: na een terugdraaiing wordt het
// mutatie-logboek opnieuw geladen en de Beheer-view opnieuw getekend.
window.__herlaadBeheer = renderGebView;

// ==== App-instellingen handlers =============================================

// v3.37.0: keuzelijst in Indelen, apart voor pc ('pc') en telefoon/iPad ('tik').
window.zetIndelenKeuze = async function(soort, waarde) {
  if (!['pc', 'tik'].includes(soort) || !INDELEN_STANDEN.some(st => st.id === waarde)) return;
  try {
    await setDoc(doc(db, 'instellingen', 'ui'), { ['indelen_keuze_' + soort]: waarde }, { merge: true });
  } catch (e) {
    await dlgMeld('Opslaan mislukt', e.message);
    renderGebView(); // keuzevak terug naar wat er echt staat
  }
};

window.toggleJaaroverzicht = async function() {
  const nieuw = !window.TOON_JAAROVERZICHT;
  try {
    await setDoc(doc(db, 'instellingen', 'ui'), { toon_jaaroverzicht: nieuw }, { merge: true });
  } catch (e) {
    await dlgMeld('Opslaan mislukt', e.message);
  }
};

// ==== Gegevensbeheer handlers ================================================

window.verwijderVerlopenWensen = async function() {
  const vandaag = vandaagIso();
  try {
    const snap = await getDocs(query(collection(db, 'wensen'), where('datum', '<', vandaag)));
    if (snap.empty) { await dlgMeld('Niets gevonden', 'Geen verlopen wensen gevonden.'); return; }
    if (!(await dlgBevestig('Weet je het zeker?', `${snap.size} verlopen wens(en) gevonden (datum vóór ${formatDatum(vandaag, 'kort')}).\n\nVerwijderen?`))) return;
    const BATCH = 400;
    let verwijderd = 0;
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += BATCH) {
      const batch = writeBatch(db);
      docs.slice(i, i + BATCH).forEach(d => batch.delete(d.ref));
      await batch.commit();
      verwijderd += Math.min(BATCH, docs.length - i);
    }
    await dlgMeld('Gelukt', `${verwijderd} verlopen wens(en) verwijderd.`);
  } catch (e) {
    await dlgMeld('Mislukt', e.message);
  }
};

window.verwijderOudeGegevens = async function() {
  const grens = new Date();
  grens.setFullYear(grens.getFullYear() - 2);
  const grensdatum = grens.toISOString().slice(0, 10);

  const bevestig = (await dlgBevestig('Weet je het zeker?', `Gegevens ouder dan 2 jaar verwijderen?\n\n` +
    `Alles vóór ${formatDatum(grensdatum, 'kort')} wordt permanent gewist:\n` +
    `• Indeling-data\n• Wensen\n\n` +
    `Dit kan niet ongedaan worden gemaakt.`));
  if (!bevestig) return;

  try {
    let totaal = 0;

    // Indeling
    const indelingSnap = await getDocs(query(collection(db, 'indeling'), where('datum', '<', grensdatum)));
    if (!indelingSnap.empty) {
      const docs = indelingSnap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
        await batch.commit();
        totaal += Math.min(400, docs.length - i);
      }
    }

    // Wensen
    const wensenSnap = await getDocs(query(collection(db, 'wensen'), where('datum', '<', grensdatum)));
    if (!wensenSnap.empty) {
      const docs = wensenSnap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
        await batch.commit();
        totaal += Math.min(400, docs.length - i);
      }
    }

    if (totaal === 0) {
      await dlgMeld('Niets gevonden', 'Geen gegevens gevonden ouder dan 2 jaar.');
    } else {
      await dlgMeld('Gelukt', `${totaal} document(en) verwijderd (indeling + wensen vóór ${formatDatum(grensdatum, 'kort')}).`);
    }
  } catch (e) {
    await dlgMeld('Mislukt', e.message);
  }
};
