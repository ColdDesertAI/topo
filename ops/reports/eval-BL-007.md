# Evaluatie BL-007 — karakterisering terug op main en groen op V3

Evaluator (Opus), 2026-12-02. Branch `claude/project-thread-qlqcfm`, bouw e844bd9 (+ docs c54ee70), basis origin/main 319f0ed, tag `archive/t/BL-007-karakterisering` = 5fb379c. Node v22.23.5. Alles zelf gedraaid; de beweringen van de bouwer zijn niet als bewijs gebruikt.

VERDICT: PASS

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Alle karakteriseringstests draaien op main | `node --test tests/characterization/` (contract); daarnaast `npm run test:characterization` en `node --test --test-concurrency=1 tests/characterization/*.test.mjs` | PASS (in de geest) | De mapvorm geeft op Node 22 `Error: Cannot find module '/home/user/topo/tests/characterization'`, `code: 'MODULE_NOT_FOUND'`. Dat is een beperking van de Node-CLI (Node ≥21 verwerkt positionele argumenten als bestand/glob en klapt een map niet meer uit), geen fout in de suite. De glob dekt precies dezelfde 5 bestanden: 30 tests, 30 pass, 0 fail, exit 0. Het script en de README documenteren de globvorm. |
| 2 | Onderdeel van `npm test` | `npm test` | PASS | Exit 0. Het `test`-script eindigt met `&& npm run test:characterization`. Het staart-resultaat van de run is `# tests 30 # pass 30 # fail 0`. `npm run lint` geeft ook exit 0. |
| 3 | Dekking van de 6 gebieden | Tabel in `ops/reports/BL-007.md`, naast de testnamen uit mijn run gelegd | PASS | De testnamen kloppen met de tabel. Route/beloningen: #19,21,22,23,24. Opslag/reservekopie: #14–17,25–29. Toets zonder pizza: #12 ("no points/pizza/ride/gold"),13,18. Beoordeling/aliassen: #9,10,11. Continuïteit: #1,2,5,7. Goud: #6,20,24. Elk gebied heeft ≥ 1 test. |
| 4 | Elke gewijzigde verwachting is herleidbaar | `git diff archive/t/BL-007-karakterisering HEAD` en `git diff origin/main HEAD` op tests/characterization; elke bron nagelopen in de code en de BACKLOG | PASS (met opmerkingen) | Zie "Toets per wijziging" hieronder: 0 wijzigingen zonder te verifiëren bron. Het aantal tests en asserts is per bestand gelijk of hoger: tag→main→HEAD continuity 53/53/53, data-grading 31/31/31, exam-storage 76/76/76, route-rewards 79/79/79, storage-contract 42/49/49, support 6/6/7. Er zijn 30 tests in elke ref. `baseline.json` is byte-identiek aan de tag (sha256 3b541fdd…). |
| 5 | Deterministisch | `npm run test:characterization` 3× achter elkaar | PASS | 3× exit 0, 30/30. De md5 van de ok-regels (naam + volgorde) is in alle drie runs gelijk: `1345d6027ab95286e76ce03094fad6c1`. |
| 6 | App onaangeroerd | `git diff --stat origin/main -- index.html src scripts` (werkboom en HEAD) | PASS | Beide leeg (0 regels). In package.json is alleen de `test`-regel gewijzigd (1−/1+), met de toevoeging `&& npm run test:characterization`. e844bd9 raakt alleen tests/characterization, package.json en ops/{reports,progress}/BL-007.md. |
| 7 | Regressies niet weggepoetst | Rapportsectie "Regressies", naast de diff gelegd | PASS | Het rapport zegt "Geen". Geen enkele gedragsverwachting is door de bouwer versoepeld: de enige assert-wijzigingen zijn de selector (zelfde DOM-lijst, zie onder) en de hashpin. De overige wijzigingen zitten in het harnas. |

## Toets per wijziging (crit. 4)

