# Evaluatie BL-071 (r1) — evaluator (Opus), 2026-12-17

VERDICT: PASS

Branch `eval-bl-071` = origin/hermes/bl-071, HEAD `dbd40116`, draft-PR #150, `$START` = `e6794369`. Alles zelf gedraaid op de Linux-evaluatorhost (Node 22.23.5, Chromium 1243). Vóór de tests: `git fetch -q origin main art/master --tags`. Werkboom na afloop schoon (`git status --porcelain` leeg).

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Fixtures echt, volledig, reproduceerbaar | (a) `ls …/saves/*.json \| wc -l`; (b) `node -e` op name/bron/verwacht/store, strings, boot ≥ 5, canoniek P/E bij boot, F1–F21; (c) `make-saves.mjs` 2×, `git diff --quiet`, `git status --porcelain` | PASS | (a) 21; (b) exit 0, `boot 5`; (c) R1=0, R2=0, DIFF=0, status 0 regels. F2 `mistakes`>0 en `slices`>0, F3 10 resultaten, F4 heeft v2+v3, F5 heeft profiel/intro/`topoV3PostSeen`/`unrelated-app`, F8 route.schema 1 (F1: 2) |
| 2 | Status per fixture | `node --test tests/core/lands-migration.test.mjs` | PASS | exit 0; 43 tests, 43 pass, 0 fail/skip/todo; 21 fixturetests + 18 atomiciteitstests + read/volgorde/API |
| 3 | Round-trip byte-gelijk | code-review van de test + mutaties | PASS | voor elke `migrated`: `toLegacy` strikt `deepEqual` op strings (= `===`) en entry `deepEqual` aan `JSON.parse(origineel)` |
| 4 | Oude sleutels/profiel/intro onaangeroerd | test + M4 | PASS | per fixture: alle niet-`topo-lands-v1`-sleutels gelijk, op andere sleutels alleen `get`, geen enkele op profiel/intro; M4 rood op 8 fixtures |
| 5 | Idempotent | test + M2 | PASS | 2e/3e run `already` of zelfde status, alleen `get`, snapshot gelijk; M2 rood (10 fixtures, o.a. F18/F20) |
| 6 | Pas na validatie, alles of niets | test + M1/M5/M7 | PASS | `empty/invalid/conflict`: alleen `get`, store gelijk; redenen F10/F14 `corrupt`, F17 `niet-canoniek`, F11–F13 `progress`, F15/F16 `exams` |
| 7 | Atomair bij opslagfouten | test (F1, F9, F19 × quota/wrong/rollback-remove/get/legacy-get/verify-get) + M3 | PASS | 18/18 groen, status `failed`, geen exceptie; M3 rood op `wrong` en `verify-get` (quota kan M3 per definitie niet onderscheiden, (ii) wel) |
| 8 | Meerdere landen | test F19 + M6 | PASS | `fr` JSON-gelijk, volgorde `['fr','it']`; M6 rood op F19 |
| 9 | Vorm en schema | test | PASS | `Object.keys` = `schema,lands` / `progress,exams`; `read` ok:false op `{x`, `null`, `[]`, `1`, schema 2, lands `[]`, lands `null` |
| 10 | Kern zuiver en landloos | (a) grep API's; (b) landloos-grep BL-063a 6b op `src/storage`; (c) grep sleutels/`'it'`; (d) `declarationDepths` | PASS | (a) exit 1; (b) exit 1; (c) exit 1; (d) enige `let` op diepte 3 → 0 gevallen ≤ 1 |
| 11 | App/artefact/levering byte-gelijk | (a) `git diff --quiet e6794369 -- <beschermde paden>`; (b) `npm run build:land` + sha256; (c) `assemble-index --check`, `npm run lint`; (d) `npm run build && SITE_ITALIE=v3 npm run build:site` + `grep -rl topo-lands-v1` | PASS | (a) 0; (b) land `6e6ad473…f10252`, release `28669e7a…a6b6a6` (= opgegeven waarden; bestanden vers gebouwd 09:55); (c) 0 / 0; (d) build 0, `Site-check: OK`, grep exit 1. `src/storage/lands` door geen enkel src/scripts/tests-bestand buiten de eigen test/generator geladen |
| 12 | Bestaande gates groen | `npm test`; `npm run test:characterization`; `npm run test:artifact`; `browser-smoke.mjs` | PASS | npm test exit 0 (core 123/123; 1 skip = bestaande opt-in `--rebuild`-test, niet van deze taak); karakterisering exit 0, 2×30 pass/0 skip; artefact exit 0, 2×30 + 6, coverage `30 tests, 41 boots, … alle op 28669e7a` en `… op 6e6ad473`; smoke exit 0, scherm 1 en 2 byte-gelijk (sha 48981b28…, 45d6c91a…) |
| 13 | Nulmeting M1–M8 | elk in `lands.js`, daarna `git checkout`; `git diff --quiet` na afloop = 0 | PASS | M1 exit 1 (F17); M2 exit 1 (F1–F5, F8, F9, F18, F19, F20); M3 exit 1 (atomic wrong/verify-get op F1/F9/F19); M4 exit 1 (alle `migrated`); M5 exit 1 (F11, F12, F13); M6 exit 1 (F19); M7 exit 1 (F15, F16); M8 crit.10c exit 0 (treffer r.5). Na herstel weer groen |
| 14 | Deterministisch | `node --test tests/core/*.test.mjs` 3× | PASS | 3× exit 0, elke keer 123/123/0/0/0 |
| 15 | Alleen toegestane bestanden | `git diff --name-only e6794369..HEAD`; `git diff e6794369 -- ops/BACKLOG.md` | PASS | 28 paden, allemaal in de lijst (lands.js, test, make-saves, F1–F21, ops/reports/BL-071.md, ops/progress/BL-071.md, STATE, RUNLOG); BACKLOG en LEARNINGS ongewijzigd. Proces-commits `7cb5a5c0` (BLOCKED) en `a6297f54` (REOPENED) raken alleen toegestane paden; geen scope-overtreding |
| 16 | Einde van de taak | (a) `head -1` beide; (b) `git merge-base --is-ancestor` | PASS (a, b); (c) door de regie | (a) beide exact `STATUS: DONE 64305bf4ff8cf6b054377708891284197258c1c0` (regex 40 hex: match); (b) exit 0; marker-commit `dbd40116` wijzigt alleen die twee bestanden. (c) handback/kaart op de Mac mini is vanaf hier niet toetsbaar: regie moet dit bevestigen |
| UI | n.v.t. | — | n.v.t. | geen UI-code; crit. 11 byte-gelijk |
| OPS | STATE/RUNLOG in de PR, rondes genoemd | `git diff --name-only origin/main...HEAD`; RUNLOG lezen | PASS | beide gewijzigd; RUNLOG-regel noemt "0 evaluatorrondes" (bouwtijdstip). STATE 53 regels (≤ 60) |

