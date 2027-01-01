VERDICT: PASS (r3, 28-12-2026, zie onderaan; crit. 10 design-critic nog open; r1 PASS, r2 FAIL)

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

---

# r2, 28-12-2026

VERDICT: FAIL (P0 0, P1 1, P2 5)

Getoetst: HEAD `14bab90` (PR #159), Franse bouw `cc824123…`, tegen het contract met beide aanvullingen. Alles zelf gedraaid, alleen in Chromium met een nagebootst toetsenbord.
Alle gates zijn groen en de gevraagde herstelpunten werken. De FAIL komt door één nieuwe fout in het herstel van P1-1, die `fr-browser` niet ziet.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Italië onaangeroerd | sha256, git diff, slottest | PASS | release `28669e7a…b6a6`, land `c6e76e9a…4ca6`, ook na `npm run build` en `test:artifact`; Frans 3x gelijk; diff exit 0 |
| 2 | Toetsenbord verbergt geen plek | `fr-browser` volledig | PASS | alle combinaties vrij; geldt binnen Namen schrijven |
| 3 | Toetsenbordstand bruikbaar | `fr-browser`, eigen meting | PASS | kaartvak 254 px liggend, 604 px staand; `Controleer` 18 px, niet afgekapt |
| 4 | F5: balk staat stil | `fr-browser` | PASS | 104 px, ook met melding 20 px; knoppen in goud 27 px van de rand |
| 5 | F6: pagina staat stil | `fr-browser` | PASS | `scrollY` 0 |
| 6 | Leerlingtekst | `fr-browser`, 6 formaten | PASS | 0 te klein |
| 7 | Kaartregel K1 | `fr-browser` | PASS | 39,4 / 38,0 / 35,8%; muis 24,2%; 1366x1024 41,3% en 1280x800 25,3% (alleen gemeld); kaartknoppen 0 px2 over de kaart op 5 aanraakformaten |
| 8 | Vangnetten | M1 t/m M10 en 7 eigen mutaties | PASS | alle exit 1, zie onder |
| 9 | Gates | zelf gedraaid | PASS | alle exit 0, zie onder; WebKit niet beschikbaar |
| 10 | Ontwerp | design-critic | **open** | laatste oordeel is NIET KLAAR (6,5); herstel nog niet opnieuw beoordeeld |
| 11 | Bestanden en eindmarker | git diff, `head -1` | **FAIL (P2)** | bestanden goed; geen assert zwakker; beide markers noemen nog `55436b6`, niet de laatste bouwcommit `14bab90` |
| UI | Tekst en contrast | `fr-browser` | PASS | 0 gevallen; stapnamen niet afgekapt op 6 formaten |
| OPS | STATE en RUNLOG | gelezen | open | STATE 60 regels; RUNLOG mist het r2-resultaat (`r1 PASS → r2 FAIL`): voor de regie |
| P1-1 | Zoom en toetsenbord | `kbzoom` 1080x810 en 810x1080; eigen meting | **FAIL** | binnen de les goed: 44/44 zichtbaar en 44/44 zoom terug (4 combinaties), ook de positie klopt; buiten de les fout, zie P1 |
| P1-2 | Stip liggend | `fr-browser`, eigen meting | PASS | 15,0 px op beide formaten, witte rand 2,5 px, andere 7,5 px, geen landnamen |

**Gates (exit 0):** `lint`, `npm test`, `test:artifact` (94/94 in het laatste deel), `test:fr`, `browser-smoke`, `les-browser` (44 paren), `fr-browser` volledig (566 OK, 0 FOUT), `npm run build` met `SITE_ITALIE=v3 build:site`.

**Mutaties (exit 1, gedragstest in een kopie):** M1 62/132 vrij; M2 93/132; M3 88/132, alleen bij `offsetTop` 100; M4 150 px; M5 schaal 24%; M6 balk 104 tot 142 px; M7 `scrollY` 79; M8 16 px; M9 29,7%; M10 alleen het slot, zoals bedoeld.
Eigen mutaties op het nieuwe werk: camerapatch weg (15/44 en 6/44), zoom niet terug (33 tot 35/44), stip 7,5 px, landnamen terug, stapregel weg, K-regel op alleen breedte (5052 px2), goudknop in rij 1 (2 px). Allemaal rood. M1 t/m M5 alleen op 1080x810, zonder goud en toets. M6 liep eerst vast op een klik-timeout onder belasting; de tweede run gaf echte FOUT-regels.

## FAIL-reden
**P1, nieuw door `K-camera-toetsenbord`: de oude zoom lekt naar de volgende les, waardoor leerplekken buiten beeld vallen.**
Stappen: Namen schrijven, "Zoom op hoofdstuk" of 2x "+", toetsenbord open, alle vragen beantwoorden en bij de laatste op "Volgende" tikken terwijl het toetsenbord nog open is. Sluit het daarna, tik "Terug naar mijn reis" en start een les van een volgend hoofdstuk (4 overgangen, 16 plekken per lesvorm).

| Leerplekken in beeld bij de start van de volgende les | Ontdekken | Aanwijzen |
|---|---|---|
| Na "Zoom op hoofdstuk", 1080x810 / 810x1080 | 11/16 / 10/16 | 11/16 / 10/16 |
| Na 2x "+", 1080x810 / 810x1080 | 3/16 / 6/16 | 0/16 / 0/16 |
| Zelfde route, bouw vóór dit herstel (`8be5030`) | 16/16 | 16/16 |
| Zelfde route, toetsenbord dicht vóór "Volgende" | 16/16 | 16/16 |

Ontdekken toont dan bijvoorbeeld "Straatsburg" terwijl Straatsburg niet op de kaart staat.
Oorzaak: `kbSaved` blijft staan als de camera stopt of een nieuwe les begint. De eerste `resize()` daarna zet de oude zoom terug, over de nieuwe passing heen.
Richting: wis `kbSaved` bij het stoppen en starten van de camera en bij `overview()` en `chapter()`. Voeg deze route toe aan `kbzoom`, eerst rood.
**Hoe vaak dit op een iPad gebeurt is niet bekend.** Het veld wordt na Controleer uitgeschakeld en verliest de focus. Sluit Safari het toetsenbord dan meteen, dan treedt de fout niet op. Het contract telt "toetsenbord nog zichtbaar na Controleer" wel uitdrukkelijk mee (vondst 3), en het gevolg is dezelfde soort fout als design-P1-1. Daarom FAIL. "Heel Frankrijk" herstelt het beeld.

## P2
1. Eindmarkers verouderd (crit. 11).
2. `ops/reports/BL-084.md` beschrijft het herstel van de design-P1's niet. Dat staat alleen in contract, design-rapport en voortgang.
3. STATE spreekt zichzelf tegen: "contract klaar, `ready`", "niet gepusht" naast PR #159, "2 nieuwe patches" (het zijn er 3) en 596 px staand (gemeten 604).
4. "Controleer" is violet, maar houdt een roestbruine onderrand van de oude knop.
5. De meting "zoom terug" in `kbzoom` vergelijkt alleen de schaal, niet de positie. Zelf gemeten: de positie klopt.

De overige claims (566 OK, eerst-rood-aantallen 15/44 en 6/44, K-percentages, Italië byte-gelijk) kloppen.

## Niet getest
- **WebKit, Safari en een echte iPad:** `webkitAvailable()` is false. Ook het echte toetsenbord, een zwevend of gesplitst toetsenbord en Safari's eigen schuiven zijn niet getest.
- Oordeel van de design-critic over het herstel; `fr-browser --perf`.

Les: bewaarde toestand (hier de zoom) moet weg bij elke overgang. Test ook wat er ná de les gebeurt, niet alleen de les zelf.

---

# r3, 28-12-2026

VERDICT: PASS voor alles behalve crit. 10 (P0 0, P1 0, P2 4). Crit. 10 vraagt de `design-critic` en staat open; tot die tijd is BL-084 volgens het stopcriterium niet klaar.

Getoetst: HEAD `31ea483` (herstel `d5973ea`, PR #159), Franse bouw `79d18af3…`, tegen het contract met beide aanvullingen. Alles zelf gedraaid, alleen in Chromium met een nagebootst toetsenbord.
De P1 uit r2 is opgelost. `fr-browser` is nu wel volledig gedraaid, in één run: **574 OK, 0 FOUT, exit 0**.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Italië onaangeroerd | sha256, git diff, slottest | PASS | release `28669e7a…b6a6`, land `c6e76e9a…4ca6`, ook na `test:artifact` en `npm run build`; Frans 3x gelijk; diff exit 0; slottest 20/20 |
| 2 | Toetsenbord verbergt geen plek | `fr-browser` volledig | PASS | alle 16 runs vrij (2 formaten, `offsetTop` 0 en 100, goed, fout, goud, toets) |
| 3 | Toetsenbordstand bruikbaar | `fr-browser`, eigen screenshots | PASS | kaartvak 254 px liggend, 604 px staand; na sluiten 132 px en oude schaal |
| 4 | F5: balk staat stil | `fr-browser` | PASS | 104 px op één plaats; 88/88 vrij op elk formaat |
| 5 | F6: pagina staat stil | `fr-browser` | PASS | 14 pauzes, `scrollY` 0; goud 176/176 vrij |
| 6 | Leerlingtekst | `fr-browser`, 6 formaten | PASS | 0 te klein |
| 7 | Kaartregel K1 | `fr-browser` | PASS | 39,4 / 38,0 / 35,8%; muis 24,2% (open punt); 1366x1024 41,3% en 1280x800 25,3% (alleen gemeld) |
| 8 | Vangnetten | M1 t/m M10 en eigen mutaties | PASS | alle exit 1, zie onder |
| 9 | Gates | zelf gedraaid | PASS | alle exit 0, zie onder; WebKit niet beschikbaar en eerlijk gemeld |
| 10 | Ontwerp | design-critic | **open** | laatste oordeel is NIET KLAAR (6,5); het herstel is niet opnieuw beoordeeld |
| 11 | Bestanden en eindmarker | git diff, `head -1` | PASS | geen pad buiten de lijst; geen assert weg of zwakker; beide markers `d5973ea…` |
| UI | Tekst en contrast | `fr-browser` | PASS | 0 gevallen; `Controleer` heeft een violette rand, 18 px |
| OPS | STATE en RUNLOG | gelezen | PASS met P2 | STATE 60 regels, maar met tegenstrijdigheden (P2-1); RUNLOG zegt `r1 PASS → r2 FAIL → r3 volgt`: de regie zet de r3-uitslag erin |
| P1 r2 | Zoom lekt niet naar de volgende les | `kbzoom` en eigen route | PASS | zie onder |

**De P1-route, los van de test van de bouwer.** Inzoomen bij Namen schrijven, toetsenbord open bij de laatste "Volgende", "Terug naar mijn reis" via de knop, daarna het volgende hoofdstuk. Ik deed alle 10 overgangen (39 plekken) in plaats van 4, en sloot het toetsenbord ook pas ná de start van de volgende les.
- Ontdekken en Aanwijzen, beide formaten, na "Zoom op hoofdstuk" en na 2x "+", vroeg en laat gesloten: 16 combinaties, elk 39/39 plekken in beeld. Namen schrijven: 2 combinaties, elk 39/39.
- Controle op de r2-bouw (`14bab90`, 4 overgangen, 1080x810): 14/18 en 8/18 in beeld. De route vangt de fout dus echt.
- `kbzoom`: 8/8 starts in 4 combinaties; 44/44 zichtbaar en 44/44 zoom terug in 4 combinaties.

**Gates (exit 0):** `lint`, `npm test`, `test:artifact` (94/94 in het laatste deel), `test:fr`, `browser-smoke`, `les-browser`, `fr-browser` volledig (70 min), `npm run build` met `SITE_ITALIE=v3 build:site`.
`les-browser` stopte eerst op mijn eigen tijdslimiet van 300 s. De tweede run was groen in 6 min 17 s, terwijl `fr-browser` ernaast liep.

**Mutaties (exit 1, gedragstest in een kopie):** M1 62/132 vrij; M2 93/132; M3 88/132, alleen bij `offsetTop` 100; M4 150 px; M5 kaart buiten het vak; M6 87/88 vrij; M7 `scrollY` 79; M8 16 px; M9 29,7%; M10 alleen het slot, zoals bedoeld.
Eigen mutaties, ook rood: alle vier wis-patches weg (4/8, 0/8, 2/8 en 2/8 starts goed), camerapatch weg (15/44), zoom niet terug (35/44), stip 7,5 px, landnamen terug, goudknop in rij 1 (2 px).
M1 t/m M5 alleen op 1080x810, zonder goud en toets.

## FAIL-redenen
Geen.

## P2
1. **STATE spreekt zichzelf nog tegen.** Kop en M2-regel zeggen "herstel r3 volgt", de BL-084-regel zegt "hersteld". De kop zegt ook "BL-074 … PR volgt", terwijl twee regels lager "gemerged (#156)" staat (dat is ouder dan deze taak).
2. **"5 P2 hersteld" in STATE klopt niet: het zijn er 4.** `kbzoom` vergelijkt bij "zoom terug" nog steeds alleen de schaal, niet de positie (P2-5 uit r2).
3. **Ontdekken start staand soms iets kleiner, nieuw sinds het camerawerk.** Op 810x1080, na een les waarin het toetsenbord bij de laatste "Volgende" open was, is het hoofdstukbeeld bij 3 van de 10 overgangen 4% kleiner (bijvoorbeeld 1,113 in plaats van 1,159). Dat gebeurt ook zonder zoomen; op `8be5030` niet. Alle plekken blijven in beeld. Vermoedelijke oorzaak, niet bewezen: `data-fr-kb` staat bij de start nog op `true`, waardoor de passing van vóór de balk wordt bewaard en teruggezet.
4. **De vier wis-patches overlappen.** Alleen `stop` weg, of `start` en `overview` samen weg, blijft groen in `kbzoom`. Dat is dubbele zekerheid en geen fout, maar de test bewaakt ze alleen als groep; het slot bewaakt ze wel elk apart.

## Niet getest
- **WebKit, Safari en een echte iPad:** `webkitAvailable()` is false. Ook het echte toetsenbord, een zwevend of gesplitst toetsenbord en Safari's eigen schuiven zijn niet getest.
- Crit. 10 (design-critic) op deze bouw; `fr-browser --perf`.
- De eigen P1-route op andere formaten dan 1080x810 en 810x1080, en na goud of toets.
- Twee eigen r2-mutaties (stapregel, K-regel op alleen breedte) en de oude bouw van bundel 0 zijn niet opnieuw gedraaid; die code is sinds r2 niet gewijzigd.

Buiten scope opgemerkt (→ backlog-idee): geen.
Les: geen nieuwe.
