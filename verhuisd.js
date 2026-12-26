// De app is verhuisd. Haalt het rooster en de aanmelding van dit toestel en wijst naar
// het nieuwe adres. De service worker houdt deze uitleg vast.
//
// Let op: op sierkr.github.io staan meer apps, en die delen hun opslag. Alleen wat van
// Rooster is gaat weg.
(function () {
  var doel = 'https://roosterradiologie.nl/';
  var naam = doel.replace(/^https:\/\//, '').replace(/\/$/, '');

  // Een vakantiekeuze die nog onderweg was (zie views/vakantie.js) gaat niet mee
  // naar het nieuwe adres. Zeg dat, in plaats van hem stil te laten verdwijnen.
  function keuzesOnderweg() {
    try {
      var n = JSON.parse(localStorage.getItem('rooster_vak_onderweg')) || {};
      return Object.keys(n).map(function (k) { return String(n[k].datum || ''); })
        .filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).sort()
        .map(function (d) { return Number(d.slice(8)) + '-' + Number(d.slice(5, 7)) + '-' + d.slice(0, 4); });
    } catch (e) { return []; }
  }

  function wisOpslag() {
    var env = 'prod';
    // Naam van de Firestore-voorraad: firestore/[DEFAULT]/<project>[.<databank>]/main
    var voorraad = 'firestore/[DEFAULT]/rooster-radiologie/';
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k === 'rooster_toestel_gebruiker_' + env || k === 'rooster_afd_excel_' + env || k === 'rooster_afd_excel_v2_' + env
          || k === 'rooster_wissen_' + env || k.indexOf(voorraad) !== -1) localStorage.removeItem(k);
      });
    } catch (e) { /* geen opslag: dan valt er niets te wissen */ }
    try { indexedDB.deleteDatabase(voorraad + 'main'); } catch (e) { /* idem */ }

    // De aanmelding van Rooster, niet die van een andere app.
    function vanRooster(k) { return /^firebase:authUser:.*q7F91xoOA:\[DEFAULT\]$/.test(String(k)); }
    [function () { return localStorage; }, function () { return sessionStorage; }].forEach(function (f) {
      try { Object.keys(f()).filter(vanRooster).forEach(function (k) { f().removeItem(k); }); } catch (e) { /* idem */ }
    });
    try {
      var nieuw = false, open = indexedDB.open('firebaseLocalStorageDb');
      open.onupgradeneeded = function () { nieuw = true; };
      open.onsuccess = function () {
        var db = open.result;
        // Bestond hij niet, dan ook niet leeg achterlaten: een andere app op dit
        // adres zou daarin zijn eigen aanmelding niet kunnen bewaren.
        if (nieuw) { db.close(); indexedDB.deleteDatabase('firebaseLocalStorageDb'); return; }
        try {
          var tx = db.transaction('firebaseLocalStorage', 'readwrite');
          var st = tx.objectStore('firebaseLocalStorage'), q = st.getAllKeys();
          q.onsuccess = function () { q.result.filter(vanRooster).forEach(function (k) { st.delete(k); }); };
          tx.oncomplete = tx.onerror = tx.onabort = function () { db.close(); };
        } catch (e) { db.close(); }
      };
    } catch (e) { /* idem */ }
  }

  function el(soort, tekst, stijl) {
    var x = document.createElement(soort);
    if (tekst) x.textContent = tekst;
    if (stijl) x.style.cssText = stijl;
    return x;
  }

  function toon(keuzes) {
    var vak = el('main', '', 'max-width: 420px; margin: 0 auto; padding: 3rem 1.25rem;');
    vak.id = 'verhuisd';
    vak.appendChild(el('h1', 'De app is verhuisd', 'font-size: 22px; font-weight: 500; margin: 0 0 0.75rem;'));
    vak.appendChild(el('p', 'Het rooster staat nu op ' + naam + '. Log daar in met dezelfde inlognaam en hetzelfde wachtwoord.', 'margin: 0 0 1.25rem;'));
    var knop = el('a', 'Naar ' + naam, 'display: block; text-align: center; text-decoration: none;');
    knop.className = 'knop';
    knop.href = doel;
    vak.appendChild(knop);
    if (keuzes.length) {
      vak.appendChild(el('p', 'Let op: je vakantiekeuze van ' + keuzes.join(', ') + ' was nog niet opgeslagen. Kijk op het nieuwe adres of hij erin staat.', 'margin: 1.25rem 0 0; font-weight: 500;'));
    }
    vak.appendChild(el('h2', 'Stond de app op je beginscherm?', 'font-size: 16px; font-weight: 500; margin: 2rem 0 0.5rem;'));
    var lijst = el('ol', '', 'margin: 0; padding-left: 1.25rem;');
    ['Open ' + naam + ' in Safari (iPhone) of Chrome (Android).',
      'iPhone: tik op Deel en kies "Zet op beginscherm". Android: open het menu en kies "Toevoegen aan startscherm".',
      'Haal het oude icoon weg.'].forEach(function (t) { lijst.appendChild(el('li', t, 'margin-bottom: 6px;')); });
    vak.appendChild(lijst);
    vak.appendChild(el('p', 'Je agenda-link blijft gewoon werken. Op dit oude adres ben je uitgelogd en is het rooster van dit toestel gewist.', 'margin: 1.5rem 0 0; font-size: 13px; color: #5f5e5a;'));
    document.body.appendChild(vak);
  }

  var keuzes = keuzesOnderweg();
  wisOpslag();
  toon(keuzes);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(function () {});
  }
})();
