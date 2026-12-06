# BL-007 — gedrag vóór de runtime-migratie

Referentie: `ColdDesertAI/topo` **main `8ad5002d525636423828374c7535ed69bcbd00f4`**. Oorspronkelijke V2.0.2 `index.html`-hash `3aced3c3…`; sinds BL-007 (2-12) gepind op de huidige `index.html` van main, **`f7fdaf24…`** (zie `INDEX_SHA` in `support.mjs`). Dit pakket verandert geen app-code, afhankelijkheden, opslag of fixtures buiten deze testmap; alleen `test:characterization` is aan package.json toegevoegd.

```sh
npm ci
npm run test:characterization      # ook onderdeel van `npm test`
```

**Node 22:** `node --test tests/characterization/` (map als argument) faalt met MODULE_NOT_FOUND. Gebruik de glob zoals het script: `node --test --test-concurrency=1 tests/characterization/*.test.mjs`.

Bestaande dependency: jsdom 30.1.1; oorspronkelijk geverifieerd met Node 25.8.2, in BL-007 groen bevonden op Node 22.23.5. Geen netwerk tijdens de tests. De 30 tests draaien in afzonderlijke testbestanden, achtereenvolgens om geheugen te begrenzen. Iedere boot heeft eigen lokale opslag en wordt gesloten. Reken op circa 20 seconden op deze machine.

## Harnas en referentie

`docs/v3/ARCHITECTUUR.md` ontbreekt op deze main. De gevraagde §2 stap 1 is gelezen op `arch/v3-runtime` **`75263a72a4c629f6a6f4c82258ef0186716e081d`**; de eerdere karakterisering uit diezelfde branch vormt het vertrekpunt. De verwachtingen zijn gecontroleerd op de huidige main, niet op de oude V3-pin. Geen runtime-migratie of architectuurbesluit in deze levering.

`support.mjs` voert de echte inline V2-code uit. Voor toetsen, hun geschiedenis en V3-import/resetkoppelingen laadt hij ook alle vijftien bestaande V3-scripts (BL-007: uitleg.js en rit.js zijn er sinds BL-036 bij) in de volgorde van de releasebouwer. Dat is nodig omdat `topo-v3-toetsen-v1` niet in de bevroren V2-HTML zit. De metadata-voorbereiding van de echte releasebouwer wordt in geheugen uitgevoerd, zonder een preview te bouwen of bestanden te schrijven. Grading, route, beloningen en opslaghandlers worden niet vervangen of nagebouwd.

Alleen beeldpayloads, scroll, modal-, download-, clipboard- en browser-timingprimitieven hebben testadapters. Tijdzone **UTC**, klok **2026-11-10T12:00:00.000Z**, LCG-seed **0x70f0** voor Math.random en crypto.getRandomValues. Date, performance, timeouts, intervals en rAF zijn gecontroleerd; positieve timers lopen alleen als de test de klok vooruitzet. Geen echte wachttijden of browseropslag. Ook het harnas zelf heeft een timer-/seedtest; twee echte toetsen op afzonderlijke boots moeten exact dezelfde volgorde, antwoorden, uitslag en opslag geven.

## Gedragsorakels

| Bestand | Dekking |
| --- | --- |
| `data-grading.test.mjs` | Alle 45 juiste namen en gekozen IDs, verkeerde IDs, alle gedeclareerde aliassen, hoofdletters/diakritische tekens/interpunctie, geen fuzzy spelling/codes/lege inzending; echte 22 CSS-px-resolver, Rome versus Vaticaan; onveranderde canonieke kaartdata en 11 hoofdstukken. |
| `route-rewards.test.mjs` | Sloten, drie stages voor alle 11 hoofdstukken, vertraagd herstel, stage-replay, goud/wrong/retry/replay, schema-1-migratie, skillplanning; 8 punten/pizza, 3 pizza's/rit. Volledige route plus goud levert precies **180 unieke tokens, 180 punten, 22 pizza's, 4 stukjes en 7 ritten**; herladen na ieder antwoord en alle replays maken geen extra tokens. |
| `continuity-mastery.test.mjs` | Vraag/concept/selectie bij navigatie, replay-dagdoel zonder extra beloning, 12 goudvragen over de zesvragenpauze met answered reload, profiel/legacy-migratie en eenmalig introaanbod; mastery en boek/werkblad houden voortgang intact. |
| `exam-storage.test.mjs` | Werkelijke toets met fouten/overslaan, geen pizzabeloning, dagdoel; laatste 10 uitslagen nieuwste eerst; Blob-export en import V3↔V2, annuleren, quota/rollback, gedeeltelijke/corrupte data en resetbeleid. |
| `storage-contract.test.mjs` | Exacte sleutels en velden, schema's, herladen, reset van alleen pizza versus voortgang versus alles, annuleren zonder writes, validatie vóór bevestiging, behoud van andere applicatiesleutels en vaste tijd/randomness. |

