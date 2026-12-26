VERDICT: PASS

# Evaluatie BL-079 (r1), 25-12-2026

Getoetst: lokale branch `local/BL-079`, HEAD `c342b7f`, `$START` `c8a29eb`, tegen `ops/contracts/BL-079.md` (contract ongewijzigd sinds `$START`). Alles zelf gedraaid; bouwerscijfers niet als bewijs gebruikt. Geen P0 of P1.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Geometrie = oefenkaart | test plus eigen script (`vm`) | PASS | 44 items en 5 contextvelden identiek; `MAP` is ook identiek aan `dc9d094:data/fr/map.json`; `importedFrom.sha256` klopt |
| 2 | Herkomst en licentie | hashes naast `git show dc9d094:data/fr/bron/natural-earth.sha256`; bronbestanden zelf opgehaald | PASS | 8 van 8 gelijk aan de branch én aan de echte bestanden op de genoemde NE-commit; 0 lege velden; zie (a) |
| 3 | Projectie | test plus eigen berekening | PASS | 14 steden, grootste afwijking 0,049; alle 14 binnen `context.france`; lon/lat gelijk aan NE `populated_places` |
| 4 | Lijst compleet | test plus foto van het schoolblad gelezen | PASS | 14/1/3/5/9/6/6 = 44; codes, volgorde en 11 hoofdstukken kloppen; zie (b) |
| 5 | Geen botsing | test | PASS | doorsnede leeg, 44 van 44 voldoen aan het patroon |
| 6 | Manifest geldig | validator; git diff | PASS | exit 0, `fr: 44 items, 11 hoofdstukken, 3 data-hashes OK`; `src/build` ongewijzigd |
| 7 | Beoordeling | test plus eigen mutatie | PASS | 44 x 3 goed; `Paris`, `Strasbourg`, `Rhin`, leeg fout; alias `Paris` toevoegen maakt test 4 en 7 rood |
| 8 | Reis, boek, opslag | test plus eigen grep | PASS (P2-1) | stops, postkaarten en id's kloppen; sleutels in code alleen in `storage.js`; wel ook in de README |
| 9 | Teksten | test, zelf gelezen | PASS | 0 treffers; berichten 71 tot 99 tekens |
| 10 | Reproduceerbaar | 2x genereren, `--import`, `--check` in de repo | PASS | `git diff --quiet` exit 0; `--check` exit 0, 5 bestanden gelijk |
| 11 | Italië onaangeroerd | `build:land`, git diff, `art:status` op beide commits | PASS | release `28669e7a...`, land-HTML `af99d285...`; verboden paden en beide drafts exit 0; `art:status -- fr` gelijk (34/67) |
| 12 | Gates | zelf gedraaid | PASS | `npm test` 0 (`tests/core` 162/162), `lint` 0, `test:fr` 0 (44/44 op 3 formaten), extra `test:artifact` 0 (30, 30, 70) |
| 13 | Nulmeting | M1 t/m M9 alle zelf, in kopieën, data en hashes opnieuw gegenereerd waar nodig | PASS | onaangetaste kopie 0; elke mutatie rood op de genoemde toets, zie hieronder |
| 14 | Bestanden en marker | `git diff --name-only $START..HEAD`, `head -1` | PASS | 21 paden, alle toegestaan; bestaande tests ongewijzigd; beide markers exact, sha is voorouder |
| UI | n.v.t. | - | - | geen schermwijziging; het pakket wel als controlebeeld gerenderd |
| OPS | STATE en RUNLOG | gelezen | PASS onder voorbehoud | STATE 59 regels; RUNLOG zegt nog `r? volgt`: de regie maakt er `r1 PASS` van vóór de PR |

## Mutaties (exitcodes: test / manifest / `--check`)
| M | Exit | Rood in `fr-pack.test` |
|---|---|---|
| geen (controle) | 0 / 0 / 0 | - |
| M1 | 1 / 0 / 1 | 1, 3, 10 |
| M2 | 1 / 0 / 1 | 2, 10 |
| M3 | 1 / 1 / 0 | 4, ITEMS, 5, 6, 8 |
| M4 | 1 / 0 / 0 | 4, 5 |
| M5 | 1 / 1 / 1 | 6, 10 |
| M6 | 1 / 0 / 0 | 4, 7 |
| M7 | 1 / 0 / 0 | 8 |
| M8 | 1 / 0 / 0 | 8 |
| M9 | 1 / 0 / 0 | 9 |
| X1 alias `Paris` | 1 / 0 / 0 | 4, 7 |
| X2 verkeerde maar geldige hash | 1 / 0 / 1 | 10 (2b wordt zonder git overgeslagen) |
| X3 labelanker 1 eenheid verschoven | 1 / 0 / 0 | ITEMS |

