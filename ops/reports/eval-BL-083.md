VERDICT: FAIL

# Evaluatie BL-083 (r1), 26-12-2026

Getoetst: lokale branch `local/BL-083`, HEAD `b73db98`, `$START` `74a094b`, tegen `ops/contracts/BL-083.md`. Alles zelf gedraaid, in Chromium. De kern is goed: elke leerplek is vrij en er staat geen Italiaans beeld meer uit de contractlijst. Het FAIL-oordeel gaat over de UI-rij (de verlaagde Goudronde-balk) en over crit. 5 (goud schrijven is nooit gemeten).

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Italië onaangeroerd | sha256 na `build:land`, `-- fr` en `npm run build`; git diff verboden paden | PASS | release `28669e7a…b6a6`, Italiaanse land-HTML `c6e76e9a…`, telkens gelijk; git diff exit 0 |
| 2 | Bouw herhaalbaar, patches op slot | fr meermaals gebouwd; `land-shell` en `neutraal` | PASS | steeds `fabd122e…` (11.419.942 B); tests groen; M20 rood |
| 3 | Ontdekken vrij | eigen script (alle elementen aantikbaar gemaakt, dan bovenste element) en `fr-browser` | PASS | eigen: 44/44 op 1080x810, 810x1080, 1440x900 aanraking en muis, 0 punten buiten beeld. Vrij Leren 44/44 alleen via `fr-browser` |
| 4 | Namen schrijven vrij | idem, vraag plus goed en fout antwoord | PASS | eigen: 44 plekken, 88/88 na goed en 88/88 na fout, op alle vier; langste melding niet afgekapt |
| 5 | Aanwijzen, toets, goud; balk verraadt niets | `fr-browser`; eigen goudproef | **FAIL** | aanwijzen 88/88, toets 20 vragen gemengd, balken vast (104 / 132 px). Goud is alleen met aanwijzen gemeten: F2 |
| 6 | Conceptlabel snijdt niets af | `fr-browser`; eigen meting op 45+ schermen per formaat | PASS | 13 px, binnen de zijbalk, niet afgesneden, ook in 6/6 lesschermen; 0 vaste balken; `live` zonder label (bouwtest) |
| 7 | Geen Italiaans beeld | `fr-beeld`; eigen uittreksel van alle beelden in de HTML, zelf bekeken | PASS | 0 van 64. Rest: Nino, Vespa, pizza, papier. Zie P2-4 en P2-5 |
| 8 | Stempels kloppen en leesbaar | `fr-browser`; zelf bekeken | PASS | 11 verschillend, juiste nummers en titels, 128 px in de melding (14 px tekst). Omslag zelf gezien op Beloningen. Aankomstscène alleen als bestand bekeken |
| 9 | Vlag | berekende stijl op elk scherm; bron Italië | PASS | `#0055a4`, `#f4f1ea`, `#ef4135`; Italië ongewijzigd |
| 10 | Vervangen is alleen data | `fr-beeld`, `art-sync`, `art:status` | PASS | groen; 34/67 en `boek: 0/31 eigen` |
| 11 | Rivieren | `fr-browser`, 3 formaten | PASS | 3,2 / 4,8 / 9, tikvlak 44, 3,64:1, 6/6 aan te tikken |
| 12 | Reis rustig | `fr-browser`; zelf bekeken | PASS | kust, schaduw en lijnen goed. Pennen: P2-6 |
| 13 | Snel, klein, gates | zie onder | PASS | laadtijd 0,49x Italië (gemeten terwijl andere toetsen liepen); bytes 39% van de oude bouw. WebKit niet getest |
| 14 | Ontwerp | design-critic | niet getoetst | de regie doet dit apart |
| 15 | Kaartaandeel | `fr-browser` | PASS | Aanwijzen 39 / 38 / 30%, vult 100%; 45% niet gehaald (K1 open) |
| 16 | Vangnetten | 17 mutaties, oude bouw | PASS | zie onder |
| 17 | Toegestane bestanden, marker | git diff, `head -1` | PASS | 0 paden buiten de lijst; geen assert afgezwakt; marker goed; 11 screenshots onder 250 kB |
| UI | Geen afgesneden of overlappende tekst | eigen meting tegen oude bouw en Italië | **FAIL** | F1 en F3 |
| UI | Contrast en lettergrootte | `fr-browser`, eigen beeld | PASS | label 14,7:1 (`fr-browser`-methode), rivier 3,64:1, stempeltekst minstens 13,3 px. SVG-contrast niet apart nagerekend |
| OPS | STATE en RUNLOG | git diff, regels gelezen | open | beide gewijzigd, STATE 60 regels; RUNLOG zegt nog `r? volgt`: moet `r1 FAIL → …` worden |