## Opslagcontract en bestaande uitzonderingen

- `topo-italie-v3`: **schema 3**, velden `daily, good, mistakes, pizzas, route, schema, slices, trips`; route **schema 2** (legacy route 1 leesbaar), profiel **schema 1** onder `topo-nino-profile-v1`, introstatus onder `topo-nino-intro-v1`.
- `topo-v3-toetsen-v1`: **schema 1**, maximaal 10 resultaten, nieuwste eerst. Resultaatvelden: `at, chapters, correct, form, items, length, total`; gedeelde reservekopie-envelope blijft `app: topo-italie, version: 1`, met optionele `v3Toetsen`. Oude kopieën zonder die uitbreiding behouden lokale uitslagen.
- `topoV3PostSeen`: onversioneerde lijst met gelezen postkaart-IDs, aanwezig in de huidige release-laag. De tests kopiëren geen werkelijke gebruikersopslag.
- Reset pizza wist pizza's/stukjes/ritten, behoudt lifetime punten, route/tokens, fouten, profiel en toetsuitslagen. **Wis voortgang** wist ook toetsuitslagen, maar behoudt profiel en introstatus. **Begin helemaal opnieuw** wist bovendien profiel en intro, schrijft nulvoortgang en vraagt herladen.
- De oude geannuleerde-importafwijking uit ARCHITECTUUR is op deze main al hersteld: annuleren moet voortgang, profiel én uitslagen intact laten, ook na een eerdere geslaagde import. De oude verwachting die uitslagenverlies vastlegde is dus niet overgenomen.
- **Geobserveerde resetbeperking:** de legacy sleutel `topo-italie-v2` wordt door een volledige reset niet verwijderd. De nulsave onder schema 3 heeft bij herladen voorrang. Dit is zichtbaar vastgelegd, geen goedkeuring of stilzwijgende bugfix; een bewuste latere verandering vereist een expliciete gewijzigde verwachting.

`baseline.json` bevat alleen vaste hashes/hoofdstukmetadata. Niet automatisch opnieuw genereren om falende tests te verbergen. Bij M1 verandert de runtime-/DOM-adapter; gedragsverwachtingen, economische uitkomsten, schema's en opgeslagen referentie blijven de vergelijkingsbasis. De index-hash pint de huidige `index.html` van main en signaleert alleen dat de bron veranderde; de echte databewaking zit in de hashes van `baseline.json`. Opnieuw pinnen alleen met bron (BL-item of besluit).

## Grenzen

Deze tests bewijzen gedrag in jsdom, geen echte browserpixels, native SVG-fill/stroke, IME, fysiek iPad/Safari, geheugen of printeruitvoer. Voor punt-afstand levert het harnas alleen CTM/DOMPoint aan de echte resolver; grens-/rivierhit-testing blijft browser-QA. Beeldbytes zijn vervangen, niet inhoudelijk beoordeeld. Multi-tabconflicten, echte OS-quota en alle mogelijke corrupte importcombinaties zijn niet uitputtend getest. De bestaande regressies en Hermes-/device-QA blijven naast deze suite nodig.

## BL-007: aanpassingen aan de verwachtingen

Zie `ops/reports/BL-007.md` voor de volledige lijst met bronnen. Kort: scriptlijst 13 → 15 (BL-036), metadata-adapter uitgebreid met `CHAPTER_ITEMS`/`readFileSync`/`URL` (builder sinds BL-037), timer-cap 1e6 (rit.js `setInterval` 400 ms, BL-036 C), `INDEX_SHA` opnieuw gepind (index.html gewijzigd in BL-037.10 en BL-058), paspoortlijst-selector `.v3VgPas > li` (BL-035 punt 5 / Menu 1).

