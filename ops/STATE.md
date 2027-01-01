# STATE — huidige stand

Bijgewerkt: 1 januari 2027, CoS (docs-only): stand op main na **#156 (BL-074, 26-12), #157 (M2-plan + BL-079, 26-12), #158 (BL-080 + BL-083, 27-12)**; M1 gesloten 17-12. Historie: `RUNLOG.md`. Max. 60 regels, overschrijven.

## Nu
**BL-073b gemerged (#155, 25-12); eerder gebouwd, heropend en afgebouwd:** regie schrapte H3 (`.mapTools>strong` blijft, kaarthoogte). 36 nieuwe patches, `ALL_PATCHES` 61, slot, artefact -2890 B (= B, verklaard). npm test 150/150, test:artifact (2x30 + 70), les.test 57/57 (3x), Chromium 44 paren byte-gelijk release/land en release/release, smoke groen, release-sha256 `28669e7a...` ongewijzigd, mutaties M1-M16 gevangen (M10 na aanscherpen R14; M11 equivalent, P2). WebKit niet getest. Zie `ops/reports/BL-073b.md`.
**BL-074 gemerged (#156, 25-12; eval r1 FAIL testblad → r2 PASS):** reparatie P+E onleesbaar met geldige `lands.it.exams` (1 regel, artefact -41 B), K1-K6 in jsdom, B1-B9 in Chromium op één herkomst, mutaties M1-M10 gevangen, iPad 9-blad `ops/reports/M1b-ipad9-test.md`. WebKit niet getest. Rapport `ops/reports/BL-074.md`.
**Daarna:** BL-075 (status idee, na de M1b-datum); M1b-deadline vr 8-01.
**M2 Frankrijk (gemerged 26–27-12):** BL-079 Frans landpakket (#157, eval r1 PASS; `ops/reports/BL-079.md`), BL-080 speelbaar Frankrijk (eval r1 FAIL → r2 PASS) en BL-083 P1's uit de design-review (eval r1 FAIL → r2 FAIL → r3 PASS, design 6,5) samen in #158 (`ops/reports/BL-080.md`, `BL-083.md`). `npm run build:land -- fr` geeft `output/lands/fr/index.html`. Beelden en Nino blijven Italiaans tot BL-081; BL-082 live. Deadline **vr 29-01**; 15-01 is alleen een streefdatum. Kritiek pad: de beelden.
**BL-073a gebouwd (24-12, builder Sonnet), eval r1 FAIL → r2 PASS** (`ops/reports/BL-073.md`, draft-PR): 12 schermpatches (ALL_PATCHES 25), lesstappen en ★ Goud starten via `startRouteLesson`, `#routeMapDock` weg uit kandidaat en artefact (−1652 B), release byte-gelijk, 17 lestests + 24 schermparen Chromium; enige verschil A1 (dode lesstap/Goud in de release). WebKit niet getest. Contract (`ops/contracts/BL-073.md`, dekt alleen BL-073a: lesstappen/★ Goud direct op `startRouteLesson`, verborgen `#routeMapDock` weg; 073b `#routeLessonBar` e.a. volgt, daarna BL-074). Bouwer builder (Sonnet).
**BL-072 gemerged 24-12 (PR #153, Dennis akkoord; Claude Code Sonnet i.p.v. Hermes, evaluator r1 FAIL → r2 PASS, P2-restgat → BL-074: P onleesbaar + E ongeldig + alleen lands.it.exams geldig overschrijft toetsen zonder kopie)** (`ops/contracts/BL-072.md`, rapport `ops/reports/BL-072.md`): kandidaat en land-artefact laden/schrijven via `lands.it` (`src/storage/lands-sync.js`: `reconcile` bij opstart, `mirror` na elke schrijfactie; oude sleutel wint, bewaarsleutel `topo-lands-v1-vorige`). `npm test`, characterization 2×30, `test:artifact` 2×30 + overstaptest O1–O7, smoke Chromium groen; mutaties M1–M11 gevangen; release-HTML byte-gelijk (`28669e7a…`). **Bekende afwijking:** artefact +10139 bytes (crit. 15c limiet 8192); WebKit niet getest. BL-074 (kopieën, browser-reload, iPad 9-blad) en BL-073 (Les/feedback op de motor, BL-075 de rest) volgen; aanname: kandidaatcode zonder ES2022-builtins, shell gebruikt `.at()` dus Safari 15.4+ blijft nodig.
**BL-071 klaar (Hermes 17-12), evaluator r1 PASS** (`ops/reports/eval-BL-071.md`): landloze `src/storage/lands.js`, opslagvorm `topo-lands-v1`, verliesvrije migratie naar `lands.it`; nog niet in app of artefact (deel 2 = BL-063b). Gemerged via PR #149 (bevat #150) na akkoord Dennis 17-12. P2 voor deel 2: `Object.hasOwn` vraagt Safari 15.4+, WebKit niet getest.
**BL-069 gebouwd** (branch `claude/project-thread-9wlyyi`, PR #148, bouwcommit `db5089a8`, door Hermes): 67 artworkslots, uploadmap `assets/art/<id>/slots/` + `art:sync`/`art:status`, slotcatalogus `docs/lands/ART_SLOTS.md`, voorbeeldbuilds `npm run build:land -- --art fr|uk-ie` (FR 34/67 eigen, UK-IE 0/67). Italië/release byte-gelijk. **Evaluator r1 PASS 12-12** (`ops/reports/eval-BL-069.md`). Gemerged 17-12 na akkoord Dennis.
**M1-bouw af** (6-12): alle M1-stappen staan op `main` (BL-061a/b, BL-064, BL-063a, BL-066 #146 `7aacd22`). Er is een gedeelde motor met Italië als eerste landpakket (`src/lands/it/manifest.json`, `npm run build:land` → `output/lands/it/index.html`). Op `main` nog **niet** de levering en nog **geen** uitwisselbaar artwork: de beelden zitten vast in `index.html` en `scripts/build-v3-preview.mjs` (→ BL-069 en M1b).
**M1-exitcheck (regie 17-12, `ops/contracts/BL-066.md`):** 1 tests ✓, 2 manifest ✓, 3 build per land + smoke ✓, 4 nul kernwijzigingen ✓, 5 levering byte-gelijk ✓ — voorcheck 7-12 op `3b86287` en door de evaluator herhaald op 12-12 (`ops/reports/eval-BL-069.md`, crit. 3/10/11); `main` sindsdien ongewijzigd. 6 iPad 9: **ja** (Dennis 14-12 "test gelukt", totaaloordeel; DECIDE 32 gesloten), `backup-check` **niet uitgevoerd** (geen AirDrop-bestand) → restrisico, zie `ops/reports/M1-ipad9-test.md`. 7 geen open P0/P1 in M1 ✓ (BL-043 is "activeren na M1"). **M1 gesloten 17-12** (akkoord Dennis, "ga je gang", incl. het ontbreken van de back-upcheck). Volgende mijlpaal: M1b (schermen op de motor, BL-063b, BL-070).
Stilstand 5–7-12: geen taak met contract klaar na BL-066; volgende bouwstap BL-069 heeft GO (7-12); contract deze week, bouw na de exit. Installer PR #145 (V3.0 als app 3.0.1) **geparkeerd** tot de motor de levering is (lijn Dennis 7-12: installer pas als de versie af is).

## Product
- Productie = `main` (Vercel deployt elke merge). V3 Italië; app laatst gewijzigd 27-11 (`c41f241`, BL-046). Docs/ops-commits bouwen niet meer (#125).
- Release v3.0.0 (tag → `718658f`), gepubliceerd 25-11.
- Hermes-hertest BL-004 (26-11, PR #122): **FAIL op één punt** — geen P0; kernroute, offline, opslag, a11y, portal PASS; 5 oude P0's opgelost en gesloten. Blokkade: #118 antwoordpaneel bedekt het zuiden op iPad → BL-046 live 27-11 (PR #124, `c41f241`). Echte iPad 9 nog niet getest → bij de speeltest BL-010.

## Repo en werkwijze
- `main` beschermd (ruleset "Protect main"): alleen via PR, 0 approvals, geen force-push. Branches na merge automatisch weg.
- Branches: `main`, `art/master`, `land/fr-geo`, `land/fr-inhoud` (FR-data bij M1 overzetten, daarna archieftag). `t/BL-046-ipad-paneel` gemerged 27-11.
- Opruiming klaar: 98 + 2 archieftags; op de Mac mini alleen `~/Code/topo/topo`. Uniek werk veiliggesteld in `~/Archief/topo-2026-11-26/`.
- Geen bouwende nachtrun. Alleen-lezen monitor dagelijks 01:00 (`~/.topo-night/monitor/latest.md`). Hermes-cron en Codex-automations leeg.
- Regie (claude.ai-project) heeft schrijfrecht; bouwen blijft bij Claude Code (Sonnet) per contract.
- Metrics (6-12): elke RUNLOG-regel noemt de evaluatorrondes; de CoS zet ze in `ColdDesertAI/cos` `claude/metrics/runs.jsonl` (first-pass wk 47–49: 29% → 57% → 82%). Regels L4 (nummers) en L5 (STATE in dezelfde PR) staan nu in `CLAUDE.md`.

## Volgende taken
0. UK-01c VK en Ierland in de Frankrijk-vorm: **live** op `/vk-ierland/` sinds 27-11 (PR #130). Overhoring di 1-12.
0b. FR-04 oefenkaart Frankrijk: **live** op `/frankrijk/` sinds 27-11 (PR #131, `7490075`), niet in het portal. Live-bestand byte-gelijk aan repo, `test:fr` OK op de live versie.
1. BL-007 karakterisering: klaar (PR #140 gemerged 2-12, eval PASS). 30/30 groen in `npm test`.
2. (klaar) M0 dicht en BL-010 compleet, zie Nu.
3. Verbeterpunten speeltest: BL-057 (na M1).
4. M1: bouw klaar (BL-061a #141, BL-061b #142, BL-064 #143, BL-063a #144, BL-066 #146). Voorcheck exiteisen 1–5 op `main` 7-12: eisen 1–5 groen (`npm test`, 2× 30 karakterisering, manifest 0 fouten, `test:artifact` 2× 30/30, smoke, `land.test`, levering byte-gelijk aan `c63580d`). Let op: `npm test` vraagt de archieftags (`git fetch --tags`), anders faalt `nino-art.test` op commit `8a704cb`. Land-artefact sha256 `6e6ad473…`. iPad 9-test wo 9-12 lokaal via de Mac mini (`ops/reports/M1-ipad9-test.md`); daarna formele evaluator-exitcheck en M1-exitreview vr 11-12.
6. **M1b gestart (17-12).** BL-063b gesplitst: **BL-071** (deel 1: `src/storage/lands.js`, migratie `topo-italie-v3` + `topo-v3-toetsen-v1` → `lands.it` onder `topo-lands-v1`, verliesvrij, idempotent, nog niet aangesloten op de app) — contract `ops/contracts/BL-071.md` **klaar voor Hermes** (lokaal, Mac mini; eindmarker `STATUS: DONE` tegen herstartlus). Streef eval-PASS di 22-12. Daarna BL-063b deel 2 (app/artefact op `lands.it`, kopieën, iPad; G4) en stap 4–5. Installer #145 pas op de nieuwe levering.

## Open beslissingen
- **iPad 9-test M1b (Dennis, G4-voorwerk; blad staat klaar in `ops/reports/M1b-ipad9-test.md`, BL-074 gemerged (#156)):** wanneer? **A (aanbevolen)** wo 6-01, na eval-PASS van BL-074, zodat do 7-01 overblijft voor een reparatie; **B** weekend 2/3-01, alleen als BL-074 dan PASS heeft; **C** na 8-01: M1b sluit dan zonder iPad-bewijs, als expliciet restrisico.
- **FR beelden en datum (Dennis):** wie maakt ze (TOPO-06)? **A (aanbevolen)** Faris start ma 28-12 met een kernset (11 scènes + 4 achtergronden): 15-01 live via directe link, rest en portal vóór 29-01; **B** alles eerst compleet, live rond 20-01, uiterlijk 29-01; **C** Dennis maakt ze zelf, zelfde volgorde als A.
- **FR directe link (Dennis; BL-083, de bouw wacht niet):** K1 kaartregel `QUALITY.md` (≥ 45%; bij Aanwijzen nu FR 39/38/30%, IT 23%): **A (aanbevolen)** lesschermen: kaart vult ≥ 90% van de vrije breedte of hoogte en geen plek bedekt, 45% blijft voor Reis, **B** 45% met FR als uitzondering, **C** lesindeling opnieuw ontwerpen, dan vervalt 15-01 · K2 neutrale stempels en scènes (G1): **A (aanbevolen)** bouwen, GO op screenshots vóór livegang, **B** eerst een schets · K3 15-01: **A (aanbevolen)** live via directe link met neutrale beelden en label Concept, **B** wachten op de kernset.
- **FR inhoud (Dennis; de bouw volgt A):** D1 plekken: **A** 44 van het schoolblad met 9 buurlanden, **B** 49 met de 5 extra steden, **C** 40 zonder landen · D2 zeeën: **A** heten "zee", **B** "water" · D3 Franse namen (Paris) als antwoord: **A** fout, **B** goed · D4 boekteksten: **A** lezen op de speelbare versie, **B** nu · D5 beloning: **A** pizza blijft, **B** croissant, beeld én tekst.

## Besluiten
- **Herplan TOPO (Dennis 17-12, optie A):** M1b kleiner (BL-063b + stap 4, vr 8-01; stap 5 Italië na M2), M2 Frankrijk volwaardig **vr 29-01**, artwork als apart spoor (Dennis ~15 beelden/week met regieprompts; FR ~8-01, VK ~22-01). Open vraag aan Dennis: welk nieuw land na de vakantie + schoolblad/toetsdatum.
- **DECIDE 22 (Dennis 3-12):** BL-063b (migratie opgeslagen voortgang naar `lands.it`) gaat naar M1b. M1 = motor, landpakket, build per land en opslaggrens; do 10-12 blijft buffer.
- **DECIDE 21 (Dennis 2-12, optie A):** M1-exit op vr 11-12 = de gedeelde motor: stappen 1–3, `src/lands/it/` met manifest en een build per land met dezelfde UI; Italië functioneel gelijk, iPad 9 groen. Stap 4/5 (schermen herbedraden, V2-DOM weg) wordt **M1b**, vóór de FR-bouw.

## Harness
- BL-053 hooks (`.claude/settings.json`, `ops/scripts/hooks/`): eval r3 PASS 30-11, gemerged na akkoord Dennis (DECIDE 18). Codex-P2-fixes 30-11. Hardening-gaten → BL-055; let op: in cloud-sessies laden de hooks niet vanzelf.

## Afspraken
- Docs-only PR's mag de regie zelf mergen; site-wijzigingen via evaluator-PASS en G4.
- Max. 5 taakbranches; `art/master` mag langlopend blijven.
- Geen verwijdering van uniek werk zonder gecontroleerde archiefkopie.
- Weekreview vrijdag (`ops/reviews/`), retro vr 4-12. Bouwende nachtrun pas na M1 (voorstel, beslissing 3).
- Portal: geen link naar `/frankrijk/` of `/vk-ierland/`; Frankrijk pas als volwaardig land na compleet artwork (besluit 28-11, FR-05).
- `ops/ROADMAP.md` is de roadmap; deadlines niet stilzwijgend verschuiven (M1: 11-12).
