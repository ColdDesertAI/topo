VERDICT: PASS

# Evaluatie BL-084 (r1), 26-12-2026

Getoetst: lokale branch `local/BL-084`, HEAD `119ff37` (bouw `7579d64`, DONE `55436b6`), `$START` `52ade04`, tegen `ops/contracts/BL-084.md`. Alles zelf gedraaid, alleen in Chromium.
Het oordeel geldt voor alle criteria behalve crit. 10: dat vraagt de `design-critic` en staat nog open. Geen P0 of P1 gevonden, wel P2's. P2-1 is een nieuwe achteruitgang.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Italië onaangeroerd, bouw herhaalbaar | sha256 na `build:land`, `-- fr` (meermaals, ook in een losse kopie) en `npm run build`; git diff; `land-shell.test` | PASS | release `28669e7a…b6a6`, Italiaanse land-HTML `c6e76e9a…4ca6`, Frans steeds `3537f256…f2d7`; git diff exit 0 |
| 2 | Toetsenbord verbergt geen plek | `fr-browser` volledig; eigen meting (hele kaart binnen het zichtbare vak en boven de balk) | PASS | 44/44 vragen, 132/132 metingen vrij in elk van de 8 combinaties (2 formaten, `offsetTop` 0 en 100, goed en fout); goud 4x 132/132; toets 4x 30/30 (10 schrijfvragen). Eigen: 0 fout, ook bij 350 px zichtbare hoogte |
| 3 | Toetsenbordstand bruikbaar | zelfde run | PASS | kaart 254 px (liggend); kaartvak 604 px (staand, de kaart zelf ± 514 px); schaal gelijk; focus en tekst behouden; na sluiten 132 px en oude schaal, 44/44 |
| 4 | F5: balk staat stil | `fr-browser`, 3 aanraakformaten, goed en fout | PASS | 104 px op één plaats bij Aanwijzen en goud aanwijzen; 88/88 vrij; naam na fout leesbaar 44/44 |
| 5 | F6: pagina staat stil | `fr-browser` 1440x900 muis, goud | PASS | 14 pauzes, `scrollY` 0; 88 vragen, 176/176 metingen vrij |
| 6 | Leerlingtekst groter | `fr-browser`, 4 formaten; eigen meting met toetsenbord open | PASS | 0 te klein (28 / 22 / 16 px, goud schrijven 14); met toetsenbord open vraag 22, melding 16 (goud 14); balken 104 / 132 / 72 |
| 7 | Kaartregel K1 | `fr-browser` | PASS | Aanwijzen 39,4% (1080x810), 38,0% (810x1080), 35,8% (1440x900 aanraking), vult 100%; muis 24,2% (open punt); Reis 91 tot 100% van vrije breedte of hoogte |
| 8 | Vangnetten | oude bouw en M1 t/m M10 zelf nagebouwd | PASS | alle exit 1, zie onder |
| 9 | Gates groen, WebKit eerlijk | zelf gedraaid | PASS | alle exit 0, zie onder. WebKit niet beschikbaar; rapport en STATE zeggen "WebKit niet getest" |
| 10 | Ontwerp | design-critic | **niet getoetst** | geen design-rapport aanwezig. Zelf bekeken: toetsenbord open, Aanwijzen na fout, Ontdekken, goud schrijven: geen P0 of P1, wel P2-2 |
| 11 | Toegestane bestanden, marker | git diff, `head -1` | PASS | 0 paden buiten de lijst; geen assert weg of zwakker (balkhoogte juist strenger); beide markers goed; 8 screenshots, elk < 64 kB |
| UI | Geen afgesneden of overlappende tekst | `fr-browser` (831 schermen per formaat); eigen meting met toetsenbord open | PASS | 0 gevallen, ook langste melding |
| UI | Contrast en lettergrootte | `fr-browser` | PASS | alles >= 4,5:1 en >= 13 px; contrast met toetsenbord open niet apart gemeten |
| OPS | STATE en RUNLOG | gelezen | PASS voor r1 | STATE precies 60 regels; RUNLOG zegt nog `r? volgt`: regie zet dit op `r1 PASS` |