## Kandidaatadapter (BL-061a, BL-061b)

```sh
npm run test:characterization                                   # referentie, daarna kandidaat
TOPO_ENGINE=candidate node --test --test-concurrency=1 tests/characterization/*.test.mjs
node --test tests/core/*.test.mjs                               # pariteit (kern, catalogus), manifest, structuur
node src/build/manifest.mjs src/lands/it/manifest.json          # validator R1-R12 op het landpakket
```

Zonder `TOPO_ENGINE` (of met `reference`) draait het harnas op de bevroren inline V2-engines, zoals voorheen. Met `TOPO_ENGINE=candidate` vervangt `boot()` in het geheugen de inhoud van inline script 1 en 2 door `candidateEngines()` (`src/compat/candidate.mjs`, de enige geordende lijst; de landmodules komen uit `src/lands/it/manifest.json`). Het harnas controleert daarbij dat elke referentietekst vóór de vervanging precies één keer voorkomt en erna nul keer, en dat de kandidaat precies één keer voorkomt en `TopoLearning`/`TopoRoute` één keer definieert. De orakels (`*.test.mjs`) en `baseline.json` zijn voor beide runs dezelfde bestanden. `index.html` en de site-build blijven onaangeroerd; de kandidaat draait alleen in tests. 

**Catalogus-patches (BL-061b).** Daarna past `withEngines` elke regel van `CATALOG_PATCHES` toe (`candidate.mjs`): `norm`, de naamvergelijking in `check`, `GROUPS`, `NAME_ANCHORS` en `ROUTE_TITLES`/`ROUTE_CHAPTERS` in V2-script `05-app-kern.js` worden door een korte verwijzing naar `TopoCore.v2` (adapter in `src/compat/v2-globals.js`) vervangen. Het `from`-stuk wordt uit de V2-bron gesneden (begin- en eindmarkering), nooit overgetypt. Per regel assert het harnas: `from` precies 1x vóór, 0x na, en `to` precies 1x na. Zonder `TOPO_ENGINE=candidate` verandert er niets.

**Opslag-patches (BL-063a).** `ALL_PATCHES` bevat achter de catalogus ook `STORAGE_PATCHES` (S1-S8, elk `{file, from, to}`). `from` wordt met begin- en eindmarkering uit de bron gesneden, `to` is een korte aanroep van `TopoCore.v2.storage` (adapter in `v2-globals.js`, de enige plek met de browseropslag; de kern `src/storage/storage.js` krijgt een geïnjecteerde `store`). S1-S6 (laden, `persist`, `progressSnapshot`, het exportobject, de importcontrole, `restoreDaily`) horen bij `05-app-kern.js`, S7 (`commitImport`) bij `scripts/nino-profile.js`; beide zitten in de index. S8 (toetsuitslagen laden, valideren en bewaren) hoort bij `scripts/v3/toets.js` en wordt in `applyCandidate` alleen toegepast op tekst die dat bestand bevat (de V3-HTML), niet op de index. In `candidate`-modus evalueert `boot()` de `V3_FILES` via `applyCandidateFile(pad, tekst)`, dat alleen de patches van dat bestand toepast (nu alleen `toets.js`); referentie en artefactmodus blijven ongewijzigd (in de artefactmodus zitten de patches al in de gebouwde HTML). Per patch geldt: `from` precies 1x vóór en 0x na, `to` precies 1x na. `tests/core/storage-parity.test.mjs` vergelijkt de `from`-stukken (referentie) met de kandidaat in een `vm`, inclusief het operatielog van een nep-store met foutinjectie.

Beide runs in `npm run test:characterization` draaien met `--test-timeout=60000`, zodat een kandidaatfout die een scenario laat hangen faalt in plaats van blijft hangen. (De eerdere tekst met 40000 is daarmee rechtgetrokken.)

## Artefactmodus (BL-064, aangescherpt in BL-066)

