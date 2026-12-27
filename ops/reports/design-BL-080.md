# Design-review BL-080: speelbaar Frankrijk (26-12-2026)

**Oordeel: NIET KLAAR** voor de directe link op 15-01. Wel goed genoeg als interne speelversie.
**Cijfer: 5,5** (gekalibreerd; op onze gebruikelijke schaal zou dit ongeveer 8 zijn). Als P1-1 t/m P1-3 klaar zijn, verwacht ik ongeveer 6,5 tot 7.

Bekeken: de 12 screenshots en een kopie van de Franse HTML (sha256 9c8334520d48…) in Chromium, naast de Italiaanse land-HTML (c6e76e9a…). Geen echte iPad en geen Safari getest.

## Top 5
1. **P1: bij Ontdekken ligt de plek die het kind moet bekijken vaak onder het paneel.** Op 1080x810 bij 16 van de 44 plekken, op 810x1080 bij 13. Italië: 10 en 8 van de 44 die ik mat. Zes van de 14 Franse steden vallen eronder: Bordeaux, Lyon, Marseille, Montpellier, Toulouse, Nice. Bordeaux en Lyon zitten al in hoofdstuk 1. Het kind ziet een naam zonder plek en klikt door.
   Fix: zet Ontdekken in dezelfde lage balk (104 px) als Aanwijzen: naam links, "Bekeken, verder" rechts, pizzameter weg, kaart erboven. Toets: 44 van 44 plekken vrij op drie formaten.
   (Punten exact gemeten; bij vlakken en rivieren telt het midden van de omkadering.)
2. **P1: Italiaanse beelden leren iets verkeerds aan.** De beloning "Nieuw stempel: Steden 6–10" toont een stempel ROMA met Colosseum. Hoofdstuk 1 toont Florence. Dat is geen neutrale achtergrond meer, en een balkje van 13 px lost dat niet op.
   Fix: Franse stempels en scènes erin, of tot die tijd een neutraal stempel (nummer en hoofdstuknaam) en geen scènebeeld. Zet meteen de vlagstreep op blauw-wit-rood (`--v3-flag`); dat hoeft niet op BL-081 te wachten.
3. **P1: de conceptbalk bedekt de onderkant.** Op 1080x810 snijdt hij het vraagpaneel af precies onder "Goed gevonden!", en ook de Hulp-knop (nog 37 van de 48 px zichtbaar op Reis). Op 810x1080 raakt hij "Hoofdstukken" en rij 11.
   Fix: haal hem weg zodra de Franse beelden erin zitten. Blijft hij nodig, reserveer dan 28 px in de hele schil of maak er een klein label "Concept" bij het logo van.
4. **P2: rivieren hebben de verkeerde nadruk.** In de les zijn zes dikke, bobbelige lijnen het sterkste element, ook als de vraag over steden gaat. Op Reis zijn ze juist vaalgrijs op oker (ongeveer 1,2:1) en lijken ze vlekken.
   Fix: buiten de rivierhoofdstukken ongeveer 40% van de dikte, bij rivieren ongeveer 60%, gekozen rivier dik en violet. Het onzichtbare tikvlak blijft even groot.
5. **P2: Reis is vlak en rommelig vergeleken met Italië.** Italië heeft reliëf, witte kustrand en schaduw. Frankrijk is één okervlak, met losse rivieren en grenzen van buurlanden in de lucht, en Corsica verdwijnt voor de villa.
   Fix zonder reliëf: witte kustrand en slagschaduw op Frankrijk en Corsica; buurlijnen, stippelgrenzen en buitenlandse rivieren verbergen op Reis.

## Per toets
| Toets | Oordeel |
|---|---|
| Eén vraag, beeld, actie | Aanwijzen goed. Ontdekken niet (punt 1). Namen schrijven matig: paneel ligt over de halve kaart, pizzameter leidt af |
| Leesbaarheid groep 6-8 | Voldoende. Niets onder 13 px in de gemeten panelen, maar de vraag is 16 px en de feedback 14 px: klein voor het belangrijkste op het scherm. Liever 20 en 16 |
| Panelen en kaart | Reis en Aanwijzen hersteld: niets meer bedekt. De r2-meting dekt Ontdekken en Namen schrijven niet |
| Kaart ≥ 45% | Letterlijk niet gehaald bij Aanwijzen: 39% (1080x810), 38% (810x1080), 30% (1440x900). Italië 23% op 1080x810. Geen blokkade, wel een regel die we moeten herdefiniëren |
| Kleur | Tekst leesbaar. "Controleer" is terracotta terwijl andere hoofdknoppen violet zijn |
| Tikdoelen | Knoppen in de gemeten schermen ≥ 44 px; alleen de conceptbalk snijdt er een paar af |
| Nino | Portret goed en onveranderd |

## Mag wachten tot 29-01
- Echt reliëf, landmarks en Frans schoolblad.
- Voortgang op 1440x900: kaart is maar ongeveer 165 px breed (bestaat ook in Italië); lelijke afbrekingen "Rivieren G–/I" en "Buurlanden a–/e" (vast koppelteken lost het op).
- Schuine grenslijnen in zee: alleen tonen bij de zeehoofdstukken.
- Grotere vraagtekst, violette "Controleer", rustiger Namen schrijven.
- Titels als "Steden 1–5": duidelijk, niet speels. Namen als "Noord en west" werken beter.

## Wat goed is
De liggende kaart past Frankrijk beter dan Italië. Aanwijzen is rustig en meteen te begrijpen. Eén paarse knop wijst op Reis de weg.
