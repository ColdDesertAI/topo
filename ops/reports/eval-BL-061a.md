# Evaluatie BL-061a (evaluator, Opus)

Branch `claude/project-thread-qlqcfm`, HEAD `7aa0d98`, bouwcommits `a60918a..9a8828c`, `$BASE` = `f47bc76`. Node v22.23.5. Alle commando's hieronder heb ik zelf gedraaid. De beweringen van de bouwer zijn niet als bewijs gebruikt. Er is geen UI- of buildwijziging, dus geen screenshot of browser-QA (contract, Verificatie).

VERDICT: PASS

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Referentie ongewijzigd groen | `node --test --test-concurrency=1 tests/characterization/*.test.mjs` | PASS | exit 0; 30 pass, 0 fail, 0 cancelled, 0 skipped (28,3 s) |
| 2 | Kandidaat groen op dezelfde orakels | `TOPO_ENGINE=candidate node --test --test-concurrency=1 tests/characterization/*.test.mjs` | PASS | exit 0; 30/0/0/0 |
| 3 | Adapter vervangt echt, orakels gelijk | (a) asserts in `withEngines()` gelezen en zelf rood gemaakt. (b) `git diff --quiet f47bc76 -- 'tests/characterization/*.test.mjs' tests/characterization/baseline.json` | PASS | (a) De asserts staan erin: ref 1x vóór, 0x na, kandidaat 1x, `root.TopoLearning =`/`root.TopoRoute =` elk 1x. In een tijdelijke kopie met `// x` achter `scripts/route-engine.js` faalt de kandidaatrun met "reference engine 2 must occur exactly once before replacement" (exit 1). `TOPO_ENGINE=bogus` geeft een assertfout. (b) exit 0 |
| 4 | Pariteit op functieniveau | `node --test tests/core/parity.test.mjs` en de testcode gelezen | PASS | exit 0; 8/8. Gedekt: sleutels, constanten en `function.length`; 500x draw; 11 migrate-inputs (V3, V2, leeg, null, corrupt); award 4x100 + journey 1..15; route over 11 hoofdstukken (3 stages, goud met eerst een fout, retry, replay point, review, smart, due/smartDeck op 4 tijdstippen); validBackup/restore op 13 inputs (incl. legacy-1 en corrupt) x 3 klokken; defaults bij expliciet `undefined`. Hoofdstukken komen uit `baseline.json` |
| 5 | Nulmeting | Eigen mutaties in een kopie (`git archive HEAD`, scratchpad), crit. 1, 2 en 4 per mutatie | PASS | M1 `SLICES_PER_PIZZA = 7`: crit.1 exit 0 (30/0), crit.2 exit 1 (28/2: tests 22, 24), crit.4 exit 1 (6/2: tests 1, 5). M2 `r.goldAt=r.goldAt\|\|now;` verwijderd: crit.1 exit 0 (30/0), crit.2 exit 1 (27/3: tests 6, 20, 24; **zonder** `--test-timeout`, geen hang, 29 s), crit.4 exit 1 (7/1: test 6). Daarna teruggezet (diff -r src identiek), kopie verwijderd, `git status` schoon, geen worktrees |
| 6 | Zuiver | grep uit het contract | PASS | exit 1, geen treffers |
| 7 | Kern kent geen land | grep uit het contract | PASS | exit 1. Stopnamen staan alleen in `src/lands/it/reis.js` (buiten v2/fr/uk-ie) |
| 8 | Geen tweede status, schrijver of coördinaten | (a) grep, plus een eigen controle op accoladediepte. (b) grep. (c) asserts uit 3a | PASS | (a) grep exit 1. Eigen scan (commentaar en strings eruit, `let`/`var` op diepte 1 = IIFE-body) over alle 5 kandidaatbestanden: 0 treffers. Alle 11 `let`'s zitten in functies; de body van de IIFE heeft alleen `const` en `function`. (b) exit 1. (c) zie 3a |
| 9 | Referentie en productie onaangeroerd | `git diff --quiet f47bc76 -- index.html src/v2 assets scripts vercel.json`; `node scripts/assemble-index.mjs --check`; `npm run lint` | PASS | alle drie exit 0 |
| 10 | Geen nieuwe dependencies | `git diff --quiet f47bc76 -- package-lock.json`; diff van `package.json` | PASS | exit 0. Alleen de regels `test` (+ `&& node --test tests/core/parity.test.mjs`) en `test:characterization` (+ kandidaatrun) zijn gewijzigd |
| 11 | Standaardtestset groen | `npm test` | PASS | exit 0. Bevat beide karakteriseringsruns (30/0 en 30/0) en daarna parity (8/0) |
| 12 | Deterministisch | `npm run test:characterization` en parity, elk 3x | PASS | 3x exit 0 met 30/0/0/0 + 30/0/0/0; parity 3x exit 0 met 8/0 |
| 13 | Byte-impact | Eigen meting (zelfde vervanging als het harnas) | PASS | `index.html` byte-gelijk aan `git show f47bc76:index.html`, 41.450.022 B. Ref-engines 19.776 B, `candidateEngines()` 22.585 B, kandidaat-HTML 41.452.892 B: **+2.870** (grens 3.072). Bestandsgroottes kloppen exact met het rapport. De groei wordt per bestand verklaard. Gzip-delta zelf gemeten: +492 (rapport: +501, waarschijnlijk een ander gzip-niveau; niet gate-relevant) |
| 14 | Eén laadvolgorde, geen cycli | parity-test 8 gelezen; grep op de bestandspaden | PASS | De paden staan alleen in `src/compat/candidate.mjs`. De test laadt prefix 1..5 elk in een verse context, controleert `candidateEngines()` == join van de bestanden, en bewijst dat de omgekeerde volgorde faalt |

