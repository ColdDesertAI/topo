# Eval BL-061b — Italiaanse catalogus en naamcontrole naar het landpakket

VERDICT: PASS

Branch `claude/project-thread-qlqcfm` @ 4efe1d3. START = 5c7b0f2 (tree c71ce8d0… is identiek aan die van 13912e1, nagerekend). Bouwcommits a0a5fc7..4efe1d3. Node 22.23.5. Alles zelf gedraaid; de claims van de bouwer zijn niet als bewijs gebruikt. Geen UI-wijziging, dus geen screenshot (contract: geen browser-QA).

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Referentie groen | `node --test --test-concurrency=1 --test-timeout=60000 tests/characterization/*.test.mjs` | PASS | exit 0; 30 tests, 30 pass, 0 fail, 0 skip |
| 2 | Kandidaat groen | idem met `TOPO_ENGINE=candidate` | PASS | exit 0; 30/30/0/0 |
| 3 | Patches vervangen echt; orakels gelijk | (a) code `withEngines` gelezen; (b) `git diff --quiet f47bc76 -- 'tests/characterization/*.test.mjs' tests/characterization/baseline.json`; (c) grep | PASS | (a) per regel `from` 1× vóór, 0× na, `to` 1× na, plus de asserts van 061a; ze draaien in crit. 2. `from` komt via `cut()` uit `05-app-kern.js` (de markeringen moeten uniek zijn, anders throw). De `to` voor `norm` blijft een functiedeclaratie. (b) exit 0. (c) exit 1 |
| 4 | Pariteit catalogus en naamcontrole | `node --test tests/core/catalog-parity.test.mjs` plus de test gelezen | PASS | exit 0, 5/5. (i) deepEqual én stringify op 4 objecten. (ii) chapters- en anchors-hash = baseline. (iii) corpus = 45 items × (naam + aliassen) × 12 varianten, 500 LCG-strings (seed 0x70f0; alfabet met é è ü ñ, cijfers, leestekens, Ł ß Ж 中 日 😀 en een losse U+0301), `''`, `null`, `undefined`. Het strip-bereik in de test is echt U+0300–U+036F (bytes gecontroleerd). (iv) matches item × corpus met hits ≥ 45. (v) verse objecten, mutatie lekt niet, `smart` lekt niet |
| 5 | Manifest geldig, validator streng | (a) CLI; (b) `node --test tests/core/manifest.test.mjs` | PASS | (a) exit 0, "it: 45 items, 11 hoofdstukken, 3 data-hashes OK". (b) exit 0, 11/11. R1–R10 elk ≥ 1 negatief geval. Een vervanging die niet treft, maakt de test rood (dus niet vacuüm) |
| 6 | Nulmeting | De contractmutaties zelf opnieuw gedaan in een kopie (zie tabel) | PASS (met contractcorrectie M2) | M1, M3, M4, M5a/b zoals verwacht. M2 is als geschreven een **equivalente mutant**: over alle 1.114.112 codepunten ('a'+c+'b') 0 verschillen. M2b vangt het wel |
| 7 | Kern zuiver | grep uit contract | PASS | exit 1 |
| 8 | Kern en validator kennen geen land | grep uit contract plus zelftest | PASS | exit 1. Zelftest met dezelfde regex: `fromEntries` 0, `Rome` 1, `Italië` 1, `city-1` 1 |
| 9 | Geen tweede status of kopie | (a) structure; (b) grep; (c) du; (d) grep | PASS | (a) exit 0, 2/2. (b) exit 1. (c) 3.014 B ≤ 8.192. (d) letterlijk uit het contract `\.js` geeft exit 0 met 1 treffer: r. 6 `export const MANIFEST = 'src/lands/it/manifest.json'` (`.js` + `on`). Dat pad schrijft het contract zelf voor ("alleen het manifestpad"). Met `\.js\b` exit 1. Zie de skeptische punten |
| 10 | Productie onaangeroerd | `git diff --quiet f47bc76 -- index.html src/v2 assets scripts vercel.json`; `assemble-index --check`; `npm run lint` | PASS | 0 / 0 / 0. `index.html` 41.450.022 B, gelijk aan f47bc76 |
| 11 | Alleen toegestane bestanden | `git diff --name-only 5c7b0f2..HEAD`; lock-diff; package.json-diff | PASS | 15 paden, allemaal op de lijst. Lock exit 0. In package.json zijn alleen `scripts.test` en `scripts.test:characterization` gewijzigd |
| 12 | `npm test` | `npm test` | PASS | exit 0 (6m47s); karakterisering 30+30, core 26/26, manifest-CLI OK |
| 13 | Deterministisch | 3× `npm run test:characterization` en 3× `node --test tests/core/*.test.mjs` | PASS | 3× identiek: char 30/30/0/0 + 30/30/0/0 (exit 0), core 26/26/0/0 (exit 0) |
| 14 | Byte-impact | Eigen script (zelfde vervanging als het harnas, gzip level 9) | PASS | index Δ 0; candidateEngines 25.694 B (gz 7.655); som from 1.474 (gz 807); som to 231 (gz 157); kandidaat-HTML-delta +4.736 B ≤ 5.120 (gz +816); zonder patches +5.979. Komt overeen met het rapport van de bouwer; de groei per bestand is verklaard |
| 15 | Eén laadvolgorde, geen cycli | parity.test.mjs test 8 (ongewijzigd t.o.v. START) gebruikt `CANDIDATE_FILES` inclusief de manifestmodules; de validator laadt in manifestvolgorde | PASS | groen in crit. 12/13; validator 0 fouten |

