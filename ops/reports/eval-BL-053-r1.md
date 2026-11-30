VERDICT: FAIL

Evaluator: evaluator-subagent (Opus), 29-11-2026, branch `t/BL-053-harness-hooks` @ 1e121551. Alles zelf gedraaid; bouwerclaims niet als bewijs gebruikt.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | guard-index blokkeert Write/Edit op index.html, laat src/v2/x.js door | `node --test ops/scripts/hooks/hooks.test.mjs` + eigen payloads | PASS (alleen bij projectroot = worktree, zie FAIL-reden 2) | tests 47/47 groen, exit 0; eigen probe: `index.html`, `./index.html`, abs, `src/../index.html`, `//index.html`, MultiEdit → 2; `src/v2/index.html` → 0 |
| 2 | guard-bigread: 2,2,0,0 | idem + eigen probes | PASS (zelfde kanttekening) | limit 200/400 → 0, limit 0/401/ontbrekend/alleen offset → 2, relatief `docs/DECISIONS.md` → 2, README → 0 |
| 3 | guard-git: 4× exit 2, 2× exit 0 | idem, 20 cases + ~45 eigen probes | PASS | `git add .claude/x.md`, `.gitignore`, `./ops/x.md` → 0 (grens uit het Risico-blok in orde); `git commit -m "… git add . …"` → 0; `-sam`, `-m x -a`, `HEAD:main`, `+HEAD:main`, `:main`, `--delete main`, `-c k=v push origin main`, `VAR=1 git push origin main` → 2 |
| 4 | gate-pr: 2,2,0 | test met tijdelijke repo's + cwd | PASS op de 3 genoemde cases, maar de scope-eis wordt niet gehaald | zie FAIL-reden 1 |
| 5 | stderr één regel, niet leeg, ≤ 200 tekens | test controleert regelaantal en lengte | PASS | langste melding: guard-git add (≈95 tekens) |
| 6 | Nulmeting: elke hook × ≥ 1 rode test | eigen mutatie: kopie van de hooks in scratchpad, telkens 1 hook → `process.exit(0)`, `HOOKS_DIR=<kopie> node --test` | PASS | guard-index 3 rood, guard-bigread 4, guard-git 14, gate-pr 3; elke run exit 1. Worktree ongewijzigd |
| 7 | settings.json: 4 hooks, juiste matcher, `$CLAUDE_PROJECT_DIR` | `node -e` parse | PASS | `Edit\|Write\|MultiEdit`→guard-index, `Read`→guard-bigread, `Bash`→guard-git + gate-pr, alle `node "$CLAUDE_PROJECT_DIR"/ops/scripts/hooks/…` |
| 8 | Fail-open bij rare input, < 200 ms | eigen calls met `''`, `{kapot`, `{}`, `{"tool_input":{}}` | PASS | 16/16 exit 0 met stderr-waarschuwing, 103–110 ms per call (marge ≈ 90 ms; onder load krap) |
| 9 | lint en test groen | `npm run lint`, `npm test` | PASS | LINT=0, TEST=0 (0 fail, 1 skip opt-in rebuild) |
| — | Rooktest (handmatig) | `claude -p --model haiku` in de worktree, `CLAUDE_PROJECT_DIR`=worktree, Edit op index.html | PASS | Tool gaf terug: `PreToolUse:Edit hook error: [...guard-index.mjs]: Geblokkeerd: index.html niet direct wijzigen. Wijzig src/v2/ of assets/v2/ en draai scripts/assemble-index.mjs.`; `git status` schoon, `git diff index.html` leeg |

FAIL-redenen (concreet, reproduceerbaar):
1. **gate-pr is te omzeilen in precies de flow waarvoor hij bedoeld is.** Volgens de scope moet hij `gh pr create` "op een t/BL-*-branch" blokkeren. In `/taak` stap 4 maakt de hoofdsessie de PR. Die draait in de hoofdcheckout `/Users/dennisariens/Code/topo/topo` op `main`. De hook bepaalt de branch alleen via `git -C <payload.cwd> rev-parse` en negeert `--head/-H` en een voorafgaande `cd`. Repro (rapport eval-BL-053.md bestond toen niet):
   - `{"tool_input":{"command":"gh pr create --head t/BL-053-harness-hooks --fill"},"cwd":"/Users/dennisariens/Code/topo/topo"}` | `node ops/scripts/hooks/gate-pr.mjs` → **exit 0** (verwacht 2)
   - idem met `-H t/BL-053-harness-hooks` → exit 0
   - idem met `cd /Users/dennisariens/Code/topo/wt-BL-053 && gh pr create --fill` → exit 0
   - Met cwd = worktree geven dezelfde drie commando's wel exit 2.
   Fix: lees `--head/-H <br>`, en bij een `cd <dir>` in hetzelfde commando de branch van `<dir>`. Bepaal de rapportroot via die branch of worktree. Neem beide gevallen op als testcase.
2. **Padvergelijking in guard-index/guard-bigread is vast aan `CLAUDE_PROJECT_DIR`, niet aan de repo van het doelbestand.** Builders werken in sibling-worktrees (`/Users/dennisariens/Code/topo/wt-BL-*`). Draait de sessie, en dus de hook, met projectroot = hoofdcheckout, dan blijft `index.html` in de worktree onbeschermd. Repro: `CLAUDE_PROJECT_DIR=/Users/dennisariens/Code/topo/topo`, payload Edit `file_path=/Users/dennisariens/Code/topo/wt-BL-053/index.html` → **exit 0**. Of Claude Code `CLAUDE_PROJECT_DIR` bij een subagent in een worktree op de hoofdcheckout laat staan, heb ik niet kunnen vaststellen. Dat is twijfel, en twijfel betekent FAIL. Fix: blokkeer `index.html` als de map gelijk is aan `git rev-parse --show-toplevel` van de map van het bestand (of aan een willekeurige worktree van de repo). Hetzelfde voor `docs/DECISIONS.md`. Voeg een testcase toe: projectroot A, bestand in worktree B.

Buiten scope opgemerkt (→ backlog-idee):
- guard-git laat impliciete pushes naar main door: kale `git push` of `git push origin HEAD` op een `main`-checkout, `git push origin main~0`, `--mirror`. Overweeg ook de huidige branch te controleren.
- guard-git laat equivalenten van "alles stagen" door: `git add -u`, `git add :/`, `git add *`, `git add ..`. Ook `/usr/bin/git …` en `bash -c "git push origin main"` worden niet herkend.
- Case-insensitive APFS: `Edit INDEX.html` raakt hetzelfde bestand (zelfde inode 29958694), maar guard-index geeft exit 0. Vergelijk via realpath op bestaande bestanden of case-insensitief.
- `git push --force-with-lease` wordt ook geblokkeerd. Dat is strenger dan het contract vraagt; prima, maar documenteer het.
- De snelheidsmarge (≈105 ms tegen een grens van 200 ms) is krap op een belaste Mac mini. De test kan flaky worden.

Les (als die er is):
- Een gate-hook moet je toetsen vanuit de sessie die de actie echt uitvoert (hier de hoofdsessie op main), niet alleen vanuit de branch zelf. Testcases met "cwd = de branch" bewijzen niet dat de gate in de echte flow werkt.
