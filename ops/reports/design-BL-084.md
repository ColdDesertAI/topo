# Design-review BL-084 (crit. 10): Frans spel, 27-12-2026

**Oordeel: NIET KLAAR.** P0 0, P1 2, P2 3. Crit. 10 eist geen nieuwe P0 of P1 en is dus nog niet gehaald.
**Cijfer: 6,5** (gekalibreerd). Vorige review: **5,5**; de 6,5 stond daar alleen als verwachting. Met beide P1's opgelost verwacht ik ongeveer 7.
**Directe link op 15-01: verdedigbaar als speeltest, onder voorwaarden** (zie onder).

Bekeken: HEAD `8be5030`, Franse bouw `6daaf9bc…`, in Chromium met aanraking op 1080x810, 810x1080, 1366x1024 en 1280x800. Het toetsenbord is nagebootst: zichtbare hoogte 410, 760, 560 en 400 px; de laatste twee zijn mijn eigen aanname. Niet getest: Safari, een echte iPad en een echt toetsenbord. `fr-browser` is niet opnieuw volledig gedraaid.

## Top 5
1. **P1: na "Zoom op hoofdstuk" verdwijnt de gevraagde plek zodra het toetsenbord opengaat.** Bij Namen schrijven is één tik op die zichtbare knop genoeg. Daarna is op 1080x810 nog 2 van de 14 steden zichtbaar en op 810x1080 10 van de 14; met het toetsenbord dicht zijn het er steeds 14. De zoomknoppen zijn dan verborgen, dus het kind moet eerst het toetsenbord sluiten. De oude bouw had hier ook verborgen plekken (Bordeaux), maar Calais was daar wel zichtbaar en nu niet.
   De test ziet dit niet: die start Namen schrijven altijd met heel Frankrijk in beeld. De gewone route (Ontdekken, Aanwijzen, Namen schrijven) is wel goed, want het resultaatscherm zet de kaart terug.
   Oorzaak: `resize()` in de camera past bij `chapter` en `manual` niet opnieuw als het toetsenbord open is.
   Fix (in `land-shell.mjs`): toon bij `data-fr-kb=true` altijd heel Frankrijk en zet na het sluiten de oude zoom terug. Toets: crit. 2 herhalen na "Zoom op hoofdstuk" en na "+". "+" heb ik niet gemeten, maar het loopt door dezelfde code.
2. **P1: liggend met toetsenbord open is de gevraagde plek vrij, maar nauwelijks te zien.** De kaart is 319x254 px (9% van het scherm). De paarse stip is 4,1 px, met rand ongeveer 7 px, net zo groot als de rode stippen; dicht is dat 8,1 px. Landnamen zijn 4,1 px. Dit raakt elke stedenvraag op een liggende iPad 9. Staand blijft de stip 8,4 px en is het goed.
   Fix: geef stippen in deze stand een vaste schermmaat: gevraagde plek minstens 14 px met witte rand, andere 7 tot 8 px. Verberg de landnamen in deze stand. Toets: schermmaat van de gevraagde stip.
3. **P2: "Namen schrijv…" is afgekapt in de lesbalk** op 1080x810 en 1280x800, als de knop Goud erbij staat, ook als dit de actieve stap is.
   Fix: minder binnenruimte in de stappen, of afgeronde stappen als alleen een vinkje (zoals staand al gebeurt). Neem `.v3LesStepName` op in de afkaptoets.
4. **P2: de melding is zwakker dan de vraag, en "Controleer" heeft de verkeerde kleur.** 28 / 22 / 16 px is gehaald. Maar na een fout staat het belangrijkste ("Gezocht: Lyon") in 16 px in een smalle roze strook, waar net een vraag van 22 px stond. "Controleer" is terracotta, 15 px; andere hoofdknoppen zijn violet, 18 px.
   Fix: plaatsnaam in de melding vet en 20 px, strook minstens 40 px hoog; "Controleer" violet en 18 px.
5. **P2: de onderbalk past niet in het frame en de achtergrond is onrustig.** Liggend steekt de balk onder de framelijn uit en loopt de lijn door de balk, op 1280x800 zelfs door "Controleer". De harde horizon met losse witte strepen leest als een laadfout. Staand is er een leeg vlak van ongeveer 130 px boven de kaart.
   Fix: balk minstens 8 px binnen het frame, geen framelijn erdoor, egaal verloop zonder strepen, kaart staand bovenaan.

## Per toets
| Toets | Oordeel |
|---|---|
| Toetsenbord open | Gewone route: plek, vraag, veld en knop in beeld. Niet na zoomen (1); liggend te klein (2) |
| Aanwijzen, kaart van het scherm | 39,4% (1080x810), 38,0% (810x1080), 41,3% (1366x1024), 25,3% (1280x800). Iets onder 45% voor iPad verdedigbaar; K1 wacht op Dennis. 1280x800 is te klein, maar geen iPad 9-blokkade |
| Vaste balk | Goed: vraag en antwoord op dezelfde plaats. In goud staat "Volgende" weer vrij van de rand |
| Kaartknoppen | Goed: op 1366x1024 en 1280x800 niet meer over de kaart |
| Leerlingtekst | 28 / 22 / 16 px gemeten. Goed voor groep 6-8; alleen de melding mag sterker. Goudteller is 13 px, precies de ondergrens |
| Tikdoelen | Geen knop of veld onder 44 px in de bekeken lesschermen |
| Nino | Portret goed en onveranderd |

## Sinds BL-080
De drie P1's van toen zijn weg: leerplekken vrij bij Ontdekken, neutrale stempels in plaats van Rome, en de conceptbalk is een klein label. Rivieren zijn rustiger en Reis heeft een kustrand met schaduw. Het spel is nu rustig en duidelijk, maar nog weinig speels: zonder Franse beelden mist de sfeer van het Italiaanse Golden Screen (`docs/qa/v3-stijlbeeld/final/les-ipad-liggend.png`).

**Eerste ingreep van een topdesigner:** maak de gevraagde plek altijd de duidelijkste stip op het scherm, bij elke zoom en elke kaartmaat.

## Directe link op 15-01
Ja, als speeltest voor een kleine, bekende groep, met "Concept" zichtbaar. Niet als lancering of in het portaal. Voorwaarden:
1. Punt 1 en 2 opgelost en opnieuw getoetst.
2. Namen schrijven gespeeld op een echte iPad 9 in Safari, liggend en staand, ook na zoomen.
3. Akkoord van Dennis.

Punten 3 t/m 5, de Franse beelden en 1280x800 mogen na 15-01.

## Herstel 27-12 (builder, na deze review; nog niet opnieuw getoetst door de design-critic)
- **P1-1:** `K-camera-toetsenbord` (Franse land-shell): bij `data-fr-kb=true` heel Frankrijk, na sluiten de oude zoom terug. `fr-browser --only kbzoom`: 1080x810 en 810x1080, na "Zoom op hoofdstuk" en na "+" 2x, 44 plekken. Eerst rood (15/44 en 6/44 zichtbaar; zoom 34/44 terug), nu groen.
- **P1-2:** met toetsenbord open gevraagde stip 15 px met witte rand, andere stippen 7,5 px, landnamen weg. Eerst rood (laagste 2,9 px; 88 metingen met namen), nu groen.
- **P2-3** (stapnaam afgekapt), **P2-4** (melding 20 px vet bij Aanwijzen, Controleer violet 18 px) hersteld; **P2-5** niet aangepakt. Niet getest: Safari, echte iPad, echt toetsenbord (alleen nagebootst).
