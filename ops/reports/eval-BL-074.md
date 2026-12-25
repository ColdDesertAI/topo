VERDICT: FAIL

# Evaluatie BL-074, ronde 1 (25-12-2026)

Getoetst: `local/BL-074`, HEAD `71d6f11`, basis `origin/main` `c772e89` (contract en `lands-sync.js` daar gelijk aan `$START` `8084836`). Alles zelf gedraaid.

**Kort:** de reparatie, de kopieën en de browsertest zijn in orde. Alleen het iPad 9-testblad (crit. 11) is dat niet: stap 7 is niet te beantwoorden met wat het blad laat aflezen. Dat is een kleine correctie in één document; er hoeft geen productcode of test te veranderen.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Beschadigde P en E wissen geen geldige toetsen | `lands-sync.test.mjs` 3x; M1 | PASS | 3x groen; oude voorwaarde terug = 2 fail |
| 2 | Verder niets anders in `reconcile` | 224 toestanden oud/nieuw (script van de bouwer nagelezen, oude versie zelf uit `origin/main` vergeleken) | PASS | 4 verschillen, alle in de bedoelde rij (zie hieronder); diff 1 regel |
| 3 | Rollback van twee sleutels | test; M2, M3 | PASS | beide mutaties rood op de nieuwe test |
| 4 | Kopieën beide richtingen | K1, K2; M4, M6 | PASS | groen, 0 skip; M4 rood op K1 en K4, M6 op K2, K3 en K5 |
| 5 | Kopie heeft de oude vorm | K3, K5; M5; eigen vergelijking | PASS met gemelde afwijking | R en L byte-gelijk op `savedAt` na; K5 niet letterlijk, zie hieronder |
| 6 | Afwijkende kopieën als de release | K4, K6 | PASS | 10 varianten, status en stand gelijk aan R |
| 7 | Reload en overstap | `overstap-browser.mjs` 2x, B1-B6; M7, M9, M10 | PASS | 2x exit 0; mutaties rood |
| 8 | Echte bestanden heen en terug | idem, B7-B9; M8 | PASS | 2x exit 0; M8 rood op B8 |
| 9 | Schoon, eerlijk over WebKit | uitvoer, rapport, omgeving | PASS | 0/0/0; server-sha256 gelijk; `WebKit: niet getest (<reden>)` in uitvoer en rapport; reden klopt (alleen Chromium aanwezig); geen ongeteste WebKit-code |
| 10 | Downloads geldig | `backup-check.mjs` | PASS | 3 kopieën (2x R, 1x L), 3x exit 0, 1 uitslag, profiel schema 1 |
| 11 | Testblad klaar voor gebruik | zelf droog gelopen in Chromium 1080x810, met echte klikken op navigatie en knoppen | **FAIL** | (a) (b) (c) in orde; (d) stap 7 niet te beantwoorden, stap 10-11 missen een scherm |
| 12 | Vangnetten | `npm test`, `test:artifact`, unit 3x, browser 2x, smoke | PASS | alle exit 0; 4x 30 orakels; artifact 76/76; unit 3x 35/35; browseruitvoer 2x identiek; smoke byte-gelijk. `npm test` heeft 1 skip buiten de orakels: de bestaande opt-in `--rebuild` in `nino-art.test` |
| 13 | Levering en beschermde bestanden | sha256, `git diff --quiet`, lint | PASS | release `28669e7ac66b...63b6a6`, 30559350 B; exit 0; lint 0 |
| 14 | Artefact deterministisch, niet groter | meerdere builds | PASS | land steeds `c98b171e3dd6...5f902e`, 30575192 B; -41 B = `lands-sync.js` 6274 -> 6233. Beginwaarde 30575233 B uit het bouwersrapport, niet opnieuw gebouwd |
| 15 | Mutaties | M1-M10 zelf, in kopieën buiten de repo | PASS | 10 van 10 rood. M9 valt al bij de B1-reload (herkomst), niet pas bij B2 |
| 16 | Alleen toegestane bestanden | `git diff --name-only origin/main..HEAD` | PASS | 11 paden, alle toegestaan; alleen de BL-074-rij; geen assert afgezwakt |
| 17 | Eindmarker | `head -1`, `merge-base` | PASS | 2x `STATUS: DONE ed873c48...`, voorouder van HEAD |
| UI | n.v.t. | smoke | PASS | schermen byte-gelijk |
| OPS | STATE en RUNLOG | gelezen | PASS | STATE 58 regels; RUNLOG-regel heeft `r? volgt`, in te vullen als `r1 FAIL → ...` |

## FAIL-redenen (concreet, reproduceerbaar)

**P1-1 Stap 7 van het testblad is niet te beantwoorden (crit. 11d).** Het contract schrijft "pizzapunten" voor. De bouwer verving dat door Dagdoel, en dat stopt bij 8. Na stap 2 staat het al vol. Gemeten bij het volgen van de stappen:

| Moment | Dagdoel (blad) | Regels onder Toetsen (blad) | Teller met pizzapunt op Reis |
|---|---|---|---|
| na stap 2 | 8 / 8 | 1 | 3 / 24 |
| stap 6, R | 8 / 8 | 2 | 9 / 24 |
| stap 7, L na 3 vragen in R | **8 / 8** | **2** | **12 / 24** |