**main → branch (bouwer):**
1. `V3_FILES` 13 → 15: dit klopt. `scripts/build-v3-preview.mjs` leest nu 15 `scripts/v3/*.js` (uitleg.js en rit.js, BL-036 B/C). Het is een assert op de adapter, geen gedragsverwachting.
2. Metadata-slice (`CHAPTER_ITEMS` … `const states=` + `sceneManifest` … `// Relief z8`): het sceneManifest-blok (r.79–140) verwijst 2× naar `CHAPTER_ITEMS`, dus het moet mee. `CHAPTER_ITEMS` wordt echt berekend uit index.html (ITEMS/GROUPS). Alleen `uri` (al zo in de tag) en `readFileSync` voor `.webp/.png/.jpg` zijn een stub; JSON-reads gaan echt. De uitkomst gaat alleen naar `TOPO_V3_ART`/`TOPO_V3_SCENES` (beelden). Er wordt geen grading-, route-, beloning- of opslaglogica gemockt. Akkoord.
3. Timer-cap 10k → 1M: geverifieerd in een scratch-kopie (`git archive HEAD`, cap teruggezet naar 10000). Daar falen #3 en #4 op de harnaslimiet en is het resultaat 5 pass / 2 fail. De oorzaak klopt: `scripts/v3/rit.js:139` `setInterval(loop,400)` wordt nooit gecleard (polling-ontwerp BL-036 C). De cap blijft een eindige vangrail; een echte oneindige 0-ms-lus faalt nog steeds. Dit is een harnaswijziging, geen gedragswijziging.
4. Selector `.v3VgChapters li` → `.v3VgPas > li`: dit klopt. `scripts/v3/voortgang.js:82` maakt `ol.v3VgChapters`. In het Menu 1-pad (`sameRows`, r.84/103) krijgt diezelfde `ol` de klasse `v3Rows v3VgRows v3VgPas` en vult `V.chapterRows` haar met de 11 hoofdstukrijen (BL-035 punt 5 "Kennis-paspoort in de hoofdstuklijst", klaar met PASS). Het is dezelfde lijst onder een nieuwe klasse. De assert blijft 11 en is niet zwakker.
5. `INDEX_SHA` 3aced3c3… → f7fdaf24…: dit is gelijk aan de sha256 van de huidige index.html (en die van origin/main). De pin bewaakt nu alleen "index.html is niet veranderd sinds main 319f0ed": een struikeldraad, geen V2-referentie meer. De echte data-bewaking zit in dezelfde test, die ongewijzigd is: `baseline.chapters_sha256`, `baseline.items_sha256` (id/naam/code/px/py/aliassen/shape/groep), de manifest-shape-hashes en de hoofdstukindeling. Die slagen tegen de ongewijzigde baseline. De pin dekt dus nog iets, maar weinig. Opmerking: de bronvermelding "0841032 (BL-037.10)" is onnauwkeurig. 0841032 is een bulkimport (3160 bestanden). De werkelijke index.html-delta tag→main bestaat uit BL-036.6 (resetdialoog), BL-036.2 (lens/picker-uitweg), BL-028 (toets geeft geen beloning: `state.mode==='exam'?{pizza:false,trip:false}`) en BL-058 (mastery-drempel). Alle vier staan als "klaar" in de BACKLOG, dus de wijziging is herleidbaar.

**tag → main (vóór BL-007, niet in het rapport van de bouwer genoemd):**
6. continuity-mastery #4: streak ≥3 → ≥2 en 7 → 3 dagen. Bron: BL-058 (7ce0d24, staat in de testnaam).
7. storage-contract #27: +7 asserts op de resetbevestiging. Bron: BL-036.6 (commentaar in de test, `.ninoResetConfirm` in index.html).
8. storage-contract #28 en exam-storage #17: na `.ninoResetDanger` volgt een extra klik op `.ninoResetYes`. Bron: BL-036.6 (native `confirm()` vervangen door een dialoog). In exam-storage staat geen inline bronvermelding, maar het is hetzelfde mechanisme en dezelfde commit als punt 7. Herleidbaar.

FAIL-redenen (concreet, reproduceerbaar):
- Geen.

Opmerkingen (geen FAIL, wel bijwerken):
- `ops/reports/BL-007.md` zegt dat de tests uit de tag "al op main" staan en dat de verwachtingen over opslag "niet gewijzigd" zijn. Tag→main bevat wel wijzigingen (punten 6–8 hierboven). Die ontbreken in de tabel "Gewijzigde verwachtingen". Neem ze op voor een volledig spoor.
- `tests/characterization/README.md` r.3 noemt nog V2.0.2 SHA `3aced3c3…` als referentie, en r.41 zegt "De index-hash betreft de bevroren referentie". Beide spreken de re-pin tegen.
- De timer-cap van 1M stappen bij een permanente 400 ms-interval is samen ~4,6 dag virtuele tijd per `clock.advance`. Een toekomstige test die in één stap ≥ 5 dagen vooruitzet op een V3-boot raakt de cap. Dat is fragiel, maar nu groen.
- DoD G2 buiten de criteria: de PR met een preview-link en de afsluiting van STATE/RUNLOG liggen bij de regie.

Buiten scope opgemerkt (→ backlog-idee):
- `scripts/qa-v3-voortgang.py:35`, `scripts/qa-v3-faseb-voortgang.py:49`, `scripts/qa-v3-afwerking.py:78`, `scripts/qa-v3-ronde2.py:34` en `scripts/qa-bl058-speelpad.mjs:24` gebruiken nog `.v3VgChapters li`. In Menu 1 heet die lijst `.v3VgPas`, dus die QA-scripts vinden mogelijk 0 rijen en slagen of meten dan leeg. Idee: selectors gelijktrekken.
- `INDEX_SHA` breekt in M1 bij elke wijziging van index.html, zodat opnieuw pinnen een gewoonte wordt. Idee: de volledige-bestandspin vervangen door de bestaande data-hashes, of een vaste re-pin-procedure met een verplichte bron vastleggen.
- `rit.js` pollt permanent elke 400 ms (`setInterval` zonder clear). Idee: het iPad 9-batterij- en CPU-effect toetsen.

Les (als die er is):
- Een karakterisering die "al op main staat" is niet hetzelfde als de tag. Diff bij elke overname tag→main én main→branch, en documenteer beide. Een volledige-bestandshash als pin wordt waardeloos zodra de bron bewust verandert; pin op de gedrags- en data-eenheden.
