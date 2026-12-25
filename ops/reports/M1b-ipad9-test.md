# M1b — iPad 9-test reservekopieën en overstap release ↔ land-artefact

Testblad voor BL-074 (laatste opslagdeel van M1b). Lokaal via de Mac mini, **geen deploy**. De echte voortgang op `ninotopo.nl` wordt niet geraakt (andere herkomst).

| | Adres | Wat |
|---|---|---|
| **L** | `http://mac-mini.local:8787/lands/it/index.html` | land-artefact (de nieuwe motor) |
| **R** | `http://mac-mini.local:8787/html/TOPO-V3-Italie.html` | huidige release (referentie) |

L en R komen van dezelfde server, dus van dezelfde herkomst (zelfde adres en poort). Safari geeft ze daarom dezelfde opslag. Dat is bewust: zo zie je of beide dezelfde voortgang lezen en schrijven. Werkt `mac-mini.local` niet, gebruik dan het IP-adres van de Mac mini (`ipconfig getifaddr en0`), voor L en R hetzelfde.

Verwachte sha256 (bouw `main` + BL-074 op de Mac mini; andere waarde = afwijking noteren en toch testen):
- L: `c98b171e3dd67214b8f1fdad5aebcf691cb8b1f06e446d92f68e126b025f902e`
- R: `28669e7ac66b624ed7ce0ca740e7bce1388f3bb0375ce7b67ed431cf1463b6a6`

## Voorbereiding (regie, op de Mac mini, vóór Dennis begint)
Venster 1 (blijft bezet zolang de server draait):
```
cd ~/Code/topo/topo && git fetch --tags && git switch <branch met BL-074> && git pull --ff-only
npm ci && npm run build:land
shasum -a 256 output/lands/it/index.html output/html/TOPO-V3-Italie.html     # gelijk aan de waarden hierboven?
caffeinate -i python3 -m http.server 8787 --bind 0.0.0.0 --directory output
```
Venster 2 (de controles; open een tweede Terminal-venster, de server in venster 1 laat je niet typen):
```
curl -s -o /dev/null -w '%{http_code}\n' http://mac-mini.local:8787/lands/it/index.html
curl -s http://mac-mini.local:8787/lands/it/index.html | shasum -a 256       # wat de server echt levert
curl -s -o /dev/null -w '%{http_code}\n' http://mac-mini.local:8787/html/TOPO-V3-Italie.html
curl -s http://mac-mini.local:8787/html/TOPO-V3-Italie.html | shasum -a 256
```
Beide keer HTTP 200 en dezelfde hash als het bestand. Gebruik hetzelfde adres als in december: staat daar nog een oude save in Safari, dan is dat meteen de beste test (stap 2).

## Zo vind je alles op het scherm (iPad liggend)
Het menu links toont liggend **alleen pictogrammen**, geen woorden. Van boven naar beneden: **Reis** = kaartje, **Oefenen** = studentenhoedje, **Toets** = klembord, **Beloningen** = bekertje, **Voortgang** = staafjes. Onderin: **Instellingen** = tandwiel, daaronder het plaatje (Achtergrond), het vraagteken en de uitgang (niet gebruiken).
- **De teller** is rechtsboven op **Reis** (het kaartje): een pizzapunt met `x / 24`, ernaast de Vespa. Dit getal is wat je in dit blad volgt. Elk goed antwoord bij **Oefenen** telt er 1 bij; een toets verandert hem niet. Bij 24 begint hij opnieuw en komt er een Vespa-rit bij.
- **Dagdoel** en **TOETSEN** staan op **Voortgang**. Dagdoel stopt bij 8 / 8 en zegt daarna niets meer: volg daarom de teller, niet Dagdoel. De lijst TOETSEN staat onder de vouw: **scrol naar beneden**. Tel de regels (elke regel is één toets).
- Bij elke 8 goede antwoorden volgt een pizzafeest. Tik op **Verder** om door te gaan.
- **Instellingen** (tandwiel) opent een venster. Sluiten met **Sluiten** rechtsboven in dat venster.

## Wat Dennis doet (per stap ja of nee; bij elke "nee" een screenshot)
Schrijf bij elke stap de getallen op die staan. "Teller" is `x / 24` op Reis, "regels" het aantal regels onder TOETSEN. De cijfers in "Verwacht" zijn de verandering ten opzichte van de vorige stap (de start hangt af van wat er al in Safari staat).

