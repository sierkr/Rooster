## v3.46.1 — Kolom R ook op de telefoon begrensd; tekst van P, Q, R in de regel

Aanleiding: Sierk in test (10 dec 2026): "R in 2026 is nog steeds te breed
… In ieder geval stuk breder dan kolom S" — "Op pc niet, iphone wel". In
3.46.0 gold de grens voor R alleen op de pc; op de telefoon bleef alles zoals
het was, ook R (gemeten in de nabootsing, iPhone staand met een tekst van 57
tekens: R 310 breed, Dagopmerking 90). De wens "Geef meteen kolom R een
maximale breedte" gold voor R overal. Besluit Sierk (JA BOUWEN, 10 dec
2026), plan A t/m E. Bevat 3.46.0.

- **A.** Op de telefoon (en in een pc-venster smaller dan 600) is R zo breed
  als de langste tekst van het jaar, hooguit zo breed als Dagopmerking. De
  tekst staat in een eigen vakje (`.ind-r-tekst`, zoals `.ind-opm-tekst`)
  dat niet meetelt voor de breedte; `pasBreedteAan()` zet de breedte op de
  kop van R. Langer = puntjes.
- **B.** De regel boven het raster toont bij een cel in P, Q, R of
  Dagopmerking de tekst zelf ("R do 11-03 Interventie: …"). Past hij niet,
  dan opent **Hele tekst** een venster met alles (alleen lezen). De regel
  blijft één regel hoog, dus het raster verspringt niet. Lege cel: de oude
  uitleg.
- **C.** Verder niets veranderd op de telefoon of de pc.

Gemeten (nagebootste databank): 175 unit-tests; `proef-passend.py` 47 van 47
(nieuw: iPhone staand en liggend R ≤ Dagopmerking en de andere kolommen even
breed als in 3.45.0, lege R even smal als in 3.45.0, regel, Hele tekst,
typen met de vinger); `proef-indelen.js` gelijk aan 3.45.0;
`proef-dagopmerking.js` 47/47; `proef-celopmerking.js` 70/70. Niet gemeten:
een echte iPhone met Safari.

## v3.46.0 — Indelen past op een pc in de breedte; kolom R begrensd

Aanleiding: foto van Sierk (10 dec 2026) van Indelen op een laptop: "teveel
uitgerekt". Indelen had als enige tabblad geen breedtegrens, terwijl het
rooster zelf klein bleef: tabbladen, de regel boven het raster en het
terugdraaiblok liepen over het hele scherm, rechts van het rooster bleef een
leeg wit vlak. Wens: "voorkomen dat er horizontaal geschoven moet worden.
Ook als er in de toekomst nog een kolom bij komt" en "Geef meteen kolom R
een maximale breedte". Besluit Sierk (JA BOUWEN, 10 dec 2026), plan A t/m H.

- **A. Passend in de breedte** (`app/passend.js`, rekenwerk met unit-tests):
  op een pc en tablet verdelen de kolommen samen de hele breedte van het
  schuifvak (`table-layout: fixed` met een `<colgroup>`). Venster groter of
  kleiner, of een kolom erbij: het past zich vanzelf aan.
- **B. Letters** groeien mee van 12 tot hooguit 14,4 (rijen even hard). Op
  een laptop van 1536 breed: 16 dagen in beeld in plaats van 19.
- **C. Ondergrens:** niet kleiner dan 0,7 keer de gewone breedte en letters
  9,6; daaronder komt het schuiven terug (op 1536 breed pas bij 29 extra
  kolommen als R op zijn breedst is).
- **D. Heel breed scherm:** hooguit 1,6 keer; het rooster staat dan in het
  midden en tabbladen en regel worden even breed (`--ind-max` op `.app`,
  alleen zolang Indelen open is).
- **E. Kolom R (Interventie):** zo breed als de langste tekst van het jaar
  (concept meegeteld), minstens als P en Q, hooguit als Dagopmerking.
  Langer = puntjes; de hele tekst staat in het hulpvenstertje met de muis
  erboven.
- **F. P en Q:** vaste smalle breedte; langere tekst ook met puntjes en het
  hulpvenstertje.
- **G. Niet veranderd:** de telefoon, staand én liggend (de korte kant van
  het scherm telt), een pc-venster smaller dan 600, de andere tabbladen,
  kleuren, typen, plakken, publiceren. Het brede invoervak van de
  Dagopmerking blijft buiten de cel steken, maar niet meer buiten het
  venster (anders kwam er alsnog een schuifbalk).

Gemeten (nagebootste databank, headless Chromium): 175 unit-tests (13
nieuw); `indelen-proef/proef-passend.py` 28 van 28 (laptop 1536, schuifbalk
zoals Windows, 1280, 3000, venster smaller en weer breder, iPhone staand en
liggend gelijk aan 3.45.0, iPad staand, 3/28/29 kolommen erbij, typen in
Dagopmerking en R); `proef-indelen.js` 109 van 111, gelijk aan 3.45.0 (de
twee bekende 30-dagen-controles); `proef-dagopmerking.js` 47 van 47;
`proef-celopmerking.js` 70 van 70. Niet gemeten: Chrome op Windows zelf, de
laptop van Sierk, een echte iPad (staand worden de vakjes daar kleiner dan
in 3.45.0), Safari.

## v3.45.0 — Opmerking bij een cel in Indelen, meldingen, oud Excel-bestand

Aanleiding: in week 52 stonden driehoekjes met "Fransen: clinix" (Excel-
notities van de indeler; Excel zet de schrijversnaam er zelf voor) die in
Indelen niet te lezen of te wijzigen waren, en op 25 en 26 december stond
het driehoekje van de dagopmerking rechts (8 dec 2026). Besluit Sierk
(JA BOUWEN, 8 dec 2026), plan A t/m L.

- **A. Overzicht, feestdag:** het driehoekje van een dagopmerking staat weer
  linksboven. De regel `.feestdag-cel > *` (feesthoedje) zette het op
  `position: relative`; `.feestdag-cel > .opm-marker` zet het terug.
- **B. Indelen, regel boven het raster:** kies één cel van een radioloog en
  de opmerking staat erin (ook op een telefoon, waar "muis erboven" niet
  werkt), met de knop **Wijzig** of **Opmerking erbij**. Bij een blok, een
  extra kolom of nog niets gekozen: een korte uitleg. Vaste hoogte, dus het
  raster verspringt niet.
- **C. Venster** (`vraagOpmerking()` in `app/dialoog.js`): de hele opmerking
  in een tekstvak van meerdere regels; Enter is daar een nieuwe regel (geldt
  voor elk tekstvak in een venster); Opslaan, Leegmaken, Annuleren. Ongewijzigd
  opslaan zegt "Niets veranderd".
- **D. Concept:** de opmerking gaat als sleutel `<datum>|_celopm:<stoel>` in
  het concept (`app/concept.js`), met dezelfde Ongedaan, Concept weggooien
  en Publiceren als een code. Paars driehoekje zolang hij in het concept
  staat. `dagMetConcept` zet `cel_opmerkingen` (de hele map: rooster van nu
  met de wijziging erin) alleen als er een opmerking in het concept staat.
- **E. Publiceren** noemt hoeveel opmerkingen bij een cel veranderen en wie
  daarvoor een melding krijgt.
- **F. Melding voor de radioloog** bij een nieuwe, gewijzigde of weggehaalde
  opmerking bij zijn cel, binnen 30 dagen: in Overzicht (`app/save.js`, tot
  3.44.0 altijd `gezien: true`), bij Publiceren en bij een import
  (`schrijfDagenWeg`). Record in `wijzigingen` met `veld: 'cel_opmerking'`
  en tekst als van/naar (de databankregels stonden dat al toe).
- **G/H. Wat de radioloog ziet:** op zijn eigen cel wordt het rode driehoekje
  groter en knippert het (ook als de opmerking weg is) tot hij op Gezien
  tikt; het paneel toont "Nieuwe opmerking", "Opmerking gewijzigd" of
  "Opmerking weggehaald" met Was en Nu. De oranje teller telt mee. Collega's
  zien het stilstaande driehoekje.
- **I.** Het oranje driehoekje (gewijzigde code) is groter en knippert ook.
  "Beperk beweging" aan: niets knippert, alleen groter.
- **J. Import:** voorbeeld en bevestiging zeggen hoeveel opmerkingen binnen
  30 dagen veranderen en hoeveel radiologen een melding krijgen, met het
  advies te annuleren als dat veel meer is dan verwacht.
- **K. Import, oud bestand:** de exporttijd uit het verborgen blad
  `_RoosterApp` (A3) wordt vergeleken met het logboek (publicaties, andere
  imports, terugdraaiingen) en met `wijzigingen`; voorbeeld en bevestiging
  waarschuwen met aantallen en de cellen die zeker teruggezet worden. Bij een
  bestand zonder watermerk: "de app kan niet zien hoe oud het is", met de
  laatste activiteit. Niet te lezen: "niet na te gaan", nooit "niets".
- **L. Import, alle verschillen:** codes, P, Q, R, dagopmerking en
  opmerkingen bij een cel, met codes in plaats van stoel-id's in de lijst.
  Rekenwerk in het nieuwe `app/importverschil.js` (in de service worker).
- Niet veranderd: de import blijft "Excel = waarheid"; de export; de
  dagopmerking; de databankregels; de Cloud Functions.
- Gemeten: 162 unit-tests (15 nieuw, `tests/unit/celopmerking.test.mjs`);
  browserproef `indelen-proef/proef-celopmerking.js` 70 van 70 op de
  nagebootste databank; `proef-dagopmerking.js` 47 van 47; de Indelen-proef
  gelijk aan 3.44.0 (dezelfde twee 30-dagen-controles falen op beide);
  export cel voor cel gelijk aan 3.44.0 (op versie en tijd na); de import
  van het Excel van april in 3.44.0 en 3.45.0 gelijk op de nieuwe
  meldingen voor opmerkingen na. Niet gemeten: de echte databank, een echte
  iPhone of Safari, of Microsoft Excel notities verandert bij opslaan.

## v3.44.0 — Indelen: kolom Dagopmerking

Aanleiding: de vraag hoe je een dagopmerking maakt vanuit het tabblad
Indelen; dat kon alleen in de kalender van Overzicht (3 dec 2026). Besluit
Sierk (JA BOUWEN, 3 dec 2026): een kolom waarin je de opmerking typt, die bij
Publiceren op de juiste dag in Overzicht komt; de kolom zo breed dat het
woord "Dagopmerking" helemaal te zien is.

- **Kolom "Dagopmerking"** direct na P, Q en R — zoals kolom S in de Excel.
  Typen, plakken, leegmaken en ongedaan maken zoals in P, Q en R: eerst
  concept, met **Publiceren** naar het rooster (veld `opmerking` van de dag,
  dezelfde als in de kalender). Staat hij niet in het concept, dan blijft de
  opmerking bij publiceren onaangeroerd.
- **Breedte:** de kop bepaalt de breedte; een langere opmerking loopt uit op
  puntjes, de hele tekst staat in de muis-tekst. Tijdens het typen is het
  vak breder (op een telefoon tot de vaste datumkolom).
- **Meerdere regels:** in de cel op één regel. Openen en zonder wijzigen
  afsluiten laat de opmerking met zijn regels staan; wijzigen in de cel zet
  de regels met een spatie aan elkaar.
- **Publiceren** noemt hoeveel dagopmerkingen er veranderen en hoeveel
  radiologen als nieuw zien; een opmerking die intussen in de kalender is
  gewijzigd staat bij "intussen gewijzigd". Wie publiceert, heeft zijn eigen
  opmerkingen gelezen (`markeerOpmerkingenGelezen()` in `app/save.js`, één
  schrijfactie). Radiologen zien ze als nieuw, zoals vanuit de kalender.
- **Klembord:** een cel met een regeleinde, tab of aanhalingsteken wordt
  gelezen en geschreven zoals Excel het doet (tussen aanhalingstekens). Tot
  3.43.0 schoof een opmerking van twee regels uit Excel de rest van het
  geplakte blok een rij op.
- Niet veranderd: de kalender, de Excel-import en -export, de meldingen over
  gewijzigde diensten, de databankregels.
- Gemeten: 147 unit-tests; browserproef op de nagebootste databank
  (`indelen-proef/proef-dagopmerking.js`, 47 punten: breedte, typen,
  plakken uit Excel, publiceren, Overzicht als beheerder en als radioloog,
  wissen, terugdraaien, telefoon); de bestaande Indelen-proef gelijk aan
  3.43.0 op de nieuwe laatste kolom na. Niet gemeten: de echte databank, een
  echte iPhone of Safari, plakken uit het echte Microsoft Excel.

## v3.43.0 — Inlognaam zichtbaar in Beheer › Gebruikers

Aanleiding: Gerwin was zijn wachtwoord kwijt; na de reset was zijn
inlognaam nergens in de app af te lezen (21 nov 2026). Besluit Sierk
(JA BOUWEN, 21 nov 2026).

- Onder elke gebruiker staat "Inlognaam: …", precies zoals hij hem intypt.
  Bij een @rooster.intern-adres alleen het deel vóór de @ (het inlogscherm
  plakt de rest er zelf achter); bij een ander adres het hele adres.
- `inlogNaam()` in `app/helpers.js`, met unit-test.
- Niet veranderd: inloggen zelf, accounts, rechten.

## v3.42.0 — Vinkje "Letter zwart" per functie

Aanleiding: rood is een twijfelgeval voor de letterkleur (Sierk en Gerwin,
21 nov 2026). Besluit Sierk (JA BOUWEN, 21 nov 2026): vinkje aan = zwart,
uit = wit; bij het kiezen van een kleur zet de app het vinkje op de
automatische keuze.

- **Beheer › Regels, functietabel:** kolom "Letter zwart". Een nieuwe kleur
  zet het vinkje meteen op de automatische keuze (helderheid > 160 = zwart);
  daarna kan de beheerder het omzetten. Opslaan schrijft `letter_zwart`.
- **Zonder `letter_zwart`** (functies die nog niet zo zijn opgeslagen) geldt
  de automatische keuze, precies zoals tot nu toe.
- **App** (`injecteerNieuweKleuren`) en **Excel** (vaste opmaak én de
  meekleurende opmaak) gebruiken `letterZwart()` uit `app/helpers.js`. In de
  Excel volgen varianten (3W, YYW) het vinkje van hun letter, net als de kleur.
- Niet veranderd: kleuren, import, beveiligingsregels, wie het mag aanpassen.

## v3.41.0 — Excel-export: elke functie haar eigen kleur

Aanleiding: Gerwin (20 nov 2026) vond de W van de weekradioloog in de Excel
slecht te zien, vooral in de weekenden. Gemeten in live (21 nov 2026): de W
staat op #ff7a6e, maar de export kleurde hem #eeedfe, het bijna witte lila
van YYW. Op de grijze weekenddagen viel dat weg. Besluit Sierk (JA BOUWEN,
21 nov 2026): repareren; als de Excel niet precies gelijk kan zijn aan de
app, gaat leesbaarheid voor.

- **`kleurPerHoofdletter()`** (nieuw, `app/helpers.js`): de functie met
  precies de letter-code (W) bepaalt de kleur van die letter in de Excel.
  Alleen als die er niet is, telt een variant (3W, .WB, YYW). Tot nu toe won
  de laatste in de lijst, ongeacht welke dat was.
- Ook B (werd het geel van "bo"), A, O en T krijgen nu hun eigen kleur.
- Varianten (3W, YYW enz.) krijgen in de Excel de kleur van hun letter, zoals
  al zo was. In de app houden ze hun eigen kleur.
- Unit-test `tests/unit/kleuren.test.mjs` met de volgorde uit live.
- Niet veranderd: de app zelf, de kleuren in de database, de regel voor de
  letterkleur (zwart op licht, wit op donker), de import.

## v3.40.0 — Firebase in de servercode bijgewerkt

Aanleiding: het onderhoudsrapport van pc-wacht (8 november 2026) meldde
firebase-admin 12.7.0 → 14.5.0 en firebase-functions 5.1.1 → 7.4.0 als grote
stap. Besluit Sierk (JA BOUWEN, 8 nov 2026): bijwerken in een eigen versie,
verder niets.

- **`Rooster-functions/functions/`**: firebase-admin ^14.5.0 en
  firebase-functions ^7.4.0; `package-lock.json` opnieuw opgebouwd.
- **Lock en package.json klopten niet meer met elkaar.** Sinds 3.39.0 vroeg
  `package.json` om admin 13 en functions 6, maar de lock stond nog op 12.7.0
  en 5.1.1. `npm ci` weigerde daardoor (gemeten 8 nov 2026); `uitrollen.sh`
  gebruikt `npm install` en merkte het niet. Nu staan ze gelijk, en `npm ci`
  lukt.
- De code zelf hoefde niet te veranderen: hij gebruikte al de nieuwe
  schrijfwijze (`firebase-admin/app`, `/auth`, `/firestore`, `/storage` en
  `firebase-functions/v2`). De foutcodes waar de code op let
  (`auth/email-already-exists`, `auth/invalid-email`, `auth/user-not-found`)
  bestaan in admin 14 nog precies zo (nagelezen in de bron).
- Node blijft 22 (admin 14 vraagt 22 of hoger).
- Versienummer: `sw.js`, `config.js` en de beheerdershandleiding.

Wat níet verandert: de app in de browser, de schermen, de databankregels, de
gegevens.

Gemeten (8 nov 2026, cloudsessie): unit-tests groen; een rooksproef tegen de
Firebase-emulator (auth, firestore, functions; de opslag nagebootst) met 17
controles — gebruiker aanmaken, dubbel e-mailadres, te kort wachtwoord, zonder
inloggen, wachtwoord resetten, verwijderen, backup maken/lijst/ophalen, een
test-backup nooit in live, de audit-trigger en de agenda-feed. 17/17 op 3.39.0
(admin 13.10.0, functions 6.6.0, zoals `npm install` het uitrol) én 17/17 op
3.40.0 (admin 14.5.0, functions 7.4.0).

Niet getest: de echte Firebase-cloud en de echte opslag (Storage). De
functies gaan alleen mee met `uitrollen.sh live` (gedeeld project). Steekproef
na live: Beheer › Control › Backup → "Nu backup maken", en de lijst ziet hem.

## v3.39.0 — Online backup zonder wachtwoord, elke nacht automatisch

Wens Sierk (31 oktober 2026): de backup koppelen aan de beheerder, zonder
eigen wachtwoord, en automatisch laten maken en online bewaren. Advies en
besluit: in Firebase (niet op GitHub: de repo's zijn openbaar en het zijn
persoonsgegevens).

- **Server-kant** (`Rooster-functions/functions/`): `backupMaken`,
  `backupLijst`, `backupOphalen` (alleen beheerders, gecontroleerd in de
  database waar het om gaat) en `nachtBackup` (elke nacht 03:15 Amsterdamse
  tijd, live). Backups gaan als één JSON-bestand naar de opslag van het eigen
  project (`rooster-radiologie.firebasestorage.app`, map `backups/prod/` of
  `backups/test/`). Bewaard 30 dagen; de nieuwste vijf blijven altijd. Een
  test-backup kan nooit in live worden teruggezet. Het rekenwerk staat in
  `backup-kern.js`, los van Firebase, met unit-tests.
- **Geen wachtwoord meer** voor de gewone backup: alleen een ingelogde
  beheerder kan backups maken, zien en terugzetten. Google versleutelt de
  opslag zelf, net als de database. Tijdstempels komen bij terugzetten weer
  als echte tijdstempel terug.
- **Vóór elke import en publicatie** automatisch een online backup, ook in
  test (elk in de eigen omgeving). Geen wachtwoordvraag meer; mislukt de
  backup, dan vraagt de app of je door wilt (zoals sinds 3.33.1).
- **Beheer › Control › Backup**: knop "Nu backup maken", lijst met backups
  (datum, reden, grootte) en per backup "Terugzetten". Vóór het terugzetten
  maakt de app eerst een backup van nu. In test staan twee lijsten: test, en
  live (een live-backup in test zetten om te oefenen). In live een
  waarschuwing als de laatste backup ouder is dan twee dagen — dan loopt de
  nachtbackup niet.
- **Downloaden met wachtwoord** blijft bestaan, als kopie buiten Google (alleen
  live); oude bestanden blijven terug te zetten.
- Taalfout: "1 dag staat nog op W1" (was "staan").
- Eenmalig nodig: in de Firebase-console Opslag (Storage) aanzetten. Gemeten
  31 okt 2026: die stond nog niet aan (de opslag gaf "Not Found"). Zolang dat
  niet is gebeurd, meldt de app dat in gewone taal.

Gemeten: unit-tests 131/131 (7 nieuw voor de backup-kern, met nep-opslag);
de functies laden met firebase-functions 6.6.0 en firebase-admin 13.10.0
(regio europe-west1, nachtschema "15 3 * * *" Europe/Amsterdam). Browserproef
op de nagebootste Firebase met een nagespeelde server: 34 controles (Backup-tab
in test en live, nu backup maken, live-backup in test zetten en weer terug,
tijdstempel blijft tijdstempel, import zonder wachtwoordvraag, opslag uit,
server-kant nog niet uitgerold, telefoonbreedte). Proef dubbele persoon
71/71, proef Indelen 111/111, export identiek aan 3.35.2; import gelijk op de
bekende verschillen plus de nieuwe backup-regel. Foutcontrole schoon.
Niet gemeten: de echte server-kant (Cloud Functions, opslag, nachtschema) —
die kan pas na de uitrol naar live; of het standaard-serviceaccount van de
functies in de opslag mag schrijven.

## v3.38.0 — Eén persoon op twee stoelen: zien, samenvoegen, voorkomen; Backup-tab

Aanleiding (31 oktober 2026): GJG stond in live twee keer in de app. Hij zat
als waarnemer op W1 (sinds 6 jul 2026, nooit afgesloten) en kreeg via "Nieuwe
stoel" per 1 nov 2026 een tweede, vaste stoel met een eigen persoon-id. W1
had 5 dagen in november, de nieuwe stoel 43 dagen in 2027. Wens Sierk: de app
ziet zo'n fout en begeleidt de indeler stap voor stap om er weer één persoon
van te maken — automatisch, maar zó dat hij weet wat er gebeurt.

- **Controle** (`app/dubbel.js`, alleen rekenwerk): dezelfde persoon (zelfde
  persoon-id, of zelfde code + achternaam) op twee stoelen tegelijk, en
  "losse dagen": rooster dat op een stoel achterbleef nadat iemand daar
  stopte, terwijl hij op een andere stoel doorwerkt. Plaatshouders als
  "W1 · W1" en lege W-stoelen tellen niet als persoon.
- **Waarschuwing** voor beheerders bovenaan Overzicht, Indelen en Beheer ›
  Stoel bezetting: "GJG staat twee keer in de app — Oplossen".
- **Samenvoegen** in vier stappen (`app/views/samenvoegen.js`): (1) wat de app
  ziet: beide stoelen, periode, ingeplande dagen, vakantie-V, diensten,
  wensen, account; (2) welke stoel blijft en vanaf welke datum — voorstel:
  de vaste stoel, vanaf de dag dat hij daar begon; een onmogelijke datum
  wordt uitgelegd en blokkeert Volgende; (3) botsingen: dagen waarop beide
  stoelen iets hebben, per dag kiezen (voorstel: de blijvende stoel; ook
  "Overal …"); (4) samenvatting, dan één knop.
