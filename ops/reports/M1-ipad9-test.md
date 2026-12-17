# M1 — iPad 9-test land-artefact · wo 9-12

Testlijst voor M1-exiteis 6 (`ops/contracts/BL-066.md` §M1-exitcheck). Lokaal via de Mac mini, **geen deploy**. De echte voortgang op `ninotopo.nl` wordt niet geraakt (andere herkomst).

## Voorbereiding (regie, Claude Code op de Mac mini, vóór Dennis begint)
```
cd ~/Code/topo/topo && git switch main && git pull --ff-only && git fetch --tags
npm ci && npm run build:land
sha256sum output/lands/it/index.html output/html/TOPO-V3-Italie.html   # noteer hieronder
python3 -m http.server 8787 --bind 0.0.0.0 --directory output
```
Werkt `mac-mini.local` niet op de iPad, gebruik dan het IP-adres van de Mac mini (`ipconfig getifaddr en0`).

| | Adres | Wat |
|---|---|---|
| **L** | `http://mac-mini.local:8787/lands/it/index.html` | land-artefact (de nieuwe motor) |
| **R** | `http://mac-mini.local:8787/html/TOPO-V3-Italie.html` | huidige release (referentie) |

L en R hebben dezelfde herkomst en dus dezelfde opslag. Dat is bewust: zo zie je of de motor exact dezelfde sleutels schrijft.

Voorcheck in de cloud op `main` `3b86287` (7-12): sha256 L `6e6ad4734c466e58f7d1290f17235559b81437517e6d783fe6960ed7b5f10252`, R `28669e7ac66b624ed7ce0ca740e7bce1388f3bb0375ce7b67ed431cf1463b6a6`. Bouw op de Mac mini moet dezelfde hashes geven; zo niet, noteer de afwijking hieronder en test toch (de evaluator vergelijkt vr 11-12).

## Wat Dennis doet (per stap ja of nee; bij nee een screenshot)
| # | Stap | Ja/nee |
|---|---|---|
| 1 | iPad 9 op hetzelfde wifi als de Mac mini, open **L** in Safari. Komt de kennismaking binnen een halve minuut in beeld? Maak een profiel. | |
| 2 | Oefen één hoofdstuk: 5 vragen aanwijzen met tikken en 3 namen schrijven. Draai de iPad één keer van liggend naar staand. Bedekt het antwoordpaneel niets, en kreeg je een pizzapunt? | |
| 3 | Maak één toets af. Staat de uitslag bij de voortgang? | |
| 4 | Herlaad de pagina. Sluit Safari via de app-wisselaar en open **L** opnieuw. Is alles er nog? | |
| 5 | Open **R**. Zie je dezelfde voortgang en dezelfde toetsuitslag? | |
| 6 | Terug naar **L**, exporteer de reservekopie en AirDrop het bestand naar de Mac mini. | |
| 7 | Open **L** in een privévenster, importeer de reservekopie uit Bestanden. Komen profiel en voortgang terug zonder foutmelding? | |
| 8 | Stuur de regie de acht antwoorden (en eventuele screenshots). | |

Duur: ongeveer 20 minuten.

## Na de test (regie)
- `node tests/artifact/backup-check.mjs <AirDrop-bestand>` → verwacht exit 0, app `topo-italie`, version 1, progress schema 3, route schema 2, profiel schema 1, ≥ 1 toetsuitslag.
- Uitslag + sha256 van de geteste L in `ops/STATE.md` (M1-exiteis 6). Een "nee" wordt een backlogrij met mijlpaal M1 en P0/P1, of gaat met expliciet akkoord van Dennis naar M1b.

## Uitslag
| Datum | Tester | sha256 L | Stappen 1–8 | backup-check | Opmerkingen |
|---|---|---|---|---|---|
| 14-12 (via Faris, 10:24) | Dennis | niet door tester bevestigd; klaargezette L was `6e6ad473…0252` (Hermes 11-12: L en R HTTP 200, hashes gelijk aan voorcheck) | **ja** als totaaloordeel ("Ja, test gelukt"); geen losse antwoorden per stap | **niet uitgevoerd**: geen AirDrop-bestand gevonden (Hermes 17-12, `~/Downloads`) | Geen nieuwe test gevraagd (lijn CoS 17-12). Restrisico: import/export en opslag-pariteit L↔R alleen geautomatiseerd getoetst (storage-parity, `backup-check` op fixture), niet met de iPad-kopie. |