## Inhoudelijk oordeel
**(a) Herkomst: sterk.** De 8 bestanden zijn opgehaald bij NE-commit `ca96624a...`; alle 8 hashes kloppen. Daarna is `scripts/fr/build-map.py` van `dc9d094` erop gedraaid: de uitvoer is identiek aan `data/fr/map.json`, dus aan de oefenkaart. `check-map.py`: 0 fouten. De hele keten van bron naar pakket is dus nagebouwd. Licentie: publiek domein.

**(b) Plekken: geen verzonnen geografie.** De lijst is gelijk aan de foto (IMG_0802), inclusief codes; "LeHavre" van het blad is een alias. Alle type- en aliasverschillen met `items.draft.json` volgen uit D1 tot en met D3 (`zee` in plaats van `water`, 5 conceptsteden weg, 9 landen erbij). `zee` wordt pas in `ITEMS` `water`. Franse namen zijn nergens een goed antwoord, tenzij ze gelijk zijn aan de Nederlandse.

**(c) Nauw van Calais: volstaat, geen P1.** Natural Earth heeft er geen eigen vlak voor. De vier hoekpunten staan in `build-map.py`, de kust komt uit `admin_0_countries`, en `geo.json` noemt de zone "benaderd". De vorm is exact nagebouwd en ligt op de juiste plek. Wel P2-2.

**(d) Afwijkingen: akkoord.**
- Geen `borders`: het contract noemt 5 velden.
- `68.655` en lengte -6 in `fr-geo.md` zijn documentfouten: script, `MAP` en contract gebruiken `68.651825` en -7,6. Het verschil in y is hooguit 0,04 eenheid.
- `CONTEXT_LAND` als `{land, lakes, rivers, labels}`: niet voorgeschreven, en het bevat wat BL-080 groep D vraagt. Wel P2-3.

**(e) Boekteksten: in orde.** Letterlijk volgens het contract, correct Nederlands, geschikt voor groep 7. Feiten kloppen: Corsica en Marseille aan de Middellandse Zee, Mont Blanc in de Alpen, Seine door Parijs. Goedkeuring door Dennis (D4) staat nog open.

FAIL-redenen (concreet, reproduceerbaar): geen.

## Bevindingen
- **P0:** geen. **P1:** geen.
- **P2-1 (crit. 8, letterlijk):** het contract zegt dat de sleutels "nergens anders" in `src/lands/**` voorkomen. Ze staan ook in `src/lands/fr/README.md` r. 64. De bouwer beperkte de test tot code en strings tussen aanhalingstekens, en meldt dat. Documentatie kan geen opslag overschrijven, dus het doel is gehaald. De regie kan de README-regel schrappen of het criterium preciseren.
- **P2-2:** de handgetekende hoekpunten en lijnen (Nauw van Calais, Atlantische Oceaan) staan alleen in `build-map.py` op `land/fr-geo`. `geo.json` noemt dat script niet. Bewaar de branch als archieftag en voeg het scriptpad toe aan `geo.json`.
- **P2-3:** `CONTEXT_LAND` heeft een andere vorm dan bij Italië (daar een pad per landcode). BL-080 mag de Italiaanse lus er niet ongewijzigd op loslaten.
- **P2-4:** `manifest.json` krijgt zijn hashes met de hand. Vergeten wordt wel gevangen (R3), maar `fr-pack` zou ze kunnen schrijven.
- **P2-5 (docs):** RUNLOG `r? volgt`; STATE en BACKLOG zeggen nog "wacht op evaluator".

Restrisico: niets is in de app of op een iPad gezien; dat is BL-080. PR met preview-link (DoD) volgt pas na push door de regie.

Buiten scope opgemerkt (→ backlog-idee): het Natural Earth-vlak voor de Vogezen loopt door tot in Duitsland (Paltserwoud). Dat staat zo al live in de oefenkaart; bij BL-080 beoordelen of een tik daar goed moet zijn.
Les: herkomst is pas bewezen als de bron opnieuw opgehaald en de kaart nagebouwd is; hashes vergelijken met een lijst toont alleen dat er goed is overgeschreven.
