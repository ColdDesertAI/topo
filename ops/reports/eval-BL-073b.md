VERDICT: PASS

# Evaluatie BL-073b (r1), 25-12-2026

Getoetst: lokale branch `local/BL-073b`, HEAD `3715286`, `$START` `d571117`, tegen `ops/contracts/BL-073b.md` inclusief "Aanvulling regie 25-12" (H3 vervalt: 36 patches, `ALL_PATCHES` 61, 11 verborgen elementen). Alles zelf gedraaid; bouwerscijfers niet als bewijs gebruikt.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | 30 orakels, 4 bronnen | `npm test`, `npm run test:artifact`, git diff | PASS | exit 0 en 0; referentie, kandidaat, release en land elk 30/30, 0 fail, 0 skip; `tests/characterization` ongewijzigd |
| 2 | Les en feedback gelijk | `les.test.mjs` 3x | PASS | 3x exit 0, 57/57; bestaande asserts ongewijzigd |
| 3 | Schermlezerstatus | focus-variant en letterlijke teksten | PASS | groen; M1 en M3 rood |
| 4 | Goudkop en pizzameter | T3a, T3b, T7, T11, M | PASS | groen; M4 en M5 rood |
| 5 | Afrondscherm | R1-R15; eigen browserproef | PASS | groen; M8, M9, M10 rood. Eigen proef: laatste halte met stempel en goud, voor en na "Later", 1440x900 en 810x1080: markeringen en beelden gelijk aan release |
| 6 | Verborgen DOM weg | test E | PASS | referentie 11, kandidaat 0 |
| 7 | Patches op slot | core-tests, land-build, eigen slotvergelijking | PASS | exit 0; 61 patches; van 1-25 alleen n 22 `toSha256`; M13 rood |
| 8 | Pixelgelijk | `les-browser.mjs` release/land en `--release-twice` | PASS | beide exit 0, elk 44 paren byte-gelijk, 0 console-errors en pageerrors; gecombineerde M15+M16 gevangen op schermen 5, 6, 9, 10, 11 |
| 9 | Nergens zichtbaar | zelfde script | PASS | 440 tabmetingen, 0 afwijkingen |
| 10 | Dode code en CSS weg | eigen script | PASS | `updateRouteDock` 4/0, `updateLessonArt` 3/0, regex 1/0; in style 11/0, 7/0, 1/0; `:not(#routeLessonBar)` 3/3; `textContent` in `markFinish` 0 |
| 11 | Levering byte-gelijk | sha256, git diff, builds, lint | PASS | `28669e7ac66b...`; diff exit 0; builds, `--check` en lint exit 0; grep geen treffers |
| 12 | Omvang verklaard | 2x build, eigen som | PASS | land 2x `af99d285...`, 30575233 B; -2890 B (grens -2378); patches -2862 en D6 -28 = -2890 exact; B (`5789253`) gaat vooraf aan de bouwcommits na heropening |
| 13 | Overstap en opslag | overstap, lands-sync, test E | PASS | O1-O7 7/7; lands-sync exit 0; geen `lessonStatus` in opslag |
| 14 | Gates | fetch tags, npm test, 3x les, smoke | PASS | alle exit 0; WebKit niet beschikbaar, dus niet getest |
| 15 | Nulmeting | 11 van de 16 mutaties zelf gedraaid | PASS (P2) | zie hieronder |
| 16 | Bestanden en marker | `git diff --name-only $START..HEAD` | PASS (P2) | 11 paden; alleen het contract staat niet in de lijst (aanvulling van de regie zelf); BACKLOG alleen de eigen rij; beide markers exact, sha is voorouder |
| UI | Beeld | 4 nieuwe schermen bekeken (toets, vrij aanwijzen, goud, stempel), release naast land op 1440x900 | PASS | juiste scherm, geen zichtbaar verschil |
| OPS | STATE en RUNLOG | gelezen | PASS onder voorbehoud | STATE 57 regels; RUNLOG zegt nog `r? volgt`: de regie moet dit `r1 PASS` maken vóór de PR |

## Mutaties (kopie buiten de repo, slot aangepast behalve bij M13)
- Rood: M1 (11 tests), M3 (7), M4 (18), M5 (45), M8 (11), M9 (R11), M10 (R14), M13 (slot).
- M15 en M16: in één gecombineerde land-kopie, exit 1. Scherm 5 wijst op M15; 6, 9, 10 en 11 op M16.
- Niet zelf herhaald: M2, M6, M7, M12, M14 (alleen bouwersrapport).
- **M11: exit 0, akkoord als equivalent voor bereikbare toestanden.** `smart` start alleen als `startRouteLesson('smart','smart')`; `model()` vindt dan geen hoofdstuk en geeft `null`. Niet strikt equivalent: met een kunstmatig rondje `smart` op `city1` (stage 2) wijkt M11 wél af (tweede knop zichtbaar), terwijl de echte kandidaat gelijk is aan de referentie. De tak is dus correct. Zo'n toestand vraagt een gemanipuleerde opslag.

FAIL-redenen (concreet, reproduceerbaar): geen.

## Bevindingen
- **P0:** geen. **P1:** geen.
- **P2-1 (testgat):** eigen mutatie X1, `lead` negeert de stempel (`f.querySelector('#finishTitle')` in plaats van `stamp||...`), blijft groen in `les.test.mjs`. Het verschil bestaat alleen op de laatste halte met de stempel in beeld. Het product is daar correct (eigen browserproef).
- **P2-2:** test voor M11 ontbreekt; zie boven. Eén scenario `smart` op `city1` vangt hem.
- **P2-3 (docs):** RUNLOG `r? volgt`; kop van STATE noemt nog 24 december; BACKLOG-rij noemt nog 37 patches en `.mapTools>strong` weg; voortgangsbestand heeft nog verouderde blokken "Bezig" en "Wacht op regie".
- **P2-4:** de bouwer bekeek de nieuwe schermen niet zelf (contract, Verificatie), en meldt dat eerlijk. Hier alsnog gedaan.
- **P2-5:** scherm 11 toont de pizzaviering over het goudresultaat. Het afrondscherm is dus deels bedekt en minder scherp getoetst; R8 en de eigen proef vullen dat aan.

Restrisico: WebKit, iPad 9 en VoiceOver niet getest (BL-074, G4). PR met preview-link (DoD) volgt pas na push door de regie.

Buiten scope opgemerkt (→ backlog-idee): "Steden 1–6" wordt op het stempelscherm (1440x900) afgekapt tot "Steden ...", ook in de release.
Les: markeringen die van een tijdelijk element (stempel) afhangen, ook meten terwijl dat element er staat, op de laatste halte.
