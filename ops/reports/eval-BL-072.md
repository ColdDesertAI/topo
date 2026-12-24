# Evaluatie BL-072 (r1) — evaluator (Opus), 2026-12-24

VERDICT: FAIL

Twee criteria falen: **15c** (contractfout in het budget, geen productfout) en **8** (klein, één regel). Geen P0 of P1. Alle overige criteria PASS; de overstap zelf werkt zonder verlies.

HEAD `d99fe65`, `$START` = `1ded9e9`, branch `claude/project-thread-j96i6t`. Alles zelf gedraaid op Linux; mutaties en probes in een kopie buiten de repo. Werkboom na de tests schoon.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | 30 orakels, 4 doelen | `npm test` (bevat `test:characterization`), `npm run test:artifact`, diff gelezen | PASS | beide exit 0; 4× 30 pass, 0 fail, 0 skip; diff = alleen r. 9 van `storage-contract`; de referentie eist nog exact `KEYS` |
| 2 | Situatietabel | `lands-sync.test.mjs` + diff en testcode gelezen | PASS, met kanttekening | elke rij getest; F18/F19/F20/F21 = `already`/`migrated`/`overstap`/`lands-onleesbaar`. Vier toestanden passen in geen rij, zie Interpretaties |
| 3 | Voortgang uit `lands.it` | test + M7 | PASS | (a), (b), (c) waar; M7 rood |
| 4 | Idempotent | test + eigen probe F1–F21 3× | PASS | 156 toestanden; de repo-test draait de fixtures maar 1×, mijn probe 3×: 0 afwijkingen |
| 5 | Niets verloren | test + eigen probe F1–F21, M3, M4 | PASS | 0 afwijkingen; profiel en intro 0 operaties |
| 6 | Onbekende `topo-lands-v1` | test + M5 | PASS | 4 waarden × 3 schrijfacties, 0 `set`/`remove`; M5 rood |
| 7 | Schrijfvolgorde en spiegel | test + M1, M8, extra mutatie (mirror uit `commit`) | PASS | alle drie rood |
| 8 | Fouten in de opslag | test gelezen + eigen strikte probe (worp op elke `get`/`set`/`remove`, verkeerde `set`) | **FAIL (P2)** | nooit een worp en geen opgeslagen waarde verloren, maar bij een worp op de `get` van `topo-v3-toetsen-v1` is `progress` `null` terwijl P al gelezen en geldig was (`migrated`, `overstap`, `hersteld` met P geldig) |
| 9 | Overstap O1–O7 | `test:artifact` (13 pass) + testcode gelezen | PASS | echte acties, eigen proces per stap; M2 rood op O3 en O5, M6 rood op O5 |
| 10 | Andere landen, onbekende velden | test + M9 | PASS | M9 rood |
| 11 | Geen nieuwere builtins | test, M10, telling in HTML | PASS | `hasOwn`/`structuredClone`/`replaceAll` 0/0; `.at(` release 9, land 6 |
| 12 | Pariteit en patchslot | core-tests, diffs regel voor regel gelezen, M11 | PASS | exit 0; slot 1 regel (`n: 6`); 12 = 12 tests; `set`/`remove` blijven strikt vergeleken |
| 13 | Zuiver en landloos | 3 greps | PASS | exit 1/1/1 |
| 14 | Levering byte-gelijk | sha256, `git diff --quiet`, build + site, `--check`, lint | PASS | (a) `28669e7ac66b624ed7ce0ca740e7bce1388f3bb0375ce7b67ed431cf1463b6a6`; (b) 0; (c) build 0, grep 1; (d) 0 en 0 |
| 15 | Artefact | grep, 2× build, bytes | **FAIL (c), contractfout** | (a) 3; (b) 2× `f2be0593…`; (c) 30579735 − 30569596 = **+10139**, limiet 8192. Vóór-waarde: bundel 0, zelfde sha als in eval-BL-071 |
| 16 | Gates | `npm test`; core 3×; `browser-smoke.mjs` | PASS | exit 0; 3× 145/145/0/0; Chromium 1080x810 en 810x1080 scherm 1 en 2 byte-gelijk, 0 console-errors en 0 pageerrors; WebKit staat als "niet getest" in het rapport |
| 17 | Nulmeting | **alle** M1–M11 zelf herhaald | PASS | elke mutatie exit 1 op de genoemde test; schoon daarna exit 0 (noot bij M6 hieronder) |
| 18 | Alleen toegestane bestanden | `git diff --name-only`, diffs gelezen | PASS | 17 paden, alle toegestaan; BACKLOG alleen de BL-072-rij; `route.js` 3 vervangingen, `lands.js` 1 + kopcommentaar |
| 19 | Einde vastgelegd | `head -1`, `merge-base` | PASS (a, b); (c) regie | beide `STATUS: DONE f073aec8587826278703b5c2cb7c2bfb56128308`; exit 0. (c) handback bestaat niet: Hermes was niet betrokken |
| UI | n.v.t. | smoke | n.v.t. | schermen byte-gelijk aan de release |
| OPS | STATE en RUNLOG | diff gelezen | PASS | beide gewijzigd; STATE 54 regels; RUNLOG noemt 0 rondes (bouwtijdstip), na deze ronde bij te werken naar `r1 FAIL → …` |

