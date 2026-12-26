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
