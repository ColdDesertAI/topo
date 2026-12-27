VERDICT: FAIL

# Evaluatie BL-080 (r1), 26-12-2026

Getoetst: lokale branch `local/BL-080`, HEAD `63ae7d6`, `$START` `53088be`, tegen `ops/contracts/BL-080.md`. Alles zelf gedraaid. De techniek (bouw, opslag, spelverloop) is goed. Het FAIL-oordeel gaat over de liggende kaart op het scherm (crit. 10 en de UI-rij) en over een meting die niets mat.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Italiaanse levering onaangeroerd | bouw it en fr, sha256; git diff verboden paden | PASS | `28669e7a…b6a6` na it, na fr en na `npm run build`; git diff exit 0 |
| 2 | Land-HTML wijzigt alleen door `v2-globals` | eigen script: nieuwe tekst terug naar die van `$START` | PASS | `c6e76e9a…` wordt exact `c98b171e…` (tekst 1x aanwezig); zie (a) |
| 3 | Build is streng | fr 2x, `-- xx`, tests | PASS | 2x `afcdf29a…`; `xx` exit 1, geen map; guard, ontbrekende `from` en 9 negatieve R14-gevallen groen |
| 4 | Patches op slot | `npm test`; M11 | PASS | 108 patches; slot rood bij 1 teken verschil |
| 5 | Alle plekken speelbaar | `fr-spelen` | PASS | groen binnen `test:artifact` |
| 6 | Fouten, beloning, toets | `fr-spelen`; zelf toets in Chromium | PASS | toets 44 vragen met 11 bewuste fouten: uitslag 33/44, 0 consolefouten (1080x810 en 810x1080) |
| 7 | Opslag gescheiden | `fr-spelen`; M4, M5 | PASS | P2-3 |
| 8 | Geen Italiaanse kaart | `fr-browser`; M6 | PASS | 0 landmarks, lens, reliëf, Italiaanse id's |
| 9 | Geen Italiaanse tekst | eigen scan, ook van wat de bouwer oversloeg | PASS op uitkomst | kennismaking, uitleg, 3 lesresultaten, goed- en foutmeldingen, toets (opzet, vraag, uitslag), rit, instellingen, 12 boekpagina's: alleen buurland Italië en de conceptmelding. Het script zelf dekt de contractlijst niet (P2-1) |
| 10 | Kaart staat goed | eigen meting met `elementFromPoint` | **FAIL** | F2 en F3 |
| 11 | Elke plek aan te tikken | `fr-browser`; zelf Parijs, Nice, Monaco, Bretagne met touch | PASS | 44/44 op beide formaten (39 direct, 5 via keuzekaart); Nice en Monaco samen in de keuzekaart; paneel bedekt 0% op 1080x810 en 810x1080 (eigen meting) |
| 12 | Snel en niet groter | `fr-browser --perf` | PASS | 3585 tegen 3911 ms (0,92x); 29.074.535 tegen 30.575.496 B |
| 13 | Gates | zelf gedraaid op HEAD | PASS | `git fetch --tags`; `npm test` 0 (`tests/core` 176/176, dus ook na de kaderfix); `test:artifact` 0 (30, 30, 83); lint 0; `test:fr` 0; browser-smoke 0; les-browser 0; build en site-build 0, geen landenmap in `dist`. WebKit: niet getest |
| 14 | Mutaties | 11 van 12 zelf, in een kopie | PASS | exit 1: M1-M5 (`fr-spelen`), M6, M7, M9, M10 (`fr-browser`), M11 (slot), M12 (bouw it). M8 niet herhaald. P2-3 |
| 15 | Alleen toegestane bestanden | git diff | PASS met afwijking | alleen `tests/core/fr-pack.test.mjs` staat buiten de lijst; zie (b). Markers kloppen |
| UI | Geen afgesneden of overlappende tekst | `scrollWidth` per element, fr, it en release | **FAIL** | F1 |
| UI | Contrast en lettergrootte | pixelmeting op Reis | PASS | titel en kopje over de kaart: 5e percentiel ≥ 4,6:1; kaartlabels 8,6 px (Italië 5,5 px), dus niets nieuws onder 13 px |
| OPS | STATE en RUNLOG | regels gelezen | PASS voor r1 | STATE 60 regels; RUNLOG `r? volgt`: bijwerken naar `r1 FAIL → …` |

