# STATE — huidige stand

Bijgewerkt: 29 november 2026, Claude Code (BL-053). Historie: `RUNLOG.md`. Max. 60 regels, overschrijven.

## Nu
M0 sluit zodra Hermes crit. 3 PASS geeft (besluit 27-11, 1a); BL-046 is live (PR #124, `c41f241`). Speeltest BL-010 → M1, datum vóór 11-12 (Dennis). Daarna M1 met BL-007. Bouwende nachtrun pas na M1 (3a). Koers en besluiten: `ops/ROADMAP.md` §Koers, `docs/DECISIONS.md` 26-11 en 27-11.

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
1. Hermes-hertest crit. 3 (BL-004) op de live BL-046-fix → bij PASS M0 dicht.
2. BL-007 karakterisering terug op main — Claude Code, contract klaar.
3. BL-010 speeltest — **za 28-11** (Dennis, 2 kinderen, echte iPad 9 mee); daarna verwerken volgens `docs/qa/usability-v3/RELEASE_ACCEPTANCE.md`.
4. Daarna M1 stap 2: catalogus en learning/rewards extraheren (`docs/v3/ARCHITECTUUR.md` §2). Contract volgt na BL-007 PASS.
5. Parallel (Codex): FR-01/FR-02 als data naar `src/lands/fr/` (status draft).

## Harness
- BL-053 hooks (`.claude/settings.json`, `ops/scripts/hooks/`): eval r3 PASS 30-11, gemerged na akkoord Dennis (DECIDE 18). Codex-P2-fixes 30-11. Hardening-gaten → BL-055; let op: in cloud-sessies laden de hooks niet vanzelf.

## Afspraken
- Docs-only PR's mag de regie zelf mergen; site-wijzigingen via evaluator-PASS en G4.
- Max. 5 taakbranches; `art/master` mag langlopend blijven.
- Geen verwijdering van uniek werk zonder gecontroleerde archiefkopie.
- Weekreview vrijdag (`ops/reviews/`), retro do 4-12. Bouwende nachtrun pas na M1 (voorstel, beslissing 3).
- Portal: geen link naar `/frankrijk/` of `/vk-ierland/`; Frankrijk pas als volwaardig land na compleet artwork (besluit 28-11, FR-05).
- `ops/ROADMAP.md` is de roadmap; deadlines niet stilzwijgend verschuiven (M1: 11-12).