- Wat Samenvoegen doet: de oude stoel sluit op de dag vóór de datum (of
  verdwijnt helemaal als hij alleen voor deze persoon was); indeling,
  vakantie-V, cel-opmerkingen, diensten, wensen, conceptcellen van Indelen en
  het account verhuizen; één persoon-id (dat van zijn eerste periode), zodat
  de loopbaan waarnemer → vast zichtbaar blijft. Kiest de indeler een latere
  datum dan de start op de blijvende stoel, dan gaan de tussenliggende dagen
  naar de oude stoel. Nergens wordt iets gewist zonder dat het in stap 3 is
  gekozen.
- **Terugdraaien**: het terugdraai-record wordt vastgelegd vóórdat er iets
  geschreven wordt (`legMutatieVast`); lukt dat niet, dan gebeurt er niets.
  Terugdraaien via Recente stoel-wijzigingen zet stoelen, rooster, wensen,
  accounts én conceptcellen exact terug (`conceptInvers`, nieuw in
  `terugdraaiMutatie`). Type in het logboek: "Dubbele persoon samengevoegd".
- **Voorkomen**: "Nieuwe stoel" met een code + achternaam die op of na de
  ingangsdatum al op een andere stoel zit, vraagt "Zelfde persoon?". Ja bij
  een waarnemer → → Vast staat klaar (nieuwe stoel, zelfde datum); ja bij een
  vaste stoel → er wordt niets aangemaakt. "→ Vast" voor iemand die al op een
  andere stoel zit, gaat via Samenvoegen in plaats van overnemen.
- **Backup** heeft een eigen tab: Beheer › Control › Backup (naast Regels,
  Overige instellingen en Logboek). De kaart Database-backup is daarheen
  verhuisd.
- Niet veranderd: wissels tussen verschillende personen, vertrek zonder
  opvolger, concept/publiceren. Er is niets aan de live-gegevens veranderd;
  GJG wordt opgelost met de nieuwe knop.

Gemeten (browserproef, Chromium, nagebootste Firebase met de GJG-situatie
uit live): 71 controles groen — waarschuwing op drie plekken, Backup-tab,
samenvoegen zoals in live (W1 stopt 31 okt, 5 dagen naar de vaste stoel,
één persoon-id), terugdraaien exact, een variant met botsing + dienst +
vakantie-V + opmerking + wens + account + conceptcel en weer exact terug,
voorkomen bij → Vast en Nieuwe stoel, telefoonbreedte zonder zijwaarts
scrollen; losse-dagen-variant apart doorgelopen. Unit-tests 124/124 (15
nieuw). Bestaande proef Indelen 111/111; export identiek aan 3.35.2; import
geeft hetzelfde resultaat als sinds 3.36.0 (enige verschil met 3.35.2 blijft
de bewuste meldingen-fix). Foutcontrole schoon.
Niet gemeten: de echte database en de firestore.rules-tests (draaien in
GitHub Actions; er is geen regel veranderd).

## v3.37.0 — Indelen: keuzelijst naast typen, ook kopiëren en plakken op de telefoon

Wens Sierk (30 oktober 2026): naast vrij typen een keuzelijst bij het kiezen
van een cel, en kopiëren/plakken op een iPhone. Na een klikbaar voorbeeld
van drie vormen: **alle drie, standaard het menu bij de cel, te kiezen in
Beheer › Control › Overige instellingen, inclusief "uit"** — apart voor de pc
en voor telefoon/iPad.

- Instelling: `instellingen/ui` `indelen_keuze_pc` en `indelen_keuze_tik`,
  waarden `menu` | `balk` | `blad` | `uit`; niets ingesteld = `menu`
  (`INDELEN_STANDEN` in state.js). Geldt voor alle beheerders.
- **Menu bij de cel** (standaard): opent na een klik of tik, naast de
  gekozen cel(len) zodat de kolom eronder vrij blijft; past dat niet
  (telefoon), dan eronder of erboven. Codes, Typen, Leeg, Kopieer, Plak,
  "Blok kiezen vanaf hier". Een code vult de cel en het menu gaat mee naar de
  cel eronder; op een blok vult het het hele blok. Een toets of typen sluit
  het menu. Met de vinger: eerste tik = menu, tweede tik = typen.
- **Balk boven het raster**: dezelfde knoppen vast; Blok als aan/uit-knop.
- **Onderblad**: het venster van Overzicht (1 code = hele dag, 2 = ochtend/
  middag), met Leeg/Kopieer/Plak en "Opslaan, volgende ↓". Alles gaat naar
  het concept, niet rechtstreeks het rooster in.
- **Uit**: alleen typen, zoals 3.36.1.
- Codes: `gangbareFuncties()` in helpers.js — dezelfde lijst als de
  keuzelijst in Overzicht, die er nu ook gebruik van maakt (gemeten: zelfde
  codes in dezelfde volgorde als 3.35.2). In P, Q, R geen codeknoppen.
- Kopieer/Plak: het klembord van het toestel (`navigator.clipboard`),
  meteen binnen de tik (iOS eist dat). Lukt lezen niet, dan het laatst in de
  app gekopieerde, met een melding. Plakken deelt de code met Ctrl+V.
- Korte meldingen onderin beeld (gekopieerd, blok kiezen, …).

Gemeten (browserproef, Chromium, nagebootste Firebase): 111 controles groen,
waarvan 34 nieuw voor de keuzelijst (menu, instelling bewaren, balk,
onderblad, uit, telefoon met eigen instelling). De oude typ-controles draaien
met de stand "uit". Unit-tests 109/109. Foutcontrole schoon.
Niet gemeten: een echte iPhone (het "Plak"-knopje van Apple en het
schermtoetsenbord), Safari en Firefox; Firefox kan het klembord niet lezen
(dan plakt de app het eigen gekopieerde; Ctrl+V werkt wel).

## v3.36.1 — Indelen ook op telefoon en iPad

In 3.36.0 werkte Indelen alleen op een scherm van minstens 900 pixels; smaller
stond er een melding. Dat was een eigen keuze in het plan, niet die van Sierk.
Besluit Sierk (30 oktober 2026): **Indelen werkt op elk scherm.**

- De breedtegrens en de melding zijn weg.
- Met de vinger: één tik kiest een cel, nog een tik op dezelfde cel opent een
  typvak in de cel (met het schermtoetsenbord). **Enter** slaat op en opent
  meteen de cel eronder — het nieuwe vakje krijgt de focus vóórdat het oude
  verdwijnt, zodat het toetsenbord open blijft en je een kolom kunt
  doortypen. Ergens anders tikken (ook op Publiceren) slaat eerst op. Tijdens
  dat doortypen wordt alleen de ingevulde cel bijgewerkt; de hele tabel
  (Aantal, regelcontrole) zodra je stopt.
- Muis of vinger wordt per tik bepaald (`pointerdown`), daarvóór aan de hand
  van het scherm (`hover: none` en `pointer: coarse`). Met de vinger wordt het
  onzichtbare tekstvak niet gebruikt: dat zou bij elke tik het toetsenbord
  openen, en Android meldt daar de letters niet betrouwbaar.
- Typvak: letter 16px (anders zoomt een iPhone in), hoofdletters standaard,
  geen autocorrectie, Enter-toets "volgende".
- Smal scherm (≤ 600px): knoppen op een eigen regel, datum zonder jaartal
  (dat staat bovenaan), smallere kolommen; uitleg voor de vinger in plaats
  van de toetsen. Het raster schuift met de vinger; de pagina zelf niet
  zijwaarts.
- Blokken kiezen en plakken blijft iets voor een toetsenbord (ook iPad met
  toetsenbord). Muis en toetsenbord werken precies als in 3.36.0.

3.36.0 stond op 30 oktober 2026 om 19:48 in de testomgeving (gemeten aan de
commit "3.36.0 naar TESTOMGEVING"); live had 3.34.1.

Gemeten (browserproef, Chromium, nagebootste Firebase): 77 controles groen,
waarvan 12 nieuw met een nagebootste telefoon (390 breed, aanraken): raster in
beeld, pagina schuift niet zijwaarts, tik/tik/typen, Enter = volgende cel met
focus, doortypen van een kolom, tik elders slaat op, tabel daarna bijgewerkt,
Publiceren slaat de open cel eerst op. Unit-tests 107/107.
Niet gemeten: een echte iPhone en Android-telefoon (het schermtoetsenbord van
Safari en Android is niet na te bootsen), Safari en Firefox op de pc, en de
uitslag van de tests op GitHub (niet in te zien vanuit deze sessie).

## v3.36.0 — Indelen zoals in Excel, met concept

De indeler maakt het rooster in Excel: daar ziet hij een hele periode, typt hij
codes direct en kopieert hij blokken. In de app ging dat cel voor cel via een
venster. Nieuw tabblad **Indelen** (alleen rol beheerder, alleen op een scherm
van minstens 900 pixels breed; smaller zegt het tabblad dat).

**Het raster**
- Het hele jaar onder elkaar, dezelfde kolommen als het Excel-bestand
  (stoelen, P, Q, R) en dezelfde hulpkolommen: *Aantal* en de functies die
  op een dag nog ontbreken, met de datum rood bij een tekort.
- Typen in de cel; Enter omlaag, Tab rechts, pijltjes, Shift voor een blok,
  Delete leeg, F2/dubbelklik om aan te vullen, Ctrl+C/Ctrl+V/Ctrl+X (ook van
  en naar Excel), Ctrl+Z ongedaan maken. Eén waarde op een blok plakken vult
  het hele blok. "E/M", "E;M" en "E M" worden "E,M".
- In de cel: wensen (bolletje), vakantieplanning (kleine V), opmerkingen,
  regelconflicten (rood/oranje omrand, met de gewone regelcontrole van de app
  op het rooster mét concept). Gearceerd = stoel op die datum niet bezet.
- Toetsenbord en klembord lopen via een onzichtbaar tekstvak, omdat Safari
  anders geen plak-gebeurtenis geeft.

**Concept en publiceren** (besluit Sierk, 30 oktober 2026: keuze B)
- Wat je typt is eerst concept: `indeling_concept/{jaar}`, per cel `nieuw` en
  `was` (de roosterwaarde toen de cel het concept in ging). Terugtypen van de
  oude waarde haalt de cel uit het concept. Alleen beheerders mogen het lezen
  (firestore.rules). Wordt na 0,4 s opgeslagen, dus ook verder op een andere pc.
- **Publiceren** schrijft alleen de veranderde cellen; de rest van de dag
  blijft zoals hij in het rooster staat. Een publicatie kan dus nooit een heel
  jaar leegmaken (anders dan de import, die bewust "Excel = waarheid" is).
  Vooraf: aantallen, cellen binnen 30 dagen, cellen die iemand anders intussen
  in het rooster wijzigde (rooster ≠ `was`), en blokkerende regelconflicten.
- Daarna exact dezelfde weg als de import: nieuw `schrijfDagenWeg()` in
  import.js (terugdraai-punt, backup in live, wegschrijven met behoud van
  app-velden, meldingen, wensen). Logboekregel soort `publicatie`.
- Eén terugdraai-punt, nu van de laatste import óf publicatie (`soort` op het
  punt). Het terugdraai-blok staat onder de import én onder het raster
  (`terugdraaiBlokHtml()`), met de juiste woorden per soort.
- **Concept weggooien** wist het concept van dat jaar (ook dat van andere
  beheerders); het rooster blijft ongewijzigd. Het concept zit niet in de backup.
- Zonder verbinding: typen geeft het venster "Geen verbinding", er gaat niets
  het concept in.

**Eén bron voor kolommen en normen**
- Nieuw `app/kolommen.js`: `jaarKolommen()` en `functieEisen()` komen letterlijk
  uit export.js; de export gebruikt ze nu ook. `celTeltVoor()` telt zoals de
  Excel-formule (bij "E,M" telt alleen de eerste code, net als in Excel).

**Reparatie in de import** (gevonden bij het losknippen)
- De meldingen voor radiologen ("cel gewijzigd") werden ná het wegschrijven
  vergeleken met `state.indelingMap`, die op dat moment al de nieuwe inhoud
  had. Gevolg: nul meldingen, terwijl de bevestiging "Betrokken radiologen
  krijgen een notificatie" zei. Nu wordt vóór het schrijven vastgelegd wat er
  stond. Gemeten in de nabootsing (zie hieronder): 3.35.2 schreef 0 meldingen
  bij 3 gewijzigde cellen binnen 30 dagen, 3.36.0 schrijft er 3. In de echte
  databank niet gemeten.

**Gemeten** (browserproef in Chromium op een nagebootste Firebase, omdat de
Firebase-emulator in de cloudsessie niet te downloaden was):
- Indelen: 66 controles groen (typen, Enter/Tab, blok, Delete, Ctrl+Z, plakken
  en kopiëren met het echte klembord, hulpkolommen, regelconflict, wens,
  herladen, publiceren incl. "intussen gewijzigd", meldingen, wensen, logboek,
  terugdraaien vanaf Indelen, ander jaar, concept weggooien, zonder
  verbinding, telefoonbreedte, radioloog ziet het tabblad niet). Een fout in de
  selectie (twee blauwe cellen na hertekenen) gevonden en gerepareerd; de
  controle daarvoor was eerst rood.
- Export 2026 en 2027: 3.35.2 en 3.36.0 leveren cel voor cel hetzelfde bestand
  (waarden, formules, kleuren, opmerkingen, voorwaardelijke opmaak).
- Import van hetzelfde bestand in 3.35.2 en 3.36.0: rooster, wensen en logboek
  gelijk; terugdraai-punt gelijk op het nieuwe veld `soort` na; meldingen zie
  hierboven.
- Unit-tests: 18 nieuw (concept, kolommen, tellen), 107/107 groen.
- Niet gemeten: rules-tests (emulator niet te downloaden; draaien op GitHub
  Actions na de push), Safari en Firefox, een echte iPhone, de backup-vraag in
  live, de meldingen-server, en twee beheerders tegelijk in één concept.

## v3.35.2 — Hoofdbeheerder mag zich aan een radioloog koppelen

Bij het hoofdbeheerder-account stonden in Beheer › Gebruikers zowel de rol
als de koppeling aan een radioloog op slot. Gevolg: dat account kon nooit
een eigen wens indienen ("+ Nieuw" verschijnt alleen bij een koppeling). Het
slot op de koppeling stond nergens beargumenteerd; een koppeling kan niemand
buitensluiten. Besluit Sierk (1 oktober 2026): **de rol staat vast, de
koppeling niet.**

- Het veld "Gekoppeld aan" is voor de hoofdbeheerder gewoon te kiezen
  (radioloog of "geen") en wordt opgeslagen. Tekst: "🔒 Hoofdbeheerder-account.
  De rol staat vast."
- Ongewijzigd: rol vast op beheerder, vergrendelde rechten, niet te
  verwijderen. Databankregels ongewijzigd (een beheerder mocht dit al).

Gemeten in de oefendatabank met een proefaccount als hoofdbeheerder: op
v3.35.1 vergrendeld, op v3.35.2 koppelen → radioloog_id gezet, rol bleef
beheerder, "+ Nieuw" verschijnt; ontkoppelen werkt. Offline-proef,
vensterproef en 89/89 tests groen. v3.35.1 is alleen naar test gegaan.

## v3.35.1 — Opnieuw inloggen bleef hangen (zelfde reparatie als v3.34.1)

v3.35.0 met de reparatie uit v3.34.1 erbij (`app/main.js` is gelijk aan die
van v3.34.1). Zie v3.34.1 hieronder. v3.35.0 is nooit uitgerold.

## v3.35.0 — Geen enkel gewoon browservenster meer

Vervolg op v3.34.0. De laatste 123 gewone browservensters (`alert`,
`confirm`, `prompt`) zijn vervangen door de eigen vensters uit
`app/dialoog.js`: 78 in Gebruikers/Beheer, 19 in Vakantie, 13 in Regels,
13 in Wensen. Daarmee staat er in de hele app geen enkel browservenster
meer dat een browser stil kan onderdrukken (de oorzaak van de import die op
7 september niets deed).

- Teksten ongewijzigd. Elke melding kreeg een korte kop: "Gelukt",
  "Mislukt" (of "Opslaan mislukt" e.d., uit de oude tekst gehaald),
  "Controleer de invoer", "Niet mogelijk", "Niets gevonden", "Let op". Elke
  ja/nee-vraag heeft de kop "Weet je het zeker?".
- De code wacht op het venster, zoals hij vroeger op het browservenster
  wachtte. Alleen in zes functies die niet kunnen wachten staat de melding
  vlak voor `return`; daar maakt het niets uit.
- `vraagTekst()` kreeg drie opties: `leegMag` (leeg laten ≠ annuleren, voor
  de toelichting bij het afwijzen van een wens), `waarde` (vooraf ingevuld)
  en `alleenTonen` (alleen-lezen, geselecteerd, één knop — voor het
  tijdelijke wachtwoord na een reset, dat je moet kunnen kopiëren).
- ⚠ In `gebruikers.js` heten de vensters `dlgMeld` / `dlgBevestig` /
  `dlgVraagTekst`: er bestaat daar een lokale variabele `bevestig`.

Gemeten in de oefendatabank: regels (invoercontrole), wens verwijderen
(annuleren laat staan), wens afwijzen (annuleren = niets, leeg = afgewezen
zonder toelichting), verlopen wensen (annuleren verwijdert niets),
hoofdbeheerder verwijderen (geweigerd), stoel-tijdlijnen, vakantie-invoer,
tijdelijk-wachtwoordvenster, en Beheer zonder verbinding (geblokkeerd). Geen
gewone browservensters, geen fouten. Offline-proef geslaagd, 89/89 groen.
Niet doorgeklikt: de overige ~100 routes één voor één, en niets op een iPhone.

## v3.34.0 — Zonder verbinding niet wijzigen, en geen stille fouten meer

Uit een doorlichting op robuustheid (1 oktober 2026). Het opstarten zonder
verbinding werkte; de zwakke plekken zaten ná het opstarten. Gemeten met de
nieuwe offline-proef op v3.33.16: een wijziging zonder verbinding stond meteen
op het scherm en belandde ná terugkeer van de verbinding **alsnog** in de
databank — terwijl er niets van te zien was.

**Wijzigen zonder verbinding is geblokkeerd** (besluit Sierk, keuze B).
- Nieuw: `app/schrijven.js`. Alle schrijfopdrachten lopen erdoorheen. Zonder
  verbinding, of zolang de app op de aantekening draait (Firebase heeft de
  aanmelding nog niet bevestigd), komt er een venster "Geen verbinding" en
  wordt er niets verstuurd.
- ⚠ Bewust rechtstreeks, dus ook offline: wegklikken van dag-opmerkingen,
  "wijziging gezien", logboekregels van export/import, registratie van de
  laatste backup. Dat zijn geen roosterwijzigingen.
- Blijft een wijziging na 10 seconden onbevestigd (toestel zegt online, er
  komt niets door), dan verschijnt een oranje balk "Wijziging nog niet
  opgeslagen". Die verdwijnt zodra alles is aangekomen.

**De grijze balk verschijnt nu ook tijdens gebruik.** Tot nu toe alleen als
de app via de aantekening opstartte. Valt de verbinding weg terwijl de app
openstaat, of start hij gewoon op zonder verbinding, dan staat er nu
"Geen verbinding — laatst bekende rooster. Wijzigen kan even niet."
Alle balken staan in het nieuwe `app/statusbalk.js`.

**Afgebroken luisteraars melden zich.** Negen van de tien realtime
verbindingen met de databank hadden geen foutafhandeling: bij een weigering
(rechten gewijzigd, account uitgezet) bleef een oud rooster staan dat er
actueel uitzag. Nu verschijnt een rode balk "Het rooster wordt niet meer
bijgewerkt" met een knop Herladen. Het datumvenster van de indeling wordt
bij zo'n fout afgewezen in plaats van eeuwig open te blijven — de import
vergelijkt dan niet tegen een onvolledig rooster. Bij "niemand ingelogd"
gaan de luisteraars eerst dicht, zodat dit niet op het inlogscherm afgaat.

**Browservensters op de roosterroutes vervangen** door de eigen vensters uit
`app/dialoog.js` (29 stuks in main, save, bezetting-mutaties, export,
afdeling, radioloog). Zelfde tekst; de code wacht nu op het venster, zodat
een waarschuwing midden in een handeling niet door de volgende melding wordt
weggedrukt. De overige ~124 (Beheer en Wensen) volgen in v3.35.0.

**Bewaking bij uitrollen** (`uitrollen.sh`, buiten de zip):
- stopt als een bestand in `app/` niet in de offline-voorraad van `sw.js`
  staat, of als de Firebase-versie niet overal gelijk is;
- draait de nieuwe offline-proef (`offline-proef/`, ~50 s): inloggen in de
  Firebase-oefendatabank op de Mint, verbinding eruit, wijzigen proberen,
  opnieuw openen, databank onbereikbaar, databank weigert. Mislukt = niet
  uitrollen; oefendatabank kwam niet op = waarschuwing, geen stop.
- ⚠ De proef speelt iOS-Safari niet na. Hij bewaakt dat het opstarten niet
  opnieuw stukgaat; de proef op een echte iPhone blijft nodig.

Gemeten: offline-proef op v3.33.16 faalt op 6 van 7 stappen, op v3.34.0 drie
keer achter elkaar geslaagd. 89/89 unit-tests groen. Vensterroutes
(uitloggen, vakje wijzigen, link kopiëren, export, terugdraaien, agenda-link)
doorgeklikt in de oefendatabank: geen gewone browservensters, geen fouten.
Niet gemeten: gedrag op een iPhone.

## v3.33.16 — Een opstartcontrole mag niet eeuwig wachten

**De oorzaak, gemeten** met het spoor uit v3.33.15 op Sierks iPhone in
vliegtuigstand (30 september 2026):

- `verbinding bij start: online, nu: online` — **iOS meldt "online" terwijl er
  geen verbinding is.** Daarom greep de maatregel uit v3.33.13 (alleen bij
  "offline") nooit in.
- `netwerk identitytoolkit @0.1s: HANGT al 14.5 s` — de accountcontrole die
  Firebase bij elke start doet (`accounts:lookup`) mislukt niet maar blijft
  openstaan. Firebase wacht, Firestore wacht op Firebase: geen rooster.
- Alle opslagopdrachten van Firebase lukten in 1–5 ms. De opslag was het niet.

**Reparatie:** `accounts:lookup` en het vernieuwen van het inlogbewijs
(`securetoken`) krijgen een tijdslimiet van 5 s, ongeacht wat het toestel over
verbinding zegt. Daarna telt het als netwerkfout (`network-request-failed`);
Firebase houdt dan de opgeslagen sessie aan en probeert het later opnieuw.

- ⚠ Inloggen en wachtwoord wijzigen krijgen **geen** limiet.
- ⚠ De maatregel uit v3.33.13 blijft staan.
- Het spoor meldt `tijdslimiet na 5 s` als de limiet ingreep.
- Niet gemeten: of dit het rooster op de iPhone binnen ~5 s laat verschijnen.
  Dat is Sierks meting.

## v3.33.15 — Kijken wat Firebase zelf doet

Meetversie, geen reparatie. De proef uit v3.33.14 gaf op Sierks iPhone in
vliegtuigstand: `auth-opslag: geopend (3 ms), geteld: 1 (6 ms) · rooster-opslag:
geopend (4 ms), geteld: 0 (1 ms) · schrijfproef: gelukt (8 ms)`. **De opslag
werkt dus, ook bij een echte bewerking.** Het vermoeden uit de handover (§6) is
daarmee weerlegd; de bijbehorende reparatie (`browserLocalPersistence`) is niet
gebouwd. ⚠ "geteld: 0" bij de roosteropslag telt alleen de eerste tabel
(alfabetisch, een hulptabel) en zegt niets over het rooster zelf.

