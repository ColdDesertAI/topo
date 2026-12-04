# Eval BL-066: artefacttoets dichttimmeren

Evaluator (Opus), 2026-12-04. Branch `claude/project-thread-qlqcfm`, HEAD `6725c3e`, $START `dc77af4`, basis `c63580d`. Alle tests zelf gedraaid; mutaties in een kopie in de scratchpad (`git archive` + symlink `node_modules`). De werkboom was voor en na schoon (`git status --porcelain` leeg).

VERDICT: PASS

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | 30 orakels op het artefact, per run geteld | `npm run test:artifact` (2x) | PASS | 2x exit 0 (2m16s, 2m23s); per run 30 pass/0 fail/0 skip; `30 tests, 41 boots, 11 tests met v3:false, alle op 28669e7a` resp. `... 6e6ad473`; `sha256sum` geeft `28669e7ac66b…` en `6e6ad4734c46…`; m = 11 (erratum); daarna land-build 6/6 |
| 2 | Referentie en kandidaat groen | `npm run test:characterization` (binnen `npm test`) | PASS | 2x `# tests 30 # pass 30 # fail 0 # skipped 0` |
| 3 | `ALL_PATCHES` kan niet stil leeg of korter worden | `node --test tests/core/patches.test.mjs`; lengte van het slot | PASS | exit 0, 3/3; slot 13. Eigen mutaties (kopie): `[]`, `[...CATALOG]`, herordend `[...STORAGE,...CATALOG]`, langer (+1 duplicaat), `.slice(0,12)`, `STORAGE.slice(1)`: alle 6 exit 1 |
| 4 | Knip exact, artefact bevat alle patches | `npm run build:land && node --test tests/artifact/land-build.test.mjs` | PASS | 6/6 incl. (e) en (f). Zelf nagerekend: elke markering 1x in release en land; dubbele of ontbrekende markering geeft een harde fout; een gewijzigde markering in de builder geeft `builder marker not found` bij het laden. Ruwe (ongestubde) knip is niet byte-gelijk aan `index.html`: alleen 27 van de 62 beeld-payloads verschillen (assetdieet van de release-build), 0 MIME-wijzigingen, skelet zonder payloads identiek. De stubs zijn de bestaande BL-064-stubs die het contract voorschrijft ("met dezelfde stubs"); geen extra normalisatie |
| 5 | Late binding schrijven | `node --test tests/core/storage-parity.test.mjs` | PASS | 12/12, BL-066 a-c aanwezig en groen. Eigen mutaties in `v2-globals.js` (kopie): setItem vroeg gebonden: a+b rood; `root.localStorage` eenmalig vastgelegd: alleen b rood; removeItem vroeg gebonden: alleen c rood |
| 6 | Storage-parity verplicht | `node --test tests/core/structure.test.mjs` | PASS | 7/7, a-d aanwezig. Mutaties: `test.skip(` geeft (c) rood; bestand weg geeft a, c, d rood |
| 7 | Browser: twee schermen, vaste seed | `browser-smoke.mjs` 2x | PASS | 2x exit 0, Chromium; "WebKit niet beschikbaar". Hashes s1/s2: 1080x810 `f80a81890689f082`/`3a8a73c95fb93fc7`, 810x1080 `48981b28cefd2606`/`45d6c91a70e8cf19`, gelijk tussen beide runs. Zelf nagerekend met een eigen Playwright-script: dezelfde 8 hashes voor release en land, 0 errors, prompt `Waar ligt Bologna?`; met seed `0x70f1` `Waar ligt Bari?` en andere s2-hashes (`e63d1662…`, `e254d354…`), s1 ongewijzigd. Scherm 2 bekeken: oefenvraag Aanwijzen met kaart van Italië |
| 8 | `route.js` alleen commentaar | diff-grep, `grep -rn "stap 3"` | PASS | (a) geen uitvoer, 2 `-` en 2 `+`; (b) exit 1. Extra: land-HTML gebouwd op `c63580d` en op HEAD verschilt alleen in deze 2 commentaarregels; release-HTML byte-gelijk |
| 9 | Reservekopiecheck | fixture, `slices=8`, `app="x"` | PASS | (a) exit 0: topo-italie, 1, 3, 2, 1, 1 toetsuitslag, ok. (b) exit 1 `progress.slices is 8, maximaal 7`. (c) exit 1 `app is "x"`. Extra: profiel schema 2 en kapotte JSON ook exit 1 |
| 10 | Inventaris landapps | grep-telling tegen tabel | PASS | fr 2 = 2 rijen, uk-ie 2 = 2 rijen; regels 182/185 en 187/190 kloppen |
| 11 | Productie, orakels en adapter byte-gelijk | (a)-(d) | PASS | (a) 0, (b) 0, (c) assemble `--check` 0 en lint 0, (d) build 0, build:site 0, `find` leeg, `git status --porcelain output/` leeg |
| 12 | Alleen toegestane bestanden | (a)-(c) | PASS | (a) 17 paden, alle in de lijst (plus contract van de regie); (b) 0 en alleen de regel `test:artifact`; (c) numstat `1 0` |
| 13 | Standaardset groen, deterministisch | `npm test` 1x, core 3x, test:artifact 2x | PASS | `npm test` exit 0 (8m39s; 1 SKIP is de bestaande opt-in `--rebuild` uit eerder werk); core 3x 53/53; test:artifact 2x identieke coverage-regels (41 boots, m 11) |
| 14 | Nulmetingen | rapport van de bouwer plus eigen herhaling | PASS | Zelf herhaald: M1 (release coverage exit 1 op htmlSha256, land exit 0, volgens het erratum), M2 (6 varianten), M3 (knip zonder staart: (e) rood), M4 (exit 1, melding noemt `TOPO_ARTIFACT_LOG`), M5 (seed verandert de prompt), M6, M7, M8, M9 (exit 1). Na terugdraaien groen |

