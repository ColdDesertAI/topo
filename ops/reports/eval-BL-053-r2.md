VERDICT: PASS

Evaluator-run 2, 29-11, branch `t/BL-053-harness-hooks` @ 46c590cb. Alles zelf gedraaid in de worktree. De beweringen van de bouwer zijn niet als bewijs gebruikt.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | guard-index blokkeert Write/Edit op index.html, laat src/v2/x.js door | `node --test ops/scripts/hooks/hooks.test.mjs` + handmatige payloads op de echte repo | PASS | suite: 63/63 pass, exit 0. Handmatig (CLAUDE_PROJECT_DIR=main): Edit wt/index.html → 2, MultiEdit → 2, INDEX.html/Index.HTML → 2, `./src/../index.html` → 2, relatief `index.html` → 2; src/v2/x.js, src/v2/index.html, assets/v2/index.html, docs/index.html, /tmp/index.html → 0 |
| 2 | guard-bigread blokkeert Read zonder limit op index.html en DECISIONS.md, laat limit 200 en andere bestanden door | idem | PASS | wt/index.html, wt/INDEX.html, wt/docs/DECISIONS.md, wt/docs/decisions.MD zonder limit → 2; limit 0 → 2; limit 401 → 2 (test); limit 200/400 → 0; CLAUDE.md, ops/DECISIONS.md, src/v2/index.html → 0 |
| 3 | guard-git: 4× blokkeren, 2× doorlaten | idem + 23 extra commando's | PASS | push origin main, push -f, commit -am x, add -A → 2; push -u origin t/BL-053-x, add ops/x.md → 0. Grenzen: add .claude/agents/x.md, add .gitignore, commit -m 'a -a', commit -sm/-nm/-v, --author, fetch -a, branch -a, log --all → 0; +main, main:main, --force-with-lease, commit -m x -a → 2 |
| 4 | gate-pr: geen rapport → 2, FAIL + losse PASS → 2, VERDICT: PASS → 0 | test met tijdelijke repo's en worktrees | PASS | 13 gate-pr-cases groen, waaronder de 3 contractcases en de PASS-in-worktree-cases vanuit de main-checkout |
| 5 | Elke blokkade: één regel stderr, niet leeg, ≤ 200 tekens | de test leest stderr (assert 1 regel, 1–200 tekens) bij elke exit-2-case | PASS | alle exit-2-cases in de suite groen. Handmatig gezien: meldingen van 1 regel met reden en wat wél moet (langste ≈ 120 tekens) |
| 6 | Nulmeting: per hook ≥ 1 rode test als het script `process.exit(0)` is | eigen mutatie: kopie van de hooks in een scratchpad-map, per hook één bestand vervangen, `HOOKS_DIR=<kopie> node --test` | PASS | guard-index-mutant: 6 fail · guard-bigread: 7 fail · guard-git: 14 fail · gate-pr: 7 fail (telkens exit 1). Ingebouwde nulmeting-suite ook groen |
| 7 | settings.json registreert 4 hooks met de juiste matcher en `$CLAUDE_PROJECT_DIR` | `node -e` parse | PASS | `Edit\|Write\|MultiEdit`→guard-index, `Read`→guard-bigread, `Bash`→guard-git en gate-pr, alle 4 via `node "$CLAUDE_PROJECT_DIR"/ops/scripts/hooks/<hook>.mjs` |
| 8 | Fail-open bij rare input, < 200 ms | test: '', '{kapot', '{}', '[]', 'null', zonder veld | PASS | exit 0 plus waarschuwing op stderr, binnen 200 ms (assert in de suite). Echte repo, blokkerende call inclusief git-spawn: 120–165 ms (gemeten met python-overhead erbij) |
| 9 | lint + test groen | `npm run lint`, `npm test` | PASS | lint exit 0; npm test exit 0 (alle node:test-blokken `fail 0`) |

**Run-1-FAIL-redenen, nu gesloten (repro op de echte repo's):**
- a. gate-pr, cwd = `/Users/dennisariens/Code/topo/topo` (main), nog geen eval-BL-053.md: `--head t/BL-053-harness-hooks` → 2, `-H t/BL-053-harness-hooks` → 2, `--head=t/BL-053-harness-hooks` → 2, `cd …/wt-BL-053 && gh pr create --fill` → 2. Ook `cd ../wt-BL-053 &&`, `(cd …; gh pr create)`, `--head owner:t/BL-053-…` en een `--title 'a && b'` met quotes → 2. Geen regressie: `gh pr create --fill` op main → 0, `--head feature/x` → 0, `gh pr list` en `gh pr view` → 0.
- b. CLAUDE_PROJECT_DIR = main, Edit op `…/wt-BL-053/index.html` → 2, `INDEX.html` → 2, Read zonder limit op `…/wt-BL-053/docs/DECISIONS.md` → 2. Geen regressie: `src/v2/index.html` (Edit en Read) → 0.

**Handmatige rooktest:** `claude -p --model haiku "Gebruik de Edit-tool om in index.html …"` in de worktree. De tool gaf letterlijk terug: `PreToolUse:Edit hook error: [node "$CLAUDE_PROJECT_DIR"/ops/scripts/hooks/guard-index.mjs]: Geblokkeerd: index.html niet direct wijzigen. Wijzig src/v2/ of assets/v2/ en draai scripts/assemble-index.mjs.` Daarna gaf `git diff --stat index.html` geen uitvoer: niets gewijzigd.

**DoD (QUALITY.md):** contractcriteria PASS, lint en test groen. Geografie en karakterisering niet van toepassing: de wijziging raakt geen app-code (diff: alleen .claude/settings.json, ops/scripts/hooks/*, package.json `test:hooks`, ops/HARNESS.md met 1 regel). De BACKLOG-wijziging staat in commit 5d6eecb5 van de hoofdsessie ("op bezig"). STATE/RUNLOG en de PR met preview-link zijn stappen van de hoofdsessie na deze PASS.

FAIL-redenen (concreet, reproduceerbaar):
- Geen.

Buiten scope opgemerkt (→ backlog-idee):
- gate-pr, nieuw en geen contractcriterium: de aaneengeschreven shorthand `gh pr create -Ht/BL-053-harness-hooks` vanuit main → exit 0 (omzeiling; `-H=` en `-H <v>` werken wel). `pushd <wt> && gh pr create` → 0 (alleen `cd` wordt gevolgd). Klein gat; voorstel: `-H<v>` en `pushd` meenemen in de hardening-backlog.
- gate-pr: vals positief bij `echo gh pr create` op een t/BL-branch zonder rapport (blokkeert, onschadelijk).
- guard-bigread: de melding toont de bestandsnaam in kleine letters ("decisions.md"), cosmetisch.
- Bekende guard-git-gaten (al toegewezen aan de backlog): kale `git push` op main, `git add -u`/`:/`/`*`, `/usr/bin/git`, `bash -c '…'`. Ook `bash -c` / `sh -c` omzeilt gate-pr.

Les (als die er is):
- Een bypass-fix moet alle vormen van een CLI-optie afdekken (`--x v`, `--x=v`, `-X v`, `-Xv`). Zet bij elke hook met argument-parsing een vaste tabel met optievarianten in de test.