## Bevindingen (geen FAIL, wel vastleggen)
- **P2 — Safari-ondergrens (`Object.hasOwn`).** `lands.js` gebruikt `Object.hasOwn` (Safari/iPadOS 15.4+). Geprobed: zonder `Object.hasOwn` geeft `migrateLand` stil `failed` op elke store (de TypeError valt in de buitenste `try`), dus op een oudere iPad zou de migratie nooit slagen zonder foutmelding. Nu geen impact: `lands.js` zit niet in `candidateFiles()`, manifest of build (0 treffers in index.html en beide gebouwde HTML's). De gebouwde app gebruikt al `.at(-1)` (8× in beide HTML's, ook 15.4+), dus de ondergrens daalt niet. Overige syntax in lands.js (object-spread, optional catch binding, arrow/const) is ≤ Safari 11.1; geen `structuredClone`, `??=`, `.at()` of `replaceAll`. Voor deel 2: expliciet vastleggen welke iPadOS-versie de ondergrens is (AGENTS.md noemt iPad 9 niet, CLAUDE.md wel), of `Object.prototype.hasOwnProperty.call` gebruiken.
- **P2 — onbekende topvelden blijven staan.** Bestaande `topo-lands-v1` = `{"schema":1,"lands":{},"extra":1}` → `migrated`, resultaat heeft de sleutels `schema,lands,extra` (spread van `current.value`). Crit. 9 toetst alleen vanuit een lege bestemming. Deel 2 moet kiezen: afwijzen (`conflict`) of bewust bewaren.
- **P2 — `toLegacy` gooit** (`Cannot read properties of undefined`) als `lands[id]` ontbreekt. Het contract specificeert dit niet; deel 2 moet het afhandelen voordat de app het aanroept.
- **P2 — WebKit niet getest.** Playwright-WebKit staat niet op deze host (`/opt/pw-browsers/webkit-2359` ontbreekt); installeren werd door de proxy geweigerd (403 op de Playwright-CDN). De smoke meldt het zelf ook. Er draaide geen CI. Geen Safari-uitspraak mogelijk; voor deel 2 verplicht (echte Safari/iPad 9).
- **P3 — herkomst van de handfixtures is mager.** F9, F16 en F17 verwijzen naar `storage-contract.test.mjs` r.18/r.10: dat zijn regels die de sleutel lezen, niet de vorm die wordt nagebootst. F18–F21 verwijzen naar `contract:40`. Formeel aanwezig, inhoudelijk zwak.
- **Regie, vóór merge:** RUNLOG-regel bijwerken naar `r1 PASS` (er staat nu "0 evaluatorrondes"); 16c (handback `~/Code/cos/hermes/BL-071.md` + kaart op done, geen nieuwe run) bevestigen.

FAIL-redenen: geen.

Buiten scope opgemerkt (→ backlog-idee):
- Smoke/gates in CI met WebKit, zodat het artefact op Safari-engine wordt getoetst zonder fysieke iPad.
- iPadOS-minimumversie expliciet vastleggen in AGENTS.md (nu alleen "iPad 9" in CLAUDE.md; app vereist feitelijk al 15.4 via `.at()`).

Les: een `try/catch` rond alles (zoals "gooit nooit") maakt ontbrekende browser-API's onzichtbaar: ze worden een stille `failed`. Bij zulke modules een feature-probe of een test zonder de API toevoegen.