## FAIL-redenen (concreet, reproduceerbaar)

**F1 (P1, UI-rij): "Eiland en gebergten" is afgekapt op Reis, 1080x810.** Zichtbaar "Eiland en gebergt…". `.v3Name`: `scrollWidth` 155 > `clientWidth` 154, `text-overflow: ellipsis`. In de Italiaanse HTML en in de release staat er op geen enkel formaat een afgekapte naam. Het contract noemt deze naam letterlijk. Ook te zien in de eigen screenshot `BL-080-reis-1080x810.jpg`. De bouwer mat alleen de breedte van het hele document.

**F2 (P1, crit. 10): op Aanwijzen 1440x900 ligt het vraagpaneel over het zuiden van Frankrijk.** Ongeveer 12% van het land is bedekt, met Marseille, Montpellier, Nice en Toulouse. Bij "Waar ligt Nice?" raakt een tik op Nice het paneel; het kind moet eerst "Kaart vrijmaken" vinden. In Italië is dat 1 stad (Catania) en 6%.
Het rapport meldt hier "paneel bedekt 0 px2 op alle drie". Dat klopt niet: `fr-browser.mjs` meet `#stagePanel, .questionPanel, #question, .lessonPanel, .routePanel`, en die vijf selectors bestaan geen van alle in de pagina (0 elementen). Die toets kan dus nooit rood worden. Het echte paneel is `#quiz` / `.focusAnswerSheet`.

**F3 (P1, crit. 10): op Reis ligt het titelpaneel over het oosten van Frankrijk**, op 1080x810 en 1440x900. Titel, stappen en knop bedekken ongeveer 7% van het land, met Metz, Nancy en Straatsburg. In Italië is dat 0% op dezelfde schermen. 810x1080 is goed. Dit is het startscherm, en de kaart is hier het beeld waar het om gaat.

**F4 (P2, crit. 10): de verkeerde hoofdstukken zijn gemeten.** Het script gebruikt `route[1]`, `route[6]`, `route[9]` en toont daarmee hoofdstuk 2, 7 en 10 in plaats van 1, 6 en 9. Zelf nagemeten: 6 en 9 zijn goed; hoofdstuk 1 heeft F3.

## Oordelen op vraag
- **(a) Italiaanse land-HTML `c98b171e…` → `c6e76e9a…`: toegestaan.** Het ontwerp noemt `v2-globals` als enige wijziging die Italië raakt en crit. 2 toetst dat met terugzetten; dat klopt byte voor byte. Gedrag gelijk: 30/30 karakterisering, les-browser en smoke groen. De nieuwe fout bij 0 of ≥ 2 landen kan in dit artefact niet optreden.
- **(b) `fr-pack.test.mjs` test 6: geaccepteerd.** Het contract eist `build.base`, de oude test verbood het. De nieuwe test is even streng (`deepEqual`). De regie zet het bestand alsnog in de lijst.

## Design (12 screenshots en eigen schermen bekeken)
- P0: geen. Kust, plekken en rivieren zien er geografisch juist uit.
- P1: F1, F2, F3.
- P2 conceptbalk (28 px): bedekt de onderrand van de Hulp-knop en van het vraagpaneel op 1080x810 en van "Hoofdstukken" op 810x1080. Niets wordt onbruikbaar. De vorm staat in het contract; ruimte onderaan reserveren is genoeg.
- P2 rivieren: erg dik voor Frankrijk (6 rivieren tegen 2), ze domineren de lichte kaart. Zelfde stijl als Italië, dus geen fout. Dunner tekenen met behoud van het tikvlak.
- P2 rechte lijnen in zee: de grens van de Atlantische Oceaan is zichtbaar als dunne schuine lijnen.
- P2 Voortgang 1440x900: kaart maar 115 px breed; Italië heeft hetzelfde (113 px).