Nieuw: een **spoor** van wat Firebase zelf doet bij het opstarten, onder de
melding en op het scherm "Geen verbinding", 30 seconden lang bijgewerkt:

- elke open-, lees-, schrijf- en wisopdracht van Firebase op
  `firebaseLocalStorageDb`, met of die afkomt of **HANGT**;
- elk `fetch`-verzoek naar `*.googleapis.com` (alleen de servernaam) en wat er
  mee gebeurde;
- wat het toestel meldt over verbinding, bij de start en nu, plus wissels;
- of de service worker binnen 2 s klaarstaat en of hij de pagina aanstuurt.

⚠ Alleen meekijken: elke handeling gaat ongewijzigd door, er hangt alleen een
luisteraar aan. Handelingen van de eigen proef worden niet meegeteld.
⚠ Ook gerepareerd: de regel "opslag op dit toestel" in de app werd in 3.33.14
niet bijgewerkt (de controle "staat hij in beeld" viel vóór het toevoegen).

## v3.33.14 — Openen is nog geen bewerking

Meetversie, geen reparatie. v3.33.13 brak geen enkel inlogverzoek af: het
vastlopen zit vóór het netwerk, in de opstartfase van Firebase Auth. Wat Auth
daar doet is controleren of de opslag bruikbaar is — iets wegschrijven,
teruglezen en opruimen. De opslagproef deed tot nu toe alleen openen en
sluiten, en op WebKit kan openen lukken terwijl een bewerking blijft hangen.

- **Na het openen telt de proef hoeveel er in de opslag staat**, voor zowel de
  inlogopslag als de roosteropslag. Alleen tellen: niets van de inhoud lezen,
  niets wijzigen.
- **Nieuwe schrijfproef** in een eigen testopslag (`rooster-opslagproef`):
  wegschrijven, teruglezen, opruimen, daarna wordt de testopslag verwijderd.
- Elke stap heeft een limiet van 2 seconden en meldt "GEEN ANTWOORD" als hij
  hangt.
- De regel "opslag op dit toestel" wordt bijgewerkt tot de proef klaar is, zowel
  op het scherm "Geen verbinding" als in de melding in de app.
- ⚠ **Wat dit niet bewijst:** dat een bewerking in `firebaseLocalStorageDb` lukt
  terwijl Firebase die tegelijk open heeft, en of schrijven in díe opslag lukt
  (daar wordt bewust niets gewijzigd).

**Uitkomst bepaalt de volgende stap.** Hangt een bewerking: Firebase de sessie
in `browserLocalPersistence` laten bewaren, alleen op toestellen waar de proef
hangt (kost daar één keer opnieuw inloggen). Komt alles door: verder meten.

## v3.33.13 — Een inlogverzoek dat niet kan slagen, moet mislukken

Na v3.33.12 lag de laatste puzzel op tafel. Gemeten op de iPhone:
`auth-opslag: geopend (3 ms) · rooster-opslag: geopend (9 ms)` — de opslag is
dus kerngezond. Gemeten via de stempels: de aanmeldcontrole geeft nooit
antwoord. Gemeten in de emulator-opstelling: zolang die zwijgt doet Firestore
helemaal niets, ook zijn eigen voorraad niet lezen.

Wat overblijft: bij het opstarten vraagt Firebase een vers inlogbewijs aan de
servers van Google, want het oude is na een uur verlopen. Zonder verbinding kan
dat niet. Op Chromium en op de Safari-motor van Playwright mislukt dat verzoek
meteen en gaat Firebase door met de opgeslagen sessie. **Op iOS-Safari mislukt
het niet — het blijft eeuwig openstaan.** Daar wacht vervolgens alles op.

- **Meldt het toestel geen verbinding, dan mislukken verzoeken aan
  `identitytoolkit.googleapis.com` en `securetoken.googleapis.com`
  onmiddellijk.** Zonder verbinding kan zo'n verzoek toch niet slagen; meteen
  falen is het juiste antwoord, geen omweg. Firebase behandelt het als een
  gewone netwerkfout, gaat door met de opgeslagen sessie, en Firestore krijgt
  eindelijk groen licht om de voorraad te lezen.
- ⚠ **Alleen bij geen verbinding en alleen voor die twee adressen.** Mét
  verbinding grijpt dit nooit in.
- ⚠ **Bewust alleen `fetch`.** Het verkeer van Firestore zelf loopt over
  `XMLHttpRequest`; daar wordt niets aan veranderd.
- Het zit in het vangnet in `index.html`, vóór Firebase geladen wordt — later
  is te laat.
- **De maatregel meet zichzelf:** afgebroken verzoeken komen in de melding te
  staan als het rooster tóch leeg blijft.

Nagemeten in de Safari-motor (89 tests groen):

| Proef | Uitkomst |
|---|---|
| Online, verzoek aan de inlogserver | gaat gewoon het net op; niets afgebroken |
| Offline, met een hangend netwerk eronder | inlogserver direct geweigerd; een ander adres blijft onaangeroerd hangen |
| Volledig verloop | geen paginafouten; Firebase houdt het laatste woord |

⚠ **Wat níet is aangetoond:** dat het rooster hierna op een iPhone verschijnt.
In de opstelling is er geen opgeslagen Firebase-sessie, dus wordt er nooit een
vers inlogbewijs aangevraagd en slaat de maatregel nooit aan. Het mechanisme is
bewezen, het effect op het toestel niet.

---

## v3.33.12 — De juiste opslag meten

De proef uit v3.33.10 opende een **nieuwe, lege** opslag. Op de iPhone meldde
die "geopend (11 ms)" — en daar heb ik uit afgeleid dat de opslag in orde was.
Dat was te snel: het zegt niets over de bestáánde opslag van Firebase, en juist
die is groot en oud. De proef was zwakker dan hij oogde.

- **De proef kijkt nu naar de echte opslagen**: eerst welke er op het toestel
  staan, dan die van de aanmeldcontrole (`firebaseLocalStorageDb`), dan die van
  de roostervoorraad. Elk met een limiet van 2 seconden.
- ⚠ **`indexedDB.open` maakt een opslag aan die nog niet bestaat.** Daarom wordt
  "bestond niet" apart gemeld en wordt de zojuist aangemaakte weer verwijderd —
  anders leest "geopend" als bewijs terwijl er niets geopend is.
- De naam van de roostervoorraad komt uit de lijst; is die er niet, dan wordt
  hij afgeleid uit het project-id.

Nagemeten in de Safari-motor (89 tests groen):

| Situatie | Wat er op het scherm komt |
|---|---|
| Verse browser | *lijst: 0 opslagen · auth-opslag: bestond niet · rooster-opslag: bestond niet* |
| Auth-opslag hangt | *auth-opslag: GEEN ANTWOORD binnen 2 s · rooster-opslag: bestond niet* |
| Na inloggen, opslagen bestaan echt | *lijst: 3 opslagen · auth-opslag: geopend (4 ms) · rooster-opslag: geopend (0 ms)* |

Deze versie repareert niets; ze beslist welke reparatie de juiste is.

---

## v3.33.11 — De opslagproef op de plek waar je hem ziet

De uitkomst van de opslagproef uit v3.33.10 stond alleen op het scherm "Geen
verbinding" — en juist sinds v3.33.9 start de app wél op, zodat niemand daar nog
komt. Het getal stond dus op een scherm dat de gebruiker niet meer krijgt.

- **De uitkomst staat nu ook onder de melding** die verschijnt als het rooster
  leeg blijft. Verder verandert er niets.

Nagemeten in de Safari-motor (89 tests groen) — de twee mogelijkheden geven een
verschillend antwoord, en dát is waar het om gaat:

| Situatie | Wat er op het scherm komt |
|---|---|
| Opslag geeft geen antwoord | *opslag op dit toestel: GEEN ANTWOORD binnen 2 s (2001 ms)* |
| Opslag werkt, aanmeldcontrole zwijgt | *opslag op dit toestel: geopend (79 ms)* |
| Opslag werkt en gegevens komen binnen | geen melding |

---

## v3.33.10 — Meten welke opslag het laat afweten

Op de iPhone startte de app offline wél op (v3.33.9) maar bleef het rooster
leeg. Nagemeten met de aanmeldcontrole tot zwijgen gebracht: **zolang die zwijgt
doet Firestore helemaal niets.** Niet alleen de luisteraars leveren niets — ook
een rechtstreekse leesopdracht op de eigen voorraad geeft nooit antwoord, zelfs
geen foutmelding. Dat verklaart het lege Overzicht: de tabbladen tekent de app
zelf, de inhoud moet uit Firestore komen.

Wat daarachter zit is nog een vermoeden, en dit is precies wat dat vermoeden
toetst: alles wat op dat toestel wél werkt staat in **localStorage** (de
aantekening uit v3.33.8), alles wat níet werkt staat in **IndexedDB** (de
inlogsessie van Firebase en de roostervoorraad). Klopt dat, dan heeft sleutelen
aan Firebase geen zin en moet de app zijn eigen kopie gaan bewaren.

- **Een opslagproef bij het opstarten.** De app probeert IndexedDB te openen met
  een limiet van 2 seconden en zet de uitkomst op het scherm "Geen verbinding",
  onder de laatst bereikte stap. De proef staat in het vangnet in `index.html`,
  dus vóór `app/main.js` — hij werkt ook als die niet start.
- **Een melding als het rooster leeg blijft.** Draait de app op de aantekening
  en komt er binnen 4 seconden niets uit de voorraad, dan verschijnt bovenaan:
  *"Geen verbinding, en de opgeslagen gegevens op dit toestel zijn niet
  bereikbaar."* Die melding verdwijnt zodra er alsnog gegevens binnenkomen. Een
  scherm dat niets doet moet dat zeggen.

Nagemeten in de Safari-motor (89 tests groen):

| Proef | Uitkomst |
|---|---|
| Gewone start | opslagproef: *geopend (66 ms)* |
| IndexedDB zonder antwoord, mét aantekening | app en balk komen op; na de limiet de melding, stempel *op de aantekening gestart, maar geen gegevens uit de voorraad* |
| IndexedDB zonder antwoord, onbekend toestel | scherm "Geen verbinding" met *opslag op dit toestel: GEEN ANTWOORD binnen 2 s* |

Deze versie repareert het lege rooster niet. Ze beslist welke van de twee
reparaties de juiste is.

---

## v3.33.9 — Eerst het rooster, dan pas de verbinding

v3.33.8 bracht de app voorbij de zwijgende aanmeldcontrole, maar op een iPhone
gaf dat één keer een rooster en de keer erna niets. Twee gaten in het ontwerp:

- **Er werd 6 seconden gewacht.** Onnodig: nagemeten komen de gegevens er in
  ongeveer 20 milliseconden uit de voorraad (drie keer achter elkaar offline
  opnieuw geopend: 23, 22 en 22 ms). Er valt niets te wachten.
- **De app deed níets als het toestel zei dat het verbinding had** terwijl er in
  werkelijkheid niets doorkwam. Dan bleef hij wachten op een antwoord dat nooit
  kwam. Dat verklaart waarom het de tweede keer wegbleef.

- **Meldt het toestel geen verbinding, dan start de app meteen** op de
  aantekening van dit toestel en toont het laatst bekende rooster. Geen
  wachttijd.
- **Meldt het toestel wél verbinding maar zwijgt de aanmeldcontrole langer dan
  3 seconden, dan gebeurt hetzelfde.** Normaal antwoordt Firebase binnen een
  halve seconde. ⚠ Bewust geen keuze op apparaatsoort: een iPad meldt zich als
  desktop en "toon desktopversie" doet hetzelfde op een telefoon.
- **Een smalle balk bovenin zolang de app op de aantekening draait:** *Geen
  verbinding — laatst bekende rooster*. Zonder die balk is niet te zien of je
  naar actuele gegevens kijkt, en bij een rooster is dat geen detail. De balk
  hangt aan de verbinding, niet aan Firebase: ook als Firebase alsnog
  antwoordt, is er dan nog steeds geen verbinding. Hij verdwijnt bij het
  `online`-signaal van de browser.

Ongewijzigd uit v3.33.8: Firebase houdt het laatste woord, en uitloggen wist de
aantekening vóór het uitloggen zelf.

Nagemeten in de Safari-motor van Playwright, met de Firebase-emulators en de
aanmeldcontrole kunstmatig tot zwijgen gebracht (89 tests groen):

| Proef | Uitkomst |
|---|---|
| Online ingelogd | app normaal, geen balk |
| Geen verbinding, 3× opnieuw openen | app in beeld na 265, 132 en 231 ms — elke keer, mét balk |
| Zegt online maar zwijgt | app in beeld na 3,5 seconde |
| Verbinding terug | balk verdwijnt |
| Uitloggen | aantekening weg |

---

## v3.33.8 — De app wacht niet eindeloos op een antwoord dat niet komt

De stempels uit v3.33.7 wezen het aan op het toestel zelf:

    laatste stap: aanmeldcontrole gestart

De app was dus volledig opgestart — Firebase geladen, de aanmeldcontrole
aangezet — en daarna kwam Firebase nooit meer terug. Geen fout, geen weigering:
de vraag "wie is er ingelogd?" bleef zonder verbinding onbeantwoord, en alles
daarna (profiel, rooster) kwam nooit aan de beurt. Het was dus nooit de databank
en nooit het inlogbewijs, maar de stap ervóór.

Nagebootst op de Mint door de opslag die Firebase Auth leest
(`firebaseLocalStorageDb`) nooit te laten antwoorden: dat geeft exact hetzelfde
scherm, in zowel Chromium als de Safari-motor.

### De aantekening van dit toestel

Idee van Sierk: laat de app zelf onthouden wie er op dit toestel inlogde, dan is
Firebase daar niet meer voor nodig.

- **Bij elke geslaagde start legt de app vast wie er inlogde** (gebruikersnummer,
  e-mail en het profiel), in de opslag van de browser.
- **Zwijgt de aanmeldcontrole langer dan 6 seconden én meldt het toestel dat het
  geen verbinding heeft**, dan gaat de app op die aantekening verder en toont het
  rooster uit de voorraad. Normaal antwoordt Firebase binnen een halve seconde.
- **Twee voorwaarden, allebei nodig.** Op een computer mét verbinding kan dit
  daardoor nooit in werking treden, ook niet op een gedeelde pc. ⚠ Bewust géén
  keuze op apparaatsoort: een iPad meldt zich als desktop en "toon
  desktopversie" doet hetzelfde op een telefoon — dat zou juist misgaan op het
  apparaat waar het om draait. Verkeerde verbindingsmelding? Dan treedt de
  noodvoorziening niet in werking en zit je in de situatie van vóór v3.33.8.
  Nooit andersom.
- **Firebase heeft het laatste woord.** Antwoordt hij alsnog met dezelfde
  persoon, dan neemt de app de echte gebruiker over zonder opnieuw op te
  starten. Zegt hij "niemand ingelogd", dan komt het inlogscherm en wordt de
  aantekening gewist.
- **Uitloggen wist de aantekening**, vóór het uitloggen zelf. Anders zou
  uitloggen zonder verbinding niets betekenen.
- ⚠ **De sleutel bevat de omgeving.** `/Rooster/` en `/Rooster-test/` staan op
  hetzelfde webadres en delen hun opslag; zonder dat onderscheid kon een
  aantekening uit de testomgeving in live gebruikt worden.

De aantekening bepaalt alleen wat er op het scherm staat, niet wat de server
accepteert: er hoort geen inlogbewijs bij, en elke wijziging wordt pas
doorgevoerd als hij bij de server aankomt, waar de toegangsregels onverkort
gelden.

Nagemeten (89 tests groen, gemeten in de Safari-motor):

| Proef | Uitkomst |
|---|---|
| Na inloggen | aantekening staat onder `rooster_toestel_gebruiker_prod` |
| Storing nagebootst, toestel kent een gebruiker | na 3 s nog *aanmeldcontrole gestart*, na de limiet *app gestart* |
| Storing nagebootst, onbekend toestel | *dit toestel kent geen eerdere gebruiker*, app blijft dicht |
| Uitloggen | aantekening weg, inlogscherm terug |
| Online, niet ingelogd, 12 seconden | inlogscherm, noodvoorziening gaat niet af |

⚠ **Wat níet is aangetoond:** dat het rooster op een echte iPhone ook echt in
beeld komt. Die gegevens komen uit dezelfde voorraad op het toestel, en of die
daar wél antwoordt is niet gemeten.

---

## v3.33.7 — De app vertelt hoe ver hij komt

Deze versie repareert niets. Ze maakt zichtbaar waar het opstarten blijft
steken, want daar liep het onderzoek op vast.

v3.33.6 haalde `apis.google.com` weg — dat werkte, die foutmelding is van het
toestel verdwenen. Maar de app start offline nog steeds niet op, en het scherm
"Geen verbinding" meldde alleen "De app kreeg binnen 15 seconden geen antwoord".
Er gaat dus niets kapot; er komt ergens nooit een antwoord. Wáár, zei het scherm
niet.

- **Stempels onderweg.** De app zet bij elke stap een stempel, en de laatst
  bereikte stap komt op het scherm "Geen verbinding" te staan: *Firebase
  geladen* → *aanmeldcontrole gestart* → *gebruiker bekend* (of *niemand
  ingelogd*) → *profiel opvragen* → *profiel binnen* → *app gestart*.
  De beginwaarde staat in het vangnet in `index.html`, dus vóór `app/main.js`:
  komt die niet op gang, dan leest het scherm "pagina geladen, app/main.js nog
  niet begonnen".

Nagemeten (89 tests groen):

- gewone start, niet ingelogd → laatste stap *niemand ingelogd*;
- motor onbereikbaar → *pagina geladen, app/main.js nog niet begonnen*, met
  daaronder `Kon niet laden: …/app/main.js`;
- volledige keten met een echte inlogsessie (Firebase-emulators op de Mint,
  gemeten in zowel Chromium als de Safari-motor van Playwright) → *app gestart*.

### Wat in deze ronde is wéggestreept

Met die emulator-opstelling zijn vier verklaringen weerlegd in plaats van
beredeneerd: een vastlopende profielopvraag (Firestore weigert offline binnen
120 ms), een verlopen inlogbewijs (app start dan nog steeds binnen 2 seconden),
de Safari-motor als zodanig (WebKit start net zo goed op), en "er gaat iets
kapot" (er wordt geen enkele fout gemeld). Wat overblijft is het verschil tussen
die opstelling en een echt toestel: iOS-Safari, de echte servers van Google, en
de app uit de voorraad van de service worker.

Niet veranderd: alles wat de app doet.

---

## v3.33.6 — De app hangt niet langer aan een inlogvenster dat niet gebruikt wordt

Het vangnet uit v3.33.5 wees de oorzaak aan op het toestel zelf:

    Kon niet laden: https://apis.google.com/js/api.js?onload=__iframefcb153860

`getAuth()` — de standaardmanier om Firebase-inloggen op te starten — zet er
ongevraagd `popupRedirectResolver` bij, het onderdeel voor inloggen via een
Google-venster. Uit de software zelf gelezen:
`initializeAuth(e,{popupRedirectResolver:z,persistence:[...]})`. Dat onderdeel
is het enige in `firebase-auth.js` dat `apis.google.com/js/api.js` ophaalt: bij
het opstarten kijkt het of de gebruiker net via zo'n venster binnenkwam. Dat
gebeurt alléén als er al iemand ingelogd is — vandaar dat het bij het testen
zonder account nooit zichtbaar werd. Zonder internet blijft het opstarten erop
staan en kwam de app nooit verder.

Drie feiten die dit extra wrang maken:

- deze app gebruikt dat venster nergens (geen `signInWithPopup` of
  `signInWithRedirect` — inloggen gaat met naam en wachtwoord);
- het eigen veiligheidsbeleid in `index.html` staat `apis.google.com` niet toe
  en heeft `frame-src 'none'`, dus het kón nooit werken, ook niet mét internet;
- het hield daarmee de hele app tegen voor iets wat nergens voor dient.

- **`initializeAuth()` in plaats van `getAuth()`**, zonder
  `popupRedirectResolver`. De manier van sessies bewaren is bewust dezelfde
  (`indexedDBLocalPersistence`, `browserLocalPersistence`,
  `browserSessionPersistence`), zodat ingelogd blijven na afsluiten onveranderd
  werkt. ⚠ Niet terugzetten naar `getAuth()`.

Nagemeten: 89 tests groen, inloggen krijgt gewoon antwoord van de server
("E-mail of wachtwoord onjuist"), geen paginafouten, en offline met de motor in
de voorraad komt het inlogscherm op zonder vals alarm van het vangnet.

⚠ **Wat níet is aangetoond:** dat dit de hangende boel wegneemt. Dat bestand
wordt alleen opgehaald als er iemand ingelogd is, en bij het bouwen was er geen
account om mee te meten. Het bewijs moet van een toestel met een echte sessie
komen.

Niet veranderd: inloggen met naam en wachtwoord, ingelogd blijven, wachtwoord
wijzigen, databank, toegangsregels, cloud functions, het rooster, import en
export, en alle schermen en teksten.

---

## v3.33.5 — Een wit scherm kan niet meer

v3.33.4 haalde de Firebase-motor binnen boord, en op de iPhone stopte het
draaiende bolletje daardoor inderdaad. Maar daarna bleef het scherm wit en
gebeurde er niets meer — en de app kon niet vertellen waarom. Dat laatste was
het echte gebrek: wat je niet kunt zien, kun je ook niet melden.

De oorzaak van het wit: `app/main.js` haalde het laadsymbool weg als éérste
handeling na de aanmeldcontrole, dus vóórdat bekend was wélk scherm er moest
komen. Ging het daarna mis op een plek waar niemand het opving, dan was er geen
laadsymbool, geen inlogscherm, geen app en geen melding. Alleen wit.

- **Het laadsymbool blijft staan tot er een scherm klaar is.** Eén functie
  (`toonScherm`) bepaalt voortaan wat er te zien is; die haalt het laadsymbool
  weg op het moment dat er iets anders in de plaats komt.
- **Een vangnet in `index.html`, bewust vóór `app/main.js` en bewust geen
  module.** Het moet juist werken als `main.js` zelf niet laadt — precies wat er
  op 29 september gebeurde. Is er na 15 seconden nog geen scherm, dan komt
  "Geen verbinding" er alsnog.
- **Fouten worden onthouden en getoond.** Het vangnet luistert naar
  `error` (met capture, zodat ook bestanden die niet laden meetellen) en naar
  `unhandledrejection`; de app geeft fouten die hij zelf opvangt door via
  `window.__meldReden`. De laatste twee redenen staan in kleine letters onder de
  melding. Nagemeten: bij een onbereikbare motor staat er "Kon niet laden:
  …/app/main.js", bij een mislukte databank-opvraag "unavailable — Failed to get
  document because the client is offline."
- **Het opstarten van de app zelf wordt afgevangen.** Ging `startApp()` onderuit,
  dan verdween dat spoorloos: het appscherm stond al zichtbaar, maar leeg.
- **Het versienummer wordt ook ingevuld als `main.js` niet laadt** — juist dan
  wil je kunnen aflezen welke versie er draait. `config.js` weet het al.