**Gates (exit 0):** `npm test`, `npm run lint`, `test:fr`, `test:artifact` (met `fr-spelen`), `land-shell`, `neutraal`, `fr-beeld`, `fr-browser` volledig met `--perf`, `browser-smoke`, `les-browser` (44 paren), `npm run build` met `build:site`. Geen landenmap in `dist`.

**Mutaties, alle rood:** M1, M2, M3, M4, M6, M7, M8, M9, M10, M11, M13, M14, M15, M17, M18, M19 en M20. Oude bouw rood op crit. 3 (25/44), 4 (76/88) en 6. Niet door mij gedraaid: M5, M12, M16.

## FAIL-redenen
**F1 (P1, UI-rij): in de Goudronde ligt de teller onder de knop "Volgende".** Bij aanwijzen, na het antwoord, op 1080x810 en 1440x900 met aanraking. "Vraag 1 van 10 · Alles goed = goud" loopt 20 px onder de knop (7 tot 10 px hoog), het woord "goud" is half weg. Op 810x1080 niet. In de oude bouw was er op geen enkel formaat overlap: dit komt door de nieuwe regel met `flex-wrap:nowrap` en `white-space:nowrap` op `#ninoGoldHead` in `src/compat/land-shell.mjs`. Reproductie: alle hoofdstukken op stage 3, `startRouteLesson('city1','gold')`, eerste vraag goed beantwoorden.

**F2 (P1, crit. 5): goud schrijven is niet gemeten, en ziet er rommelig uit.** Het contract vraagt goud met aanwijzen én schrijven. `lesRun` stopt na `itemIds.length` vragen, precies de aanwijshelft; de regel meldt zelf `(aanwijzen en schrijven door elkaar: point)` en telt toch als OK. Eigen meting (hoofdstuk 1): de plekken zijn vrij en de balk is 132 px. Maar de badge "Goudronde" valt onder het invoerveld, tegen de onderrand van de balk, en de vraag schuift tegen de bovenrand: voor deze stand is geen regel geschreven. Nodig: de meting doorlopen tot het einde, eisen dat beide vormen voorkomen, en de badge een vaste plek geven.

**F3 (P2, wel een letterlijke overtreding van de UI-rij): "Eiland en gebergten" past niet in zijn knop op Toets.** `scrollWidth` 145 > 143 (1080x810), 132 > 127 (810x1080), 170 > 163 (1440x900); de letters lopen over de rand. In de release 0 gevallen. Bestond al in BL-080 en is toen door de evaluator gemist. `fr-browser` meet `scrollWidth` niet op deze schermen en het rapport heeft geen UI-rij.

## Beoordeling van de afwijkingen
- **Goudronde-balk verlaagd:** terecht idee. De oude balk wisselde van hoogte (121 en 157 px, 104 en 134 px op 810x1080); nu vast 104 px. De uitvoering is niet af (F1, F2).
- **Zoomblokje onder de kaart (muis):** akkoord. Het contract staat een wijziging toe als de meting een bedekte plek vindt, en die was er. Het blokje bedekt niets en staat los onder de kaart.
- **Boekbladzijden vervangen:** binnen het contract. Bundel 0 zegt: Italiaans landschap of tekst buiten tabel N vervang je ook. Geen uploadslot, dus BL-081 moet dit weten. De voortgang noemt ze nog "blijft"; het rapport klopt.

## P2
1. **Meting telt alleen het zichtbare deel van een vlak.** Dat wijkt af van de contractdefinitie. Hier onschadelijk: mijn strenge meting geeft dezelfde uitkomst.
2. **Meting mist sommige panelen:** groter dan 40% van het scherm, of gemaakt met `::before`/`::after`. Een wit vlak over 80% van het scherm als `::after` met `pointer-events:none` bleef groen.
3. **Meldingstempel wordt tijdens de animatie gemeten** (264 px in plaats van 128). De uitkomst blijft goed.
4. **Pizzadoos met Pisa en Italiaanse vlag** blijft bewust (D5), maar het rapport noemt hem niet; het contract vraagt dat wel.
5. **Nino met medaille heeft een groen-wit-rood lint.** Valt onder "Nino blijft", maar het is een Italiaanse vlagkleur bij de beloning. Ook "Benissimo!", "Perfetto!" en "Andiamo!" blijven. Voorleggen aan Dennis bij D5.
6. **Andorra en Monaco hebben geen pen** op hun hoofdstukpagina; het contract zegt pennen = aantal punten. De bouwer volgt de Italiaanse logica (alleen stedenhoofdstukken).
7. **Miniaturen bg01, bg02 en bg04 lijken niet op hun achtergrond:** de heuvelhoogte schaalt niet mee, dus steile bergen in plaats van heuvels.