## Overige P2
- P2-1: `fr-browser.mjs` verzamelt voor crit. 9 geen kennismaking, lesresultaat, toetsvraag, uitslag, uitleg of ritkaart, terwijl het contract dat vraagt.
- P2-2: de UI-toets meet geen tekst per element, geen overlap en geen contrast.
- P2-3: M5 wordt gevangen door 7a in plaats van 7b, en M10 door crit. 9 in plaats van crit. 8.

## Nodig voor r2
F1, F2 en F3 herstellen, F4 rechtzetten, en de paneelmeting op echte elementen zetten, met een controle dat de selector iets vindt. Vraagt F2 of F3 een ander kader, dan geldt stopregel 3: de regie beslist.

Buiten scope opgemerkt (→ backlog-idee): bij Ontdekken ligt de plek die het kind moet bekijken vaak onder het paneel (< 20% zichtbaar). Frankrijk 13 van 44 op 1080x810, Italië 9 van 45. Ook bij Namen schrijven op 810x1080: 12 tegen 9. Dit bestond al, maar het raakt het leren.

Les: een meting die niets vindt, telt als groen. Laat elke browsertoets eerst eisen dat het gemeten element bestaat.

---

# Ronde 2 (r2), 26-12-2026

VERDICT r2: PASS

Getoetst: `local/BL-080`, HEAD `15a27a4`, tegen het contract met de aanvulling van de regie van 26-12. Zelf gebouwd en gemeten met eigen scripts buiten de repo (`elementsFromPoint` op alle geschilderde elementen, raster van 5 px over het land). Controle van de meting: op de r1-bouw (`afcdf29a…`) vindt hetzelfde script F1, F2 en F3 terug (4,1% op Reis en 12,2% op Aanwijzen, 1440x900).

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| F1 | "Eiland en gebergten" niet afgekapt | `scrollWidth`/`clientWidth` op Reis | PASS | 1080x810: 154/154 (r1: 155/154), 810x1080: 239/239, 1440x900: 180/180; 16 px; volledig leesbaar op het scherm; route-titel gelijk |
| F2 | Aanwijzen vrij | eigen meting, vraag, na goed en na fout, vrij oefenen | PASS | 0 van 44 plekken bedekt en 0,0% land op de 3 formaten; ook op 1280x800, 1366x768, 1920x1080 en 1024x768 |
| F3 | Reis en hoofdstuk 1, 6, 9 vrij | eigen meting | PASS | 0,0% land, 0 steden en 0 hoofdstukpennen bedekt op de 3 formaten; zie P2-a over plekken buiten Frankrijk |
| F4 | `fr-browser` meet het juiste en kan rood worden | schone bouw, r1-bouw, eigen CSS-injectie | PASS | schoon exit 0; hoofdstuk 1, 6 en 9 echt getoond; r1-bouw exit 1 (13 fouten, F1-F3 alle drie genoemd); paneel over het land exit 1 (14 fouten) |
| 1 | Italiaanse levering | sha256, git diff | PASS | release `28669e7a…b6a6` na it, fr en `npm run build`; Italiaanse land-HTML `c6e76e9a…` gelijk aan r1; verboden paden exit 0 tegen `53088be` en `origin/main` |
| 3 | Bouw herhaalbaar | fr 2x, `-- xx` | PASS | 2x `9c833452…d504`; `xx` geweigerd, geen map |
| 4 | Slot | `land-shell.test` 11/11, zelf geteld | PASS | 113 patches uit de bron = 113 regels in het slot |
| 5-7 | Spelen | `fr-spelen` 7/7 | PASS | binnen `test:artifact` en los |
| 10 | Verhouding, kaart in het vak | `fr-browser` | PASS | alles OK |
| 11 | Aantikken | `fr-browser`; zelf per formaat 3 goede en 1 foute aanraking | PASS | 44/44 op 1080x810 en 810x1080; eigen tikken op 7 formaten kloppen, melding en Volgende werken, 0 consolefouten |
| 12 | Snel, niet groter | `fr-browser --perf` | PASS | 3231 tegen 4097 ms; 29.076.746 tegen 30.575.496 B |
| 13 | Gates | zelf, na `git fetch --tags` | PASS | `npm test` 0 (`tests/core` 177/177), `test:artifact` 0 (30, 30, 83), lint 0, `test:fr` 0, browser-smoke 0, les-browser 0, site-build 0 zonder landenmap. WebKit: niet getest |
| 14 | Mutaties | slot, r1-bouw en injectie opnieuw | PASS | M1-M12 niet herhaald: het herstel raakt alleen de panelen; van `fr-browser` is alleen het deel van crit. 10 gewijzigd |
| 15 | Bestanden | git diff | PASS | alleen toegestane paden (`fr-pack.test.mjs` geaccepteerd in r1); 12 beelden, grootste 130 kB; markers kloppen |
| UI | Afgesneden tekst | eigen meting, ook de langste foutmelding | PASS | "Dat was Golf van Biskaje. Gezocht: Atlantische Oceaan." loopt over 2 regels en blijft 2 px boven de conceptbalk (1080x810, 1440x900) |
| iPad | Staand 700-1023 px | Italië: sha; Frankrijk: beeld- en boxvergelijking met de r1-bouw op 5 formaten | PASS | Italië byte-gelijk. Frankrijk: hoofdstuk 1 en 6, Aanwijzen en Namen schrijven 0 pixels anders. Alleen de namen in de lijst op Reis en Voortgang zijn 16 in plaats van 17 px (F1); de lijst verschuift alleen op 700x1000 |
| OPS | STATE en RUNLOG | gelezen | PASS | STATE 60 regels; regie zet `r1 FAIL, r2 volgt` op `r1 FAIL → r2 PASS` |