## Mutaties (kopie in de scratchpad, repo nooit gemuteerd; kopie verwijderd, `git status` schoon)
Kolommen: catalog-parity | alle tests/core | CLI 5a | crit. 1 | crit. 2 (exit, pass/fail)

| Mutatie | parity | core | 5a | crit 1 | crit 2 |
|---|---|---|---|---|---|
| E1 `catalog.js`: anker area-a y 940→941 | 1 (2/3) | 1 | 0 | 0 (30/0) | 1 (29/1, orakel 8) |
| E2 `catalog.js`: city4 `c([19,24])` | 1 | 1 | 1 R6 city-24 | – | – |
| E3 `catalog.js`: titel 'Zeeën'→'Zeeen' | 1 (2/3) | 1 | 0 | 0 | 1 (29/1) |
| E4 manifest: `modules` omgekeerd | 0 | 0 | 0 | 0 | 0 (30/0): volgorde-onafhankelijk zoals bedoeld |
| E5 manifest: reis.js uit `modules` | 0 | 1 | 1 R10 | 0 | 1 (0/31, ReferenceError) |
| E6 manifest: counts.items 44 | 0 | 1 | 1 R4 | – | – |
| E7 manifest: italy-hash 1 hexteken | 0 | 1 | 1 R3 | – | – |
| E8 `CANDIDATE_FILES`: grading.js vóór learning.js | 1 (laadfout) | 1 | 0 | 0 | 1 (0/31) |
| E9 grading: `.trim()` weg | 1 (3/2) | 1 | 0 | 0 | 1 (29/1, orakel 9) |
| E10 grading: `[^a-z ]` (cijfers weg) | 1 (4/1) | 1 | 0 | – | – |
| M1 islands omgewisseld | 1 (2/3) | 1 | 0 | – | – |
| M2 accentregel weg | 0 | 0 | 0 | 0 | 0: equivalent |
| M2b `normalize('NFD')` weg | 1 (3/2) | 1 | 0 | – | – |
| M3 ITEMS-hash | 0 | 1 | 1 R3 | – | – |
| M4 city-1 uit city1 | 1 | 1 | 1 R7 | – | – |
| M5a `let probe` in de IIFE-body | 0 | 1 (25/1) | 0 | – | – |
| M5b `let probe` in `matches` | 0 | 0 | 0 | – | – |

## Skeptische punten van de regie
1. **9d `\.js` → `\.js\b`:** terecht. De enige treffer van de contract-regex is het verplichte manifestpad. `\b` sluit alleen `.json` (en `.jsx` en dergelijke) uit. Een echt modulepad (`…/reis.js'`) treft nog steeds. Volledige grep op `lands/it` in `candidate.mjs`: alleen r. 6. Geen paden die via concatenatie worden opgebouwd. Ontwijkt niets.
2. **M2:** de redenering klopt. `[̀-ͯ]` ⊂ `[^a-z0-9 ]`, beide zijn contextloze tekenverwijderingen, dus de eerste replace is dode code. Exhaustief nagerekend: 0 verschillen. De naamcontrole is wel bewaakt: M2b, E9 (trim) en E10 (cijfers) maken parity rood, en E9 maakt ook orakel 9 in crit. 2 rood.
3. **grading.js na learning.js:** dit is echt een tweede schrijver op `TopoCore.learning`. `learning.js` overschrijft onvoorwaardelijk (r. 76), `grading.js` vult aan. De afhankelijkheid faalt luid en niet stil: E8 geeft een laadfout in parity, 9 core-fails en crit. 2 0/31. De prefixtest vangt een verwisseling zelf niet, de andere tests wel. Niet blokkerend, wel fragiel → backlog.
4. **Dubbele `norm`/`matches`:** bewaakt. De referentie is de uit V2 gesneden `function norm` plus de gesneden check-expressie in een vm. Het corpus bevat alle namen en aliassen met varianten, 500 seeded strings, `''`, `null` en `undefined`. Het draait in `npm test` via `tests/core/*.test.mjs`.

FAIL-redenen: geen.

## Buiten scope opgemerkt (→ backlog-idee)
- `learning.js` r. 76 overschrijft `TopoCore.learning`. Additief maken (zoals reis/catalog met `Object.assign`) in stap 3, dan vervalt de volgorde-eis van grading.js.
- `catalog.js` genereert de stad-`itemIds` met een helper `c([1,6])` → `'city-'+n`. Dat is geen `code`-regel en hangt niet van ITEMS af, en pariteit plus hash bewaken het. Maar het is minder "expliciet" dan het contract (scope 2) vraagt. Bij stap 5 (catalog wordt de enige bron) letterlijke lijsten overwegen.
- Validator: een ontbrekende `GROUPS`/`NAME_ANCHORS` geeft geen fout (`|| {}`), en negatieve tests gebruiken soms `.includes` in plaats van een exacte regelset. Aanscherpen als het pakketschema vastligt.
- README r. 54: het voorbeeldcommando voor de kandidaat mist `--test-timeout=60000`. Cosmetisch.
- Contracttemplate: M2 vervangen door M2b, en 9d met `\.js\b`.
- DoD: STATE, RUNLOG en LEARNINGS zijn nog niet bijgewerkt (stap van de hoofdsessie).

## Les
Een mutatie in het contract kan een equivalente mutant zijn (dode code). Laat de planner voor elke nulmeting nagaan of de mutatie het gedrag echt verandert, of reken het exhaustief na. Anders "faalt" de nulmeting zonder dat er iets mis is.