Buiten scope opgemerkt (→ backlog-idee): kop "Mijn reisboekje" ligt over TOPO in het boek (ook in de release, volgens de bouwer).

Niet getest: WebKit, iPad 9, echt toetsenbord, uitslagscherm van de toets op beeld (wel alle beelden in de HTML bekeken).

Les: een meting die een mix eist, moet rood zijn als een van de vormen ontbreekt. Alleen de gevonden vormen in de regel zetten is niet genoeg.

---

# Evaluatie BL-083 (r2), 26-12-2026

VERDICT r2: FAIL

Getoetst: `local/BL-083`, HEAD `c3b99f5`, tegen de aanvulling van de regie (F1-F3) en de herhaling van de gates. Zelf gemeten in Chromium met eigen scripts buiten de repo: 2992 metingen op vier indelingen, met ook foute antwoorden in elke lesvorm. F1, F2 en F3 zijn zoals gevraagd hersteld. Het herstel van F2 geeft wel een nieuwe fout: bij goud schrijven ligt de melding over het antwoord van het kind (F4).

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| F1 | Teller niet onder "Volgende" | eigen script: tekst tegen knoppen, alle goudvragen, goed en fout; zelf bekeken | PASS | 0 overlap op 1080x810, 810x1080 en 1440x900 (aanraking). Zelfde script op de r1-bouw is rood op 88 van de 176 metingen (1080x810) |
| F2a | Goud schrijven wordt gemeten | `fr-browser`; mutatie | PASS | 44 aanwijzen en 44 schrijven op vier indelingen; goudhelft overslaan geeft exit 1 ("schrijven 0, verwacht 44") |
| F2b | Badge niet onder invoerveld of rand | eigen script; mutatie | PASS | 0 overlap, binnen de balk; badge terug naar rij 3 geeft exit 1 |
| F3 | "Eiland en gebergten" past op Toets | eigen script (tekst tegen knoprand), 3 formaten; zelf bekeken op 1080x810 en 810x1080 | PASS | 0 px buiten de knop, ook op Oefenen; mutatie `nowrap` geeft exit 1 (145>143) |
| UI | Geen overlappende tekst | eigen script; tweede script; zelf bekeken | **FAIL** | F4: 44/44 schrijfvragen in goud, op alle drie de aanraakformaten |
| 3 | Ontdekken vrij | eigen script | PASS | 44/44 op alle vier de indelingen |
| 4 | Namen schrijven vrij | idem, vraag, goed en fout | PASS | 44 plekken, 88/88 (goed) en 88/88 (fout) op alle vier; geen overlap |
| 5 | Aanwijzen vrij, balk vast | idem | **FAIL** | goed antwoord 88/88 op alle vier. Na een fout antwoord: F5 |
| 1 | Italië onaangeroerd | sha256 na `build:land`, `-- fr`, `npm run build`; git diff verboden paden | PASS | `28669e7a…` en `c6e76e9a…` gelijk; git diff exit 0 |
| 2 | Franse bouw herhaalbaar | 2x gebouwd | PASS | 2x `0fe51c5f…` (11.422.012 B) |
| 17 | Toegestane bestanden, marker | git diff sinds `b73db98` | PASS | 12 bestanden, alle toegestaan (contract door de regie); geen assert afgezwakt; beide markers goed; 12 screenshots onder 250 kB |
| OPS | STATE en RUNLOG | gelezen | PASS | STATE 60 regels; RUNLOG "r1 FAIL, r2 volgt", zoals de regie vroeg. Na dit oordeel bijwerken |

**Gates (exit 0):** `npm test` (na `git fetch --tags`), `lint`, `test:fr`, `test:artifact`, `fr-spelen` met `fr-beeld`, `land-shell` met `neutraal` (25), `fr-browser` volledig (293 OK), `browser-smoke`, `les-browser`, `npm run build`, `build:site`.

