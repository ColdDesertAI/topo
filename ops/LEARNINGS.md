# LEARNINGS — het zelflerende deel

Dit is waar het systeem slimmer wordt. Elke FAIL, elke correctie van Dennis en elke onnodig dure run levert één regel op.

## Regels
1. **Vastleggen:** na elke run met FAIL, correctie of verspilling volgt één les in het formaat hieronder. Geen les betekent niets toevoegen.
2. **Promoveren:** komt dezelfde les **2×** voor, dan wordt hij een regel op de plek waar hij effect heeft:
   - gedrag van agents → `CLAUDE.md` / `AGENTS.md`
   - kwaliteitseis → `ops/QUALITY.md` of een test
   - procedure → het betreffende playbook
   - toetsbare eis → **bij voorkeur een test of lint-check**. Een test vergeet niets, een tekstregel wel.
   Markeer de les dan als `→ gepromoveerd naar <bestand/test>`.
3. **Snoeien:** de maandelijkse retro verwijdert regels uit `CLAUDE.md` die niets meer doen (het model maakt die fout niet meer, of de test vangt het al). Elke regel in `CLAUDE.md` kost credits in elke sessie.
4. **Correcties van Dennis** wegen zwaarder: die worden direct gepromoveerd, niet pas na de tweede keer.

## Formaat
`YYYY-MM-DD | bron (FAIL/correctie/verspilling) | wat ging mis | waarom | les | status`