## FAIL-redenen (concreet, reproduceerbaar)

### Crit. 15c: +10139 bytes, limiet 8192 (1947 te veel) — contractfout
- `lands.js` (3297 B) komt nu voor het eerst mee en ligt vast (scope 2). Er blijft dus 4895 B over voor `lands-sync.js` (6234 B) plus de adaptergroei (550 B). Het contract telde dat bestaande bestand kennelijk niet mee.
- De groei is verklaard, +0,03% van 30,6 MB en gzip +1481 (cijfer van de bouwer). `ops/QUALITY.md` staat referentie + 10% toe.
- Krimpen lost het niet netjes op. Alle inspringing en commentaar strippen spaart 755 B in `lands-sync.js` en 951 B in de adapter, samen 1706 B: nog te weinig. De rest zit in `lands.js`, dat niet herschreven mag worden, of in een minify-stap in `src/build`, die verboden is.
- **Goedkoopste fix:** de regie zet de limiet in 15c op ≤ +12 KB (12288 bytes) met deze reden. Geen code. Niet verder comprimeren: `lands-sync.js` is al lastig leesbaar.

### Crit. 8: winnaar kwijt bij een worp op de `get` van de toetsen (P2)
- `reconcile` leest P en E in één `const`-regel en zet `winner` pas daarna. Gooit de tweede `get`, dan is het resultaat `failed` met `progress: null`.
- De test ziet dit niet door twee uitzonderingen: `if (out.result.progress !== null)` en `fop !== 'get'`.
- Gevolg voor het kind: geen als P er staat, want de adapter valt terug op `st.load` (nagemeten). `localStorage.getItem` gooit in de praktijk ook niet incidenteel.
- **Fix:** eerst P lezen en `winner` zetten, dan pas E lezen. In een kopie geprobeerd: de afwijking verdwijnt voor alle rijen met P geldig, +12 bytes, core-tests groen. Scherp de test aan: is P al gelezen en geldig, dan moet `progress` de winnaar zijn.

## Interpretaties uit `ops/reports/BL-072.md`
1. **`migrated` schrijft ook `overstap` als er al een `topo-lands-v1` zonder dit land was (F19): akkoord.** Crit. 5 eist het letterlijk ("elke door `reconcile` vervangen `topo-lands-v1`"); de tabelrij is onvolledig.
2. **Bewaarsleutel blijft staan na `failed`: akkoord.** Er gaat geen spelersdata verloren. Bijwerking (P2): een eerder bewaarde `overstap` wordt dan verdrongen, terwijl de vervanging niet doorging.
3. **P afwezig, E geldig, `lands.it.progress` ongeldig → `overstap`: gedrag akkoord, procedure niet.** Geen rij past, en dan zegt het contract "niets schrijven en escaleren". De bouwer schrijft wel en meldt het. Het gekozen gedrag is veiliger: bij niets schrijven zou `mirror` bij de volgende beurt dezelfde `lands.it` zonder kopie overschrijven. De regie moet dit als rij vastleggen.
4. **De bewering "geen enkele toestand past in geen rij" klopt niet.** Met alleen `lands.it.exams` geldig vallen ook deze buiten de tabel: P afwezig + E onleesbaar (→ `hersteld`), P onleesbaar + E afwezig (→ `onleesbaar`) en P onleesbaar + E onleesbaar (→ `onleesbaar`). Bij P onleesbaar + E afwezig wist de eerste `mirror` de toetsuitslagen uit `lands.it` zonder kopie in `overstap` (nagemeten). Zeldzaam, want `lands.it` heeft dan nooit voortgang gehad. P2, regie beslist.