Screenshots zelf bekeken: Reis, hoofdstuk 6 en Aanwijzen op de 3 formaten, plus hoofdstuk 9 en de foutmelding. Frankrijk staat er groot en vrij, titel en knop staan rustig onder de kaart. Geen P0 of P1.

FAIL-redenen: geen.

Open P2 (blokkeert niet):
- P2-a: het tellerblokje rechtsboven (pizza, Vespa) ligt over rivieren en buurlanden buiten Frankrijk. In hoofdstuk 10 is 12-24% van de Maas bedekt en in hoofdstuk 11 17-18% van de Rijn; hun loop in Frankrijk blijft vrij. Op 810x1080 ligt de hoofdstukkenlijst over het midden van Spanje, dat daar niet getekend is. Er wordt op deze schermen niets aangewezen. `fr-browser` telt alleen puntplekken en pennen, dus dit ziet de toets niet.
- P2-b: op 1024x768 raakt het tellerblokje Lille op Reis (0,1% land). Geen contractformaat, wel een oud iPad-formaat: meenemen in BL-082.
- P2-c: de conceptbalk bedekt nog de onderrand van het vraagpaneel en van de Hulp-knop; alle tekst blijft leesbaar. Verdwijnt met de conceptstatus.
- P2-d: op 1440x900 toont Aanwijzen geen pizzameter meer (Italië wel, onder 1280 px ook daar niet). Gevolg van de compacte balk.
- P2-1 en P2-2 uit r1 staan nog open.

Les: draai een herstelde toets ook op de oude, foute bouw; die hoort dan rood te worden.
