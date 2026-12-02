# STATE — huidige stand

Bijgewerkt: 2 december 2026, regie (start BL-007). Historie: `RUNLOG.md`. Max. 60 regels, overschrijven.

## Nu
**M0 gesloten** (2-12): iPad-test 1-12 positief, geldt als crit. 3. **BL-010 compleet**: 2 testers groep 7 (iMac en iPad), beide positief. **DECIDE 16** (Dennis 2-12): M1 blijft vr 11-12, BL-007 gestart 2-12. Bouwende nachtrun pas na M1 (3a). Koers en besluiten: `ops/ROADMAP.md` §Koers, `docs/DECISIONS.md` 26-11 en 27-11.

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

## Volgende taken
0c. BL-059 reisboekje-achtergrond (webversie): eval PASS 1-12, PR #139 wacht op G4.
0. UK-01c VK en Ierland in de Frankrijk-vorm: **live** op `/vk-ierland/` sinds 27-11 (PR #130). Overhoring di 1-12.
0b. FR-04 oefenkaart Frankrijk: **live** op `/frankrijk/` sinds 27-11 (PR #131, `7490075`), niet in het portal. Live-bestand byte-gelijk aan repo, `test:fr` OK op de live versie.
1. BL-007 karakterisering: klaar (PR #140 gemerged 2-12, eval PASS). 30/30 groen in `npm test`.
2. (klaar) M0 dicht en BL-010 compleet, zie Nu.
3. Verbeterpunten speeltest: BL-057 (na M1).
4. M1 stap 2 gesplitst: **BL-061a** (kern learning/route/rewards + kandidaatadapter) is `ready`, `ops/contracts/BL-061a.md`. Daarna BL-061b (catalogus naar `src/lands/it/` + manifest).
5. Parallel (Codex): FR-01/FR-02 als data naar `src/lands/fr/` (status draft).

## Open beslissingen
- **M1-deadline 11-12 onder druk (planner 2-12).** Er zijn nog 7 werkdagen. Ruwe schatting: 061a 1 dag, 061b 1 dag, stap 3 (opslag naar `lands.it`) 1–2 dagen, stap 4 (scherm voor scherm, V2-DOM weg) 3–4 dagen, stap 5 (nieuw bestand, fysieke iPad, G4) 1–2 dagen. Samen 7–10 dagen, zonder speling.
  Keuze voor Dennis:
  - **(A) Scope kleiner (aanbevolen):** M1-exit = de gedeelde motor. Dat zijn stappen 1–3, het pakket `src/lands/it/` met manifest, en een build per land met dezelfde UI. Italië blijft functioneel gelijk en iPad 9 groen. Stap 4/5 (schermen herbedraden, V2-DOM weg) wordt M1b vóór de FR-bouw.
  - **(B) Deadline naar vr 18-12** met de volledige scope.
  - **(C) Niets veranderen** en het risico accepteren.

## Harness
- BL-053 hooks (`.claude/settings.json`, `ops/scripts/hooks/`): eval r3 PASS 30-11, gemerged na akkoord Dennis (DECIDE 18). Codex-P2-fixes 30-11. Hardening-gaten → BL-055; let op: in cloud-sessies laden de hooks niet vanzelf.

## Afspraken
- Docs-only PR's mag de regie zelf mergen; site-wijzigingen via evaluator-PASS en G4.
- Max. 5 taakbranches; `art/master` mag langlopend blijven.
- Geen verwijdering van uniek werk zonder gecontroleerde archiefkopie.
- Weekreview vrijdag (`ops/reviews/`), retro do 4-12. Bouwende nachtrun pas na M1 (voorstel, beslissing 3).
- Portal: geen link naar `/frankrijk/` of `/vk-ierland/`; Frankrijk pas als volwaardig land na compleet artwork (besluit 28-11, FR-05).
- `ops/ROADMAP.md` is de roadmap; deadlines niet stilzwijgend verschuiven (M1: 11-12).