## P0/P1/P2
- **P0:** geen. **P1:** geen.
- **P2-1** crit. 8, hierboven.
- **P2-2** vier toestanden buiten de tabel vastleggen (interpretatie 3 en 4).
- **P2-3** het terugdraaien van de oude sleutels bij `failed` is niet getest: met de rollback-lus uitgeschakeld blijft `lands-sync.test.mjs` groen. Het gedrag klopt wel (geprobed: `hersteld` met falende `set` op `topo-lands-v1` haalt P weer weg). Eén assert op de eindstore volstaat.
- **P2-4** bij P afwezig en een eenmalige worp op de E-`get` start de app leeg; de volgende schrijfactie zou `lands.it` overschrijven zonder kopie. Theoretisch.
- **P2-5** een verdrongen `overstap` bij `failed` (interpretatie 2).
- **Proces:** geen draft-PR, dus ook geen preview-link (DoD). Openen door de regie.

Noot bij M6: laat je alleen `lands.it` op de oude toetsen terugvallen, dan blijft O5 groen, omdat `mirror` het bij de opstart-schrijfactie herstelt; `lands-sync.test.mjs` vangt het dan wel (exit 1). Zet je ook E terug, dan is O5 rood. Het vangnet is dus sluitend.

## Buiten scope opgemerkt (→ backlog-idee)
- WebKit en een echte iPad 9 blijven ongetest (BL-074, G4).

## Les
- Uitzonderingen in een foutinjectietest (`!== null`, `fop !== 'get'`) moeten in het rapport staan; hier verborgen ze precies de afwijking van het criterium.

## Aanbeveling
Regie: 15c naar ≤ 12288 bytes en de ontbrekende rijen vastleggen. Bouwer: P2-1 repareren en de testgaten van P2-1 en P2-3 dichten. Daarna een korte r2 op crit. 2, 8, 14a, 15 en 16. Niet mergen vóór r2.

---

# Ronde 2 (r2) — evaluator (Opus), 2026-12-24

VERDICT r2: PASS

HEAD `61cdd93`, `$START` = `1ded9e9`. Alles zelf gedraaid op Linux. Mutaties en probes in een kopie buiten de repo; werkboom na de tests schoon. Getoetst tegen het contract inclusief "Aanvulling regie 24-12".

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1, 9 | Orakels en overstap (regressie) | `npm test`, `npm run test:artifact` | PASS | beide exit 0; 4× 30 pass, 0 fail, 0 skip; 13 artefacttests incl. O1–O7 |
| 2 | Situatietabel incl. rij A en rijen B | testcode gelezen, mutaties, eigen probe | PASS | A = `overstap`, eerst bewaard; B1 en B2 = `hersteld`, E byte-gelijk terug; B1-schrijfvolgorde (alleen in mijn probe, niet in de repo-test): bewaarsleutel, onleesbare P weg, E terug |
| 8 | Fouten in de opslag | diff gelezen, 3 mutaties, eigen strikte probe: 60 begintoestanden, 844 foutpunten | PASS | 0 worpen naar buiten; P geldig en gelezen → bij `failed` altijd de winnaar; oude sleutels na `failed` altijd terug |
| 14 | Levering byte-gelijk | sha256, `git diff --quiet`, build + site, `--check`, lint | PASS | (a) `28669e7ac66b624ed7ce0ca740e7bce1388f3bb0375ce7b67ed431cf1463b6a6` = bundel 0; (b) 0; (c) builds 0, grep 1; (d) 0 en 0 |
| 15 | Artefact | grep, herbouwd, bytes | PASS | (a) 3; (b) 2× `7bfdd5709f9b42ba1722e1f63bb7d61319e547db66c44e245cda7340d4be5452`; (c) 30579775 − 30569596 = **+10179** ≤ 12288 |
| 16 | Gates | `git fetch --tags`, `npm test`, core 3×, `browser-smoke.mjs` | PASS | exit 0; 3× 150/150, 0 fail, 0 skip; Chromium 1080x810 en 810x1080 scherm 1 en 2 byte-gelijk, 0 console-errors en 0 pageerrors; WebKit staat als "niet getest" in het rapport |
| 13 | Zuiver en landloos | 3 greps | PASS | exit 1/1/1 |
| 18 | Toegestane bestanden | `git diff --name-only $START..HEAD`, r2-diff gelezen | PASS | 19 paden: de lijst, plus contract (regie) en dit rapport. Productcode in r2: alleen `lands-sync.js`, 2 plekken |
| 19 | Eindmarker | `head -1`, `merge-base` | PASS (a, b) | beide `STATUS: DONE cb64287f8596d82208f6ee8f93500f1077d520a3`; exit 0; (c) Hermes niet betrokken, zoals r1 |
| OPS | STATE en RUNLOG | gelezen | PASS | beide gewijzigd, STATE 54 regels; RUNLOG "r1 FAIL, r2 volgt" |

