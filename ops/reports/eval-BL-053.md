VERDICT: PASS

Evaluator-run 3, 30-11, checkout `bl053` (tracking `origin/t/BL-053-harness-hooks`) @ 02017ce, met de fixes uit f64e2dc. Alles zelf gedraaid in /home/user/topo (cloudomgeving). De beweringen van de bouwer zijn niet als bewijs gebruikt.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | guard-index blokkeert Write/Edit op index.html, laat src/v2/x.js door | `node --test ops/scripts/hooks/hooks.test.mjs` + handmatige payload | PASS | suite 69/69 pass, exit 0. Handmatig: Edit `/home/user/topo/index.html` (cwd in payload) → exit 2, één regel stderr |
| 2 | guard-bigread: index.html en DECISIONS.md zonder limit → 2, limit 200 en andere bestanden → 0 | idem | PASS | suite groen. Handmatig: DECISIONS.md zonder limit → 2, met limit 200 → 0 |
| 3 | guard-git: 4× blokkeren, 2× doorlaten | idem + 30 eigen commando's tegen het script | PASS | push origin main, push -f, commit -am x, add -A → 2; push -u origin t/BL-053-x, add ops/x.md → 0. Regressieronde nieuwe parsing: `commit -a -m x`, `-am x`, `-qa`, `-m x -a`, `-qam x`, `-va`, `-sam x`, `-S -a -m x`, `-C HEAD -a`, `--all -m x`, `-m "x" --all`, `git -c user.name=a commit -am x` → 2. `commit --amend -m a`, `-mupdate`, `-ma`, `-m a`, `-F a.txt`, `-c abc`, `--fixup=a`, `--author "a b" -m x`, `-m x -- a.txt`, `-tA`, `add .claude/agents/x.md` → 0 |
| 4 | gate-pr: geen rapport → 2, FAIL + losse PASS → 2, VERDICT: PASS → 0 | suite (tijdelijke repo's/worktrees, cwd in payload) | PASS | 15 gate-pr-cases groen, incl. de 3 contractcases en de 2 nieuwe (FAIL in worktree wint van oude PASS in main, via `--head` en via `cd`). Echte repo: `gh pr create --head t/BL-053-harness-hooks` zonder eval-BL-053.md → 2 |
| 5 | Elke blokkade: één regel stderr, niet leeg, ≤ 200 tekens | de suite assert dit bij elke exit-2-case | PASS | suite groen; handmatig gezien meldingen van 1 regel, langste ≈ 120 tekens |
| 6 | Nulmeting: per hook ≥ 1 rode test bij `process.exit(0)` | eigen mutanten in scratchpad, `HOOKS_DIR=<kopie> node --test` | PASS | guard-index 6 fail · guard-bigread 7 · guard-git 15 · gate-pr 9 (telkens exit 1) |
| 6b | Nulmeting van de twee fixes | hooks van f64e2dc~1 (`git show`) in scratchpad, `HOOKS_DIR=<map> node --test` | PASS | exit 1, 3 rood: `commit -mupdate (a in bericht)`, `--head: FAIL in worktree wint van oude PASS in main`, `cd worktree met FAIL, oude PASS in main`. Op f64e2dc groen. (`-qmfix-a` en `-Fpad/a.txt` waren op de oude code al groen, die bewijzen dus alleen grenzen, geen fix) |
| 7 | settings.json: 4 hooks, juiste matcher, `$CLAUDE_PROJECT_DIR` | `node -e` parse | PASS | `Edit\|Write\|MultiEdit`→guard-index, `Read`→guard-bigread, `Bash`→guard-git + gate-pr, alle via `node "$CLAUDE_PROJECT_DIR"/ops/scripts/hooks/<hook>.mjs` |
| 8 | Fail-open bij rare input, < 200 ms | lege stdin, `nope{`, `{}` per hook | PASS | 12× exit 0 met waarschuwing op stderr, 36–49 ms. Blokkerende gate-pr-call met git-spawns: 56–60 ms |
| 9 | lint + test groen | `npm run lint`, `npm test` | PASS | lint exit 0. `npm test` exit 0 (alle node:test-blokken `fail 0`) nadat de omgeving klaar was: eerst `npm ci` (node_modules ontbrak, jsdom niet gevonden) en `git fetch --unshallow` (shallow clone miste de gepinde commits 71b33fd/c68ace4e voor nino-art/schoolblad-tests). Geen bronbestand gewijzigd; de branch raakt geen app-code (diff t.o.v. gemergde main: alleen .claude/settings.json, ops/scripts/hooks/*, package.json `test:hooks`, ops-docs) |

**Handmatige rooktest (Claude Code-sessie):** `claude -p --model haiku --settings .claude/settings.json` in de checkout. `git add -A` → `PreToolUse:Bash hook error: [command hook 3]: Geblokkeerd: git add -A/--all/. is niet toegestaan…` (debuglog: status 2, 57 ms). `git commit -mupdate --dry-run` → door de hook gelaten, git zegt "nothing to commit". `git commit -qam x --dry-run` → geblokkeerd. Werkboom bleef schoon. Zie de kanttekening hieronder over het laden van projecthooks in deze cloudomgeving.

**DoD (QUALITY.md):** contractcriteria PASS, lint en test groen. Geografie en karakterisering zijn niet van toepassing (geen app-code). STATE/RUNLOG en een PR met preview-link zijn stappen van de hoofdsessie na deze PASS.

FAIL-redenen (concreet, reproduceerbaar):
- Geen.

Buiten scope opgemerkt (→ backlog-idee, BL-055 hardening):
- **Projecthooks laden niet vanzelf in de cloudomgeving (CCR).** Zonder `--settings` voerde een kind-sessie `claude -p` in /home/user/topo `git add -A` gewoon uit: het debuglog toont geen PreToolUse-hook. Ook in deze evaluatorsessie werd een Read van docs/DECISIONS.md zonder limit niet geblokkeerd. Met `--settings .claude/settings.json` werkt alles. Op de Mac werkte het wel (r2). Gevolg: cloud- en nachtrun-sessies zijn mogelijk niet beschermd. Voorstel: in de nachtrun en de cloudsetup `--settings` meegeven of bij de start controleren of de hooks geladen zijn.
- guard-git, vals positief (blokkeert, dus veilig): korte opties met een optioneel argument dat eraan vastgeschreven is, worden niet herkend. `git commit -uall -m x`, `-unormal` en `-Sa` (GPG-sleutel "a") → 2. Dit zat er vóór f64e2dc ook al in en is geen regressie. Voorstel: `u` en `S` toevoegen als "rest van het token is het argument" (dan zonder skip van het volgende token).
- gate-pr kijkt alleen naar de naam van de branch: de lokale branch heet hier `bl053` (upstream t/BL-053-…), dus `gh pr create --fill` zonder `--head` → 0. Voorstel: ook de upstream-naam van de branch controleren.

Les (als die er is):
- Een hooktest op scriptniveau bewijst niet dat de harness de hook laadt. Controleer per omgeving (Mac, cloud, nachtrun) met een live rooktest en het debuglog of de PreToolUse-hook echt draait.
