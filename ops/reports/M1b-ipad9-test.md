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
```
cd ~/Code/topo/topo && git fetch --tags && git switch <branch met BL-074> && git pull --ff-only
npm ci && npm run build:land
shasum -a 256 output/lands/it/index.html output/html/TOPO-V3-Italie.html     # gelijk aan de waarden hierboven?
caffeinate -i python3 -m http.server 8787 --bind 0.0.0.0 --directory output
curl -s -o /dev/null -w '%{http_code}\n' http://mac-mini.local:8787/lands/it/index.html
curl -s http://mac-mini.local:8787/lands/it/index.html | shasum -a 256       # wat de server echt levert
curl -s -o /dev/null -w '%{http_code}\n' http://mac-mini.local:8787/html/TOPO-V3-Italie.html
curl -s http://mac-mini.local:8787/html/TOPO-V3-Italie.html | shasum -a 256
```
Beide keer HTTP 200 en dezelfde hash als het bestand. Gebruik hetzelfde adres als in december: staat daar nog een oude save in Safari, dan is dat meteen de beste test (stap 2).

## Wat Dennis doet (per stap ja of nee; bij elke "nee" een screenshot)
| # | Wat Dennis doet | Antwoord |
|---|---|---|
| 1 | Instellingen van de iPad → Algemeen → Info: welke iPadOS-versie? | versie |
| 2 | Open **R**. Staat er nog voortgang van december? Speel 3 vragen en één korte toets. Noteer op de tab Voortgang het getal bij Dagdoel (bijv. 8 / 8) en het aantal regels onder TOETSEN. | ja/nee + 2 getallen |
| 3 | Open **L** in hetzelfde tabblad. Zelfde Dagdoel en zelfde aantal regels onder TOETSEN, en vraagt Nino niet opnieuw hoe je heet? | ja/nee |
| 4 | Speel in **L** 3 vragen aanwijzen, 3 namen schrijven en één korte toets. Werkt alles, ook na één keer draaien (liggend/staand)? | ja/nee |
| 5 | Herlaad **L**. Sluit Safari via de app-wisselaar en open **L** opnieuw. Is alles er nog? | ja/nee |
| 6 | Open **R**. Zelfde stand als in **L**? | ja/nee |
| 7 | Speel in **R** 3 vragen en open **L**. Tellen die mee? | ja/nee |
| 8 | **L** → Instellingen → Bewaar reservekopie. Doe hetzelfde in **R**. Staan er twee bestanden in Bestanden? | ja/nee |
| 9 | AirDrop beide bestanden naar de Mac mini en **wacht op "binnen"** van de regie. | ja/nee |
| 10 | Open een nieuw privétabblad, ga naar **L** en zet de kopie uit **R** terug (Instellingen → Zet reservekopie terug). Herlaad de pagina. Vraagt Nino niet hoe je heet, en komen Dagdoel en de regels onder TOETSEN terug? | ja/nee |
| 11 | Nog een nieuw privétabblad, ga naar **R** en zet de kopie uit **L** terug en herlaad. Is alles terug (zelfde als bij stap 10, nu met de stand van L)? | ja/nee |
| 12 | In datzelfde privétabblad: open **L**, kies Wis voortgang (Instellingen), open daarna **R**. Is alles leeg? | ja/nee |

Let op: elk privétabblad heeft zijn eigen opslag. Open L en R in stap 12 daarom in **hetzelfde** tabblad (adres aanpassen, niet een nieuw tabblad openen).

Duur: ongeveer 30 minuten. Elke stap komt overeen met een knop of scherm in de app: tab Voortgang, Instellingen, de knoppen "Bewaar reservekopie", "Zet reservekopie terug" en "Wis voortgang".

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