Overige criteria (3–7, 10–12, 17): PASS uit r1 blijft staan. De r2-diff raakt twee plekken in `reconcile`; hun tests zitten in de groene core-run. M1–M11 zijn niet volledig herhaald.

## Mutaties r2 (`node --test tests/core/lands-sync.test.mjs`; schoon vóór en na: exit 0)
| Mutatie | Exit | Rood |
|---|---|---|
| E vóór P lezen | 1 | `crit. 8`, `crit. 8 volgorde` |
| `winner` pas na het lezen van E | 1 | `crit. 8`, `crit. 8 volgorde` |
| rollback-lus bij `failed` uit | 1 | `failed: oude sleutels worden teruggezet` |
| `failed` zonder winnaar | 1 | 5 tests, waaronder `crit. 8` |
| B1-voorwaarde weg | 1 | `crit. 8`, `rij hersteld (B1)` |
| B2 weg | 1 | `rij hersteld` (2×), `crit. 8` |
| `overstap` niet bewaren (M3) | 1 | 8 tests, waaronder rij A |
| onleesbare P niet bewaren (M4) | 1 | 4 tests, waaronder B1 |
| rollback draait alleen de **laatste** sleutel terug | **0** | geen, zie P2-1 |

FAIL-redenen: geen.

## P2 (blokkeren niet)
- **P2-1 testgat:** het terugdraaien van twéé oude sleutels in één run (P en E gezet, daarna faalt `lands.it`) is niet getest; de laatste mutatie overleeft. Het gedrag klopt wel (eigen probe, 0 restanten).
- **P2-2 restgat, besluit regie:** P onleesbaar, E parseerbaar maar ongeldig (bijv. `{"schema":2}`) en alleen `lands.it.exams` geldig → `onleesbaar`. De eerste `mirror` overschrijft dan de geldige toetsuitslagen in `lands.it` zonder kopie (nagemeten). Gemeld in r1 (interpretatie 4), maar de aanvulling noemt alleen "E afwezig"; daarom geen FAIL. Vraagt twee beschadigde sleutels tegelijk plus een `lands.it` zonder voortgang. Past in BL-074.
- **P2-3:** bij `migrated` blijft de juist geschreven `lands.it` staan als alleen de laatste teruglees-`get` gooit (status `failed`). Onschadelijk: de inhoud is gelijk aan de oude sleutels.
- **P2-4 teksten:** `ops/reports/BL-072.md` zegt bovenin nog "15c niet gehaald" en "145 tests" (de r2-sectie klopt); de BACKLOG-rij noemt nog "≤ +8 KB".
- P2-4 en P2-5 uit r1 blijven open.

## Nog te doen door de regie
- RUNLOG naar `r1 FAIL → r2 PASS`, STATE en BACKLOG-status bijwerken.
- PR met preview-link openen (DoD): er staat geen PR op deze HEAD. Merge volgens de gates.

## Les
- Een rollback-test moet minstens twee geschreven sleutels terugdraaien; met één sleutel blijft een halve rollback groen.
