VERDICT: FAIL

# Evaluatie BL-073a, ronde 1 (25-12-2026, evaluator Opus)

Getoetst: HEAD `3a166f1`, `$START` `6000fab`, PR #154 (draft). Alles zelf gedraaid.
**Kern:** in de productcode is geen fout gevonden. Crit. 8 (en daardoor 9) faalt: `les-browser.mjs` fotografeert geen goudvraag en geen pauzescherm, terwijl script en rapport dat wel zeggen. Reparatie: alleen het testscript en de rapporttekst.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | 30 orakels, 4× | `test:characterization`, `test:artifact`, `git diff --quiet` | PASS | exit 0; 4× 30 pass, 0 fail, 0 skip; diff exit 0 |
| 2 | Les en feedback gelijk | `les.test.mjs` | PASS | exit 0; T1, T2, T3a/b, T4, T5a-d groen, 0 DOM-fouten |
| 3 | Stapknoppen en Goud | T6, T7, plus losse uitvoer van beide engines gelezen | PASS | nee: les gelijk; ja: gekozen `kind`, index 0; 1 `confirm` per andere les |
| 4 | Concept bewaard | T8 | PASS | 2× terug gelijk |
| 5 | Alleen verschil A1 | T9, T10 | PASS | referentie doet niets (0 confirm), kandidaat start `point` / `gold` (1 confirm); alle eerdere sporen gelijk |
| 6 | Verborgen DOM weg | test D | PASS | kandidaat 0 dock-elementen, 1 tekstveld (`answer`) |
| 7 | Patches op slot | core-tests, `land-build.test.mjs`, lock-diff | PASS | exit 0; 25 patches; geen verwijderde slotregel; 3 tests, net als op `$START` |
| 8 | Les ziet er gelijk uit | `les-browser.mjs`, plus screenshots bekeken | **FAIL (P1)** | exit 0 en 24 gelijke paren, maar 8 van de 24 zijn niet het voorgeschreven scherm (zie onder) |
| 9 | Dock nergens zichtbaar | zelfde script | **FAIL (volgt uit 8)** | 0 rechthoeken op alles wat is gemeten, maar goudvraag en pauze zaten er niet bij |
| 10 | `les.js` zonder routekaart | eigen script | PASS | `v2Card` 3→0, `.routeStep` 1→0, `.goldButton` 1→0; `reis.js` en `shell.js` byte-gelijk |
| 11 | Levering byte-gelijk | sha256, `git diff --quiet`, builds, grep, assemble, lint | PASS | `28669e7a…63b6a6`; diff exit 0; builds exit 0; grep exit 1; assemble en lint exit 0 |
| 12 | Artefact krimpt | 2× `build:land`, som | PASS | 2× `9fab8b5a…`; 30578123 − 30579775 = **−1652 B**; som patches −1652. Bundel 0 niet zelf herbouwd: de waarde komt uit contract en `eval-BL-072` |
| 13 | Overstap en opslag | `test:artifact`, `lands-sync.test.mjs` | PASS | exit 0 |
| 14 | Gates | `git fetch --tags`, `npm test`, `les.test` 3×, smoke | PASS | exit 0; core 150/150; 3× 17/17; smoke groen; WebKit letterlijk "niet getest" |
| 15 | Nulmeting | 9 mutaties (tabel onder) | PASS | alle rood, daarna `git diff --quiet` exit 0 |
| 16 | Toegestane bestanden, marker | `git diff --name-only`, `head -1`, `merge-base` | PASS | 11 paden, alle toegestaan; BACKLOG alleen de BL-073-rij; markers gelijk; exit 0 |
| UI | Visueel | 1440×900 en 1080×810 bekeken, release tegen land | zie 8 | bekeken schermen in orde en byte-gelijk |
| OPS | STATE en RUNLOG | gelezen | PASS | beide gewijzigd, STATE 55 regels; RUNLOG "r? volgt" (regie vult na deze ronde `r1 FAIL → …` in, zoals bij BL-072) |

## FAIL-redenen
**P1: crit. 8 en 9, verkeerde schermen onder de juiste naam.** De tweede beginopslag zet `city1` op stage 3. Daarna klikt het script op "Ga verder", en dat opent de volgende halte.
- "goudvraag" is in werkelijkheid **Steden 7–12, Ontdekken, 1 / 6** (geen ★ Goud in de balk).
- "pauze na 6 vragen" is in werkelijkheid het **resultaatscherm** "Je hebt de plekken bekeken."
- Gevolg: de goudles, een van de twee knoppen die deze taak wijzigt, is nooit in de browser vergeleken. Het rapport (crit. 8 en 9) klopt dus niet.
- Reproductie: schrijf in `les-browser.mjs` de screenshots van scherm 5 en 6 weg en bekijk ze.

**Reparatie (klein):**
1. Start bij stage 3 echt goud op `city1`.
2. Laat het script per scherm de toestand controleren: `state.route.active.chapterId` en `kind`, en bij de pauze `roundPaused === true`. Anders exit 1.
3. Draai opnieuw en corrigeer `ops/reports/BL-073.md`.

**Eigen controle:** in een kopie buiten de repo is `startRouteLesson('city1','gold')` na "Ga verder" aangeroepen. `active` is dan `city1`/`gold` en `roundPaused` is `true` op beide HTML's. Alle 24 paren zijn byte-gelijk en het dock heeft 0 rechthoeken, ook op 900×700. Ik verwacht dus geen productwijziging in ronde 2.

## Gemelde afwijkingen
- **T6 extra op stage 1:** binnen contract. Stage 2 en 3 zijn er ook; dit is extra dekking.
- **T7 via Ontdekken:** binnen contract. Via Reis is op stage 3 Goud al de huidige stap, dus een klik doet daar niets. Zonder omweg is "1 confirm, daarna gold" niet te toetsen.
- **A1 (T9/T10):** binnen contract. Het staat er als enig toegestaan verschil, is op de referentie gemeten en in de test vastgelegd.

## Mutaties (zelf gedraaid)
| M | Exit | Rood |
|---|---|---|
| M1 | 1 | T6 (2, 3), T8, T9 |
| M2 | 1 | T7, T10 |
| M3 (L1 weg, slot aangepast) | 1 | T6-T10 en 10a; `patches.test` groen, zoals verwacht |
| M3b (L1 én L3 weg, eigen variant) | 1 | alleen T9: A1 wordt echt bewaakt |
| M4 | 1 | T6-T10 |
| M5 | 1 | D |
| M6 | 1 | kandidaat-orakels (bootfout) en `les.test` |
| M7 (vereenvoudigd: alleen de `to` van D4 gewijzigd) | 1 | slot |
| M8 | 1 | slot |
| M9 | 1 | 0 van 24 paren gelijk |

M3 is rood op alle staptests doordat L3 `v2Card` al weghaalt; M3b laat het oude gedrag zuiver zien.

## P0 / P1 / P2
- **P0:** geen.
- **P1:** crit. 8 en 9, zie boven.
- **P2-1:** het rapport noemt M9 "30 paren verschillen"; dat klopt met 5 formaten, maar het zijn er 24 volgens het contract.
- **P2-2:** WebKit en iPad 9 niet getest (bekend, BL-074).

Buiten scope opgemerkt (→ backlog-idee): de BL-072-rij in BACKLOG staat nog op "wacht op evaluator", terwijl BL-072 gemerged is.

Les (als die er is): een vergelijking van twee schermen bewijst alleen gelijkheid, niet dat het het juiste scherm is. Laat een screenshotscript de toestand per scherm controleren.