- Wie het blad volgt ziet bij "Tellen die mee?" geen verschil, ook als alles werkt. Omgekeerd valt verlies van losse vragen in stap 3, 5, 6, 10 en 11 niet op. Dat is juist wat M1b op de iPad moet bewijzen.
- De droogloop van de bouwer zag dit niet, omdat die de interne waarde `progressSnapshot().good` vergeleek. De vervanging staat ook niet onder "Afwijkingen" in het rapport.
- **Herstel:** laat in stap 2, 3, 5, 6, 7, 10 en 11 de teller rechtsboven op **Reis** (`x / 24`) noteren, plus het aantal toetsen. Zet in stap 7 "vóór" en "na" (3 erbij; bij 24 begint de teller opnieuw en komt er een Vespa-rit bij).

**P1-2 Stap 10 en 11 slaan een scherm over (crit. 11d).** In een nieuw privétabblad opent eerst "Ciao! Ik ben Nino. Hoe mag ik je noemen?". Dat blokkeert Instellingen: een echte klik erop faalt. Het blad noemt dit niet en vraagt daarna "Vraagt Nino niet hoe je heet". Een lezer die het scherm net zag, antwoordt dan "nee" zonder dat er iets mis is. De droogloop klikte via code door het scherm heen.
- **Herstel:** eerst "tik op Start meteen", en de naamvraag uitdrukkelijk pas ná terugzetten en herladen. Noem ook de vraag "Deze reservekopie vervangt je huidige voortgang. Doorgaan?" → OK.

## Oordeel over de gevraagde punten
- **K5-afwijking: aanvaardbaar.** Een rondje van alleen de release, zonder land-artefact, geeft dezelfde afwijking. Eigen vergelijking van elk veld: geen andere waarden, geen ontbrekende sleutels, alleen de volgorde binnen `progress.route.items`. R en L zijn na dezelfde import byte-gelijk. De letterlijke eis is dus niet haalbaar zonder de beschermde release te wijzigen. De regie moet de tekst van crit. 5 hierop aanpassen.
- **224 toestanden: klopt.** Er verandert één situatierij, met 4 toestanden: P onleesbaar x E onleesbaar of ongeldig x `lands.it` "alleen E" of "P ongeldig, E geldig". Alle vier gaan van `onleesbaar` naar `hersteld`. "1 regel" slaat op de coderegel, niet op één toestand.
- **Testblad voor een niet-technisch persoon: nog niet.** Structuur, 12 antwoordregels en uitslagtabel zijn goed. P1-1, P1-2 en de P2's 1-4 staan in de weg.
- **Terugkeer van het kopiebestand: deels.** Goed: "wacht op binnen" en de controle terwijl Dennis erbij is. Er ontbreekt hoe je het bestand vindt en verstuurt (P2-2). Daar ging het in december mis.
- **WebKit: eerlijk benoemd** in scriptuitvoer, rapport, STATE en RUNLOG. Het blijft een echt restrisico tot de iPad-test.

## P0
Geen.

## P2 (blokkeren niet; 1-4 graag in dezelfde correctie)
1. Beide kopieën heten `topo-voortgang-<datum>.json`. Het blad zegt niet welke uit L en welke uit R komt. Stap 10, stap 11 en de tabel "uit L / uit R" vragen dat wel. Voorstel: hernoem na elke download, of noteer de volgorde.
2. Stap 8-9 leggen niet uit: Safari vraagt om te downloaden, het bestand komt in Bestanden → Downloads, daarna Deel → AirDrop → Mac mini. Dit iPadOS-gedrag is hier niet getest.
3. Het menu toont liggend alleen pictogrammen, terwijl het blad "tab Voortgang" en "Instellingen" noemt. Voeg toe: staafjes en tandwiel. De lijst Toetsen staat onder de vouw (840+ px bij 810 hoog): "scroll naar beneden".
4. Stap 12 "Is alles leeg?": naam en pizzakeuze blijven bewust staan. Noem dat, anders volgt een onterechte "nee". Dat het tabblad van stap 11 al op R staat en dat er een bevestiging komt, mag er ook bij.
5. Voorbereiding: de server houdt de terminal bezet; de `curl`-regels moeten in een tweede venster.
6. K5 sorteert de sleutels van de hele kopie. Daardoor kan ook een andere volgordewijziging elders doorglippen. Beperk het tot `progress.route.items`. De tekst zegt nu `progress.items`; dat pad klopt niet.
7. STATE noemt BL-073b nog "wacht op evaluator", terwijl die gemerged is (#155).

## Buiten scope opgemerkt (→ backlog-idee)
- De bestandsnaam van een kopie bevat geen tijd. Twee kopieën op één dag zijn daardoor niet te onderscheiden.
- Bouwerswaarneming, niet nagemeten: na Wis voortgang houdt L tot herladen een route zonder hoofdstukken.

## Les
- Loop een testblad droog met alleen wat de tester ziet en aantikt. Interne waarden en klikken via code verbergen een volle teller en een blokkerend scherm.

## Niet getest
WebKit/Safari, iPadOS, AirDrop, Bestanden en privétabbladen op een iPad. Er is geen PR of preview-link (DoD), want pushen was niet toegestaan.