DoD (QUALITY.md, voor zover van toepassing bij G2): lint en `npm test` groen, geen regressie in de karakterisering. STATE/RUNLOG en de PR met preview-link zijn de afsluiting door de regie en vallen buiten deze toets.

## Toetsing van de gemelde afwijkingen
- **IIFE-body 4 spaties ingesprongen (8a).** Dit omzeilt de check niet. Een eigen scan op structuur (accoladediepte, los van inspringing) vindt geen `let`/`var` in de body van de module. Met 4 spaties vangt `^\s{0,4}` juist een `let` op moduleniveau en laat het lokale variabelen in functies (diepte ≥ 6) liggen. De grep blijft wel afhankelijk van de inspringing: zie het backlog-idee.
- **`toObject` in plaats van `Object.fromEntries` (7).** Een echt vals positief: `rome` ⊂ `fromEntries`. `toObject` (`o[k]=v` via reduce) gedraagt zich hier hetzelfde, want de sleutels zijn vaste literals (`point`, `write`, `correct`, …), dus geen `__proto__`-randgeval. De pariteit staat in test 7 (restore met `skills`). De grep is te grof (geen woordgrenzen).
- **Laadvolgorde begint met rewards.js.** Terecht, want `learning.js` leest `PIZZAS_PER_TRIP` uit `TopoCore.rewards` bij het laden. Test 8 bewijst dat de omgekeerde volgorde faalt.
- **Script 2 vervangen door commentaar.** Wijkt in de letter af van "script 1 en 2 door candidateEngines()", maar het gedrag is gelijkwaardig. De kandidaat definieert beide globals al in script 1, eerder dan bij de referentie. Er draait niets tussen script 1 en 2 dat een ontbrekende `TopoRoute` zou merken: crit. 2 is groen, en de asserts dekken 0x ref en 1x kandidaat.
- **`validBackup` → `restore(raw, chapters, 0)`.** Ik heb `restore` gelezen: `now` komt alleen voor in `completedAt`/`nextReviewAt` van `data.chapters`. Of `.active` null is, hangt alleen af van stage/unlocked en van de sessievelden. De uitkomst is dus klokonafhankelijk en het gedrag gelijk. Test 7 dekt dit (validBackup op 13 inputs, pariteit).
- **Eigen LCG-kopie in de paritytest.** Byte-gelijk aan `seeded()` in `support.mjs` (vergeleken). Dat is acceptabel, want importeren zou `index.html` en de builder laden. Er is wel een kleine kans dat de twee kopieën later uit elkaar lopen.
- **Hang zonder `--test-timeout` bij M2.** **Niet gereproduceerd.** Mijn M2 (precies de door de bouwer beschreven mutatie) faalt netjes in 29 s met exit 1, zonder timeout. Ook de tellingen van de bouwer (21/2/1 cancelled) wijken af van de mijne (27/3/0). Een hang is in elk geval geen vals groen: het proces eindigt niet met exit 0. Een timeout in `test:characterization` is dus geen voorwaarde voor PASS. Wel aan te raden als robuustheid, zie de backlog.

FAIL-redenen (concreet, reproduceerbaar):
- Geen.

Buiten scope opgemerkt (→ backlog-idee):
- De greps van crit. 7 en 8a zijn broos. Crit. 7 heeft woordgrenzen nodig (`\brome\b` …), anders weert de grep geldige API's zoals `fromEntries`. Crit. 8a hangt af van de inspringing. Vervang ze in BL-061b/stap 3 door een kleine AST- of dieptecheck in `tests/core/` (bijvoorbeeld de accoladediepte-scan die ik hier gebruikte).
- `test:characterization`: overweeg `--test-timeout` (bijv. 60000), zodat een kandidaatfout die een orakel laat wachten snel en leesbaar faalt. De README noemt 40000 en het rapport 60000; trek dat recht.
- Kleine onnauwkeurigheden in het rapport van de bouwer: de M2-tellingen en de hang zijn niet reproduceerbaar, en de gzip-cijfers wijken iets af (ander niveau). Geen invloed op de gates.
- Zoals de bouwer al meldde: `scripts/learning-engine.test.mjs`/`route-engine.test.mjs` draaien alleen op de referentie.

Les (als die er is):
- Een grep als acceptatiecriterium zonder woordgrenzen of structuurbegrip duwt de bouwer naar cosmetische aanpassingen (andere API, andere inspringing). Schrijf zulke "geen treffers"-checks met `\b…\b`, en voor "module-brede status" liever als check op structuur dan op inspringing.
