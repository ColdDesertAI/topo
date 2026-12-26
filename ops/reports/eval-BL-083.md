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
