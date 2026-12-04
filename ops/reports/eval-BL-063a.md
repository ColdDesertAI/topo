# Evaluatie BL-063a — Opslag achter één grens (`src/storage/`)

VERDICT: PASS

Getoetst op branch `claude/project-thread-qlqcfm`, HEAD `7a631d8` (bouw `041dedf..741cb4e`, erratum regie `7a631d8`). `$START` = `02fdc7b`, basis levering/orakels = `eb98ea3`. Evaluator 2026-12-03. Alle commando's zelf gedraaid; de beweringen van de bouwer zijn niet als bewijs gebruikt. Mutaties in een kopie (`git archive HEAD`) in de scratchpad; de repo is schoon gebleven (`git status --short` leeg, geen worktree).

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Referentie groen | `node --test --test-concurrency=1 --test-timeout=60000 tests/characterization/*.test.mjs` | PASS | exit 0; 30 pass, 0 fail, 0 skipped |
| 2 | Kandidaat groen | idem met `TOPO_ENGINE=candidate` | PASS | exit 0; 30 pass, 0 fail, 0 skipped |
| 3 | Land-HTML, artefactmodus, browser | (a) `npm run test:artifact` (b) `node tests/artifact/browser-smoke.mjs output/html/TOPO-V3-Italie.html output/lands/it/index.html` + eigen differentiële Chromium-test | PASS | (a) exit 0; release 30/0/0, land 30/0/0, `tests/artifact` 4/0 (round trip via `ALL_PATCHES`). (b) exit 0, 0 console-/pageerrors, screenshots release = land byte-gelijk; WebKit niet beschikbaar. Land-HTML bevat elk van de 8 `TopoCore.v2.storage`-aanroepen 1x en `core.storage = {` 1x; `setItem('topo-italie-v3'` 0x (release 2x), `app:'topo-italie'` 0x (release 1x). Eigen test (vraag 5, zie onder): echte Chromium, `file://`, release tegenover land: opslag na laden (migratie van een rommelige v3), export-bestand (zonder `savedAt`), geldige import, import met falende voortgangsschrijving (rollback), import `null`, import schema 2: localStorage-inhoud en statusteksten gelijk |
| 4 | Patches echt, orakels gelijk, niets overgetypt | (a) `applyPatch` in `candidate.mjs` (b) `git diff --quiet eb98ea3 -- 'tests/characterization/*.test.mjs' tests/characterization/baseline.json` (c) grep | PASS | (a) 1x vóór / 0x na / `to` 1x na per patch, draait in elke `applyCandidate`/`applyCandidateFile`; `from` via `cut()` met uniciteitscheck. (b) exit 0. (c) exit 1, geen treffers |
| 5 | Pariteit opslag incl. rollback | `node --test tests/core/storage-parity.test.mjs` + testinhoud gelezen | PASS | exit 0, 9/9. Dekking gecontroleerd tegen (i)–(vi): 16 toestanden (alle 12 verplichte), 50 LCG-toestanden seed 0x70f0 met byte-gelijke string en beide volgordes, 6 geldige + 17 afgewezen kopieën (alle verplichte redenen, profiel `undefined`, route schema 1, `v3Toetsen`), 14 commit-scenario's met foutinjectie, exams 6 mutaties + 200 LCG + load/save, envelope 5 combinaties incl. profiel `null`. Elk met `deepEqual`, `JSON.stringify`, operatielog en eindinhoud. Eigen mutaties tonen dat (ii), (iv) en (vi) fouten vangen die de orakels missen (zie onder) |
| 6 | Kern zuiver, landloos, één plek `localStorage` | (a)(b)(c) greps uit het contract + zelftest | PASS | (a) exit 1. (b) exit 1; zelftest `const x='topo-italie-v3';` geeft exit 0 (treffer). (c) precies `src/compat/v2-globals.js` |
| 7 | Eén schrijver; rest geïnventariseerd | storage-parity (7a-test) + eigen grep op land-HTML | PASS (met kanttekening) | (a) index: referentie 2, kandidaat 0; `toets.js` `setItem(KEY`: referentie 1, kandidaat 0; land-HTML `setItem('topo-italie-v3'` 0. (b) tabel in `ops/reports/BL-063a.md`; mijn eigen grep van alle `localStorage`/`store.*Item`-aanroepen in de land-HTML vindt precies dezelfde set. Kanttekening: `scripts/discovery-map.js` (`topo-ui-map-style-v1`) staat niet in de opsomming van het contract, maar bestond al op `eb98ea3` (2x in `index.html`), mag niet worden aangeraakt (`scripts/**`) en staat in de inventaris met doelstap M1b. Er is geen schrijver bijgekomen. De opsomming in het contract was onvolledig; dat is geen bouwfout (vraag 2) |
| 8 | `TopoCore.learning` additief (BL-065) | test op HEAD; op `$START` (`git archive 02fdc7b` + testbestand van HEAD) | PASS | HEAD exit 0; `$START` exit 1 (`actual: 'draw,matchesCode,migrate,session,shuffle'`, `grading` ontbreekt). Omdat op START ook `migrate` meetelt, extra mutatie E8 op HEAD (`Object.assign(core.learning = {}, …)`, niet additief): test exit 1. De test vangt dus echt de niet-additieve schrijver (vraag 4) |
| 9 | Manifest geldig, R12 streng | (a) `node src/build/manifest.mjs src/lands/it/manifest.json` (b) `node --test tests/core/manifest.test.mjs` | PASS | (a) exit 0, "it: 45 items, 11 hoofdstukken, 3 data-hashes OK". (b) exit 0, 13/13; R12 met 11 negatieve gevallen. Diff `manifest.mjs`: alleen +10 regels R12, R1–R11 ongewijzigd. `manifest.json`: alleen `modules` |
| 10 | Nulmetingen | builder-mutaties M2, M3, M5, M7 zelf herhaald + eigen mutaties E1–E11 | PASS | M2: crit. 5 exit 1 (iii), crit. 2 exit 1 (#14, #29). M3: crit. 5 exit 1 (v), crit. 2 exit 1 (#13). M5: crit. 5 exit 1 (ii). M7: crit. 9a exit 1 (R12). Eigen mutaties: tabel hieronder |
| 11 | Levering onaangeroerd | `git diff --quiet eb98ea3 -- index.html src/v2 assets scripts vercel.json`; `node scripts/assemble-index.mjs --check`; `npm run lint` | PASS | alle drie exit 0. `cmp` van `index.html` met `eb98ea3`: byte-gelijk. `dist/` is gitignored en bestaat niet in `eb98ea3`; de site-build (`scripts/build.mjs`, `scripts/build-site.mjs`) leest geen gewijzigd pad (alleen `src/lands/fr/app`, ongewijzigd). Alle niet-docpaden die sinds `eb98ea3` wijzigden, liggen in `src/build|compat|lands/it|learning|storage`, `tests/` en (BL-064) `package.json`/`.gitignore` |
| 12 | Alleen toegestane bestanden | (a) `git diff --name-only 02fdc7b..HEAD` + per commit (b) `git diff --quiet eb98ea3 -- package-lock.json`; `git diff --quiet 02fdc7b -- package.json .gitignore` | PASS | (a) alle paden in de lijst; `tests/core/land.test.mjs` valt onder het erratum: precies 2 regels, alleen de fixture (`fx/storage.js` in `m.modules` en in `read`), verder niets (vraag 1). `ops/contracts/BL-063a.md` alleen in de regie-commit `7a631d8`. `support.mjs`: alleen import + V3-eval in kandidaatmodus. README: alleen sectie "Kandidaatadapter" (incl. R1-R10 → R1-R12 in het codeblok van die sectie). (b) beide exit 0 |
| 13 | Standaardset groen, deterministisch | `npm test` 1x; `npm run test:characterization` 3x; `node --test tests/core/*.test.mjs` 3x | PASS | `npm test` exit 0. Characterization 3x: 30/0/0 + 30/0/0, exit 0. Core 3x: 43/43/0, exit 0. Identieke tellingen |
| 14 | Eén laadvolgorde, geen cycli | prefix-test (`parity.test.mjs` #31) en validator | PASS | `CANDIDATE_FILES` = rewards, learning, route, grading, **storage**, lands/it/{reis,catalog,storage}, v2-globals; prefix-test ok (omgekeerde volgorde faalt); validator 0 fouten |
| 15 | Byte-impact | zelf gemeten; land-HTML op `$START` zelf gebouwd (`git archive 02fdc7b`, `npm run build:land`) | PASS | `index.html` 41.450.022 = `eb98ea3`, delta 0. `candidateEngines()` 25.694 → 33.083. S1–S8 `from` 3.101, `to` 1.132. Land-HTML 30.564.086 → 30.569.506 = **+5.420** (≤ 6.144). Alle getallen van de bouwer reproduceren exact (gzip via `zlib` level 9; met de CLI `gzip -9` is de land-delta +2.307, ook verklaard) |

## Eigen mutaties (kopie in de scratchpad, elk teruggezet en met `cmp` gecontroleerd)
| Mutatie | crit. 5 | crit. 2 | Opmerking |
|---|---|---|---|
| E1 rollback: herstel altijd via `removeItem` (oud profiel gaat verloren) | exit 1 (iv) | exit 1 (#15 "rolls profile back") | crit. 1 exit 0 |
| E2 sleutelvolgorde `record`: `good` vóór `mistakes` | exit 1 (ii) | **exit 0** | orakels zien de volgorde van de opgeslagen string niet; alleen storage-parity vangt het |
| E3 `exams.save`: `slice(-10)` (oudste i.p.v. nieuwste) | exit 1 (v) | exit 1 (#13) | |
| E4 adapter bindt `setItem` bij het laden (niet lui) | **exit 0** | exit 1 (#15) | storage-parity test alleen de luie `getItem`; crit. 2 vangt het, zoals het contract voorziet |
| E5 envelope: `version` vóór `app` | exit 1 (vi) | n.v.t. | |
| E6 `parseBackup` zonder `slices > 7` | exit 1 (iii) | exit 1 (#29) | |
| E7 `load` met aparte `try` voor v3 | exit 1 (i) | n.v.t. | |
| E8 `learning.js` niet-additief | n.v.t. | n.v.t. | BL-065-test exit 1 |
| E9 `persist` geeft `true` bij falen (geen `#storageNote`) | exit 1 (ii) | **exit 0** | alleen storage-parity |
| E10 `parseBackup` zonder profielcontrole | exit 1 (iii) | exit 1 (#29) | |
| E11 `commit`: voortgang vóór profiel | exit 1 (iv) | **exit 0** | alleen storage-parity |

## De vijf vragen van de regie
1. **`land.test.mjs`**: 2 regels, alleen de fixture-land `xx` (module-lijst en `read`-dispatcher). Geen assert gewijzigd. Conform erratum.
2. **`discovery-map.js`**: schrijft `topo-ui-map-style-v1`, bestond al op `eb98ea3`, zit onder `scripts/**` (verboden) en is een UI-voorkeur, net als de achtergrond. Hoort buiten deze scope en staat in de inventaris (7b) met doelstap M1b.
3. **`parseBackup(null)`**: in echte Chromium gelijk aan de release-HTML: dezelfde statustekst ("Terugzetten lukte niet. …") en dezelfde localStorage-inhoud vóór en na, dus geen gedeeltelijke writes. Ook op de mutatiekant is het gelijk: `null`-check vóór `data.progress` en vóór `validProfile`, dus dezelfde volgorde van observeerbare stappen.
4. **BL-065-test**: faalt op START (exit 1) en slaagt op HEAD. Met E8 bewezen dat hij op additiviteit faalt en niet alleen op `migrate`.
5. **Artefactmodus**: de land-HTML bevat de patches (tellingen bij crit. 3), de artefactrun op die HTML is 30/0/0 en de differentiële Chromium-test op `file://` geeft dezelfde opslag als de release, inclusief rollback bij `QuotaExceededError` op `topo-italie-v3` (profiel blijft op de vorige waarde, statustekst gelijk).

FAIL-redenen (concreet, reproduceerbaar): geen.

Buiten scope opgemerkt (→ backlog-idee):
- Contracttekst crit. 7b noemt `topo-ui-map-style-v1` (`scripts/discovery-map.js`) niet. Regie: in BL-063b/M1b-inventaris opnemen.
- Scope 5 en crit. 6c zeggen "buiten `src/lands/fr`", maar `src/lands/uk-ie/app/oefenkaart.html` gebruikt ook `localStorage` (al sinds UK-01c, ongewijzigd). De grep van 6c raakt die map niet. Tekst in volgende contracten rechtzetten.
- storage-parity vangt een niet-lui gebonden `setItem` niet (E4); alleen crit. 2 doet dat. Idee: de per-aanroep-test ook voor `setItem`/`removeItem`.
- De orakels zien de sleutelvolgorde van de opgeslagen string, `#storageNote` en de commit-volgorde niet (E2, E9, E11). storage-parity moet in `npm test` blijven tot stap 5.
- `route.js` draagt nog de commentaren "stap 3: naar src/storage" (rapport bouwer, punt 7).
- Headless Chromium op `file://` verloor in ±1 op 3 runs localStorage-writes na `reload()`, wisselend bij release én land. Dat is een harnasartefact, geen productverschil. Wel meenemen bij de iPad 9-test (opslag op echte Safari is nog niet gemeten; WebKit was niet beschikbaar).
- De bouwer gebruikt voor gzip `zlib` level 9, de contracttekst zegt `gzip -9`. De getallen verschillen, de conclusie niet.
- DoD (QUALITY.md): STATE/RUNLOG en de PR met preview-link liggen bij de hoofdsessie en vallen buiten deze toets.

Les: een mutatie op sleutelvolgorde of schrijfvolgorde laat alle 30 orakels groen (E2, E9, E11). Bij opslagwerk is de differentiële pariteitstest met operatielog de enige vangst; hij hoort daarom in het contract als verplichte toets, niet als extra.