**Gates (exit 0):** `npm run lint`, `npm test`, `test:artifact`, `test:fr`, `browser-smoke`, `les-browser`, `fr-browser` volledig (442 OK, 0 FOUT, 56 min), `npm run build` met `SITE_ITALIE=v3 build:site`.

**Mutaties (eigen kopie, gedragstest, niet alleen het slot):**
| M | Exit | Rood op |
|---|---|---|
| M1 | 1 | crit. 2: 62/132 vrij |
| M2 | 1 | crit. 2: 93/132, alleen na het antwoord |
| M3 | 1 | crit. 2: 88/132, alleen bij `offsetTop` 100 |
| M4 | 1 | crit. 3: kaart 150 px |
| M5 | 1 | crit. 3: schaal wijkt 12% af |
| M6 | 1 | crit. 4: goudbalk 104..120 px |
| M7 | 1 | crit. 5: `scrollY` 79 |
| M8 | 1 | crit. 6: 16 px |
| M9 | 1 | crit. 7: 29,7% |
| M10 | 1 | slot |

Oude bouw (`8ff25787…`, zelf herbouwd) rood op crit. 2, 3, 4, 5, 6 en 7.

## FAIL-redenen
Geen.

## Bevindingen (P0: 0, P1: 0, P2: 5)
**P2-1, nieuw door bundel K: op een iPad van 13 inch liggend (1366x1024) en op 1280x800 liggen de kaartknoppen bij Aanwijzen over de kaart.** Dat gebeurt direct, zonder zoomen. De regel geldt vanaf 1280 px breed, maar de marge naast de kaart is daar te smal: "Zoom op hoofdstuk" loopt tot x = 458, de kaart begint op x = 343 (1366) of 441 (1280). De Atlantische Oceaan is daardoor maar voor 80% (259/324) en 86% (280/324) vrij; in de oude bouw was dat 44/44. Dit breekt de eigen regel "geen leerplek bedekt". Geen FAIL-grond: het contract noemt drie formaten, daar is het 44/44, en de oceaan blijft aan te tikken. Wel herstellen vóór de directe link. Oorzaak: `@media (min-width:1280px)` bij BL-084 K in `src/compat/land-shell.mjs`; laat de voorwaarde ook van de hoogte of de echte marge afhangen en voeg 1366x1024 toe aan `fr-browser`.
**P2-2, nieuw door bundel B: in goud aanwijzen plakt "Volgende" tegen de bovenrand van de balk** (2 tot 3 px ruimte op 1080x810 en 810x1080, eerst ± 30 px). Oorzaak: `.buttons{grid-row:1}` geldt ook in goud, waar rij 1 maar 24 px hoog is. Niets is afgesneden.
**P2-3: na "Zoom op hoofdstuk" op 1440x900 liggen de knoppen over de kaart.** De bouwer meldt dit zelf. Eigen meting: alle 44 plekken blijven vrij.
**P2-4: de toets op kaarthoogte meet `.mapArea`, niet de kaart zelf.** Staand is het vak 604 px en de kaart ± 514 px. De eis (400) wordt gehaald, maar het getal in het rapport is niet de kaarthoogte.
**P2-5: administratie.** Rapport en STATE noemen 596 px staand, gemeten is 604. STATE zegt op één regel nog "BL-084 contract klaar, `ready`". In de voortgang staat bundel 4 nog open.

De overige claims in `ops/reports/BL-084.md` kloppen met mijn metingen.

## Niet getest
- **WebKit en Safari:** niet beschikbaar op deze machine (`webkitAvailable()` false). Alles hierboven is Chromium.
- **Echt iPad-toetsenbord:** alleen nagebootst; 400 en 320 px zijn aanname A1. Zwevend of gesplitst toetsenbord en Safari's eigen schuiven zijn niet gemeten. Bewijs moet uit de iPad 9-test komen.
- Crit. 10 (design-critic) en `fr-browser --perf`.
- Mutaties M1 t/m M5 alleen op 1080x810, zonder goud en toets.

Buiten scope opgemerkt (→ backlog-idee): geen nieuw idee naast P2-1 en P2-2.
Les: een media-query op breedte zegt niets over de marge naast een kaart die op hoogte past. Meet zo'n regel ook op het formaat waar hij het krapst is (hier 1366x1024).