Nagemeten dat het vangnet niet in de weg loopt: bij een gewone start (online én
offline met de motor in de voorraad) komt het inlogscherm op en blijft het na 18
seconden gewoon staan — geen vals alarm.

Niet veranderd: databank, toegangsregels, cloud functions, het rooster, import
en export, en alle bestaande teksten en knoppen.

---

## v3.33.4 — De app start nu ook zonder internet op

De app bewaarde 36 eigen bestanden op het toestel, maar de Firebase-motor
(inloggen en databank) niet: die vier bestanden komen van `www.gstatic.com` en
werden geleend uit de tijdelijke cache van de browser. Safari op iOS ruimt die
cache op. Daarna kwam `index.html` nog wél uit onze eigen voorraad, maar kon
`app/main.js` zijn imports niet laden — en juist dat bestand haalt het
laadsymbool weg. Resultaat op de iPhone: een lege pagina met een eeuwig
draaiend bolletje, terwijl het complete rooster nog op het toestel stond.

Gemeten en gereproduceerd op 29 september 2026: van de 36 bewaarde bestanden
waren er 0 van Firebase; met de Google-bestanden geblokkeerd bleef het
laadsymbool staan en kwamen inlogscherm noch app in beeld.

- **De service worker bewaart nu ook de vier Firebase-bestanden** (±700 kB,
  eenmalig bij de installatie). Cachen mag: gstatic stuurt
  `access-control-allow-origin: *`, en het versienummer staat in het adres, dus
  ze verouderen nooit. Lukt het ophalen niet, dan mag de installatie niet
  falen — de app werkt dan online precies als voorheen.
- **Alleen die vier adressen gaan via de voorraad.** Al het andere verkeer naar
  Google — Firestore, Auth en Functions op `*.googleapis.com` en
  `*.cloudfunctions.net` — blijft ongemoeid rechtstreeks gaan. Daar mag de
  service worker niet tussen gaan zitten, anders breekt de realtime verbinding.
- **`ignoreVary` bij het opzoeken.** gstatic stuurt `vary: Accept-Encoding`;
  zonder die vlag kan het opzoeken mislukken terwijl het bestand er wel staat.

### Een verbindingsfout logt je niet meer uit

Bij het opstarten haalt de app je profiel op. Mislukte dat, dan volgde een
`signOut()`. Offline is dat onherstelbaar: opnieuw inloggen kan alleen met de
server erbij. Eén hapering en de app was onbruikbaar tot er weer internet was —
terwijl het rooster gewoon op het toestel stond.

Bij een verbindingsfout (of als het toestel offline is) blijf je nu ingelogd en
verschijnt het scherm **Geen verbinding** met een knop *Opnieuw proberen*. Komt
de verbinding vanzelf terug, dan gaat de app verder zonder dat iemand iets hoeft
te doen. Uitloggen gebeurt nog steeds bij een echt accountprobleem, zoals een
ontbrekend profiel.

Niet veranderd: databank, toegangsregels, cloud functions, het rooster,
import en export, en alle bestaande teksten en knoppen.

---

## v3.33.3 — Stoel bezetting past weer op een telefoon

De tabellen "Vaste radiologen" en "Waarnemers" onder Beheer → Stoel bezetting
hadden zes kolommen met vaste breedtes: ruim 430 pixels, terwijl een iPhone
staand zo'n 340 beschikbaar heeft. De naamkolom was de enige die mocht krimpen
en werd platgedrukt — "opgevolgd door …" kwam letter voor letter onder elkaar.
Wat er niet bij paste viel buiten beeld: de codekolom links, de knoppen Wissel,
Tijdlijn, Intrekken en Vertrek rechts. Liggend ging het wel goed; staand was de
helft van de bediening onbereikbaar.

Staand wordt de rij nu gestapeld:

- code en naam bovenaan, met de vertrek- of opvolgingsregel op volle breedte
  eronder, zodat die weer als zin leest;
- daaronder de drie velden naast elkaar met kleine kopjes erboven (de koprij
  vervalt bij gestapelde weergave);
- daaronder de knoppen op volle breedte, gelijk verdeeld.

Vanaf 600 pixels — elke telefoon in liggende stand is minstens 667 pixels breed
— blijft alles exact zoals het was, koprij incluis. Het schakelt direct bij het
kantelen.

De waarnemer-rij eronder had dezelfde constructie en is op dezelfde manier
meegenomen.

De opmaak van beide rijen staat nu in `index.html` in plaats van los in de code,
zodat ze niet meer uit elkaar kunnen lopen.

## v3.33.2 — Terugdraaien: één punt, één plek

Twee ontwerpfouten uit 3.33.1 rechtgezet.

### Eén terugdraai-punt, niet vijf
Terugdraaien is een noodgreep voor de import die je net verkeerd inschatte —
die gebruik je binnen minuten, niet drie imports later. Vijf punten bewaren
maakte juist het gevaar mogelijk waar het om ging: een oude knop die stilletjes
recent werk opruimt.

Er blijft er nu precies één: dat van de laatste import. Een nieuwe import
vervangt het. Verder terug grijpen dan de laatste import kan dus niet meer —
niet omdat het verboden is, maar omdat het niet bestaat.

### De knop staat bij de import, niet in het logboek
Wie zich vergist heeft staat op de Excel-tab. Daar staat nu, direct onder de
import, welk bestand als laatste is ingelezen, wanneer, door wie, hoeveel dagen
— met de knop eronder. Het logboek rapporteert alleen; daar staat nog wél of
een import is teruggedraaid.

(De backup-knop onder Overige instellingen blijft wat hij was: de hele database
terugzetten. Een ander gereedschap, een andere plek.)

### Het venster verschijnt meteen
De knop haalde eerst het terugdraai-punt op en toonde pas dáárna het venster.
Al die tijd gebeurde er zichtbaar niets — soms seconden, en dan lijkt het alsof
de knop kapot is. Nu verschijnt het venster direct, uit gegevens die al op het
scherm staan; de database wordt pas aangeraakt nadat je bevestigt. Tijdens het
terugdraaien staat er "Bezig met terugdraaien…" en is de knop uitgeschakeld.

### Eén schrijfactie tegelijk
Een import en een terugdraaiing konden tegelijk over dezelfde dagen lopen —
degene die toevallig als laatste klaar was, won. Dat kan niet meer: wie als
tweede begint krijgt "Er loopt al een import of terugdraaiing. Wacht tot die
klaar is."

## v3.33.1 — Een import terugdraaien is nu een knop

Herstel na een verkeerde import hing tot nu toe aan twee dingen die bij één
persoon lagen: een backupbestand op hún computer, en een wachtwoord in hún
hoofd. Raakte één van beide zoek, dan was de backup er wel maar had je er
niets aan. En omdat dat wachtwoordritueel bij élke import terugkwam, was het
precies de stap die werd weggeklikt.

Bovendien is een volledige database-backup een moker voor wat er in de praktijk
misgaat: één import.

### Terugdraai-punt
Vlak vóór het wegschrijven bewaart de app de huidige inhoud van precies de
dagen die de import gaat overschrijven — in de database zelf, niet in een
bestand. In het logboek staat bij elke import voortaan de knop **"Deze import
terugdraaien"**.

- Geen bestand, geen wachtwoord: elke beheerder kan het, vanaf elk apparaat,
  ook een week later.
- Het raakt alleen de dagen die die import aanraakte. De rest van de database
  blijft onaangeroerd.
- Dagen die vóór de import nog niet bestonden worden bij terugdraaien weer
  verwijderd, zodat de stand exact terugkomt.
- De vijf nieuwste punten blijven bewaard; oudere worden bij een nieuwe import
  automatisch opgeruimd.
- Opslag is verwaarloosbaar: een heel jaar past in twaalf maand-blokjes van
  enkele kilobytes.

Lukt het bewaren van het punt niet, dan vraagt de app of je toch wilt doorgaan.

### Mislukte backup loopt niet meer stilzwijgend door
Ging er tijdens het maken van de backup iets fout, dan werd die fout opgevangen
met alleen een regel in de console en liep de import gewoon door — zonder vraag
en zonder melding. Zo kon een import zonder backup gebeuren zonder dat iemand
het merkte.