```sh
npm run build:land                                              # schrijft output/lands/it/index.html (niet gecommit, niet de levering)
TOPO_ENGINE=artifact TOPO_ARTIFACT=output/html/TOPO-V3-Italie.html TOPO_ARTIFACT_LOG=output/lands/cov-release.jsonl node --test --test-concurrency=1 --test-timeout=120000 tests/characterization/*.test.mjs
node tests/artifact/coverage.mjs output/lands/cov-release.jsonl output/html/TOPO-V3-Italie.html --core=undefined
TOPO_ENGINE=artifact TOPO_ARTIFACT=output/lands/it/index.html TOPO_ARTIFACT_LOG=output/lands/cov-land.jsonl node --test --test-concurrency=1 --test-timeout=120000 tests/characterization/*.test.mjs
node tests/artifact/coverage.mjs output/lands/cov-land.jsonl output/lands/it/index.html --core=object
npm run test:artifact                                           # bouwt en draait beide runs, beide coverage-controles en tests/artifact/*.test.mjs
```

Met `TOPO_ENGINE=artifact` laadt `boot({v3:true})` het bestand uit `TOPO_ARTIFACT` in plaats van `index.html` plus de losse `V3_FILES`: de V3-scripts zitten al in het bestand en draaien inline tijdens het parsen (in de andere modi na `DOMContentLoaded`). Net als bij `imageless` worden alleen de payloads van `data:image/…` **en** `data:font/…` door een stub vervangen (het ingebedde lettertype is megabytes groot); scripts, data en gedrag blijven echt.

**`boot({v3:false})` laadt het V2-deel van het artefact** (sinds BL-066; daarvoor de kandidaat-index): het artefact met dezelfde stubs, min de twee V3-invoegingen van `scripts/build-v3-preview.mjs`: de kop (`\n<style>html.v3Boot` tot en met `/* END TOPO V3 */</style>`) en de staart (`<script>\n// BEGIN TOPO V3\n` tot en met `// END TOPO V3\n</script>\n`). De markeringen worden uit de builder gesneden (nooit overgetypt) en moeten elk precies 1x in het artefact staan, anders een harde fout; er is geen terugval op de kandidaat-index. `tests/artifact/land-build.test.mjs` (e) bewijst de knip: het V2-deel van de release-HTML is byte-gelijk aan `index.html` en dat van de land-HTML aan `applyCandidate(index.html)` (beide met dezelfde stubs, zonder extra normalisatie).

**Telling per boot.** In artefactmodus is `TOPO_ARTIFACT_LOG=<pad>` verplicht (harde fout zonder). Elke `boot` voegt een JSON-regel toe: `{file, test, v3, kind, sha256, htmlSha256, core, v3api}` (`kind` is `artifact-v3` of `artifact-v2`, `sha256` is die van het ongewijzigde bestand op `TOPO_ARTIFACT`, `htmlSha256` die van de tekst die na stubs (en bij `v3:false` na de knip) aan JSDOM gaat, `core` en `v3api` zijn `typeof TopoCore` en `typeof TOPO_V3` direct na het laden). `route-rewards.test.mjs` boot eenmaal in een `before()`-hook (`t` is `null`); het harnas logt die boot dan voor elke top-level `test('…')` van dat bestand, omdat ze die ene boot delen. `tests/artifact/coverage.mjs <log> <artifact> --core=object|undefined` eist 30 verschillende (bestand, test)-paren met elk >= 1 boot, per regel de juiste `kind`, sha256 en `core` (release `undefined`, land `object`), `v3:true` met `v3api` object en `v3:false` met `v3api` undefined en `kind` `artifact-v2`, en >= 1 test met `v3:false`. Eerste groene run: `30 tests, 41 boots, 11 tests met v3:false` (release en land). Per regel eist `coverage.mjs` ook de juiste `htmlSha256`: `v3:true` = gestubd artefact, `v3:false` = knip daarvan. Voor de land-run is de knip volgens zelftest (e) byte-gelijk aan de kandidaat-index. Let op: testnamen komen uit de bron; een `skip` in `route-rewards` valt alleen op via de orakel-byte-check (BL-068).

Ontbreekt `TOPO_ARTIFACT` of is het bestand onleesbaar, dan faalt de run hard bij het laden van `support.mjs`; er is geen terugval op de referentie. De timeout is 120000 omdat jsdom een HTML van tientallen MB parst. Twee runs: eerst de huidige release-HTML, dan de gebouwde landpagina; dezelfde 30 orakels en dezelfde `baseline.json`.