## FAIL-redenen
**F4 (P1, UI-rij, nieuw door het herstel van F2): bij goud schrijven ligt de melding over het ingevulde antwoord.** Na Controleer valt de melding ("Goed geschreven!" of "De juiste naam is Lille. Deze proef is nog niet foutloos.") 22 px over het invoerveld van 48 px. De bovenste helft van het getypte antwoord is weg, en erboven staat een lege rij. Bij alle 44 schrijfvragen, goed en fout, op 1080x810, 810x1080 en 1440x900 met aanraking. Muis: niet.
- Gemeten op 1080x810: melding y 735-761, invoerveld y 739-787. In de r1-bouw 17 px ruimte (8 px bij een melding van twee regels). In gewoon Namen schrijven ook nu 17 px.
- Oorzaak: `.ninoGoldRound[data-focus-task=write] … #message{grid-area:2/1/4/2}` in `src/compat/land-shell.mjs`. De melding loopt over rij 2 en 3 en komt in het midden te staan, terwijl het invoerveld in rij 3 blijft.
- Let op bij het herstel: rij 2 is 26 px, maar op 810x1080 was een lange melding in r1 44 px hoog (twee regels).
- Reproductie: hoofdstuk 1 op stage 3, `startRouteLesson('city1','gold')`, vijf keer aanwijzen, daarna een naam typen en Controleer.
- Waarom `fr-browser` groen bleef: `GOLDGEO` vergelijkt alleen badge en teller met de rest, niet de melding met het invoerveld. De screenshot van de bouwer toont alleen de stand vóór het antwoord. Nodig: alle zichtbare delen van het blad onderling vergelijken, ook na goed en fout, met een mutatie als bewijs.

**F5 (P2, crit. 5 letterlijk): de balk wordt hoger na een fout antwoord bij Aanwijzen.** Crit. 5 vraagt één hoogte (± 1 px), vóór en na het antwoord.
- Gewoon Aanwijzen: 104 wordt 118 px bij 5 van de 44 (Groot-Brittannië, Middellandse Zee, Atlantische Oceaan, Golf van Biskaje, Nauw van Calais) op 1080x810 en 1440x900. Op 1080x810 is de Middellandse Zee dan 94,7% vrij in plaats van 95%. **Dit zat ook in de r1-bouw en heb ik in r1 gemist.**
- Goud aanwijzen, na elk fout antwoord: 104 wordt 112 px op 1080x810 en 1440x900 (r1-bouw op 1080x810: 106) en 106 px op 810x1080. Na een goed antwoord 1 of 2 keer. De teller op twee regels maakt dit iets groter.
- De kaartschaal verandert niet. `fr-browser` ziet het niet: Aanwijzen en goud worden daar alleen met goede antwoorden gemeten, en bij goud wordt de balkhoogte niet getoetst.

Voor de regie: F4 moet hersteld worden. F5 is klein en bestond al; herstellen of uitdrukkelijk doorschuiven naar BL-084 is een besluit van de regie.

Buiten scope opgemerkt (→ backlog-idee): de stempelmelding ligt over Controleer en Volgende tot het kind op "Later" tikt (ook in de r1-bouw).

Niet getest: WebKit, iPad 9, echt schermtoetsenbord, crit. 14 (design-critic), `fr-browser --perf`. Van de mutaties alleen de vier van dit herstel opnieuw.

Les: meet na een herstel elke toestand van het scherm (vraag, goed, fout) en alle delen onderling, niet alleen het deel dat fout was.

---

# Evaluatie BL-083 (r3), 26-12-2026

VERDICT r3: PASS