De app stelt nu altijd de vraag, met de foutmelding erbij én met de stand van
het terugdraai-punt ("dat is er wél, dus je kunt hem via het logboek
terugdraaien"). De backup blijft bestaan als breed vangnet, maar is niet langer
de enige weg terug.

### Logboek
Een teruggedraaide import komt als eigen regel in "Exports en imports", met het
aantal herstelde en verwijderde dagen. Bij een import zonder terugdraai-punt
staat dat er expliciet bij.

## v3.33.0 — Logboek: wie werkte wanneer, en wat zat er in dat Excel-bestand

Nieuw scherm onder **Beheer → Control → Logboek**, met twee tabbladen.

### "Wie deed wat" — een venster op wat er al lag
Sinds v3.28.0 schrijft de Cloud Function `auditIndeling` bij élke wijziging aan
een roosterdag een regel naar `audit_log`: wie, welke dag, welk veld, van →
naar, servertijd. Onvervalsbaar — alleen de server schrijft erin. Er was alleen
nooit een scherm om het te bekijken; de gegevens lagen er maanden ongezien.

- Nieuwste bovenaan, te filteren op roosterjaar en op persoon.
- Per regel: roosterdag, naam, tijdstip en wat er veranderde (van → naar).
- Bovenaan een telling per persoon over de getoonde periode.
- Wordt pas opgehaald als je het tabblad opent.

Twee beperkingen, in het scherm zelf ook vermeld: de trigger draait alleen op
de live-database (in test blijft dit leeg) en het log begint bij v3.28.0.

### "Exports en imports" — nieuw
Export en import lieten geen enkel spoor na. Achteraf was daardoor niet vast te
stellen wát er in een geëxporteerd bestand zat — precies de vraag die ontstond
toen een 2027-export leeg bleek te zijn.

Nieuwe collectie `export_log`. Per export en per import wordt vastgelegd: wie,
wanneer, welk jaar, de bestandsnaam, het aantal dagen, het **aantal gevulde
cellen**, het aantal gevulde dagen en de telling per stoel. Bij een import
bovendien het aantal daadwerkelijk gewijzigde cellen en de stand van het
jaarfilter. Een bestand zonder enkele gevulde cel wordt rood gemarkeerd als
"leeg bestand".

Anders dan `audit_log` schrijft de app dit zelf. Het is dus compleet, maar niet
onvervalsbaar. Ook dat staat in het scherm vermeld.

### Rechten
Alleen een beheerder kan het logboek lezen. Schrijven mag wie ook mag beheren —
dat is precies wie bij de Excel-tab kan. Wijzigen en verwijderen kan niemand:
een logregel ligt vast.

## v3.32.8 — De import hangt niet meer aan browser-popups

De import gebruikte de ingebouwde popups van de browser (`confirm`, `alert`,
`prompt`) voor de bevestiging, de backup-vraag en de eindmelding. Dat is niet
betrouwbaar:

- sommige browsers en ingebouwde browservensters onderdrukken die popups
  helemaal;
- Chrome en Firefox bieden de gebruiker zélf een vinkje aan — "voorkom dat
  deze pagina extra dialoogvensters maakt" — zodra er meerdere achter elkaar
  komen. Staat dat aan, dan geeft `confirm()` voortaan zonder melding "nee"
  terug en `prompt()` niets.

Het gevolg was een import die geruisloos niets deed: je klikte op Importeer
en er gebeurde niets, hoe vaak je het ook probeerde. Precies het beeld dat
zich in de praktijk voordeed.

- **Nieuw bestand `app/dialoog.js`** met drie vensters (mededeling, ja/nee,
  tekstinvoer) die gewone pagina-elementen zijn. Geen enkele browser kan die
  onderdrukken. Ze volgen de stijl van de app, inclusief donkere modus,
  reageren op Enter en Escape, en sluiten bij een klik ernaast.
- **De hele import loopt er nu doorheen**: bevestiging, "geen rechten",
  "import afgebroken", de eindmelding en de foutmeldingen.
- **De backup ook** — die vroeg het wachtwoord met `prompt()`. Werd die
  onderdrukt, dan zag de app dat als "gebruiker annuleerde", vroeg met een
  tweede (ook onderdrukte) popup of je zonder backup wilde doorgaan, kreeg
  "nee" terug en stopte. Twee stille stappen achter elkaar.
- **Het terugzetten van een backup** gebruikt dezelfde vensters, inclusief de
  keuze tussen volledig terugzetten en aanvullen.

## v3.32.7 — Beheer-tab, en de import zwijgt niet meer

### Beheer-tab bleef soms blanco
De Beheer-tab is de enige tab die tijdens het tekenen zelf nog gegevens
ophaalt (de app-gebruikers). Die ophaalactie had geen vangnet: mislukte hij
één keer — vlak na een nieuwe versie waarschijnlijk, want dan haalt de app al
zijn bestanden opnieuw op — dan stopte het tekenen halverwege en bleef het
tabblad leeg. Zonder melding en zonder nieuwe poging, dus pas na een paar keer
verversen verscheen de inhoud.

- De ophaalactie faalt niet langer hard: lukt hij niet, dan blijven de vorige
  gegevens staan en verschijnt er een strook met "Opnieuw proberen".
- De tab toont meteen "Bezig met laden…" en bij een echte fout een melding met
  een knop, in plaats van een leeg scherm.

### Import: geen stille afloop meer
- **De preview zegt nu dat er nog niets is opgeslagen** en dat pas de knop
  "Importeer" wegschrijft. Het overzicht met dagen en wijzigingen zag eruit
  als een afgeronde import, terwijl er nog niets was gebeurd.
- **De bevestiging noemt de jaren en aantallen** die vervangen worden ("je
  vervangt 365 dagen in 2027"). Zo zie je een ongewenst jaar op het laatste
  moment nog, ook met het jaarfilter uit.
- **Regels met een datum zonder jaartal worden geteld en gemeld**, met
  voorbeelden en rijnummers. Voorheen verdwenen ze geruisloos.
- **Weiger je de backup**, dan meldt de app "Import afgebroken — er is niets
  gewijzigd." in plaats van zonder een woord terug te keren.

### Export
- De exportknop toont het gekozen jaar ("⬇ Exporteer 2027"), zodat je niet per
  ongeluk het huidige jaar exporteert terwijl je een ander jaar bedoelt.

## v3.32.6 — Excel-import en -export

Het jaarfilter boven de importknop gooide regels stilzwijgend weg. Stond het
op een ander jaar dan het bestand bevatte, dan bleef de preview op 0 dagen
staan en deed de knop "Importeer" niets — zonder melding. Het leek dan alsof
de import mislukte, terwijl het bestand gewoon goed was.

- **Filtert het filter álles weg, dan volgt nu een duidelijke melding** die
  zegt op welk jaar het filter staat, welke jaren het bestand bevat en wat je
  moet doen. Er ontstaat geen lege preview meer.
- **Vallen er alleen sommige regels buiten het filter**, dan staat dat als
  oranje waarschuwing in de preview, met het aantal overgeslagen regels.
- **Het jaarfilter blijft zichtbaar** zolang een preview openstaat (grijs, met
  de hint dat je moet annuleren om het te wijzigen). Voorheen verdween het uit
  beeld zodra het bestand was ingelezen, dus je kon niet meer zien waarop
  gefilterd was.
- **De preview noemt de filterstand en de jaren in het bestand.**

### Excel-export: elke export een eigen naam

De standaardnaam is nu `Indeling_[jaar]_[dd-mm-jjjj].xlsx` in plaats van
`Indeling_[jaar].xlsx`. Een tweede export van hetzelfde jaar botst daardoor
niet meer met de vorige, en niemand hoeft nog zelf een naam te verzinnen om
dat te voorkomen.

Het veld "Bestandsnaam" onthoudt bovendien niet langer wat je de vorige keer
intypte. Dat onthouden was juist de reden dat je bij een volgende export een
naam moest aanpassen.

## v3.32.5 — Uitrollen met één commando

Uitrollen gaat nu met `bash uitrollen.sh test` en `bash uitrollen.sh live`
vanuit de map met de zips. Het script controleert het versienummer, draait de
unit-tests, pusht naar de juiste repo en meet na afloop na welke versie de
site echt serveert. Geen wijziging aan de app zelf.

`Rooster-functions/firebase.json` kent nu ook de Firestore-databases
`(default)` en `test`, zodat de regels vanaf de opdrachtregel gepubliceerd
kunnen worden in plaats van met de hand in de console.

## v3.32.4 — Helppagina's kloppend gemaakt

Beide handleidingen waren blijven staan op de situatie van rond v3.27 en
klopten op een aantal punten niet meer. Geen wijziging aan de app zelf.

### Feitelijke correcties
- **De rode waarschuwing bij de Excel-import beweerde dat er geen automatische
  backup is.** Die is er wél sinds v3.29.0: de app maakt vóór elke import een
  backup met de reden "vóór import". De box waarschuwt nu nog steeds dat een
  import niet met één knop terug te draaien is, maar wijst op het vangnet en
  hoe je het gebruikt.
- "Wijzigingen zijn alleen mogelijk met een actieve verbinding" en "werkt
  offline zolang je de app niet afsluit" klopten allebei niet meer: de lokale
  cache overleeft afsluiten en offline gedane wijzigingen worden verstuurd
  zodra er weer verbinding is.
- De profielchip zou een optie "wachtwoord wijzigen" bevatten; die zit daar
  niet. Beschreven is nu wat er wél staat, inclusief het meldingen-schuifje.
- Het raster loopt van maandag tot en met zondag, niet ma–vr.
- De knop heet "Nu", niet "Vandaag"; de datumkiezer ontbrak.
- De wijzigingsmarkering is een oranje driehoekje rechtsboven, geen bolletje —
  bolletjes zijn de wens-markers.
- W staat voor weekradioloog, niet werkvloer.
- De rollentabel had vier rijen onder de kop "drie niveaus".
- Nieuwe accounts krijgen sinds v3.30.0 een willekeurig tijdelijk wachtwoord;
  de tekst sprak nog van zelf een wachtwoord instellen.

### Navigatie bijgewerkt
Alle verwijzingen volgen nu de huidige structuur: de losse tabs "Gebruikers" en
"Regels" bestaan niet meer, alles zit onder Beheer met de vier sub-tabs Stoel
bezetting, App gebruikers, Excel en Control. Die structuur wordt in hoofdstuk 1
ook uitgelegd.

### Nieuw beschreven
- **Beheerders:** een heel hoofdstuk "Backup, herstel en veiligheid" over
  handmatige en automatische backups, de waarschuwing bij een backup ouder dan
  30 dagen, terugzetten, het server-side audit-spoor, het wachtwoordbeleid,
  gegevensbeheer en offline werken. Ook de drie soorten gebruikers
  (radioloog, technicus, secretariaat) staan er nu in.
- **Gebruikers:** het W-slots-schuifje en de ∑-kolom, duo-codes zoals `B / M`
  voor ochtend en middag, een overzicht van de markeringen in een cel, de
  feestdagmarkering, en hoe vakantie in de kalender werkt (één tik is een
  V-toggle, dubbeltikken opent de codekeuze).

### Deploy
Alleen een app-upload.

---

## v3.32.3 — Balktekst bij alles gelezen

De gedempte balk eindigde op "alle gelezen" en nodigde daarmee niet uit om er
nog op te tikken, terwijl je er wél de opmerkingen van die week kunt teruglezen.
Beide toestanden eindigen nu op "tik voor details":

- Nog iets te lezen → blauw, "2 van 4 opmerkingen niet gelezen — tik voor
  details".
- Alles bevestigd → gedempt grijs met vinkje, "4 opmerkingen deze week — tik
  voor details".

Dat de week schoon is blijkt al uit de kleur en het vinkje; de tekst kan zich
dan beter richten op wat je ermee kunt. Het sluit ook aan bij de
validatiebalken erboven, die allemaal op dezelfde manier eindigen.

De ondertitel bínnen het geopende paneel blijft wel "N opmerkingen — alle
gelezen": daar ben je al, dus een uitnodiging om te tikken heeft geen zin.

### Deploy
Alleen een app-upload.

---

## v3.32.2 — Excel krijgt een eigen tab in Beheer

Excel-export en -import zaten weggestopt achter **Control → Overige
instellingen**, onder de backup- en opruimfuncties. Voor iets dat wekelijks
gebruikt wordt was dat te diep weggeklikt. Ze staan nu op een eigen tab.

- De tabrij in Beheer is: **Stoel bezetting · App gebruikers · Excel · Control**.
  Excel staat vóór Control, zodat het dagelijkse werk links staat en de
  instellingen rechts.
- Onder Excel staat **export bovenaan en import eronder**. Export is de
  routinehandeling; import vervangt bestaande dagen in Firestore en hoort
  daarom niet als eerste onder de duim.
- Aan de blokken zelf verandert niets: dezelfde jaarfilter, dezelfde
  bestandsnaam die in de browser bewaard blijft, dezelfde importpreview met
  waarschuwingen en de melding bij wijzigingen binnen 30 dagen.
- **Database-backup blijft onder Control** staan, samen met App-instellingen en
  Gegevensbeheer. Een backup is geen Excel-handeling — de automatische backup
  vóór elke import gebeurt sowieso vanzelf.
- Rechten zijn ongewijzigd: de Excel-tab is zichtbaar voor precies dezelfde
  groep die deze secties voorheen zag (`mag_gebruikers`). Wie alleen regels mag
  beheren ziet Control zonder Excel, net als voorheen.

### Technisch
- De twee secties zijn afgesplitst naar een eigen `htmlExcel`-variabele; de
  paneelinhoud is letterlijk verplaatst, niet herschreven. Geen wijziging aan
  `import.js` of `export.js`.
- `gebTab1()` en de terugkeerlogica na opnieuw tekenen kennen nu vier panelen,
  zodat je na het kiezen van een importbestand op de Excel-tab blijft staan.
- Geen nieuwe rekenlogica, dus geen nieuwe unit-tests; de bestaande 89 blijven
  groen.

### Deploy
Alleen een app-upload. Geen rules- of functions-stap.

---

## v3.32.1 — Opmerkingenbalk blijft staan met een teller

De balk verdween zodra alles gelezen was, waardoor je niet meer kon zien dát er
die week opmerkingen stonden. Hij blijft nu staan zolang er opmerkingen zijn,
in twee toestanden:

- **Nog iets te lezen** → blauw, met een teller: "2 van 4 opmerkingen niet
  gelezen — tik voor details".
- **Alles bevestigd** → gedempt grijs met een vinkje: "4 opmerkingen deze week
  — alle gelezen". Blijft klikbaar, maar trekt geen aandacht meer.

De lijst achter de balk toont voortaan **alle** opmerkingen van die week, niet
alleen de ongelezen. Zo kun je ook iets teruglezen dat je eerder al bevestigd
hebt. Gelezen regels krijgen het label "✓ Gelezen"; ongelezen regels houden de
knop en, bij een aanpassing, het "Was / Nu"-blok. Na een bevestiging blijft de
lijst open, zodat je ziet dat de regel omslaat en meerdere opmerkingen achter
elkaar kunt afwerken.

Opmerkingen op dagen die al voorbij zijn tellen mee in het totaal — ze horen
immers bij die week — maar kunnen nooit als ongelezen gelden. Kijk je op vrijdag
naar de lopende week, dan zit maandag dus wel in de "4" en niet in de "2".

Aan de dagmarkering in het raster verandert niets: pulserend zolang ongelezen,
daarna klein en stil.

### Technisch
- Nieuwe helper `opmerkingenInWeek()` naast de bestaande ongelezen-telling.
- `toonOngelezenOpmerkingen()` heet nu `toonWeekOpmerkingen()`, omdat de lijst
  niet langer op ongelezen filtert.
- Twee CSS-varianten erbij (`.validatie-banner-opm-ok`, `.opm-gelezen-label`),
  inclusief donkere modus.
- 5 nieuwe unit-tests; totaal nu 89.

### Deploy
Alleen een app-upload. **Geen** rules-publicatie nodig — de rules van v3.32.0
blijven ongewijzigd.

---

## v3.32.0 — Ongelezen dag-opmerkingen worden niet meer gemist

Dag-opmerkingen in het Overzicht (tik op een dag) werden regelmatig over het
hoofd gezien: het enige signaal was een klein rood driehoekje dat er ook stond
als je de opmerking al lang gelezen had. Deze release maakt onderscheid tussen
gelezen en ongelezen, en houdt dat per gebruiker bij.

### Wat de gebruiker ziet
- **Waarschuwingsbalk** onder de indelingswaarschuwing met het aantal ongelezen
  opmerkingen in de zichtbare week. Bewust blauw, zodat hij niet te verwarren
  is met een rood/oranje roosterconflict. Tikken opent een lijst waarin de
  volledige tekst staat en je per dag kunt bevestigen.
- **Pulserende dagmarkering**: het driehoekje bij een ongelezen opmerking is
  groter en knippert rustig. Zodra je bevestigt valt het terug op de gewone,
  stilstaande weergave van vóór deze release. Wie systeembreed bewegende
  interface-elementen heeft uitgezet (`prefers-reduced-motion`), krijgt alleen
  de vergroting zonder animatie.
- **Bevestigen is expliciet.** Alleen de knop "Gelezen ✓" markeert een
  opmerking als gelezen; openen en wegklikken telt niet.
- **Wordt de opmerking daarna aangepast, dan is hij opnieuw ongelezen.** Het
  paneel toont dan "Was" en "Nu" onder elkaar, met de oude tekst doorgehaald.
  Alleen melden dát er iets veranderd is bleek te weinig: bij een subtiele
  aanpassing (bv. twee namen die van plaats wisselen) zoek je het verschil
  anders zelf.
- **Optionele teller op de Overzicht-tab** voor ongelezen opmerkingen buiten de
  zichtbare week. Staat standaard **uit**; iedere gebruiker zet hem zelf aan
  via het profielpaneel (tik op je initialen rechtsboven). Uit betekent: je
  ziet er nooit meer dan zeven tegelijk, namelijk die van de week die je
  bekijkt.
- Wat je zelf opslaat is meteen gelezen; je waarschuwt jezelf dus nooit.
- Dagen in het verleden waarschuwen niet.
- In de lijst blijf je na een bevestiging staan zolang er in die week nog
  ongelezen opmerkingen over zijn, zodat je ze achter elkaar kunt afwerken.

### Meegenomen correctie
Een tik op de dag-aanduiding deed niets voor gebruikers die het rooster wél
mogen wijzigen maar geen dag-opmerkingen mogen schrijven (rol anders dan
beheerder, met `mag_beheer`-permissie). Zij krijgen nu het lees-paneel. Met een
knipperende markering ernaast was stilzwijgend niets doen geen houdbare
uitkomst.

### Technisch
- Nieuwe collectie **`opmerking_gelezen/{uid}`**: één document per gebruiker met
  een map `datum -> de gelezen tekst`, plus de voorkeur `melden_buiten_week`.
  Er wordt de tekst zelf opgeslagen en niet alleen een vlag — dat is wat de
  "Was / Nu"-vergelijking mogelijk maakt en wat een wijziging automatisch weer
  ongelezen maakt, zonder extra veld op het `indeling`-document.
- De `indeling`-documenten zijn dus **niet** gewijzigd; de schema-bewaking uit
  v3.28.0 (K2) blijft ongemoeid.
- Rules: `opmerking_gelezen/{uid}` is uitsluitend leesbaar en beschrijfbaar door
  de gebruiker zelf. Bewust géén beheerder-uitzondering: leesgedrag van
  collega's hoort voor niemand inzichtelijk te zijn.
- Het document wordt bij elke schrijfactie in zijn geheel weggeschreven en
  daarbij worden datums vóór vandaag weggesnoeid, zodat het niet blijft groeien.
- Bestaande opmerkingen starten als ongelezen. Er is bewust géén nulmeting:
  niets wordt stilzwijgend als gelezen weggezet.
- 21 nieuwe unit-tests (`tests/unit/opmerkingen.test.mjs`) en 6 nieuwe
  rules-tests. Totaal nu 84 unit-tests en 28 rules-tests.

### Deploy
App-upload **plus** een rules-publicatie op **beide** databases — zie
`DEPLOY-OPMERKINGEN.md`. Geen functions-deploy.

---

## v3.31.1 — CI-correcties na eerste run + rules-job blokkerend

De drie correcties die tijdens de eerste CI-runs in de test-repo zijn
aangebracht, nu ook in de release verwerkt zodat repo en zip gelijklopen:

- **tests/rules/package.json:** firebase-SDK voor de tests naar ^11
  (peer-vereiste van @firebase/rules-unit-testing 4.x; de app zelf blijft
  ongewijzigd op zijn eigen SDK via CDN).
- **tests/rules/firebase.json + workflow:** firebase-tools accepteert geen
  rules-pad buiten de eigen map; de workflow kopieert firestore.rules nu
  vóór het testen naar de testmap.
- **Rules-job blokkerend:** continue-on-error verwijderd nadat beide jobs
  (63 unit-tests, 22 rules-tests) op 19-07-2026 groen draaiden. Elke
  test-fout geeft voortaan een rood kruis.

Geen wijzigingen aan app, rules of Cloud Functions.

---

## v3.31.0 — Fase 4: geautomatiseerd testpakket + CI

Sluitstuk van het audit-traject. Geen wijzigingen aan app-gedrag, rules of
Cloud Functions — deze release voegt uitsluitend een bewakingslaag toe die
bij elke toekomstige upload automatisch controleert of de kern zich nog
gedraagt zoals vastgelegd.

### Unit-tests (tests/unit/ — 63 tests, hier al groen gedraaid)
- **Datum-helpers:** ISO-weeknummers (incl. jaargrens- en 53-weken-gevallen),
  maandag-berekening, dag-rekenkunde met schrikkeljaren.
- **Codes & wensen:** hoofdletter-reductie van functiecodes en de canonieke
  wens-matching (vakantie / niet_beschikbaar / voorkeur).
- **Stoel-tijdlijnen:** laatsteEntry, clipHistorieVoorWissel,
  bezettingOpDatum en controleerBezettingHistorie — mét de corrupte
  W1/GJG-tijdlijn van juli 2026 als blijvende regressietest (3 problemen
  gedetecteerd; gerepareerde variant schoon).
- **Validatie-engine:** alle regeltypes (limiet, conflict, uniciteit,
  bezetting incl. W-slots, verplichte functies, inactieve regels) en de
  cel-level pre-check.
- **Beveiligingshelpers:** esc(), wachtwoordbeleid (12+, standaard-weigering),
  crypto-generator, permissie-model (rol-defaults + overrides).

### Rules-tests (tests/rules/ — 22 tests, draaien in CI tegen de emulator)
- Rollen-matrix voor beheerder/radioloog/lezer over indeling (schema-bewaking,
  vakantie-toggle-beperking), wijzigingen (vaste veldenset, eigen uid,
  server-timestamp, append-only), audit_log (onschrijfbaar, alleen
  beheerder-leesbaar) en gebruikers (eigen-profiel-whitelist).
- Eén K1-gedragstest: een merge op één cel laat de cel van een collega intact.
- Draait uitsluitend tegen de lokale emulator; raakt nooit echte data.

### CI (.github/workflows/tests.yml)
- Draait automatisch bij elke push/upload; resultaat onder "Actions".
- De emulator-job staat de eerste periode op niet-blokkerend
  (continue-on-error) tot hij aantoonbaar stabiel groen is — zie
  DEPLOY-FASE4.md voor het omzetten.

### Technisch
- Nieuw: app/package.json (type: module) zodat Node de app-modules kan
  importeren voor de tests. Browser en app negeren dit bestand.
- De tests- en .github-mappen gaan mee naar GitHub (nodig voor CI) maar
  zijn geen onderdeel van de app.

---

## v3.30.0 — Fase 3 beveiligingsrelease: verharding (H3, H4, M1, M2, M3, M5, M6)

Derde en laatste release n.a.v. de betrouwbaarheidsaudit. Vereist een
Cloud Functions-deploy (met Node 22-upgrade) — zie DEPLOY-FASE3.md.
Geen rules-wijzigingen.

### H3 — Wachtwoordbeleid
- **Minimaal 12 tekens** voor nieuw gekozen wachtwoorden (was 6). Bestaande
  wachtwoorden blijven geldig; de eis geldt bij de eerstvolgende wijziging.
- **Geen vast standaardwachtwoord meer.** Een wachtwoord-reset genereert
  server-side een willekeurig tijdelijk wachtwoord (crypto, 14 tekens) dat
  de beheerder eenmalig te zien krijgt en dat nergens wordt opgeslagen.
  Nieuwe gebruikers krijgen in het formulier een willekeurig gegenereerd
  tijdelijk wachtwoord voorgesteld. In beide gevallen dwingt de eerste
  login het kiezen van een eigen wachtwoord af (zoals voorheen).
- **genereerWachtwoord** gebruikt nu Web Crypto i.p.v. Math.random.
- **App Check (optioneel).** config.js heeft een APPCHECK_SITE_KEY-veld;
  na eenmalige registratie in de Firebase-console bindt App Check al het
  Firestore/Functions-verkeer aan deze webapp. Leeg = uit (huidig gedrag).

### H4 — Server-side omgevingsbewaking accountfuncties
- De app stuurt zijn omgeving ('prod'/'test') mee bij gebruikersbeheer-
  aanroepen; de Cloud Functions weigeren nu server-side elke aanroep die
  expliciet uit de testomgeving komt. Voorheen was die blokkade alleen
  client-side.

### M1/M6 — agendaFeed-verharding en privacy
- Tokenformaat wordt afgedwongen (UUID) vóór er een database-query loopt.
- Best-effort rate limiting: max 30 verzoeken per 5 minuten per token.
- **Dag-opmerkingen zitten niet meer in de feed** — die kunnen informatie
  over anderen bevatten. De eigen cel-opmerking blijft. In de app zelf
  verandert er niets.
- Cache-Control/nosniff-headers toegevoegd.

### M2 — XSS-verharding
- **esc() consequent doorgevoerd:** 47 interpolaties van vrije-tekstvelden
  (namen, e-mails, opmerkingen, toelichtingen, regelberichten) in alle
  views worden nu ge-escaped vóór ze het DOM ingaan.
- **CSS-injectie-bewaking:** functiecodes worden gevalideerd voordat ze als
  CSS-klasse worden geïnjecteerd.
- **Content-Security-Policy** in index.html: scripts alleen van eigen
  origin + de drie vaste CDN's; netwerkverkeer alleen naar Google/Firebase.
  Bij onverwachte problemen: de meta-tag verwijderen herstelt het oude gedrag.

### M3 — Supply chain
- **Vendor-first laden:** staan er lokale kopieën van SheetJS/ExcelJS in de
  nieuwe vendor/-map (zie vendor/LEESMIJ.txt), dan worden díe gebruikt —
  geen CDN-afhankelijkheid, Excel-import/-export werkt offline. Zonder
  lokale kopieën valt de app terug op de versie-gepinde CDN's.
- De service worker cachet de vendor-bestanden als ze aanwezig zijn
  (installatie faalt niet als ze ontbreken).

### M5 — Configureerbaarheid
- **Import-kolom-mapping** is aanvulbaar via
  instellingen/algemeen.import_kolom_mapping (Firestore-console), zonder
  code-release. Basis blijft: codes uit de stamgegevens.
- **Hoofdbeheerder-adres** is configureerbaar via
  instellingen/algemeen.vaste_beheerder_email (fallback: de constante).

### Onderhoud
- **Cloud Functions naar Node 22** (Node 20 wordt 30-10-2026 uitgefaseerd),
  firebase-functions ^6, firebase-admin ^13. `npm install` vernieuwt het
  lock-bestand automatisch.

---

## v3.29.0 — Fase 2 beveiligingsrelease: beschikbaarheid (H1, H2, offline)

Tweede van drie releases n.a.v. de betrouwbaarheidsaudit. Geen rules- of
functions-wijzigingen: alleen app-bestanden uploaden. Wel één belangrijke
eenmalige console-actie: automatische backups aanzetten (zie DEPLOY-FASE2.md).

### Offline-modus
- **Persistente lokale cache (IndexedDB, multi-tab).** Eenmaal geladen data
  blijft op het apparaat beschikbaar. Valt het netwerk weg, dan toont de app
  het laatst bekende rooster in plaats van een lege pagina; wijzigingen die
  offline gedaan worden, worden automatisch verstuurd zodra de verbinding
  terugkeert. In private browsing valt de app terug op het oude gedrag.

### H2 — Datumvenster op de indeling-listener
- **Begrensde realtime listener.** De app streamt niet langer de complete
  indeling-collectie (die jaar na jaar groeit), maar een datumvenster van
  vorig t/m volgend kalenderjaar. Dat houdt de starttijd en leeskosten
  constant, hoeveel jaren er ook in de database staan.
- **Automatische uitbreiding.** Navigeren buiten het venster (week/dag-pijlen,
  datumkiezer, Vakantie-maand, Activiteit-periode) breidt het venster
  vanzelf uit; de weergave vult zich zodra de data binnen is.
- **Bulk-operaties blijven volledig.** Stoel-migraties (→ Vast, wissel,
  vertrek), impact-previews, ranking-hernoemen en de import-diff wachten
  eerst tot het venster tot de laatste bestaande roosterdag is uitgebreid,
  zodat deze operaties nooit op een gedeeltelijke cache werken.
- De Excel-export bevroeg Firestore al rechtstreeks per jaar en is ongewijzigd.

### H1 — Backup & restore
- **Volledige terugzetting als keuze bij restore.** Naast het oude
  aanvul-gedrag kan een restore de database nu exact gelijkmaken aan de
  backup: documenten die ná de backup zijn ontstaan worden dan verwijderd.
  Aanbevolen bij het terugdraaien van een mislukte import. Veiligheidsnet:
  het eigen beheerdersprofiel wordt nooit verwijderd; de logs
  (wijzigingen/audit_log) worden nooit aangeraakt.
- **bezetting_mutaties zit nu in de in-app backup** (het terugdraai-logboek
  van stoel-ingrepen ontbrak).
- **Server-scripts (backup.js/restore.js) gecompleteerd** met
  vakantie_rankings, bezetting_mutaties en audit_log.
- **Automatische dagelijkse backups**: instructies (eenmalig, ± 5 minuten,
  Firestore-console of gcloud) staan in DEPLOY-FASE2.md — dit dekt het
  risico "handmatige backup vergeten / wachtwoord kwijt" structureel af.

### Let op
- Historische data buiten het venster die tijdens een sessie is bijgeladen is
  praktisch read-only: bewerkingen aan zulke dagen gebeuren gewoon in
  Firestore, maar het venster verschuift daarbij automatisch mee zodra je
  ernaartoe navigeert, dus in de praktijk merk je hier niets van.
- Eerste start na deze update bouwt de lokale cache op; daarna zijn starts
  sneller dan voorheen.

---

## v3.28.0 — Fase 1 beveiligingsrelease: integriteit (K1, K2, K3, M4)

Eerste van drie geplande releases n.a.v. de betrouwbaarheidsaudit (juli 2026).
Deze release vereist naast de app-upload óók een rules-publicatie op BEIDE
databases en een Cloud Functions-deploy — zie DEPLOY-FASE1.md.

### K1 — Geen verloren wijzigingen meer bij gelijktijdig gebruik
- **save.js volledig cel-gescoped.** Cel-toewijzingen, cel-opmerkingen en
  dienst schrijven niet langer de volledige map uit de lokale cache terug,
  maar alléén de eigen sleutel via een geneste merge
  (`toewijzingen.<radId>`, `cel_opmerkingen.<radId>`, `dienst.dag`).
  Twee beheerders die tegelijk verschillende cellen op dezelfde dag bewerken
  kunnen elkaar daardoor niet meer stilzwijgend overschrijven.
- **Data + logregel atomair.** De indeling-write en het bijbehorende
  wijziging-record gaan in één `writeBatch`: of beide slagen, of geen van
  beide. Een roosterwijziging zonder logregel kan niet meer ontstaan.
- **vakantie.js/accordeerRange** schrijft bij accorderen alleen nog de
  V-cellen als merge-sleutels i.p.v. de complete toewijzingen-map uit cache.
- **slaDienstOp** raakt alleen nog `dienst.dag`; `dienst.avond/nacht` en
  andere velden blijven server-side onaangeroerd.
- **slaOpmerkingOp** vereenvoudigd tot één merge-write (het oude
  not-found-fallbackpad schreef een compleet doc uit de cache).

### K2 — Validatie afgedwongen buiten de goede bedoelingen van de client om
- **firestore.rules: schema-bewaking op indeling-docs.** Bij create alleen
  bekende veldnamen; bij create én update typechecks op kritieke velden
  (toewijzingen/cel_opmerkingen/vakantie_v/dienst zijn maps, weeknr int) en
  het datum-veld moet altijd het document-id blijven.
- **Excel-import valideert vóór het schrijven.** De import-preview past nu
  de actieve validatieregels (limiet, conflict, uniciteit, bezetting) toe op
  de geparste Excel-data. Blokkerende conflicten verschijnen als rode lijst
  in de preview en worden expliciet benoemd in de bevestigingsdialoog.
- **Rules-autorisatie gespiegeld aan de client.** Nieuwe helper
  `heeftMagBeheer()`: rol beheerder óf expliciete permissies.mag_beheer —
  dezelfde semantiek als `magWijzigen()` in de app.

### K3 — Onvervalsbaar audit-spoor
- **Nieuwe Cloud Function `auditIndeling`.** Firestore-trigger (met
  auth-context) die bij élke wijziging aan een indeling-doc server-side een
  diff-record schrijft naar de nieuwe collectie `audit_log`: wie (auth-uid),
  wat (per veld/sleutel van → naar), wanneer, en of het doc is
  aangemaakt/verwijderd. Clients kunnen deze collectie niet beschrijven —
  het spoor kan dus niet worden vervalst of overgeslagen, ook niet door een
  beheerder.
- **wijzigingen/ (notificatie-log) aangescherpt.** Create alleen nog door
  wijzig-gerechtigden, met vaste veldenset, uid/email die aantoonbaar van de
  schrijver zelf zijn en een verplichte server-timestamp. Voorheen kon
  iedere ingelogde gebruiker records met willekeurige inhoud aanmaken.

### M4 — Whitelist op eigen-profiel-updates
- Niet-beheerders mogen op hun eigen gebruikersdoc nog uitsluitend `naam`,
  `wachtwoord_gewijzigd` (alleen → true) en `agenda_token` (string/null)
  wijzigen. Rol, radioloog_id, permissies, e-mail en alle toekomstige velden
  zijn daarmee automatisch beschermd (whitelist i.p.v. blacklist).

### Let op bij deployen
- Rules publiceren op `(default)` én `test` (rules zijn per database).
- `firebase deploy --only functions` voor de nieuwe auditIndeling-trigger.
- De audit-trigger bewaakt alleen de productie-database; de testomgeving
  (named database `test`) valt buiten het audit-spoor.
- Een restore van een zeer oude backup naar een lege database kan door de
  nieuwe schema-check op onbekende velden stranden; zie DEPLOY-FASE1.md.

---

## v3.27.123 — Waarnemer-schuifje weerspiegelt de echte bezetting + datumkiezer

### Fix
- **Schuifje volgt nu de werkelijke bezetting.** Het waarnemer-schuifje in Beheer
  las voorheen de rauwe `actief`-vlag. Die werd bij een **→ Vast** met een datum in
  de toekomst meteen op `false` gezet, waardoor het schuifje "uit" stond terwijl de
  waarnemer nog gewoon actief was (bv. GJG die pas per 1-1-2027 vast in dienst komt).
  Het schuifje kijkt nu naar de lopende **óf geplande** bezetter (`bezetting_historie`)
  en staat "aan" zolang er een waarnemer lopend of gepland is. Achter de schermen
  bleef GJG altijd al correct waarnemer tot de ingangsdatum — nu klopt ook de weergave.

### Nieuw
- **Datumkiezer bij activeren én stoppen.** Tik het schuifje om een waarnemer te
  **activeren** (code + achternaam + "actief vanaf"-datum) of te laten **stoppen**
  ("geen waarnemer meer vanaf"-datum). Zo bepaal jij de datum — een waarnemer die
  woensdag begint, of volgende maand stopt, kan zonder dat de app een datum oplegt.
  De rij toont bij een toekomstige start "(vanaf …)" en bij een geplande einddatum
  "(t/m …)".
- **"Waarnemers opslaan" is nu rename-only.** De bulk-opslaanknop werkt uitsluitend
  de code/achternaam bij van de reeds lopende/geplande waarnemer. Hij maakt,
  verplaatst of sluit geen periodes meer af (dat gaat via het schuifje + datumkiezer).
  Hiermee vervalt de kans dat bulk-opslaan een geplande → Vast overschreef of een
  dubbele boeking (waarnemer op W-slot én vaste stoel) veroorzaakte.

---

## v3.27.122 — Backfill bestaande wijzigingen + Mutaties-blad read-only

### Nieuw
- **Backfill "Bestaande wijzigingen registreren".** Knop in de kaart "Recente
  stoel-wijzigingen". Reconstrueert voor elke overgang in de stoel-tijdlijnen die
  nog geen logboek-record heeft, alsnog een mutatie-record met de gereconstrueerde
  situatie van ervóór — zodat óók wijzigingen die vóór het logboek ontstonden
  (zoals een bestaande BL→GJG-opvolging) terug te draaien zijn. Idempotent
  (sleutel = stoel + ingangsdatum). Zulke records zijn gemarkeerd als
  "alleen tijdlijn": terugdraaien herstelt de stoel-tijdlijn, maar zet eventueel
  eerder verplaatste roosterdata van een oude → Vast NIET automatisch terug —
  dat staat ook in de terugdraai-bevestiging.

### Fix
- **export.js — Mutaties-blad read-only + info-banner.** Het blad "Mutaties" is nu
  beschermd (read-only) en heeft bovenaan een duidelijke banner: "Alleen ter info —
  wijzigingen doen in de app, niet in dit blad." Selecteren/kopiëren blijft mogelijk;
  het blad wordt bij elke export opnieuw opgebouwd en bij import genegeerd.

---

## v3.27.121 — Stoel-koppeling alleen voor radioloog/beheerder

### Waarom
Technici en secretariaat kunnen nooit een stoel bezetten, maar het veld
"Gekoppeld aan" werd toch getoond bij die rollen.

### Fix
- **gebruikers.js** — het veld "Gekoppeld aan" verschijnt nu alleen als de rol
  radioloog of beheerder is, en schakelt live mee als je de rol in het scherm
  wijzigt (bij zowel "Nieuwe gebruiker" als "Rol wijzigen"). Als vangnet wordt de
  koppeling bij opslaan hard op "geen" gezet zodra de rol geen stoel-rol is, zodat
  een technicus/secretariaat nooit een verweesde stoel-koppeling houdt.

---

## v3.27.120 — Round-trip-fix, verschil-diagnose en tab-persistentie

### Waarom
Een export → (ongewijzigd) import toonde toch "14 toewijzingen gewijzigd". Analyse
van het geëxporteerde bestand liet zien dat de celwaarden schoon round-trippen; de
verschillen kwamen van kolom-lidmaatschap: stoelen die in Firestore nog een
toewijzing hebben maar geen bezetter (bv. een leeggeraakte waarnemer-plek) kregen
géén exportkolom, waardoor die dagen bij re-import als "gewijzigd" telden.

### Fixes
- **export.js — round-trip sluitend.** De export neemt nu ook een kolom op voor
  elke stoel die dat jaar een niet-lege toewijzing heeft maar geen bezetter/kolom
  kreeg (kolomkop = laatst bekende code of stoel-id). Zo valt geen ingevulde dag
  meer weg en toont een verse re-import geen spookwijzigingen meer.
- **import.js + gebruikers.js — "Toon verschillen".** De import-preview heeft een
  uitklap die exact opsomt welke cellen afwijken (datum · stoel · oud → nieuw),
  zodat een resterend verschil altijd herleidbaar en controleerbaar is.
- **gebruikers.js — tab-persistentie.** De Beheer-view onthoudt de actieve
  (sub-)tab. Na het kiezen van een importbestand blijf je op Control → Overige
  instellingen staan i.p.v. terug te springen naar Stoel bezetting.

---

## v3.27.119 — Stoel-wijzigingen: inzichtelijk, terugdraaibaar, met impact-preview

### Waarom
Vervolg op 3.27.118. Wens: elke ingreep op een stoel — vervanging (Wissel),
vertrek/pensioen en vast-in-dienst (→ Vast) — moet zichtbaar én terug te draaien
zijn, en de planner moet vooraf de gevolgen zien wanneer er al gepland is.

### Nieuw
- **Terugdraaien van elke stoel-ingreep.** Nieuw module `bezetting-mutaties.js`
  + collectie `bezetting_mutaties`. Elke Wissel, Vertrek, → Vast en Nieuwe stoel
  legt vóór opslaan een record vast met een volledige snapshot van de betrokken
  stoel-documenten, en bij → Vast bovendien de exacte inverse van de verplaatste
  roosterdata (alleen de gewijzigde cellen: toewijzingen, vakantie-V, diensten,
  wensen, gebruikerskoppeling). In de Beheer-tab staat "Recente stoel-wijzigingen"
  met per ingreep een **Terugdraaien**-knop. Terugdraaien herstelt de snapshots
  én de roosterdata, gevalideerd met de invariant-controle vóór opslaan. Alleen
  de nieuwste ingreep per stoel is direct terug te draaien (undo-stack-volgorde).
- **Tijdlijn-weergave.** Per stoel én per persoon (bv. GJG over meerdere stoelen
  heen) een chronologisch overzicht van alle periodes: code, achternaam, van–tot,
  en status (lopend / gepland / afgesloten). Knop "Tijdlijn" bij elke vaste stoel.
- **Impact-preview voor de planner.** Bij Wissel, Vertrek en Terugdraaien toont de
  app vóór bevestigen wat er vanaf de ingangsdatum al gepland staat op de stoel
  (toewijzingen, vakantie-V, diensten, wensen), met een extra waarschuwing als er
  dagen binnen 30 dagen bij zitten. → Vast had deze preview al.

### Fixes
- **Opvolging vs. vertrek.** Na een → Vast toonde de beheer-lijst de oude bezetter
  (bv. BL) als "gepland vertrek" met een *Intrekken*-knop die faalde ("geen
  vertrek om in te trekken"), terwijl er in werkelijkheid een opvolger klaarstond.
  Nu toont de rij "opgevolgd door <code> per <datum>" zonder de misleidende knop.
- **Senioriteit onbekend = rechts.** Een stoel waarvan de bezetter geen
  in-dienstdatum heeft, sorteert nu achteraan (junior) i.p.v. de oude stoelrang
  te erven. Een overnemer zonder ingevulde senioriteit (bv. een net vast-in-dienst
  genomen waarnemer) blijft dus niet op de senior-plek van de vorige staan.

### Let op (deployment)
De nieuwe collectie vereist een regel in `firestore.rules` (meegeleverd:
`bezetting_mutaties`, alleen beheerder). Deploy de bijgewerkte rules naar Firebase,
anders kan het terugdraai-logboek niet worden weggeschreven (de ingreep zelf gaat
wel door; alleen "Terugdraaien" is dan niet beschikbaar voor die ingreep).

---

## v3.27.118 — Bezetting: betrouwbaarheid van de stoel-tijdlijn

### Waarom
Aanleiding: na een "→ Vast"-migratie (waarnemer GJG per 1-1-2027 op de vaste
stoel i.p.v. BL) liepen weergaven uiteen en verdween een nieuw geplaatste
waarnemer op het vrijgekomen W-slot bij opslaan. De onderliggende oorzaak was
dat één stoel-tijdlijn (`bezetting_historie`) op meerdere plekken niet
consistent werd gelezen/geschreven. Deze release maakt de tijdlijn de enige
bron van waarheid en bewaakt de integriteit ervan.

### Kritieke fix (dataverlies bij invoer)
- **gebruikers.js — nieuwe waarnemer op een W-slot mét historie verdween na
  opslaan.** `opslaanInvallers` werkte alleen een BESTAANDE lopende
  (`tot=null`) periode bij. Had een W-slot wél een historie maar géén lopende
  periode (typisch nadat de vorige waarnemer via "→ Vast" was doorgeschoven en
  diens periode was afgesloten), dan werd enkel de top-level code/naam
  weggeschreven, terwijl de weergave (`bezettingOpDatum`) uit de historie leest
  en daar niets geldigs meer vond — de waarnemer "verdween" dus direct. Nu maakt
  het opslaan in dat geval een nieuwe lopende periode vanaf vandaag aan
  (met clipping), en sluit het bij deactiveren een lopende periode netjes af.

### Fix (weergave-consistentie)
- **overzicht.js — dagdetail/cel toonde een andere bezetter dan het raster.**
  De kolomkoppen lazen datum-bewust (`bezettingOpDatum`), maar het cel-detail,
  de cel-picker en de conflictlijst lazen de rauwe top-level code/achternaam.
  Na een toekomstige wissel/→Vast bevat top-level al de nieuwe bezetter,
  waardoor het raster BL toonde en het dagdetail GJG. Alle weergaven lezen nu
  datum-canoniek via de nieuwe helper `bezetterLabelOpDatum(stoel, datum)`.

### Betrouwbaarheid (invariant-bewaking)
- **helpers.js — integriteitscontrole op de stoel-tijdlijn.** Nieuwe helpers
  `controleerBezettingHistorie()`, `controleerAlleBezettingen()` en
  `assertBezettingGeldig()`. Model: één stoel = niet-overlappende periodes
  `[van, tot]`, hooguit één lopende. Elke schrijf-actie (Wissel, → Vast,
  waarnemer opslaan, Vertrek) valideert de nieuwe tijdlijn vóór opslaan en
  blokkeert bij overlap of dubbele lopende periode — zo kan een bug de database
  niet meer stilzwijgend corrumperen.
- **gebruikers.js — knop "🔎 Controleer bezetting"** in de Stoel-bezetting-tab
  scant alle stoelen en meldt eventuele overlap/dubbel-open problemen (of geeft
  groen licht). Puur lezend.

### Excel
- **export.js — zichtbaar blad "Mutaties".** Wisselingen midden in het jaar
  worden nu volledig leesbaar op een apart tabblad vastgelegd (kolom, stoel-ID,
  vorige bezetter → nieuwe bezetter, ingangsdatum), i.p.v. via een cel-notitie
  op de kolomkop die door Excel werd afgekapt. De kolomkop-notitie blijft als
  extra hint bestaan. De import negeert het Mutaties-blad (zoekt het hoofdblad
  op de Dag/Datum-kop).

---

## v3.27.117 — Excel-round-trip: twee dataverlies-bugs opgelost + consistentie-fixes

### Waarom
Een volledige code-review van de Excel-keten (export.js ⇄ import.js) legde twee
ernstige dataverlies-bugs in de import bloot, plus een reeks inconsistenties
tussen app en Excel. Alles in deze release is daarop gericht: de round-trip
export → (bewerken in Excel) → import is nu verliesvrij voor alle velden die
niet in het Excel-bestand zitten.

### Kritieke fixes (dataverlies)
- **import.js — import wiste vakantie_v en avond/nachtdiensten.** De import
  schreef elk indeling-doc volledig opnieuw (`batch.set` zonder veldbehoud),
  terwijl de export `vakantie_v` (Vakantie-tab) en `dienst.avond`/`dienst.nacht`
  niet bevat. Eén export→import-cyclus wiste dus stilzwijgend een heel jaar aan
  vakantieregistraties. De import behoudt nu alle app-only velden van het
  bestaande doc; Excel blijft leidend voor toewijzingen, dienst.dag,
  bespreking, interventie, dag-opmerking en cel-opmerkingen.
- **import.js — kolomkop-botsing 'S' corrumpeerde dag-opmerkingen.** De headers
  van de datakolommen (P/Q/R/S) kunnen samenvallen met de headers van de
  functie-indicatorkolommen rechts van 'Aantal' (bv. indicator 'S' van
  Saendelft). De header-scan liep over de volle breedte en liet de láátste
  match winnen, waardoor kolOpm naar de indicatorkolom versprong en alle
  dag-opmerkingen bij import werden vervangen door formule-restwaarden ("S").
  De scan stopt nu bij 'Aantal' en de eerste match wint.

### Fixes (correctheid / consistentie)
- **helpers.js — `bezettingOpDatum` pakt nu de entry met de laatste van-datum**
  i.p.v. de eerste array-match. Dit was de oorzaak van de shadowing-bug waarbij
  een stoel-ID-literal (bv. "W1") als kolomkop verscheen i.p.v. de juiste
  initialen. Nieuwe canonieke helpers: `laatsteEntry()` en
  `clipHistorieVoorWissel()`.
- **gebruikers.js — Wissel en →Vast clippen nu de volledige historie** per de
  dag vóór de ingangsdatum (open entries gesloten, overlappende gesloten
  entries geclipt, entries die op/ná de datum beginnen vervallen). Oude
  periodes kunnen een nieuwe bezetter niet meer overschaduwen. De drie
  gedupliceerde "zoek laatste entry"-loops zijn vervangen door `laatsteEntry()`.
- **helpers.js — `bezettingenInRange` respecteert nu `actief === false`** voor
  W-slots zonder historie (zelfde leeg-check als `bezettingOpDatum`). Een leeg,
  inactief W-slot krijgt geen exportkolom met de slot-ID als kop meer.
- **export.js + import.js — watermerk werkend gemaakt.** De export schrijft nu
  een verborgen `_RoosterApp`-blad; de import herkende dat al maar het werd
  nooit geschreven. De named-range-check in de import las bovendien het niet-
  bestaande `wb.Defined` — gecorrigeerd naar `wb.Workbook.Names` (SheetJS).
- **export.js — hardcoded fallback-kolommapping verwijderd.** Zonder geladen
  state blokkeert de export nu expliciet i.p.v. terug te vallen op een
  verouderde code→stoel-tabel die na wissels een verkeerd bestand opleverde.
- **validatie.js — bezetting-normen tellen nu ook W-slots mee**, dezelfde
  telbasis als de Excel-export (alle radioloogkolommen). App en Excel kleuren
  nu dezelfde dagen rood. (Keuze bevestigd: een waarnemer vult de bezetting in.)
- **import.js — rechten-check op rol i.p.v. permissie.** De Firestore-rules
  staan indeling-writes alleen toe aan rol 'beheerder'; de oude
  `magGebruikersBeheren()`-check kon halverwege de batch stranden met een half
  geïmporteerde staat.
- **backup-client.js — `vakantie_rankings` toegevoegd aan de backup.** Die
  collectie ontbrak; een restore verloor de vakantie-rangorde. ('wijzigingen'
  blijft bewust buiten de backup: de rules maken de audit-log append-only.)
- **save.js + import.js — wens-matching gecentraliseerd** in helpers.js
  (`wensMatcht`), voorheen drie losse kopieën met drift-risico.
- **import.js — wijzigingen-docs via échte writeBatch** (auto-id docs) i.p.v.
  400 losse addDoc-calls.

### Bekende, gedocumenteerde beperking
- Bij multi-code cellen ("V,K") telt Excel alleen de eerste code mee in de
  formules; de app telt alle codes. Volledige formule-pariteit is bewust niet
  gebouwd (onleesbare formules); verschil is alleen zichtbaar bij dubbele codes.

### Bestanden
`app/helpers.js`, `app/import.js`, `app/export.js`, `app/save.js`,
`app/validatie.js`, `app/backup-client.js`, `app/views/gebruikers.js`,
`config.js`, `sw.js`.

---

## v3.27.116 — Beheer: nieuwe-stoel als losse actie, waarnemer-databug en dubbele senioriteitslogica opgelost

### Waarom
Na het testen van v3.27.115 kwamen vier verwante problemen naar boven in de
Beheer-tab (Stoel bezetting):
1. Een nieuwe vaste stoel aanmaken kon alleen via een verstopte optie in de
   →Vast-dropdown van een waarnemer — niet vindbaar als je nog geen waarnemer
   had aangemaakt.
2. Er waren twee losse, niet nader toegelichte manieren om iemand op een
   vaste stoel te zetten (Wissel en →Vast), met verschillend gedrag.
3. Een leeg code-veld bij een waarnemer werd bij "Waarnemers opslaan"
   stilzwijgend vervangen door de letterlijke slot-ID (bv. "W4"), die daarna
   als échte data bleef staan.
4. Een waarnemer die via →Vast met een ingangsdatum in de toekomst werd
   vastgemaakt, verdween meteen uit de Waarnemers-lijst — maanden vóór de
   wissel daadwerkelijk inging.

Daarnaast bleek de senioriteits-sorteerformule (bepaalt kolomvolgorde in
Overzicht/Afdeling én Excel-export) dubbel geïmplementeerd: identiek in
gedrag, maar in twee losse stukken code die zonder waarschuwing uit elkaar
hadden kunnen groeien.

### Fixes
- **Gebruikers.js**: nieuwe knop "➕ Nieuwe stoel aanmaken" bij Vaste
  radiologen — een eigen, vindbare sheet om een radioloog op een gloednieuwe
  vaste stoel te zetten, los van de waarnemer-flow. De "➕ Nieuwe stoel"-optie
  in de →Vast-dropdown van een waarnemer blijft bestaan voor het andere
  gebruik: een bestaande waarnemer vast in dienst nemen mét behoud van diens
  indeling.
- **Gebruikers.js**: toelichtende tekst bij Vaste radiologen en Waarnemers
  aangescherpt om het verschil tussen Wissel (nieuwe persoon, geen migratie)
  en →Vast (bestaande waarnemer, migreert mét indeling/wensen/diensten)
  expliciet te maken.
- **Gebruikers.js**: `opslaanInvallers` schrijft een leeg code-veld nu ook
  echt leeg weg (nooit meer de slot-ID als code). Een waarnemer die op
  "actief" staat zonder code kan niet meer opgeslagen worden — duidelijke
  foutmelding i.p.v. stille datavervuiling.
- **Gebruikers.js**: de Waarnemers-lijst toont de huidige bezetter nu altijd
  via `bezettingOpDatum(slotId, vandaag)` in plaats van de rauwe top-level
  velden. Die velden worden bij een →Vast-migratie al direct leeggemaakt,
  ook bij een toekomstige ingangsdatum — de historie houdt daarentegen wél
  rekening met de datum, dus de waarnemer blijft nu zichtbaar tot de wissel
  écht ingaat.
- **Helpers.js**: nieuwe canonieke functies `senioriteitSortKey`,
  `vasteIdxVoorStoel` en `vergelijkOpSenioriteit` — de enige plek waar de
  senioriteits-sorteerformule nog staat. `vasteRadsOpDatum` gebruikt ze nu
  intern.
- **Export.js**: de eigen, dubbel geïmplementeerde sorteerformule is vervangen
  door aanroepen van dezelfde canonieke functies uit `helpers.js`. Gedrag is
  ongewijzigd (zelfde formule, zelfde uitkomst), maar kolomvolgorde in
  Overzicht/Afdeling en Excel-export kan nu niet meer stilzwijgend uit elkaar
  lopen na een toekomstige wijziging.

### Let op — bestaande datavervuiling
Als een waarnemer-slot al vóór deze versie leeg opgeslagen is met code = de
slot-ID (bv. "W4" als code, waarnemer op "inactief"), verdwijnt dat in de
weergave vanzelf zodra de W-stoel op "inactief" staat (zie fix hierboven).
Staat zo'n vervuilde rij per ongeluk wél op "actief" met een echte
achternaam: eenmalig het code-veld corrigeren en op "Waarnemers opslaan"
klikken — de bug komt na deze versie niet meer terug.

### Upgrade
1. Vervang `app/views/gebruikers.js`, `app/helpers.js`, `app/export.js`,
   `config.js` en `sw.js`.
2. Hard refresh (versie is nu 3.27.116).

## v3.27.115 — "Gebruikers"-tab herzien naar "Beheer" met drie sub-tabs

### Waarom
De Gebruikers-tab bundelde drie verschillende zaken (stoelbezetting,
inlogaccounts en losse instellingen) in één lange lijst, wat verwarrend werkte.
Vooral het onderscheid tussen roosterpersonen (radiologen/waarnemers) en
inlogaccounts (ook technici en secretariaat) was onduidelijk.

### Wat is er veranderd (alleen presentatie/indeling; datamodel ongewijzigd)
- De tab "Gebruikers" heet nu **Beheer**.
- Beheer heeft drie sub-tabs:
  1. **Stoel bezetting** — vaste radiologen en waarnemers, ongewijzigd.
  2. **App gebruikers** — de bestaande accounts, met onder-tabs Radiologen,
     Technici en Secretariaat. Alleen radiologen kunnen aan een stoel gekoppeld
     worden; een radioloog die ook beheerder is, staat als "Radioloog,
     beheerder". "+ Nieuw" per onder-tab vult de juiste rol alvast in.
  3. **Control** — met onder-tabs Regels (de voormalige aparte Regels-tab, nu
     hierheen verplaatst) en Overige instellingen (Excel-import, Excel-export,
     database-backup, app-instellingen en gegevensbeheer).
- De aparte "Regels"-tab in de hoofdnavigatie is vervallen en zit nu in Beheer.
  De Beheer-tab is zichtbaar zodra de gebruiker gebruikers- óf regels-rechten
  heeft; onder-tabs verschijnen alleen waar de gebruiker rechten voor heeft.

### Upgrade
1. Vervang `app/views/gebruikers.js`, `app/views/regels.js`, `app/main.js`,
   `index.html`, `config.js` en `sw.js`.
2. Hard refresh (versie is nu 3.27.115).

## v3.27.114 — Oude versie bleef actief op iPhone (PWA-update)

### Waarom
Op de iPhone bleef de oude versie van de app soms actief, ook na een nieuwe
release. Twee oorzaken: (1) de app vroeg zelf nooit actief om een update, en
Safari op iOS controleert daar uit zichzelf zelden op — een PWA vanaf het
beginscherm wordt vaak hervat vanuit een snapshot i.p.v. echt herladen; (2) bij
het precachen van een nieuwe versie kon de browser bestanden uit zijn eigen
HTTP-cache teruggeven, waardoor een "nieuwe" service worker toch oude bestanden
opsloeg.

### Fixes
- **sw.js**: precache haalt elk bestand nu op met `cache: 'reload'`, dus altijd
  rechtstreeks van de server, nooit uit de HTTP-cache.
- **index.html**: service worker geregistreerd met `updateViaCache: 'none'`, en
  de app vraagt nu zelf actief om een update — bij het laden én telkens wanneer
  de app weer op de voorgrond komt (app-wissel, ontgrendelen, terugkeren naar de
  PWA). Zodra een nieuwe versie actief wordt, herlaadt de app eenmalig voor
  verse bestanden.

### Upgrade
1. Vervang `sw.js`, `index.html` en `config.js`.
2. Hard refresh (versie is nu 3.27.114). Let op: doordat dit juist de
   update-afhandeling zélf betreft, kan het op een iPhone die nog op een oude
   versie staat éénmalig nodig zijn de PWA te sluiten en opnieuw te openen (of
   in Safari te herladen) om de nieuwe service worker op te pikken.
   Vanaf deze versie werkt het daarna automatisch.

## v3.27.113 — Backup: "Maximum call stack size exceeded" bij grote database opgelost

### Waarom
"Nu backup maken" gaf de foutmelding "Backup mislukt: Maximum call stack size
exceeded" en downloadde niets. Oorzaak: `base64Encode()` in
`app/backup-client.js` zette de versleutelde backup in één keer om via
`String.fromCharCode(...bytes)`. Bij een kleine database werkt dat, maar
JavaScript-engines hebben een harde limiet op het aantal argumenten in één
functieaanroep. Na lange tijd gebruik (meer radiologen, indelingen en
historie) is de backup groot genoeg om die limiet te overschrijden, waardoor
elke backup faalde — en dus ook de automatische backup vóór een Excel-import.

### Fix
- **Backup-client.js**: `base64Encode()` verwerkt de data nu in blokken van
  32.768 bytes in plaats van in één keer, ongeacht hoe groot de database is.
  Functioneel identiek resultaat, geen limiet meer op de databasegrootte.

### Upgrade
1. Vervang `app/backup-client.js`, `config.js` en `sw.js`.
2. Hard refresh (versie is nu 3.27.113).

## v3.27.112 — Excel-export: volledig jaar, senioriteitsvolgorde en herleidbare kolomkoppen

### Waarom
De Excel-export toonde bij een nieuw kalenderjaar alleen de al ingevulde dagen
i.p.v. het hele jaar. Daarnaast gebruikte de export een vaste, hardgecodeerde
kolomvolgorde (stoel-ID) i.p.v. de senioriteitsvolgorde die de rest van de app
al gebruikt, waardoor een nieuwe radioloog op een seniore stoel niet naar
rechts verschoof zoals in de app. Tot slot bleef bij een stoelwissel of een
waarnemer die "→ Vast" ging, de kolomkop het hele jaar op één naam staan, ook
voor de dagen van de vorige bezetter.

### Fixes
- **Export.js**: alle kalenderdagen van het gekozen jaar worden nu geëxporteerd,
  ook dagen zonder Firestore-document (leeg = nog geen indeling).
- **Export.js**: kolomvolgorde is nu gebaseerd op dezelfde senioriteits-logica
  (`in_dienst`-datum van de huidige bezetter) als Overzicht/Afdeling, i.p.v. een
  vaste stoel-ID-volgorde. Waarnemer-slots (W5..W1) blijven na de vaste stoelen
  staan, in vaste volgorde.
- **Export.js**: kolomkop is nu datum-bewust — bij een stoel/slot met meerdere
  bezetters in het geëxporteerde jaar (wissel, of waarnemer → vaste stoel)
  wordt een Excel-notitie op de kolomkop gezet met de volledige tijdlijn
  (wie zat wanneer op deze stoel), zodat altijd herleidbaar blijft wie je op
  welke dag hebt ingedeeld.
- **Gebruikers.js**: het invullen van code/achternaam van een waarnemer via de
  simpele Waarnemers-tabel wordt nu ook doorgeschreven naar de open
  bezetting_historie-entry van die stoel. Voorheen kon dit stilzwijgend genegeerd
  worden door de weergave zodra een stoel ooit gewisseld of gemigreerd was,
  omdat de weergave altijd voorrang geeft aan de historie-entry boven het
  top-level veld.

### Upgrade
1. Vervang `app/export.js`, `app/views/gebruikers.js` en `config.js`.
2. Hard refresh (versie is nu 3.27.112).

## v3.27.111 — Backups geblokkeerd in de testomgeving

### Waarom
Een backup van testdata zou per ongeluk in de live-agenda teruggezet kunnen worden. Door het maken van een backup in de testomgeving onmogelijk te maken, kan zo'n testbackup simpelweg niet bestaan — het gevaar is bij de bron weg.

### Wijzigingen
- **backup-client.js**: `maakClientBackup` stopt direct in de testomgeving (geen download, geen schrijf-actie).
- **Gebruikers-tab**: klikken op "Nu backup maken" in test toont de melding *"In de testomgeving kan geen backup gemaakt worden."* De backup-kaart toont in test een duidelijke hint.
- **Excel-import in test**: de automatische backup-vóór-import wordt overgeslagen (geen nag-prompt; testdata hoeft niet veiliggesteld te worden).
- **Backup terugzetten blijft in test wél mogelijk**, zodat je een in de live-agenda gemaakte backup hier kunt herstellen om met actuele data te oefenen (de nuttige richting live → test).

Versie 3.27.110 → 3.27.111 (config-basis, sw.js).

---

## v3.27.110 — Beheerdershandleiding bijgewerkt

### Wijziging
- Help-bestand `help/beheerder.html` geactualiseerd: datum/versie (juni 2026 · 3.27.110) en de uitgebreide beheerders-opties.
- Nieuw/bijgewerkt beschreven: flexibele stoelen (toevoegen/opheffen, max 12, anciënniteit-volgorde), "Wissel"/→Vast met schoon overnemen, "Vertrek" + intrekken/herstellen ("Vertrokken stoelen"), persoon-id toekennen, loopbaan-weergave.
- Export-sectie: regel-gedreven normen (geen vaste 5/4 meer), werkvloer = Aantal, indicator-monitor, celkleur uit functiekleur incl. live recolor, verborgen bladen `_kolommen` en `_regels`.
- Import-sectie: koppeling via stabiel stoel-id met code-fallback, waarschuwingen i.p.v. stil overslaan.
- Korte notitie over de testomgeving (oranje balk, eigen database).

Alleen documentatie + versiebump. Versie 3.27.109 → 3.27.110 (config-basis, sw.js).

---

## v3.27.109 — Werkvloer-monitor terug, kleur-recolor & vakantie-waarschuwing

### Wijzigingen
- **Per-dag-monitor terug (Optie B)**: indicator-kolommen tonen weer álle werkvloer-functies (≥1 op werkdagen), niet alleen de verplichte. Zo zie je per dag weer welke functies niet bezet zijn.
- **Datum/Aantal-rood blijft zuiver**: alleen de strikte app-criteria (verplichte functies + bezetting-regels) laten de datum/Aantal rood worden. Werkvloer-only functies kleuren alleen hun eigen indicator-kolom rood als ze ontbreken — een normale dag zonder bv. Mammo maakt niet de hele datum rood.
- **Kleur-recolor in Excel hersteld**: de conditionele kleurregel herkent nu alle codevormen (exacte code, eerste letter, punt-prefix zoals `.WB`, én cijfer-prefix zoals `3W`/`5B`) en is hoofdletterongevoelig. Wijzig je een cel in Excel, dan krijgt die meteen de juiste functiekleur.
- **Waarschuwing bij iedereen-vakantie**: doordat de werkvloer-indicatoren weer aanstaan, lichten op een dag waarop iedereen vrij is alle werkvloer-letters rood op (en de datum als er strikte criteria gelden).

Versie 3.27.108 → 3.27.109 (config-basis, sw.js).

---

## v3.27.108 — Export volgt de app exact (regel-gedreven formules)

### Probleem
De Excel-export bakte vaste aannames in (norm 5/4, vaste Aantal-drempels, indicator-set, V/K-kleur). Na het wijzigen van regels, functies of kleuren in de app klopte de Excel niet meer.

### Oplossing — alles op exporttijd uit de app afgeleid
- **Aantal = werkvloerbezetting**: telt nu de codes met de werkvloer-vlag uit `state.functies` (i.p.v. de indicator-set).
- **Normen uit de bezetting-regels**: de rode datum-markering en de Aantal-kleur volgen nu de actieve `bezetting`-regels (per dag/code/aantal) gecombineerd met de verplichte functies. Geen vaste 5/4 meer.
- **Indicatoren tonen een tekort**: een indicator-kolom toont de code zolang de bezetting op die weekdag onder de vereiste (regel-)norm zit — niet alleen bij volledig ontbreken. Per weekdag wordt de vereiste op de spot in de formule gezet.
- **Celkleuren (incl. V/K) volledig uit de functiekleur** van de app; de vaste lichtgeel-markering voor V/K is vervallen. Fallback-tabel alleen nog voor codes zonder ingestelde kleur.
- **Verborgen `_regels`-blad**: legt de gebruikte functies (kleur/werkvloer/verplicht) en normen vast, puur ter controle.
- **Vangnet**: export stopt met een melding als de functies nog niet geladen zijn.

Layout (kolommen, kleuren-aanpak, weekendarcering, bevroren rij/kolommen, notities, `_kolommen`-blad) blijft ongewijzigd. `fullCalcOnLoad` blijft aan zodat Excel bij openen herberekent.

Versie 3.27.107 → 3.27.108 (config-basis, sw.js).

---

## v3.27.107 — Persoon-id toekenning aangescherpt

### Probleem
De eenmalige toekenning telde te ruim: lege W-stoelen (waarvan de 'code' standaard de slotnaam is) en restdocumenten werden meegeteld (bv. 17 i.p.v. 10).

### Wijziging
- Toekenning gebeurt nu alleen voor bezetters met een **echte achternaam**. Lege slots en kale restdocumenten worden overgeslagen.
- `opslaanInvallers` kent alleen een persoon-id toe als er een achternaam is ingevuld (niet bij een kale slotnaam).
- Tekst en telling spreken nu over "bezetters" i.p.v. "stoelen".

Versie 3.27.106 → 3.27.107 (config-basis, sw.js).

---

## v3.27.106 — Schoon overnemen bij vervang-wissel

### Wijziging
Bij "→ Vast" op een **bestaande** stoel toont de doelstoel vanaf de ingangsdatum nog uitsluitend de indeling van de nieuwe bezetter:
- Dagen waarop de waarnemer een toewijzing had → die verhuist mee (overschrijft een rest van de vertrekker).
- Dagen waarop de waarnemer niets had maar de doelstoel nog een toewijzing van de vertrekker → die rest wordt **gewist**. Geen mengvormen meer.
- Geldt ook voor vakantie-V. Diensten worden zoals voorheen hernoemd (vanSlot → naarSlot).
- Bij de **nieuwe-stoel**-route is dit automatisch een no-op (de stoel is leeg).

Bevestigingstekst bij vervangen vermeldt nu expliciet dat resten van de vorige bezetter worden gewist.

Versie 3.27.105 → 3.27.106 (config-basis, sw.js).

---

## v3.27.105 — Export/import op stabiel stoel-id + waarschuwingen

### Probleem dat dit oplost
De koppeling Excel↔stoel liep via de huidige code (initialen). Na een wissel mapte een oude code (bv. 'BL') nergens meer op, waardoor die kolom bij import **stil werd overgeslagen** (dataverlies).

### Oplossing
- **Export** schrijft een verborgen blad **`_kolommen`** met de mapping code → stoel-id, zoals geldig op het moment van export. Het hoofdblad blijft ongewijzigd leesbaar (codes als kop).
- **Import** koppelt elke kolom bij voorkeur via die stabiele stoel-id uit het bestand; **valt terug op de code** (huidige + vaste mapping) voor vreemde/oude bestanden. Zo komt elke kolom op de juiste stoel terecht, ook na een wissel.
- **Waarschuwingen** i.p.v. stil overslaan: een kolom die niet gekoppeld kan worden, wordt expliciet gemeld ("kolom 'X' is NIET geïmporteerd"). Bij een app-bestand wordt ook een ontbrekende verwachte kolom gemeld.
- Radioloog-kolommen worden nu strikt uit de zone vóór de Dienst-kolom gelezen, zodat Aantal/indicator-kolommen geen valse waarschuwingen geven.
- Versie 3.27.104 → 3.27.105 (config-basis, sw.js).

### Compatibiliteit
Code-fallback blijft behouden: oudere Excel-bestanden zonder `_kolommen`-blad importeren zoals voorheen, nu mét waarschuwing bij niet-herkende kolommen.

---

## v3.27.104 — Persoon-id (Niveau 1) + loopbaan-weergave

### Doel
Een persoon over stoelen heen herleidbaar maken (waarnemer → vaste stoel, of stoelwissel), onafhankelijk van code-hergebruik.

### Model (Niveau 1 — bewust gekozen, gedocumenteerd)
- Nieuw veld **`persoon_id`** op elke `bezetting_historie`-entry (en top-level op stoelen zonder historie, zoals W-stoelen).
- **Niveau 1 = GEEN aparte `personen`-collectie.** Stamgegevens (naam/code) blijven gedenormaliseerd op de entries. `persoon_id` groepeert ze tot één persoon. Later optioneel uitbreidbaar naar Niveau 2 (register) zonder dataverlies.
- Een `persoon_id` wordt **nooit hergebruikt**; codes (initialen) mogen wel terugkomen.
- **Geen terugwerkende migratie**: de situatie is stabiel (8 stoelen/8 radiologen, 2 waarnemers). Persoon-id wordt "vanaf nu" toegekend.

### Wijzigingen
- **helpers.js**: `nieuwPersoonId()`, `persoonFallbackKey()`, `loopbaanVoorPersoon()` (verzamelt periodes per persoon over alle stoelen).
- **Persoon_id loopt mee** bij Wissel (nieuwe identiteit → vers id), bij →Vast/stoelwissel/nieuwe stoel (bestaand id verhuist mee via `migreerBezetting`), en bij waarnemer-opslag (top-level id).
- **Knop "Persoon-id's toekennen"** (Gebruikers-tab, onder vaste radiologen): eenmalige, idempotente toekenning aan de huidige bezetters.
- **Loopbaan-weergave** geïntegreerd in de Radioloog-tab (read-only, alleen beheer): periodes per persoon over alle stoelen (stoel · code · van–tot). Werkt met fallback op naam+code zolang persoon-id's nog niet zijn toegekend.
- Versie 3.27.103 → 3.27.104 (config-basis, sw.js).

### Indeling blijft per stoel
De dagindeling blijft per stoel-id opgeslagen. Persoon-id is een koppeling (persoon → stoel+periode → indeling van die stoel), geen nieuwe opslag van indeling.

---

## v3.27.103 — Vertrek herstellen / corrigeren

### Wijzigingen
- **Gepland vertrek (vertrekdatum nog niet gepasseerd)**: de stoel blijft zichtbaar met de melding "vertrekt per <datum>"; de Vertrek-knop wordt een **Intrekken**-knop waarmee je het geplande vertrek terugdraait.
- **Vertrokken stoel (datum al gepasseerd)**: verschijnt in een nieuwe sectie **"Vertrokken stoelen"** met een **Herstellen**-knop; dat trekt het vertrek in en de kolom komt terug.
- Intrekken/Herstellen zet de laatste bezetting-entry weer op lopend (`tot = null`); de bezetter is dan weer doorlopend actief.
- **opslaanParttime** robuuster: bij een gepland vertrek (geen open entry) wordt de in-dienst datum op de laatste entry bijgewerkt i.p.v. een dubbele open entry aan te maken.
- Versie 3.27.102 → 3.27.103 (config-basis, sw.js).

---

## v3.27.102 — Flexibele vaste stoelen (toevoegen/opheffen, datum-correct)

### Wijzigingen
- **Aantal vaste stoelen is niet langer vast op 8.** Stoelen ontstaan en verdwijnen vanuit acties op personen:
  - **Nieuwe stoel**: in "→ Vast" kun je nu kiezen tussen een **bestaande stoel** (vervangen) of een **nieuwe stoel** (kolom erbij). Een nieuwe stoel krijgt een vers, uniek intern id (nooit hergebruikt).
  - **Vertrek**: per vaste radioloog een knop **Vertrek** met een vertrekdatum. Vanaf die datum verdwijnt de kolom; de historie ervóór blijft zichtbaar.
- **Maximum 12** gelijktijdig actieve vaste stoelen (gecontroleerd bij toevoegen).
- **helpers.js**: `vasteRadsOpDatum` toont per datum alleen stoelen met een actieve bezetter (leeg = geen kolom); nieuwe helpers `alleVasteStoelIds()` en `isVasteStoel()`. Het kolom-aantal volgt nu per week uit de bezetting (8 nu, meer/minder na mutaties).
- **activiteit.js, validatie.js, main.js**: gebruiken de dynamische stoelenset i.p.v. de vaste lijst, zodat nieuwe stoelen overal meetellen.
- Versie 3.27.101 → 3.27.102 (config-basis, sw.js).

### Model
- Een extra stoel = een `radiologen`-document met `vaste_stoel: true`. De oorspronkelijke 8 blijven ongewijzigd (geen migratie). Codes mogen later terugkomen; interne stoel-id's worden nooit hergebruikt.
- Geen rules-wijziging nodig.

---

## v3.27.101 — Veiliger deployen: automatische omgeving-detectie + fail-safe

### Wijzigingen
- **config.js**: één config voor productie én test. De omgeving wordt automatisch uit de URL bepaald (`/Rooster/` = productie, `/Rooster-test/` = test). Geen handmatige config-omzetting meer nodig bij het uploaden — dezelfde bestanden gaan naar beide repos.
- **config.test.js**: verwijderd (overbodig geworden).
- **main.js**: fail-safe — bij een **onbekende** URL blokkeert de app zichzelf met een rood scherm, zodat er nooit per ongeluk naar de verkeerde database wordt geschreven. In **test** verschijnt een opvallende oranje "TESTOMGEVING"-balk bovenaan.
- **TESTOMGEVING.md**: bijgewerkt naar de nieuwe methode (zelfde zip naar beide repos).
- Versie 3.27.100 → 3.27.101 (config.js basis, sw.js).

### Waarom
Voorheen moest je bij elke upload `config.js` handmatig omzetten naar de test-inhoud; dat vergeten schreef stilletjes naar productie. De URL-detectie haalt die foutgevoelige stap volledig weg.

---

## v3.27.100 — UX: directe kolomvolgorde + dirty-state Opslaan

### Wijzigingen
- **Gebruikers-tab**: het regeltje “vast sinds …” onder de naam is verwijderd; geen onderscheid meer tussen de maten in de lijst.
- **helpers.js** (`vasteRadsOpDatum`): de “alles-of-niets”-fallback is vervangen door een **per-stoel** placeholder. Een stoel zonder in-dienst datum houdt zijn oorspronkelijke vaste positie; stoelen met een datum sorteren daar tussendoor. De kolomvolgorde klopt nu **altijd direct** — ook meteen na “Doorvoeren”, zonder dat eerst op Opslaan geklikt hoeft te worden.
- **Gebruikers-tab**: beide Opslaan-knoppen (vaste radiologen + waarnemers) starten **grijs/uitgeschakeld** en worden pas **actief** zodra je een veld wijzigt (dirty-state). Na opslaan (re-render) staan ze weer grijs.
- Versie 3.27.99 → 3.27.100 (config.js, sw.js).

---

## v3.27.99 — Historisch correcte kolomvolgorde (senioriteit per bezetter)

### Wijzigingen
- **helpers.js** (`bezettingOpDatum`): een afgesloten bezetting-entry gebruikt nu uitsluitend zijn **eigen** `in_dienst` (geen terugval meer op de stoel-datum). Daardoor klopt de kolomvolgorde ook als je terugbladert: oude weken sorteren op de senioriteit van wie er tóén zat, nieuwe weken op de huidige bezetter.
- **Wissel-sheet** (`opslaanWissel`): nieuw veld "In dienst / senioriteit" voor de nieuwe persoon; wordt op diens bezetting-entry vastgelegd.
- **Maak-vast-sheet** (`maakVastDoorvoeren` / `migreerBezetting`): nieuw veld "In dienst / senioriteit", los van de ingangsdatum. De nieuwe (juniore) vervanger krijgt zo zijn eigen senioriteit-datum mee i.p.v. de stoelpositie van de voorganger te erven.
- Versie 3.27.98 → 3.27.99 (config.js, sw.js).

### Model (verduidelijking)
- `van`/`tot` op een bezetting-entry = wie er op welke datum op de stoel zit (historie).
- `in_dienst` op de bezetting-entry = senioriteit van die persoon; bepaalt de kolomvolgorde (oudste = links).
- Beide staan los van elkaar: senioriteit ≠ ingangsdatum op de stoel.

---

## v3.27.98 — Kolomvolgorde op anciënniteit (in-dienst datum)

### Wijzigingen
- **Gebruikers-tab**: nieuw datumveld **In dienst** per vaste radioloog, links van de Parttime-kolom. Voorgevuld met een placeholder-datum die de huidige vaste volgorde behoudt (oudste = links); aan te passen naar de echte anciënniteitsdata. Opslaan schrijft de datum naar de open `bezetting_historie`-entry van de stoel.
- **helpers.js** (`vasteRadsOpDatum`): de vaste radiologen worden nu gesorteerd op de in-dienst datum van de bezetter op de getoonde datum (oudste = links). Fallback: zolang niet álle stoelen een datum hebben, blijft de oorspronkelijke vaste volgorde behouden. Werkt door in Overzicht, Afdeling, Dienst, Vakantie, Radioloog en Jaaroverzicht.
- **helpers.js** (`bezettingOpDatum`): geeft `in_dienst` mee (uit de entry, met top-level fallback).
- **Activiteit-tab**: kolomvolgorde van het vaste deel volgt nu dezelfde anciënniteit-sortering (gesorteerd op periode-einde); waarnemers blijven rechts.
- **“Maak vast” / stoelwissel**: `in_dienst` verhuist mee met de persoon, zodat een nieuwe (juniore) vervanger automatisch rechts in het overzicht komt.
- Versie 3.27.97 → 3.27.98 (config.js, sw.js).

### Datamodel
- Nieuw veld `in_dienst` (`YYYY-MM-DD`) op de `bezetting_historie`-entry (per persoon), met top-level spiegel op het stoel-record als fallback. Geen rules-wijziging nodig.

---

## v3.27.97 — Testomgeving: named Firestore-database + guard

### Wijzigingen
- **firebase-init.js**: database-selectie via `window.FIRESTORE_DB`. Productie blijft de `(default)`-database; de testomgeving gebruikt een named database (`test`) binnen hetzelfde project, zodat live data ongewijzigd blijft tijdens testen. Nieuw export: `IS_TEST_DB`.
- **firebase-init.js**: veiligheidsguard — de account-Cloud-Functions (`gebruikerAanmaken`, `gebruikerVerwijderen`, `gebruikerResetWachtwoord`) worden in de testomgeving geblokkeerd met een duidelijke foutmelding, omdat ze server-side altijd de live database + Auth zouden raken.
- **config.test.js** (nieuw): drop-in config voor de test-branch (`FIRESTORE_DB = 'test'`, versielabel `-TEST`).
- **TESTOMGEVING.md** (nieuw): inrichting, data verversen via de ingebouwde backup/restore, en reviewer-instructies.
- **sw.js**: cache-versie 3.27.96 → 3.27.97.

---

## v3.27.96 — Bugfix: watermerk verwijderd + FUNCTIE_LETTERS fallback

### Wijzigingen
- **export.js**: verborgen `_RoosterApp` sheet verwijderd — die verschoof de hoofdsheet naar positie 2 waardoor comments/drawings hernummerd werden en Excel de structuur als corrupt beschouwde.
- **export.js**: `FUNCTIE_LETTERS` heeft nu een fallback: als geen functies als "verplicht" zijn aangevinkt, worden alle werkvloer-functies gebruikt (gedrag zoals v3.27.85). Zo blijft de Aantal-kolom altijd gevuld.

---

## v3.27.95 — Export: veilige features toegevoegd op v85-basis

### Wijzigingen
- **export.js**: `bgColor` → `fgColor` in alle conditionele opmaak (correcte ExcelJS-syntax)
- **export.js**: `UPPER()` in `telLetterFormule` — lowercase celwaarden (bijv. `bo`) geven geen fouten meer
- **export.js**: `wb.calcProperties = { fullCalcOnLoad: true }` — Excel herberekent formules correct bij openen
- **export.js**: Watermerk als verborgen sheet `_RoosterApp` (state: veryHidden)
- **export.js**: `FUNCTIE_LETTERS` filtert nu alleen functies met `verplicht=true` (i.p.v. alle werkvloer-functies)
- **export.js**: Indicator-kolommen worden rood+vet als verplichte functie ontbreekt op werkdag
- **export.js**: Datumcel (kolom B) kleurt rood als verplichte functie ontbreekt
- Activiteit-sheet blijft uitgeschakeld

---

## v3.27.94 — Activiteit-sheet tijdelijk uitgeschakeld

### Wijzigingen
- **export.js**: `voegActiviteitSheetToe` uitgecommentarieerd. De Activiteit-sheet (sheet2) bleek de enige oorzaak van de Excel-foutmeldingen — bestanden zonder dit sheet openen foutloos. Test of export nu foutloos werkt voordat het sheet structureel wordt opgelost.

---

## v3.27.93 — Export.js teruggezet naar v3.27.85-basis

### Wijzigingen
- **export.js**: volledig teruggezet naar de v3.27.85-versie die foutloos werkte. Alle wijzigingen na v85 (UPPER, calcProperties, watermerk, verplicht-filter, bgColor-fix) zijn verwijderd. Enige toevoeging t.o.v. v85: de bestandsnaam-parameter (naamParam) uit v3.27.86.

---

## v3.27.92 — Bugfix: watermerk veroorzaakte Excel-corruptie

### Wijzigingen
- **export.js**: `wb.definedNames.add('RoosterApp', { formula: '"1"' })` gebruikte de ExcelJS API verkeerd — het tweede argument moet een celreferentie-string zijn, niet een object. Dit produceerde `[object Object]` in de werkboek-XML, waardoor Excel het bestand moest repareren. Vervangen door een verborgen werkblad `_RoosterApp` (state: veryHidden) met waarde `1` in cel A1 — betrouwbaar en zonder API-risico.
- **import.js**: watermerk-detectie bijgewerkt naar `wb.SheetNames.includes('_RoosterApp')` met fallback op de oude named-range check.

---

## v3.27.91 — Versienummer zichtbaar in gebruikers-tab

### Wijzigingen
- **gebruikers.js**: versienummer (`v3.27.91`) zichtbaar onder de "+ Nieuw"-knop in de Gebruikers-card, zodat na een upload direct te controleren is of de browser de juiste versie toont.

---

## v3.27.90 — Excel: formule-kwaliteit + watermerk + import-herkenning

### Wijzigingen
- **export.js**: `wb.calcProperties = { fullCalcOnLoad: true }` toegevoegd — Excel herberekent formules correct bij openen in plaats van te klagen over ontbrekende cache
- **export.js**: `UPPER()` toegevoegd om `LEFT()` en `MID()` in alle SUMPRODUCT-formules (zowel hoofdblad als Activiteit-sheet) — lowercase celwaarden zoals `bo` veroorzaken geen `#VALUE!` meer
- **export.js**: Named range `RoosterApp` toegevoegd als watermerk — maakt het bestand herkenbaar bij import ongeacht de sheetnaam
- **import.js**: Sheetnaam-detectie uitgebreid: bij aanwezig watermerk zoekt de import de sheet met `Dag`/`Datum`-header in alle sheets (naam-onafhankelijk); zonder watermerk blijft het klassieke `Indeling YYYY`-patroon werken als fallback

---

## v3.27.89 — Bugfix: Activiteit-sheet formules gecorrigeerd

### Wijzigingen
- **export.js**: Alle cross-sheet formule-referenties in de Activiteit-sheet gebruikten een ongecieerde sheetnaam (`Indeling 2026!A$2`). Excel vereist single quotes om namen met spaties (`'Indeling 2026'!A$2`). Dit veroorzaakte `#NAME?`-fouten, verwijdering van formule-records, en de "unable to refresh linked workbook"-waarschuwing.
- **export.js**: `schrijfSectie` stijlde na `mergeCells` alle cellen in de rij via een loop. ExcelJS staat na merge alleen schrijven naar cel 1 toe — de loop produceerde ongeldige XML. Nu alleen cel 1 gestyled.
- **export.js**: Dode functie `dienstFormule` verwijderd (werd niet meer aangeroepen sinds v3.27.88).

---

## v3.27.88 — Excel-bugfixes + verplichte functies

### Wijzigingen
- **export.js bugfix**: `bgColor` → `fgColor` in alle conditionele opmaak (veroorzaakte Excel-corruptie bij openen)
- **export.js bugfix**: `mergeCells` in Activiteit-sheet nu vóór cel-schrijven (fix ongeldige XML)
- **export.js bugfix**: Dienst-rij in Activiteit-sheet gebruikte verkeerde parameter; nu correcte COUNTIF op kolomletter
- **export.js feature**: Indicator-kolommen tonen alleen functies met `verplicht=true` (was: alle werkvloer-functies)
- **export.js feature**: Indicator-kolommen worden rood+vet als de functie ontbreekt op een werkdag
- **export.js feature**: Datumcel (kolom B) kleurt ook rood als een verplichte functie ontbreekt
- **regels.js feature**: Nieuwe checkbox "Verplicht" per functie in de functies-matrix; naamveld smaller gemaakt
- **validatie.js feature**: `valideerWeek()` checkt nu of verplichte functies aanwezig zijn op werkdagen; conflict verschijnt in weekoverzicht

---

## v3.27.87 — Bugfix: bestandsnaam Excel-export werd niet doorgegeven

### Wijzigingen
- **gebruikers.js**: `window.actExportJaar` gaf de `naam`-parameter niet door aan `actExportJaar` — exporteerde altijd de standaardnaam. Opgelost.

---

## v3.27.86 — Excel-export: instelbare bestandsnaam

### Wijzigingen
- **Gebruikers-tab / Excel-export**: nieuw tekstveld "Bestandsnaam" naast het jaarkeuze-menu. De ingevulde naam wordt opgeslagen in `localStorage` en blijft bewaard tussen sessies. Als het veld leeg is gebruikt het systeem de standaardnaam (`Indeling_[jaar].xlsx`). Een `.xlsx`-extensie wordt automatisch toegevoegd als die ontbreekt.

---

## v3.27.85 — Service Worker reload-trigger vereenvoudigd

### Wijzigingen
- `index.html` had twee listeners die de pagina herlaadden bij een SW-update: één op `updatefound + statechange === 'activated'`, één op `controllerchange`. In de praktijk vuren beide bij dezelfde update en kon dat een dubbele reload of incidentele race-condition geven.
- Vervangen door één canonieke `controllerchange`-listener, met een first-install guard: er wordt onthouden of er bij page-load al een service worker de controle had. Pas als die er was *en* er later een controllerchange volgt, wordt herladen. Bij een eerste bezoek (geen vorige controller) wordt niet herladen — dat zou een vreemde reload geven net na de eerste page-load.

## v3.27.84 — Help-pagina datums bijgewerkt

### Wijzigingen
- `help/gebruiker.html` en `help/beheerder.html` toonden in de subtitel "versie december 2025". Bijgewerkt naar "versie mei 2026". Inhoud van de help-pagina's is niet gereviewed — alleen de datum-subtitel.

## v3.27.83 — State-declaratie opgeschoond

### Wijzigingen
- In `state.js` stond `vakZichtbaarJaar` gedeclareerd maar werd dit veld nergens gelezen of geschreven. Tegelijk gebruikte `vakantie.js` het veld `vakZichtbareMaand` zonder dat het in `state.js` gedeclareerd stond. Veld omgewisseld: `vakZichtbaarJaar` weg, `vakZichtbareMaand: null` toegevoegd met passende comment. Geen functionele wijziging — de Vakantie-view werkt zoals voorheen; de teller-reset bij jaarwissel hangt af van de saldo-berekening (die het jaar afleidt uit de zichtbare maand) en blijft onveranderd.

## v3.27.82 — Jaaroverzicht: UTC-veilige datum-helpers

### Wijzigingen
- `jaaroverzicht.js` gebruikte lokale-tijd Date-objecten gecombineerd met `toISOString().slice(0,10)` — exact het patroon dat in v3.19.0 elders al als bug was opgelost. Voor Nederland geeft dat in de praktijk geen verkeerde data (positieve UTC-offset), maar het patroon is fragiel bij DST-overgangen en faalt in negatieve tijdzones. Alle vier de lokale helper-functies herschreven:
  - `maandagsVanJaar`: nu via `Date.UTC` + `getUTCDay`/`setUTCDate`.
  - `dagVanWeek`: vervangen door aanroep van bestaande `plusDagen()` helper.
  - `maandLabel`: gebruikt nu UTC-Date met `timeZone: 'UTC'` in `toLocaleDateString`.
  - `isoWeek`: vervangen door bestaande `isoWeekVan()` helper.
- Output is voor 2024–2030 identiek aan voorheen geverifieerd; geen zichtbare verandering in het jaaroverzicht.

## v3.27.81 — Consistente hoofdletter-extractie uit codes

### Wijzigingen
- `afdeling.js` gebruikte op drie plekken `c.charAt(0).toUpperCase()` om de "rol-letter" uit een code te halen. Dat werkt voor kale codes (V, K, Z) maar levert voor codes met prefix (`.WB` → `.`, `5B` → `5`, `YYE1` → `Y`) een verkeerde letter op. Vervangen door de bestaande helper `hoofdLetterCode()` die de prefix wegfilter t voordat hij de hoofdletter pakt. Gevolg: afwezigheids-detectie en verbergen-bij-beperkt-zicht werken nu ook correct voor codes met prefix.
- `export.js`: lokale duplicate-functie `hoofdLetter()` verwijderd, alle aanroepers gebruiken nu `hoofdLetterCode()` uit `helpers.js`. Daarnaast fixt dit een sluimerende bug in `bouwKleurenMap`: functies met prefix-codes (zoals `.WB`) krijgen nu hun gedefinieerde kleur in de Excel-export, in plaats van de fallback-kleur.
- `helpers.js`: twee inline duplicates van dezelfde regex-keten in `fclass()` en `functieNaam()` vervangen door aanroepen van `hoofdLetterCode()`. De logica zit nu op één plek; toekomstige uitbreidingen aan de prefix-stripping (bv. een `XX`-prefix toevoegen) hoeven nog maar op één plek.

## v3.27.80 — Vrije-tekst velden veilig getoond

### Wijzigingen
- Nieuwe hulp-functie `esc()` in `helpers.js` die HTML-special characters (`& < > " '`) vervangt door hun entiteit. Veilig toepasbaar op vrije-tekst velden die in template-strings via innerHTML worden geinjecteerd.
- `esc()` toegepast op alle opmerking-achtige velden in de UI:
  - **wensen.js**: `w.opmerking` (twee plekken: kaart-weergave en sheet-textarea), `w.toelichting`.
  - **overzicht.js**: `wens.opmerking` in openCell, plus de bestaande inline-escapes vervangen door de volledige `esc()` (waren incompleet — alleen `<` werd vervangen, niet `>`, `"`, `&`).
  - **afdeling.js**: `dag.bespreking`, `dag.interventie`, `dag.opmerking` (zowel in summary-cards als in print-versie).
  - **dienst.js**: `interventie`.
  - **radioloog.js**: `dag.bespreking`, `dag.interventie`, `dag.opmerking`, en eigen cel-opmerking in toonDagDetail.
- Namen, codes, e-mailadressen en functie-labels zijn bewust **niet** geescaped — die zijn praktisch ASCII en een eventuele injectie daar zou direct visueel opvallen. Mocht dit later toch een issue worden, dan kan dezelfde `esc()` daar eenvoudig op toegepast worden.

## v3.27.79 — Schrijfrechten op indeling-docs versmald

### Wijzigingen
- Firestore rules op `indeling/{datum}` aangescherpt:
  - **Radioloog**: mag alleen `vakantie_v.<eigen radId>` schrijven (en `datum` bij create). Voorheen stond de rule óók `vakantie_v.<andere radId>`, `cel_opmerkingen.<elke radId>` en `opmerking` (dag-niveau) toe. De UI bood dit niet aan, maar via een directe Firestore-call was het wel mogelijk.
  - **Secretariaat**: geen schrijfrechten meer op indeling-docs. Voorheen mocht secretariaat de dag-opmerking schrijven, plus (door een gat in de oude check) ook andere velden zoals `vakantie_v`. Nu uitsluitend lezen.
  - **Beheerder**: ongewijzigd, blijft volledig beheer.
- `helpers.js` → `magOpmerkingen()` levert nu alleen `true` voor beheerder. Hierdoor verdwijnt de "Opmerking bewerken"-knop bij secretariaat-gebruikers (consistent met de rules).
- Twee oude rule-helpers `alleenOpmerkingGewijzigd` en `alleenOpmerkingEnWensenGewijzigd` vervangen door één nieuwe helper `radioloogMagVakantieToggelen` die specifiek checkt op de eigen radId-key binnen `vakantie_v`.

## v3.27.78 — Feestdag-validatie jaar-onafhankelijk

### Wijzigingen
- `validatie.js` checkte feestdagen alleen tegen `regel.feestdagen_2026` — dat hardgecodeerde jaar zou vanaf 2027 stille degradatie geven (geen waarschuwing meer voor ongebruikelijke codes op feestdagen in latere jaren). Vervangen door `regel[`feestdagen_${jaar}`]` waarbij het jaar uit de datum-string komt. Mits Firestore voor elk jaar een `feestdagen_YYYY`-veld bevat, werkt de check nu automatisch jaar-onafhankelijk.

## v3.27.77 — Versie-inconsistentie hersteld

### Wijzigingen
- `config.js` (APP_VERSIE) liep achter op `sw.js` (VERSION) en op de bestandsnaam van de release. Beide nu gelijkgetrokken op `3.27.77`. Het versielabel in login- en change-password-scherm toont vanaf nu hetzelfde nummer als de service worker cache.

## v3.26.0 — Excel-export: 2 weken + DECT in header

### Wijzigingen
- Export bevat nu **twee opeenvolgende weken** (huidige + volgende) in één sheet, elk met een eigen header-blok.
- Header per week heeft drie rijen: **DECT-nummer**, code, achternaam — gepakt uit `r.dect` (zelfde veld dat de Dienst-tab gebruikt).
- Linkerkolom van de eerste header-rij toont het **weeknummer** (vetgedrukt, groter).
- Bestandsnaam: `Weekoverzicht_<maandag wk1>_tm_<zondag wk2>.xlsx`.

## v3.25.0 — Excel-export met opmaak

### Wijzigingen
- Excel-export gebruikt nu de **xlsx-js-style** fork (vervangt SheetJS Community alleen voor de export). Hierdoor worden cell-styles wel weggeschreven naar het bestand.
- Header-rijen vetgedrukt met cyaan-grijze achtergrond en dikke onder-rand.
- Per dag een blok met **dikke randen** rondom; alternerende achtergrond (licht teal-groen / wit) voor visuele scheiding.
- Datum-kolom grijs, Dienst-kolom licht beige, Opmerking-kolom licht crème.
- Opmerking-kolom links uitgelijnd met word-wrap; overige cellen gecentreerd.

## v3.24.0 — Excel-export afdeling: per-rad layout

### Wijzigingen
- De Excel-export in de Afdeling-tab is herzien naar een layout met **kolommen per radioloog** (8 vaste stoelen) + Dienst + Opmerking, naar voorbeeld van het bestaande Excel-rooster van de afdeling.
- Per dag een blok van 6 rijen: dag-rij (ochtend-codes), middag-rij (alleen waar duo), cel-opmerking-rij, en **3 blanke rijen** voor handmatige time-stamped notities (bv. "12:00 Vaatbes").
- Twee header-rijen: codes (L, P, V, …) bovenop, achternamen eronder.
- Kolomtitels reflecteren de bezetting van de getoonde week (datum-aware via `vasteRadsOpDatum`).
- Privacy-filter (V/Z/K verbergen voor gebruikers zonder Overzicht-leesrecht) blijft van toepassing.

## v3.23.0 — Afdeling: weekoverzicht naar Excel

### Wijzigingen
- Naast de bestaande print-knop in de Afdeling-tab is er nu een **Excel-export-knop** (📂). Genereert een `.xlsx`-bestand met één sheet voor de huidige week — één kolom per dag, één regel per radioloog (functienaam — code · achternaam, met (afw) voor afwezigen) en de extras (waarnemers, bespreking, interventie, opmerking) onderaan elke kolom.
- Bestandsnaam: `Weekoverzicht_<maandag>_tm_<zondag>.xlsx`. SheetJS wordt lazy geladen vanaf de CDN.

## v3.22.0 — Gebruiker koppelen aan waarnemer

### Wijzigingen
- In de "+ Nieuw"- en "Rol wijzigen"-sheets is de "Gekoppeld aan"-dropdown uitgebreid met een groep **Waarnemers** (de actieve W-slots) naast de bestaande **Vaste radiologen**, zodat een gebruikersaccount aan een W-stoel gekoppeld kan worden.
- De huidige selectie blijft zichtbaar, ook als die naar een (nu) inactieve W-stoel wijst.

## v3.21.0 — Stoel-bezetting over tijd

### Datamodel
- `radiologen/{slotId}` krijgt een nieuw veld `bezetting_historie` met entries `{ voornaam, achternaam, code, vakantierecht, parttime_factor, van, tot }`. Bestaande records werken zonder migratie — top-level velden worden behandeld als één open entry.

### Helpers
- Nieuw: `bezettingOpDatum(slotId, datum)`, `naamVoorSlotOpDatum`, `bezettingenInRange`, `vasteRadsOpDatum`, `actieveInvallersOpDatum`. Bestaande `vasteRads()` / `actieveInvallers()` zijn nu wrappers met "vandaag" als peildatum.

### Gebruikers-tab
- Per vaste rad-rij een **Wissel**-knop: opent sheet om persoon op de stoel te wisselen vanaf een ingangsdatum (sluit oude entry, opent nieuwe). Pill onder de naam toont "vast sinds …".
- Per W-slot-rij een **Wissel**-knop (zelfde gedrag) plus een **→ Vast**-knop voor gevulde slots: opent migratie-sheet met preview en bevestiging.
- Migratie verhuist toewijzingen, vakantie_v, dienst-velden, wensen en gebruiker-koppeling vanaf de ingangsdatum van W-slot naar de gekozen vaste stoel; data van vóór de datum blijft staan.

### Render — datum-bewust
- **Overzicht-tab**: kolomnamen tonen nu de bezetting van die week (week-maandag als peildatum).
- **Vakantie-tab**: kolomnamen tonen de bezetting van de zichtbare maand.
- **Activiteit-tab**: bij meerdere bezettings-entries van een stoel binnen de gekozen periode worden er sub-kolommen per persoon aangemaakt, gelabeld met code + sub-periode. Aantallen worden per sub-periode geteld; dienst-rij, weekdag-aanwezigheid en aggregaties (werkvloer/maatschapsdagen/etc.) eveneens. Drilldown filtert ook op sub-periode.

## v3.20.0 — Activiteit: gemiddelde-symbool en hele getallen

### Wijzigingen
- **Kolomkop "Gemiddelde"** vervangen door symbool `x̄` (titel-tooltip "Gemiddelde"). Kolombreedte teruggebracht naar 44px.
- **Gemiddelde algebraïsch afgerond** op heel getal (half naar boven, via `Math.round`).

## v3.19.0 — Vakantie & Activiteit fixes

### Wijzigingen
- **Vakantie**: januari-weergave begint nu correct op 1 januari (i.p.v. 31 december — bug door tijdzone-conversie via `toISOString`).
- **Activiteit — definities**: achter "Maatschapsdagen" worden nu de werkelijk geselecteerde codes uit de Regels-tab getoond.
- **Activiteit — Max-kolom → Gemiddelde**: de laatste kolom toont nu het rij-gemiddelde (1 decimaal) i.p.v. het maximum. Ratio-modus gebruikt het gemiddelde als 100%-referentie.

## v3.18.0 — Vakantie-tab opschoning

### Wijzigingen
- **Maandnavigatie** gebruikt nu dezelfde witte `nav-btn`-pijltjes als in Overzicht, met meer ruimte rondom de maandtitel.
- **Ranking-rij** is continu in beeld zolang er ergens een ranking bekend is (valt terug op de meest recente eerdere rank), niet meer alleen wanneer er een X-dag in de zichtbare maand staat.
- **Ranking selecteren** kan nu door de beheerder onafhankelijk van de X-kolom — de dropdown is altijd beschikbaar (mits niet geaccordeerd).
- **Minimale bezetting** kan ook onafhankelijk van de X-kolom door de beheerder worden gewijzigd. Toont nu de werkelijke opgeslagen waarde (geen default 5).
- **∑-kolom verwijderd**: de lege kolom links van X is voor alle gebruikers verborgen. De saldo-info blijft zichtbaar in de sticky saldo-rij in de radioloog-kolommen.

## v3.14.5 — Twee codes per cel (ochtend/middag)

### Nieuw
Een cel in Overzicht kan nu twee codes bevatten — bijvoorbeeld B (Bucky) ochtend en M (Mammo) middag.

**Visueel in Overzicht-tab:**
- Diagonale streep linksonder → rechtsboven
- Eerste code linksboven (= ochtend)
- Tweede code rechtsonder (= middag)
- Eén code = vol blok zoals voorheen

**Picker (toggle-logica):**
- Klik op code → wordt eerste/tweede code (afhankelijk van wat al geselecteerd is)
- Klik op een code die al staat → die code gaat eruit
- Drie of meer codes wordt **genegeerd** — eerst eentje uitvinken
- Selectie-indicator boven de picker toont actuele keuze
- Sheet sluit pas op "Opslaan" of "Annuleren"

**Afdeling-tab:**
- Bij twee codes: functienaam voluit met `/`, bv. **Bucky/Mammo**
- Privacy-filter: als één van de codes V/Z/K is, blijft het hele item verborgen voor gebruikers zonder Overzicht-rechten

**Radioloog-tab:** toont al twee codes als twee badges naast elkaar (geen wijziging nodig)

### Datamodel
- `indeling/{datum}.toewijzingen[radId]` blijft een array — nu daadwerkelijk maximaal 2 codes
- Audit-log (`wijzigingen/`) registreert volledige array

### Code
- `slaToewijzingOp(datum, radId, code, opm)` accepteert nu zowel string als array
- Wens-matching gebruikt eerste code als hoofdcode

## v3.14.4 — Tab-zichtbaarheid via permissies

### Belangrijkste wijziging
Tab-zichtbaarheid wordt nu volledig bepaald door **permissies** in plaats van rol. Alle aanpassingen kun je doen via de Gebruikers-tab — niet meer in de code.

### Tab-regels
- **Overzicht**: zichtbaar als "Overzicht — wijzigen" of "Overzicht — bekijken" aanstaat
- **Radioloog**: alleen voor mensen met rol radioloog (vanwege koppeling aan eigen radioloog_id)
- **Afdeling + Dienst**: altijd zichtbaar voor iedereen
- **Activiteit**: voor radiologen en beheerders
- **Wensen**: voor radiologen, of beheerders met "Wensen van iedereen zien"
- **Regels / Gebruikers**: op basis van eigen permissie

### Nieuwe defaults voor nieuwe gebruikers
- **Beheerder**: alle permissies aan (ongewijzigd)
- **Radioloog**: "Overzicht — bekijken" standaard **AAN** (was uit) — ziet daardoor Overzicht-tab
- **Secretariaat**: "Overzicht — bekijken" standaard **UIT** (was aan) — ziet daardoor alleen Afdeling + Dienst
- **Technician**: alles uit (ongewijzigd)

Bestaande gebruikers behouden hun huidige permissies — pas ze handmatig aan in de Gebruikers-tab waar nodig.

### UI
- Permissie-labels:
  - "Beheer (rooster wijzigen)" → "Overzicht — wijzigen"
  - "Beheer (alleen-lezen)" → "Overzicht — bekijken"
- "Permissies → standaard voor rol" knop verborgen

### Privacy-filter Afdeling-tab
V/Z/K worden verborgen voor iedereen zonder Overzicht-leesrecht (niet meer op rol gebaseerd).

## v3.14.2 — Rollen, beperkt-zicht en wachtwoord-flow

### Nieuw

**Rol "Technician"** — vervangt "Lezer" als label. Bestaande `lezer`-gebruikers blijven werken (achterwaarts compatibel) en worden behandeld als technician.

**Beperkt zicht voor secretariaat + technician**
- Zien alleen tabs Overzicht, Afdeling, Dienst (geen Radioloog, Activiteit, Wensen, Regels, Gebruikers)
- In Afdeling-tab worden privacy-gevoelige codes (V/Z/K) niet getoond

**Standaard wachtwoord + eerste-login flow**
- Nieuwe gebruikers krijgen vast standaard wachtwoord `RoosterZMC` (geen random meer)
- Bij eerste login detecteert de app dit wachtwoord en forceert een wissel
- Twee invoervelden (nieuw + bevestigen) om typo's te voorkomen
- `valideerWachtwoord()` helper voorbereid voor latere uitbreiding (nu min. 6 tekens)

### Fixes
- Label "Weekradiologen" in Afdeling-tab is nu "Waarnemers"

### Datamodel
- Nieuw veld `gebruikers/{uid}.wachtwoord_gewijzigd` (bool) — false na aanmaken, true na eerste-login wissel

### Cloud Functions
- `gebruikerAanmaken` accepteert nu rol `technician` én `lezer` (compat)
- Schrijft `wachtwoord_gewijzigd: false` bij aanmaak

### Firestore rules
- Rol `technician` toegevoegd aan toegestane rollen voor `magLezen()`
- Bestaande `lezer` rol blijft werken

### Upgrade
1. Vervang `app/`, `index.html`, `config.js`, `firestore.rules`
2. Cloud Functions opnieuw deployen (`firebase deploy --only functions`)
3. Firestore rules publiceren via Firebase Console
4. Hard refresh (versie is nu 3.14.2)

# CHANGELOG

## v3.14.0 — Modulaire refactor

**Geen functionele wijzigingen.** De bestaande code uit één 3.400-regel
`index.html` is opgesplitst in 14 ES-modules onder `a