---
2026-11-13 | analyse | Een week werk zonder versie die af is | 6 parallelle werkstromen, main staat sinds 28-09 stil, overdrachten via chats | Eén actieve mijlpaal, max. 5 open branches, integreren naar main is onderdeel van "klaar" | → gepromoveerd naar `GIT_RELEASE.md` §1
2026-11-13 | analyse | Credits snel op | Parallelle Opus-agents plus Codex op dezelfde scope, lange docs elke sessie herlezen | Modelrouting en één bouwer per scope, CLAUDE.md kort | → gepromoveerd naar `HARNESS.md` §4
2026-11-14 | FAIL | Evaluator-criterium vereiste shell/git cherry, maar de nachtrun-sandbox weigerde scripts en losse git-aanroepen | contract ging uit van shelltoegang die niet gecontroleerd was | Check bij contract schrijven dat bouwer en evaluator de benodigde read-only git-commando's mogen draaien; gebruik %(ahead-behind:) in for-each-ref als enkelvoudig commando; vergelijk tegen origin/main, niet lokale main | open
2026-11-14 | FAIL (nacht 1) | Nachtrun stopte na 1 taak, cherry-check onmogelijk | allowlist per Bash-commando te smal (pipes/samengestelde git geweigerd) en lokale main verouderd | Worktree met bypassPermissions + harde deny-lijst; lokale main fetchen; vergelijken met origin/main | → gepromoveerd naar `ops/scripts/nightly.sh`
2026-11-14 | FAIL (BL-005 run 1) | Plan schreef `merge -X theirs` voor om een langlopende branch na een squash te synchroniseren; dat overschrijft stil nieuwer werk | na een squash schuift de merge-base niet op, en de regel was alleen getoetst op de huidige tip | Langlopende branch (`art/master`) komt als merge-commit op `main`; toets elke sync-regel met het scenario "nieuwere commit op de bronbranch" | open, vastleggen in `GIT_RELEASE.md` via BL-005d
2026-11-14 | correctie (BL-005 run 2) | Rapport claimde "alle verwijzingen beoordeeld" na een grep op het absolute pad; ±240 relatieve links gemist | grep op `docs/qa` vindt `../qa/` niet | Toets een uitsluiting op gebroken links in de hele boom, inclusief relatieve links | open
2026-11-14 | verspilling (BL-005) | Build op de volle boom liep vast op ENOSPC, bouwer moest uitwijken naar sparse-checkout en plumbing | schijf van de Mac mini had 4 GB vrij bij een boom van 1,3 GB per checkout | Contract noemt de benodigde vrije schijfruimte; check `df` vóór de start van een taak met extra worktrees | → gepromoveerd naar `SPRINT_CONTRACT.md` §Risico + BL-051 (week 48)
2026-11-14 | FAIL (BL-013, evaluator) | Landnamen afgesneden op iPad, labels onder 13 px en onder AA-contrast | contract toetste alleen scrollbreedte en knopcontrast; mijn eigen browsercheck keek niet naar afgekapte tekst | UI-contracten eisen meetbaar: geen afgesneden/overlappende tekst per formaat, contrast en lettergrootte van alle tekst | → gepromoveerd naar `ops/templates/SPRINT_CONTRACT.md`
2026-11-14 | evaluator (BL-013, ronde 2) | Na herstel bleef één tekst onder AA (4,49:1) in een kleur die niemand had genoemd | contrast werd getoetst op een lijst bekende kleuren | Contrastcheck over álle zichtbare tekst, met de achtergrond uit de pagina berekend | open (2e keer contrast: bij de volgende UI-taak als test in `verify-site` of een browsercheck opnemen)
2026-11-14 | FAIL (BL-005 integratie) | build-site herkende de V2.0.2-app niet (titel anders dan in september) | controle op een letterlijke titel | Controleer op een stabiel kenmerk (<title> bevat 'Italië' en het is niet het portal) | → gepromoveerd naar `scripts/build-site.mjs` en `verify-site.mjs`
2026-11-15 | FAIL (BL-001b, evaluator 1) | Branch op `merge` gezet terwijl hij volledig in een andere merge-kandidaat zat | alleen Cherry/Tree tegen main en doelbranch gemeten, niet de kandidaten onderling | Bij merge-kandidaten ook `merge-base --is-ancestor` tussen de kandidaten draaien | open
2026-11-15 | FAIL (BL-001b, evaluator 2) | Fix paste een telling op één plek aan, de oude waarde bleef in STATE optie (a) en RUNLOG staan | geen grep op het oude getal na de fix | Na elke gewijzigde telling `grep -rn '<oud getal>'` over STATE, RUNLOG en het rapport; een inventaris die zijn eigen branch meet, markeert die rij als momentopname | open
- 2026-11-15 · Na een squash-merge naar `main` hebben langlopende branches nog een oude merge-base: verplaatsen of verwijderen in `main` wordt bij een latere merge stil teruggedraaid. Toets opruimtaken met `git merge-tree` tegen elke keep-branch, niet alleen met `git log`.
- 2026-11-15 · Het nachtscript mag nooit `git commit` zonder pad doen: gestaged werk van een afgebroken agent glipt dan mee. → gepromoveerd naar `SPRINT_CONTRACT.md` §Scope (week 48)
- 2026-11-15 · Een check die alleen `body *` scant mist `body::before`/`html`, en precies daar zitten app-brede mistlagen. Scan pseudo-elementen en meet ook een toestand ná een interactie; laat een nieuwe check eerst falen op de oude build. → gepromoveerd naar `SPRINT_CONTRACT.md` §Verificatie (week 48)
- 2026-11-15 · Een geschaald "ongebruikt" asset in het dieet is een geheugenafspraak: wie het in gebruik neemt, past het dieet aan (niet stil een placeholder laten staan).
- 2026-11-15 · Per blok sturen op losse metingen (kaart-%, scène-%, rijen) leverde een build zonder samenhang op. Bij een visuele richting eerst één compositie laten goedkeuren (statisch, met de renders ernaast) en pas daarna meten en bouwen; designverkenning hoort in de Claude-app, niet in een build-loop.
- 2026-11-16 · "Pixel-identiek" bij een refactor: vergelijk tegen een referentiebuild = basis + de tussentijdse functionele commits, en neem breakpoint-grenzen (1024/1279/1280), de les en gescrolde toestanden op. Een set zonder die toestanden miste drie regressies van weggehaalde `!important`.
- 2026-11-19 (BL-029): een QA die tekst verbergt en de achtergrond meet, ziet geen laag ÓVER de tekst; meet ook de getekende pixels (zichtbaar vs verborgen). En test korte schermen (1366×768, 1280×800): daar scrollde de pagina en schoof een vaste balk over het lesresultaat. Een fix die één fout oplost (marker onder knop) mag de kern (kaart eerst) niet halveren: meet het kaartaandeel mee.

## 2026-11-19 · BL-035 livefixes
- Een klacht "werkt niet live" eerst meten in beide engines (computed style, live URL) voordat je herbouwt: hier pasten de maskers overal toe; het beeld van Dennis past bij de toegankelijkheidsterugval (`prefers-reduced-transparency`/`prefers-contrast`). Vraag naar OS-instellingen.
- Doorzichtige tikvlakken (V2 `microHit`) liggen boven decoratielagen: `:hover` komt daar nooit aan. Hover dan uit de positie van de aanwijzer halen; de lagen niet omdraaien (tikken moet bij de plek blijven).
- WebKit in de cloud: Playwright-WebKit downloaden wordt geblokkeerd; `apt install webkit2gtk-driver xvfb` + WebDriver (`scripts/qa-webkit.mjs`) werkt.