Getoetst: `local/BL-083`, HEAD `4fbeb1b`, tegen "Aanvulling regie 26-12 (2e herstelronde)" en de herhaling van de gates. Zelf gemeten in Chromium met eigen scripts buiten de repo: 2992 metingen op vier indelingen, goede en foute antwoorden. F4 is hersteld. F5 is naar BL-084 verschoven en telt hier niet mee. Eén nieuwe P2 (F6): bestond al vóór BL-083, geen FAIL-grond.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| F4 | Melding raakt niets bij goud schrijven | eigen script: melding, vraag, invoerveld, badge, teller en knoppen onderling, na goed en fout; zelf bekeken | PASS | 0 overlap bij 44/44 goed en 44/44 fout op 1080x810, 810x1080, 1440x900 aanraking en muis. Ook 0 bij een tikfout en een leeg antwoord |
| F4 | Lange melding op 810x1080 | echte meldingen en een ingespoten melding van 2 regels | PASS | 13 van de 44 echte foutmeldingen zijn daar 2 regels: 36 px hoog, 2 px boven het veld, veld 48 px, niet afgekapt |
| F4 | Balk ≤ 132 px | idem | PASS | 132 px in elke toestand, drie aanraakformaten |
| F4 | `fr-browser` ziet de fout | oude `grid-area:2/1/4/2` teruggezet in een kopie van de HTML, 810x1080 | PASS | exit 1: "message over inputWrap", "message over answer", 44/44 fout bij goed én bij fout |
| F1, F2 | Teller en badge vrij, goud volledig | eigen script | PASS | per indeling 44 aanwijzen en 44 schrijven; 0 overlap |
| F3 | "Eiland en gebergten" past | eigen script, Toets en Oefenen, 3 formaten | PASS | 0 px buiten de knop |
| 3 | Ontdekken vrij | eigen script | PASS | 44/44 op alle vier |
| 4 | Namen schrijven vrij | eigen script | PASS | 88/88 (goed) en 88/88 (fout) op alle vier |
| 5 | Aanwijzen en goud vrij | eigen script | PASS | Aanwijzen 88/88 na goed op alle vier. Goud 176/176 op de drie aanraakformaten. Uitzonderingen: F5 en F6 |
| 1 | Italië onaangeroerd | sha256 na `build:land`, `-- fr`, `npm run build`; git diff verboden paden | PASS | `28669e7a…` en `c6e76e9a…` gelijk; git diff exit 0 |
| 2 | Franse bouw herhaalbaar | 2x gebouwd, en na alle gates | PASS | steeds `8ff25787…` |
| 17 | Toegestane bestanden, markers | git diff sinds `74a094b` en sinds r2 | PASS | alles op de lijst (contract door de regie); geen assert afgezwakt; markers goed; 12 screenshots onder 250 kB |
| OPS | STATE en RUNLOG | gelezen | PASS | STATE 60 regels; RUNLOG "r1 FAIL, r2 FAIL, r3 volgt". Na dit oordeel bijwerken naar `r3 PASS` |

**Gates (exit 0):** `npm test` (na `git fetch --tags`), `lint`, `test:artifact`, `test:fr`, `fr-spelen`, `land-shell` met `neutraal` en `fr-beeld`, `browser-smoke`, `les-browser` (44 paren), `fr-browser` volledig (301 OK, 0 FOUT), `npm run build`, `build:site`.

## FAIL-redenen
Geen.

## P2 (→ BL-084)
**F5, opnieuw gemeten, ongewijzigd.** Gewoon Aanwijzen wordt na een fout antwoord 104 → 118 px bij dezelfde 5 van de 44 (1080x810 en 1440x900); de Middellandse Zee is dan 94,7% vrij op 1080x810. Goud aanwijzen na fout: 112 px (1080x810, 1440x900) en 106 px (810x1080).

**F6 (nieuw gevonden, bestond al): met de muis blijft de pagina bij goud geschoven staan na het scherm "Volgende ronde".** Op 1440x900 met muis staat de pagina daarna 79 px of meer naar beneden en valt de bovenkant van de kaart buiten beeld. Bij schrijven in hoofdstuk Buurlanden is Groot-Brittannië dan 72% en Duitsland 89% in beeld, in plaats van 95%. Overige 42 schrijfplekken en alle 44 aanwijsplekken: goed.
- Geen FAIL-grond: crit. 5 eist "niet slechter". De bouw van vóór BL-083 geeft exact dezelfde 72% en 89%, plus twee plekken die BL-083 heeft opgelost. Ook de Italiaanse release schuift. Er ligt geen paneel over de plek, het land blijft herkenbaar en terugschuiven kan.
- **Correctie op r2:** deze metingen stonden al in mijn r2-data, maar ik heb ze toen niet gemeld. `fr-browser` ziet het niet, want die telt alleen het zichtbare deel van een vlak (P2-1 uit r1). Daar noemde ik dat "onschadelijk"; bij muis en goud klopt dat niet.
- Voorstel: na de pauze terug naar boven schuiven, en het deel buiten beeld meetellen in `fr-browser`.

**Rapport van de bouwer klopt op één punt niet:** het zegt dat de echte meldingen op 810x1080 op één regel passen. 13 van de 44 nemen twee regels. De oplossing vangt dat goed op.

**Grens van de oplossing:** een melding van drie regels wordt afgekapt (max. 36 px). Geen huidige melding is zo lang; let hierop bij nieuwe teksten of een ander land.

Buiten scope opgemerkt (→ backlog-idee): "Margherita verdiend!" kan over de volgende vraag heen verschijnen, als het kind al doorgetikt heeft.

Niet getest: WebKit, iPad 9, echt schermtoetsenbord, crit. 14 (design-critic), `fr-browser --perf`. Van de mutaties alleen die van F4 opnieuw.

Les: lees bij een eigen meting alle foutsoorten, niet alleen de eerste twaalf; F6 stond al in de r2-data.
