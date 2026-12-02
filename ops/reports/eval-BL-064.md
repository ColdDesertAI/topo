# Evaluatie BL-064: build per land (Italië-kandidaat-HTML als artefact)

Evaluator (Opus), 2-12. Branch `claude/project-thread-qlqcfm`, HEAD `e8c9c65`, `$START` `0455069`, basis `eb98ea3`. Node 22.23.5, Chromium via `/opt/node-tools/node_modules/playwright`. Alles hieronder zelf gedraaid; het builderrapport is niet als bewijs gebruikt. Mutaties zijn gedaan in een kopie in de scratchpad (`git archive HEAD`, daarna verwijderd). De werkboom is schoon (`git status --porcelain` leeg).

VERDICT: PASS

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Referentie ongewijzigd groen | `npm run test:characterization` 3x (eerste run = referentie, timeout 60000) | PASS | 3x exit 0; 30 pass, 0 fail, 0 skip |
| 2 | Kandidaat groen na verplaatsing | idem, tweede run (`TOPO_ENGINE=candidate`) | PASS | 3x 30/30, 0 skip |
| 3 | Artefactmodus op release-HTML | `npm run build:v3` (vers, na `rm`), daarna de artefactrun op `output/html/TOPO-V3-Italie.html` | PASS, met kanttekening (zie hieronder) | exit 0; 30 pass, 0 fail, 0 skip; 70 s. Ook in `test:artifact` 30/30 |
| 4 | Land-HTML functioneel gelijk | `build:land` (vers), artefactrun op `output/lands/it/index.html` | PASS, met dezelfde kanttekening | exit 0; 30/30, 0 skip; 74 s |
| 5 | Build manifestgedreven en streng | (a) `node src/build/land.mjs src/lands/it/manifest.json`; (b) `node --test tests/core/land.test.mjs tests/core/manifest.test.mjs` | PASS | (a) exit 0, print pad, bytes 30564086, gzip-9 22482674, sha256 `afc2cd63…612c`; (b) 17/17. R11 heeft 9 negatieve gevallen; de 4 gevallen uit scope 6 zijn aanwezig (plus een demo-code-geval) |
| 6 | Alleen getransformeerde stukken verschillen | `node --test tests/artifact/land-build.test.mjs`, plus een eigen script | PASS | 4/4. Zelf nagerekend: `applyCandidate(release) === land` (identiek). Data-URI's met een bredere regex (`data:<mime>[;params];base64,`): 147 = 147, multiset van sha256 gelijk, payloadbytes 29.445.584 in beide (het rapport noemt 29.448.961: dat is inclusief het prefix van 23 tekens x 147, dus consistent). Externe verwijzingen 0 = 0. `TopoCore` 25x in land, 0x in release |
| 7 | Echte browser | `node tests/artifact/browser-smoke.mjs <release> <land>` plus een eigen Playwright-script | PASS (alleen Chromium) | exit 0; per formaat 0 errors, `TopoCore` object/undefined, screenshots byte-gelijk (1047642 en 978678 bytes). Eigen run: startscherm byte-gelijk in beide formaten. Na een klik op "Ontdekken" verschillen ze zonder seed (Milaan of Genua), maar release tegen release verschilt ook (Napels, Genua): dat komt door `Math.random`. Met een vaste `Math.random`-seed (7, 12345, 999) zijn ze 3x byte-gelijk. WebKit: `webkitAvailable()` geeft false (geen `WebKitWebDriver`, geen MiniBrowser); de WebKit van Playwright is ook niet geïnstalleerd. Het contract staat dat toe ("als beschikbaar") en het rapport meldt het |
| 8 | Deterministisch, release blijft gelijk | `build:v3` en dan 2x `build:land` met `sha256sum` | PASS | release `28669e7a…b6a6` vóór en na beide runs; land 2x `afc2cd63…612c` |
| 9 | Levering onaangeroerd | (a) tot en met (d) uit het contract | PASS | (a) exit 0 (ook `dist`); (b) `assemble-index --check` 0, `lint` 0; (c) `npm run build && SITE_ITALIE=v3 npm run build:site` 0, `find dist -path 'dist/lands*'` geeft niets, `grep -rl TopoCore dist` geeft niets; (d) `check-ignore` 0, `git status --porcelain output/` leeg. `git diff --name-only eb98ea3..HEAD -- output` is leeg. Orakels en `baseline.json` zijn gelijk aan eb98ea3 (exit 0) |
| 10 | Build en kern kennen geen land | grep uit het contract | PASS | exit 1, geen treffers. Zelftest: `Rome` geeft een treffer, `Object.fromEntries(x)` niet |
| 11 | Alleen toegestane bestanden | `git diff --name-only 0455069..HEAD`; `git diff --quiet eb98ea3 -- package-lock.json`; diff van `package.json` | PASS | 14 paden, alle op de lijst; lockfile exit 0; `package.json`: alleen `release:check`, `build:land` en `test:artifact` binnen `scripts` |
| 12 | Standaardtestset groen | `npm test` | PASS | exit 0, 9 min 46 s |
| 13 | Deterministisch | karakterisering 3x, `tests/core/*` 3x, `test:artifact` 1x | PASS | karakterisering 3x (30/30 + 30/30); core 3x 32/32; `test:artifact` exit 0 (2 min 15 s): 30/30, 30/30, 4/4 |
| 14 | Byte-impact gemeten | eigen meting (bytes, `gzip -9`, data-URI's) tegen de tabel in `ops/reports/BL-064.md` | PASS | index 41.450.022 / 30.929.231 / 62 URI's; release 30.559.350 / 22.481.499 / 147; land 30.564.086 / 22.482.674 / 147. Delta land − release = +4.736 = delta `applyCandidate(index)` − index (+4.736), dus ≤ 5.120. Data-URI-telling en -bytes zijn gelijk. De duur staat erin. De §2-referentiegetallen zijn verouderd; dat staat correct in het rapport |
| 15 | Nulmetingen | M2, M3, M4 en M5 zelf herhaald, plus twee eigen mutaties | PASS, met een afwijking in het contract (zie hieronder) | M2 (kopie: `islands` `['area-b','area-a']`, `build:land`): crit. 4 exit 1, rood op 8 en 25; crit. 3 exit 1, alleen 8 rood (29 pass). M3 (eerste hexteken van de ITEMS-hash, bestand vooraf verwijderd): exit 1 `R3: sha256 klopt niet voor src/v2/data/items.js`, geen bestand. M4: exit 1, 5/5 bestanden rood met `TOPO_ARTIFACT unreadable … ENOENT`; zonder `TOPO_ARTIFACT` exit 1 `requires TOPO_ARTIFACT`. M5 (probe vóór `</body>` in een kopie): smoke exit 1, `pageerror: probe` in beide formaten. M1 niet herhaald; mijn E2 dekt hetzelfde pad (zie onder) |

**Eigen mutaties (aantoonbaar gedragsveranderend):**
- **E1:** een land-kopie met `<style>html{filter:brightness(1.01)}</style>`. Smoke exit 1: "screenshots verschillen" in beide formaten (1047642 tegen 1027868 bytes). Een puur visueel verschil wordt dus gevangen.
- **E2:** `ALL_PATCHES = []` in de kopie van `candidate.mjs`. De land-sha verandert in `e5e63f03…`. `land-build.test` blijft 4/4 groen en de smoke blijft groen. Alleen `tests/core/land.test.mjs` "patch-telling != 1" wordt rood (31/32). Het vangnet werkt via `npm test`, maar de round trip kan het per constructie niet zien (die gebruikt dezelfde lijst). Zie "Buiten scope".

## Kanttekening bij crit. 3, 4 en 15 (scepsispunt 1)

De verklaring van de bouwer klopt, en ik heb haar zelf bevestigd. `support.mjs` r. 42: `candidateHtml = ENGINE==='reference' ? imageless : applyCandidate(imageless)`, en `boot({v3:false})` gebruikt `candidateHtml`. Dat staat letterlijk in scope 5-ii. In M2 is test 8 (`data-grading`, `v3:false`) daarom in **beide** artefactruns rood. Test 25 (`storage-contract`, `v3:true`) is alleen rood op de land-HTML en groen op de release. Binnen de `v3:true`-scenario's is de controle dus wel zuiver: de release-run toetst daar echt de release, en het rood in crit. 4 komt daar echt uit het artefact.

De omvang is groter dan het rapport en de README zeggen ("zes scenario's"). Dat zijn 6 **aanroepen** van `boot`. In tests geteld:
- 10 van de 30 tests draaien volledig op de kandidaat-index en niet op `TOPO_ARTIFACT`: `route-rewards` 6 (één `before`-boot), `data-grading` 3 en `storage-contract` 1 ("fixed clock");
- 1 test is gemengd (`exam-storage` "backup V3 → old V2 → V3");
- 19 tests draaien volledig op het artefact.

"30/30 op de release-HTML" en "30/30 op de land-HTML" betekenen dus 19+1 artefacttests plus 10 kandidaattests die identiek zijn aan crit. 2.

Hoe ernstig is dat voor de bewijskracht? Matig, en ondervangen. Die 10 tests raken de V2-engines en de catalogus, en die zijn in de land-HTML byte voor byte dezelfde transformatie als in de kandidaat-index. Dat blijkt uit `applyCandidate(release) === land`, uit de round trip en uit delta land − release = delta kandidaat-index − index = 4.736. De `v3:true`-tests laden in het artefact bovendien dezelfde V2-kern. Wat níet bewezen is: dat route- en beloningslogica zich via de **inline** uitvoering in het artefact precies zo gedraagt als in de geïsoleerde `v3:false`-boot. Het doel uit het contract ("dezelfde 30 orakels groen op die gebouwde HTML") klopt letterlijk dus maar voor 20 van de 30.

De verwachting "M2: crit. 3 exit 0" valt niet te halen onder scope 5-ii, want M2 muteert de bron die `v3:false` leest. Dat is een fout in het contract, geen bouwfout. De bouwer heeft terecht geen orakel of modus aangepast en het transparant gemeld. Ik beoordeel crit. 15 daarom op de bedoeling (de vangnetten vangen het; de `v3:true`-controle is zuiver) en niet op die ene onmogelijke verwachting. De regie moet dit als erratum bij het contract vastleggen.

## Overige scepsispunten
- **2 (round trip, 147 URI's):** zelf nagerekend, zie crit. 6.
- **3 (screenshots):** zelf gedraaid in beide formaten, plus een tweede scherm met een vaste seed. Zie crit. 7.
- **4 (WebKit):** toegestaan volgens het contract en zelf bevestigd. Dit dekt níet de iPad/Safari-eis van G3.
- **5 (`readText`):** binnen scope. De extra optionele parameter staat niet letterlijk in de signatuur `applyCandidate(source, {manifest})`, maar de defaults zijn schijf en `CANDIDATE_FILES = candidateFiles()`. Alle andere gebruikers (`parity`, `structure`, `catalog-parity`, harnas) zijn ongewijzigd. Er is één laadvolgorde (`candidateFiles`). `applyCandidate` doet de `join('\n')` zelf in plaats van `candidateEngines` aan te roepen, maar de round trip eist dat `candidateEngines(candidateFiles())` precies 1x in de land-HTML staat, dus een afwijking zou rood worden.
- **6 (productie):** zie crit. 9. Byte-gelijk aan eb98ea3; `output/lands/` staat in gitignore en is nooit gecommit.

## Gedraaid
`build:v3`, 2x `land.mjs`, artefactrun op release en op land, `land-build.test`, `land.test` + `manifest.test`, browser-smoke, eigen Playwright-screenshots (2 formaten, 2 schermen, 3 seeds), `assemble-index --check`, `lint`, `build` + `build:site`, git-diffs, grep crit. 10, 3x `test:characterization`, 3x `tests/core/*`, 1x `test:artifact`, 1x `npm test`. Mutaties M2, M3, M4, M5, E1 en E2.

FAIL-redenen (concreet, reproduceerbaar): geen.

Buiten scope opgemerkt (→ backlog-idee):
- idee: laat de artefactmodus ook `v3:false` op het artefact draaien (V3 uitgeschakeld) of meld per run hoeveel tests het artefact echt raakten, zodat "30 orakels op de gebouwde HTML" letterlijk waar wordt (nu 20/30).
- idee: README en rapport noemen "zes scenario's met `v3:false`"; dat zijn 10 tests volledig plus 1 gemengd. Tekst rechtzetten.
- idee: een onafhankelijk vangnet dat `ALL_PATCHES` niet leeg of korter is dan de verwachte set (bijv. een vaste telling of `CATALOG_PATCHES ⊆ ALL_PATCHES` in `land-build.test`). Nu vangt alleen `land.test` het (E2), en dat per toeval.
- idee: het harnas kan in artefactmodus assert-en dat het artefact echt geladen is (bijv. `typeof TopoCore` hoort bij land en niet bij release, of een sha-log). Nu kan een stille terugval in `support.mjs` alleen via M2-achtige gedragsverschillen opvallen.
- De niet-deterministische eerste vraag (Math.random) maakt een screenshotvergelijking voorbij het startscherm alleen mogelijk met een seed. Eventueel de smoke uitbreiden met een tweede scherm met seed.
- DoD "PR met preview-link" is hier niet van toepassing (een preview vraagt G4). WebKit/iPad blijft open voor G3.

Les: een verwachting in een mutatietabel moet kloppen met de scope van hetzelfde contract. Een mutatie op een gedeelde bron (`src/lands/it/catalog.js`) raakt elke modus die die bron leest, ook de "controle". Kies als controle een mutatie die alleen het artefact raakt, of benoem welke tests de controle zijn (hier: de `v3:true`-subset).