## 2026-11-20 · BL-036 / laadtijd
- `build:site` had `;` na de V3-release-build: faalde die build (bv. "Release build contains demo code"), dan ging de site door met het oude `output/html/TOPO-V3-Italie.html` en meldde "Site-check: OK". Nu bouwt `build-site.mjs` de release zelf en faalt hard. Een stap die een artefact maakt, moet de keten stoppen.
- Een gate-commando dat `grep` op testuitvoer doet, stopt niet op een rode test (de pijp slaagt). Altijd de exitcode van de test zelf gebruiken vóór commit/push (gebeurd: 1 test rood gepusht, alleen testcode, direct hersteld). → `SPRINT_CONTRACT.md` §Verificatie (week 48)
- Lazy images helpen niet voor V2-markup die tijdens het parsen even zichtbaar is: verberg tijdens het opstarten precies wat V3 daarna toch verbergt (`html.v3Boot …{display:none}`).
- Jsdom-testbestanden parallel draaien slaat het geheugen dicht; één bestand tegelijk (`--test-concurrency=1`).

## 2026-11-20 · BL-039
- Vercel `git.deploymentEnabled` gebruikt minimatch: `"*"` matcht geen `/`, dus `claude/…` deployde gewoon. Gebruik `"*/**": false` naast `"*": false`. En controleer een "geen deployment" pas na minuten én via de GitHub-commitstatus, niet direct in de Vercel-lijst (te vroeg gekeken = vals PASS).
- "Warm" bepalen via een tijdslimiet faalt op trage CPU's; vraag de HTTP-cache direct (`fetch(u,{cache:'only-if-cached',mode:'same-origin'})`).

## 2026-11-21 · BL-042
- Een Esc-handler op `document` voor een onderdeel in de pagina moet eerst `e.defaultPrevented` en open lagen (dialog[open], popovers, overlays) checken; anders steelt hij Esc van wat erboven ligt. QA test Esc ook mét een laag erboven.
- Een legenda op één regel (`white-space:nowrap`) kan een hele kolom verbreden; meet de kolombreedte vóór en na.
2026-11-22 | verspilling | Builder en evaluator verloren tijd aan `npm run build:site` exit 1 en aan Playwright vinden | build:site gebruikt standaard V2 en de favicon-check eist V3; Playwright staat niet in de repo (NODE_PATH naar ander project) | Noem in elk contract het exacte buildcommando `npm run build && SITE_ITALIE=v3 npm run build:site` en hoe Playwright geladen wordt | → gepromoveerd naar `SPRINT_CONTRACT.md` §Verificatie (week 48)
2026-11-22 | FAIL | BL-031a optimaliseerde de kaartkopie, die 1–9 ms kostte; de lange frame was PrePaint (~400 ms) | contract ging uit van een vermoeden uit code-lezing, niet van een profiel; en de meting (`--fps`) zag het verbeterde pad (herhaalbezoek) niet eens | Voor een performance-contract eerst profileren (Performance-trace, per fase) en de meting laten dekken wat je verandert; anders geen contract | open
2026-11-22 | FAIL-gevaar (evaluator BL-030) | criterium 10 `award({trips:0}).pizza === false` was ook zonder beveiliging groen | invoer raakte het bewaakte pad niet | Een criterium dat een beveiliging toetst gebruikt een invoer die zonder de beveiliging een ander resultaat geeft (of een mutatietoets) | → gepromoveerd naar `SPRINT_CONTRACT.md` §Verificatie (week 48)
2026-11-22 | FAIL (BL-024a crit. 1) | bouwcommit bevatte contract + BACKLOG | hoofdsessie gaf de builder opdracht 'contract en BACKLOG meecommitten', tegen het contract in | Hoofdsessie commit contract + BACKLOG zelf vóór het delegeren; builder commit alleen de paden uit het contract | → gepromoveerd naar `SPRINT_CONTRACT.md` §Scope (week 48)
2026-11-23 | FAIL-gevaar (evaluator BL-024b) | mutatiedoel `#v3ListTitle` is op 810×1080 alleen voor schermlezers (1×1 px), dus de mutatietoets bewees op iPad-portret niets | doel gekozen zonder te checken of het op elke maat zichtbaar is | Kies een mutatiedoel dat op elke getoetste maat zichtbaar is, of één per maat | → gepromoveerd naar `SPRINT_CONTRACT.md` §Verificatie (week 48)
2026-11-23 | FAIL-gevaar (evaluator BL-024c) | baseline mat een oklch()-kleur stil als p5≈4,6 'OK' | parser las getallen uit elke kleurstring zonder het formaat te checken | Een mutatietoets op de baseline-kopie bootst mutatie én opruiming na en leest de computed waarde terug; parsers van browserwaarden weigeren onbekende formaten luid | → gepromoveerd naar `SPRINT_CONTRACT.md` §Verificatie (week 48, deel mutatietoets)
2026-11-23 | permissies | evaluator kon zijn rapport niet schrijven (Bash-heredoc geweigerd, geen Write-tool) en /tmp niet opruimen | evaluator heeft alleen Read/Grep/Glob/Bash en schrijven via Bash staat niet in de allowlist | Hoofdsessie slaat het rapport op uit de evaluator-uitvoer; of geef de evaluator schrijfrecht op ops/reports/eval-*.md | open
- 27-11 BL-046: schrijf de meettest eerst en laat hem op de oude code FAIL geven; de evaluator draait hem zelf op de basis-commit (worktree). Zo bewijst de test iets.
27-11 UK-01: een land dat naar dist/<map> bouwt moet op de skiplijst van build-site.mjs staan, anders belandt het bij een niet-schone build stil in /italie/. Toets byte-identiek ook met een tweede, niet-schone build.
27-11 UK-01b: een ruimere knip voor de achtergrond mag de doelen niet raken; vergelijk na regenereren altijd targets met main (check bewaakt nu labels binnen het kader).
27-11 UK-01b: wat als land X getekend is, moet ook als X tellen; en klem het kaartbeeld op de getekende achtergrond in plaats van de marge steeds te vergroten.
- 27-11 UK-01c: e2e haalde alle criteria terwijl staand (810×1080) de vraag onder de vouw viel; bij een andere kaartverhouding dan het sjabloon altijd checken dat `.prompt` zonder scrollen in beeld staat (nu in uk-ie-e2e).
- 29-11 BL-053: een hook die argumenten parst moet alle vormen van een optie testen (`--x v`, `--x=v`, `-X v`, `-Xv`) en de flow waarin hij echt draait (hoofdsessie op main met `--head`, builder in een sibling-worktree). Padchecks tegen de git-toplevel van het doelbestand, hoofdletterongevoelig op APFS.
- 01-12 BL-059: zet in de webbuild geen eigen achtergrond op `<html>` als de app een body-achtergrond heeft: die wordt dan alleen binnen de body getekend en stopt bij korte inhoud. `npm test` in een shallow clone faalt op 16 historische commits (git show); haal die eerst op.