## Eigen breekpogingen (opdracht 2-4)
- **MA, terugval release-run (M1):** `v3:false` laadt `candidateHtml`. Orakels 30/30 groen, release-coverage exit 1 (`geladen HTML ... is niet het V2-deel`), land exit 0. Dat klopt: volgens (e) zijn de bytes daar gelijk.
- **MB1, v3:true laadt andere HTML** (artefact plus `<!--x-->`): orakels groen, land-coverage exit 1 op htmlSha256.
- **MB3, v3:true laadt kandidaat-index plus V3_FILES-eval terwijl het log de artefactstring krijgt** (log liegt, 2 plekken aangepast): toch exit 1 (`v3api is undefined`), omdat het loggen vóór de eval gebeurt.
- **MC, route-rewards-test met `{skip:true}`** (orakelwijziging, alleen in de kopie): orakels `pass 29, skipped 1`, exit 0; coverage **exit 0, `30 tests`**. Zie de bevinding hieronder.
- Patchslot: 6 varianten, alle rood (zie crit. 3).

FAIL-redenen (concreet, reproduceerbaar): geen.

Buiten scope opgemerkt (→ backlog-idee):
1. **Gat in de route-rewards-toerekening.** `logBoot` haalt bij `t = null` de testnamen uit de bron (`^test\('`), niet uit wat er gedraaid heeft. Een route-rewards-test met `{skip:true}` (of `t.skip()`, of een skip-pattern) blijft in `coverage.mjs` meetellen: 30/30 en `test:artifact` exit 0 met `skipped 1`. In de andere bestanden geeft dezelfde skip 29 paren en dus rood. Nu dekt crit. 11b (orakels byte-gelijk) dit af. Idee: in `test:artifact` ook `skipped 0`/`todo 0` eisen, of in `coverage.mjs` de paren kruisen met de TAP-uitvoer.
2. **README klopt niet meer na 1a650ac.** In `tests/characterization/README.md` ontbreekt `htmlSha256` in de lijst met logvelden, en de zin "Het log ziet niet welke HTML er daadwerkelijk geladen is; dat bewaakt de knip-zelftest (e)." is sinds de htmlSha256-controle onjuist. Dit valt niet onder een genummerd criterium, maar verbeter het vóór de merge (alleen tekst).
3. `htmlSha256` wordt berekend uit de string die aan `logBoot` wordt gegeven, niet uit wat JSDOM echt parste. Liegen vraagt een bewuste wijziging op 3 plekken (MB3 met 2 plekken werd nog gevangen). Een restrisico, aanvaardbaar.
4. De markeringen staan letterlijk in de regexen en worden op hun aanwezigheid in de builder gecontroleerd. Wijzigt de builder een markering, dan volgt een harde fout (getoetst). In effect is dat gelijk aan "gesneden", maar strikt genomen is de tekst wel overgetypt.
5. `coverage.mjs` controleert per test niet het aantal boots (41). Valt in een test met 2 boots er één weg, dan blijft dat onopgemerkt.
6. Structuur (d) eist ≥ 10 terwijl er 12 tests zijn, dus 2 tests kunnen stil verdwijnen. Dat volgt het contract; overweeg om de drempel gelijk te trekken met het huidige aantal.
7. `backup-check.mjs` telt `v3Toetsen` maar valideert die niet met `exams.valid`. Voor de iPad-stap (c) "≥ 1 toetsuitslag" kan dat strenger.

Les: een `before()`-boot die over meerdere tests wordt gedeeld, kan niet per test bewijzen dat die test gedraaid heeft. Een coverage-log dat namen uit de bron haalt, moet daarom samengaan met een gate op `skipped 0`.