| # | Wat Dennis doet | Verwacht | Antwoord |
|---|---|---|---|
| 1 | Instellingen van de iPad → Algemeen → Info: welke iPadOS-versie? | n.v.t. | versie |
| 2 | Open **R**. Staat er nog voortgang van december? Noteer eerst de teller en de regels. Als Nino vraagt "Hoe mag ik je noemen?": tik op **Start meteen**. Vul daarna bij Instellingen → Naam en favoriete pizza een naam in en onthoud die. Speel dan bij **Oefenen** (Namen schrijven) 3 vragen goed en doe één korte toets (Toets: tik eerst op **Alles** zodat alles uit staat, dan op **Eilanden**; Namen schrijven). Noteer daarna teller, Dagdoel en regels. | teller +3, regels +1 | ja/nee + teller en regels (vóór en na) |
| 3 | Open **L** in hetzelfde tabblad (alleen het adres aanpassen). Zelfde teller en zelfde regels als aan het eind van stap 2? Vraagt Nino niet opnieuw hoe je heet? | zelfde getallen; Nino vraagt niets | ja/nee + teller en regels |
| 4 | Speel in **L** 3 vragen aanwijzen en 3 namen schrijven en doe één korte toets. Draai de iPad één keer (liggend/staand) en weer terug. Werkt alles, en zijn teller en regels nog dezelfde? | teller +6, regels +1; bij 8 goede antwoorden een pizzafeest: tik op **Verder** | ja/nee + teller en regels |
| 5 | Herlaad **L**. Sluit Safari via de app-wisselaar en open **L** opnieuw. Zijn teller en regels nog dezelfde als na stap 4? | zelfde getallen als na stap 4 | ja/nee + teller en regels |
| 6 | Open **R** (adres aanpassen). Zelfde teller en regels als in stap 5? | zelfde getallen | ja/nee + teller en regels |
| 7 | Noteer de teller **vóór**. Speel in **R** 3 vragen goed (Oefenen, Namen schrijven). Open daarna **L**. Staat de teller 3 hoger dan vóór? | teller +3, in R en in L | ja/nee + teller vóór en na |
| 8 | **L** → Instellingen (tandwiel) → **Bewaar reservekopie**; tik zo nodig op Downloaden. Doe **daarna** hetzelfde in **R**. Beide bestanden heten `topo-voortgang-<datum>.json`. De **eerste** is dus uit L en de **tweede** uit R. Hernoem ze meteen in Bestanden (lang indrukken → Hernoem): voeg `-L` of `-R` toe aan de naam. Staan er twee bestanden? | 2 bestanden, herkenbaar als L en R | ja/nee |
| 9 | Open Bestanden → Downloads (op de iPad). Tik **Selecteer**, kies beide bestanden, tik **Deel** → **AirDrop** → de Mac mini. **Wacht op "binnen"** van de regie voordat je verder gaat. | regie meldt beide bestanden binnen | ja/nee |
| 10 | Open een nieuw **privétabblad** en ga naar **L**. Nino vraagt "Hoe mag ik je noemen?": tik eerst op **Start meteen**. Noteer teller en regels (leeg). Dan: Instellingen → **Zet reservekopie terug** → kies de kopie **uit R** (de `-R`). Bij "Deze reservekopie vervangt je huidige voortgang. Doorgaan?" tik **OK**. **Herlaad** de pagina. Pas nu: vraagt Nino hoe je heet (verwacht: nee)? Zijn teller en regels dezelfde als na stap 7? | teller leeg → gelijk aan stap 7; regels gelijk aan stap 7; Nino vraagt niets | ja/nee + teller en regels |
| 11 | Nog een nieuw privétabblad en ga naar **R**. **Start meteen**, noteer teller en regels (leeg), zet de kopie **uit L** terug (zelfde route en **OK** op de vraag) en **herlaad**. Is alles terug (zelfde teller en regels als bij stap 10)? | zelfde getallen als bij stap 10 | ja/nee + teller en regels |
| 12 | In datzelfde privétabblad: open **L** (adres aanpassen), kies **Wis voortgang** (Instellingen) en tik **OK** op de bevestiging. Open daarna **R** (adres aanpassen). Is de voortgang leeg (teller 0 / 24, Dagdoel 0 / 8, "Nog geen toetsen")? Naam en pizzakeuze blijven bewust staan. | teller 0 / 24, Dagdoel 0 / 8, geen toetsen | ja/nee |

Let op: elk privétabblad heeft zijn eigen opslag. Open L en R in stap 12 daarom in **hetzelfde** tabblad (adres aanpassen, niet een nieuw tabblad openen). Stap 11 staat in een ander tabblad dan stap 10; blijf in stap 12 in het tabblad van stap 11.

Duur: ongeveer 30 minuten. Elke stap komt overeen met een knop of scherm in de app: Reis (teller), Voortgang (Dagdoel, TOETSEN), Instellingen, de knoppen "Bewaar reservekopie", "Zet reservekopie terug" en "Wis voortgang".

Droog gelopen op 25-12 in Chromium (1080x810, echte klikken op menu, knoppen, Start meteen en bevestigingen; antwoorden getypt in het invoerveld; alleen "Aanwijzen" via code op de kaart). Gemeten verwachting vanaf een lege opslag: stap 2 teller 0 → 3 en 1 regel; stap 4 teller 9 en 2 regels; stap 7 teller 9 → 12 in R en in L; stap 10 en 11 beide 12 / 24 en 2 regels; stap 12 leeg. WebKit en iPadOS zijn niet getest: het bestand ophalen via Bestanden en AirDrop (stap 8-9) is niet op een echte iPad geprobeerd.

## Na de test (regie)
- `node tests/artifact/backup-check.mjs <bestand>` op **beide** AirDrop-bestanden, **terwijl Dennis er nog bij is** (in december kwam het bestand nooit aan). Verwacht per bestand exit 0, app `topo-italie`, version 1, progress schema 3, route schema 2, profiel schema 1 en ≥ 1 toetsuitslag.
- Vul de uitslagtabel hieronder in. Geen totaaloordeel "gelukt" in plaats van losse antwoorden: een "nee" wordt een backlogrij.

## Uitslag (leeg tot Dennis getest heeft)
| Veld | Waarde |
|---|---|
| Datum | |
| Tester | |
| iPadOS-versie (stap 1) | |
| sha256 L (gebouwd / geleverd) | |
| sha256 R (gebouwd / geleverd) | |

| Stap | Antwoord | Opmerking / screenshot |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
| 7 | | |
| 8 | | |
| 9 | | |
| 10 | | |
| 11 | | |
| 12 | | |

| Backup-check | Bestand | Exit | Opmerking |
|---|---|---|---|
| uit L | | | |
| uit R | | | |


_Aanvulling regie 25-12 (eval r2 P2-1): controleer de ingevulde naam uit stap 2 ook in stap 3, 10 en 11 via Instellingen → Naam en favoriete pizza; alleen dan bewijst die iets over het profiel._