- 2026-12-02 (BL-061a, kandidaat): een grep als acceptatiecriterium zonder woordgrenzen of zonder begrip van structuur dwingt de bouwer tot cosmetische omwegen (andere API, andere inspringing). Schrijf greps met woordgrenzen of toets op structuur.
- 2026-12-02 (BL-061b, kandidaat): laat de planner bij elke nulmeting nagaan of de mutatie het gedrag echt verandert; een mutatie op dode code (accentregel binnen `[^a-z0-9 ]`) is geen bewijs.
- 2026-12-02 (BL-064, kandidaat): de verwachting bij een mutatie moet passen bij de scope van hetzelfde contract; een mutatie op een bron die elke modus leest, raakt ook de controle-run.
- 2026-12-03 (BL-063a, kandidaat): een verkeerde sleutel- of schrijfvolgorde laat alle 30 orakels groen; bij opslagwerk is een pariteitstest met operatielog het enige vangnet en hoort hij verplicht in het contract.
- 2026-12-04 (BL-066, kandidaat): een `before()`-boot die meerdere tests deelt kan niet per test bewijzen dat die test draaide; als het log testnamen uit de bron haalt, hoort er een gate op `skipped 0` bij.
- 2026-12-06 (HQ L4 + L5, gepromoveerd 4-12 in het CoS-HQ): één nummerteller per soort (BL-nummer pas na check BACKLOG op main én open PR's; geen eigen DECIDE-teller in de repo) en STATE in dezelfde PR als de taak | → gepromoveerd naar `CLAUDE.md` Altijd 2 en 5 + `SPRINT_CONTRACT.md` criterium OPS
- 2026-12-07 (M1-voorcheck, kandidaat): `nino-art.test` leest commit `8a704cb`, die alleen nog in archieftags zit; een verse clone zonder `--tags` geeft `npm test` rood. Een test mag geen object nodig hebben dat buiten de branches valt: vastzetten in de repo of de fetch in de testinstructie.
- BL-072 (24-12): een bytebudget voor nieuwe kernmodules moet het bestaande, nu pas meegebundelde bestand (lands.js, 3,3 KB) meetellen; schat het vóór het contract met een proefbuild. En: de app schrijft bij opstart de voortgang opnieuw (sleutelvolgorde kan veranderen), dus vergelijk byte-gelijkheid met de opslag na de eerste boot.
- BL-083 r1: een meting die een mix eist (aanwijzen en schrijven) moet rood zijn als een van de vormen ontbreekt; tel de vormen en eis ze allebei, en laat de test een overgeslagen helft bewijzen met een mutatie.
