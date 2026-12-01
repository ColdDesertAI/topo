# Evaluatie BL-056 — Voortgangsbestand per taak en harde exits

Commit c84f353 (branch claude/project-thread-6bihh1), basis origin/main. Evaluator: Opus, 30-11.

VERDICT: PASS

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Sjabloon met kopjes Gedaan, Bezig, Besluiten, Doodlopers | `grep -c '^## \(Gedaan\|Bezig\|Besluiten\|Doodlopers\)$' ops/progress/_TEMPLATE.md` | PASS | uitvoer `4`; extra kopje "Fouten (voor de harde exit)" telt niet mee en is een nuttige toevoeging |
| 2 | Contract-sjabloon heeft budget (minuten + iteraties) en exit-regel (zelfde fout 2×) | `ops/templates/SPRINT_CONTRACT.md` gelezen | PASS | r6 `**Budget:** max. __ minuten en max. __ builder-iteraties (verplicht).`, r8 `**Exit-regel:** zelfde fout 2× of budget op = stop ...`, plus r7 Voortgang |
| 3 | CLAUDE.md-regel: lezen bij start en na compaction, bijwerken na elke stap; ≤ 45 regels | `CLAUDE.md` gelezen, `wc -l` | PASS | r10 "lees het bij de start en na elke compaction, werk het bij na elke stap"; `wc -l` = 43 |
| 4 | BL-007 verwijst naar `ops/progress/BL-007.md`, heeft budget en exit-regel, pad in "Mag wijzigen" | `ops/contracts/BL-007.md` gelezen | PASS | r6 Budget (120 min, 6 iteraties), r7 Voortgang, r8 Exit-regel, r13 "Mag wijzigen" bevat `ops/progress/BL-007.md` (nieuw) |

Scope-controle (`git diff --stat origin/main`): 7 bestanden — `.claude/agents/builder.md`, `CLAUDE.md`, `ops/BACKLOG.md`, `ops/contracts/BL-007.md`, `ops/contracts/BL-056.md`, `ops/progress/_TEMPLATE.md`, `ops/templates/SPRINT_CONTRACT.md`. Alle binnen "Mag wijzigen". Geen app-code, geen hooks.

Strijdigheid: geen gevonden. builder.md r1 ("lees alleen het contract en de bestanden die het noemt") botst niet: het contract noemt het voortgangsbestand nu in het veld Voortgang. "Meld in eindverslag" (builder) en "escaleer naar de regie" (CLAUDE.md/sjabloon) zijn verenigbaar. CLAUDE.md blijft binnen de kortheidsregel.

FAIL-redenen (concreet, reproduceerbaar): geen.

Buiten scope opgemerkt (→ backlog-idee):
- builder.md zegt "lees het eerst na een compaction of herstart" maar niet expliciet "bij de start aanmaken uit `_TEMPLATE.md`"; dat staat alleen in het contract (Voortgang-veld). Kleine verduidelijking mogelijk.
- BACKLOG-wijziging voor BL-054 (status naar GO 30-11) valt onder dezelfde commit; toegestaan pad, maar inhoudelijk een andere taak.
- `ops/STATE.md` en `ops/RUNLOG.md` nog niet bijgewerkt (afsluitstap regie, geen criterium).

Les: geen.
