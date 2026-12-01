# Evaluatie BL-058: Paspoort "Goed onthouden" bij 2× goed op rij

Branch `claude/project-thread-v633au` @ `53d2401`, basis `288d889`. Evaluator, 2026-12-01. Alles is zelf gedraaid in schone worktrees van HEAD en van de basis (node_modules gesymlinkt), één test tegelijk.

VERDICT: PASS (ronde 2, zie onderaan; ronde 1 was FAIL)

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | Label: streak 2 + due in de toekomst = Goed onthouden, streak 1 = Op weg, streak 0 = Herhalen, due ≤ nu = Opfrissen | `qa-bl058-speelpad.mjs` hoort deze vier gevallen via `#masteryGrid` te toetsen, plus de diff van de characterization-test | **FAIL (methode onvolledig)** | Het script toetst alleen "Goed onthouden" (streak 2) en "Opfrissen". "Op weg" (streak 1) en "Herhalen" (streak 0) zitten er niet in. Zelf nagemeten via `TOPO_V3.voortgang.passport()`, dat `#masteryGrid` leest: streak 2/due+1d = Goed onthouden/beheerst, 1 = Op weg/bezig, 0 = Herhalen/bezig, 2/due=nu = Opfrissen/bezig, 3 = beheerst. Het gedrag klopt dus. De diff van de characterization-test is correct (city-2 point streak 1 → bezig, interval 3 dagen). |
| 2 | Speelpad: hoofdstuk 1 foutloos → 6 beheerst, 6 / 45, 6 / 6, stippen `v3St-beheerst`, Beheerst · 6, pizza 100 | `build-v3-preview` + `qa-bl058-speelpad.mjs`, met nulmeting | PASS | HEAD: exit 0 ("OK: hoofdstuk 1 foutloos = 6/45 …"). Basis (script gekopieerd): exit 1 met `Op weg/Op weg ×6`, teller 0 / 45, hoofdstuk 0 / 6, stippen false, Beheerst · 0, pizza 75,75. Screenshot op 1440×900 bevestigt 6 / 45, "Steden 1–6 6 / 6", 6 donkerpaarse stippen en Beheerst · 6. |
| 3 | Na verstreken due terug naar Opfrissen/bezig | zelfde script | PASS | Exit 0. Het script zet `due = now-1`, waarna alles Opfrissen/bezig toont. |
| 4 | Bron en pin consistent | `assemble-index.mjs`, `npm run lint` | PASS (los) | assemble: "matches pin" f7fdaf24…, exit 0. Lint exit 0. **Maar** zie FAIL-reden A: `npm run build` breekt precies deze consistentie. |
| 5 | Geen regressie | `npm test` per segment; `qa-v3-paspoort.mjs` | **FAIL** | Alle 21 segmenten van `npm test` zijn 0, behalve `nino-art.test.mjs`. Die faalt identiek op de basis ("path … not in 8a704cb", ondiepe historie), dus dat is geen regressie. qa-v3-paspoort: 0 fouten. **Regressie buiten `npm test`:** `npm run build` is exit 0 op de basis en exit 1 op HEAD, en zet daarbij de drempel terug naar 3 (zie A). |
| 6 | QA-script volgt de nieuwe drempel | diff | PASS | `scripts/qa-v3-voortgang.py`: `a.streak >= 2`. Kon het script niet draaien: python-playwright ontbreekt in deze omgeving. De diff is de vastgelegde methode. |
| 7 | Besluit vastgelegd | DECISIONS | PASS | Nieuwe sectie "2026-12-01 — Paspoort: … (BL-058)" onderaan, met verwijzing naar 2026-11-09. Bestaande secties zijn niet gewijzigd. |

## FAIL-redenen (concreet, reproduceerbaar)

**A. De herstelstap in `scripts/focus-source.mjs` draait ook in het schrijfpad van de build en zet de goedgekeurde drempel terug.**
`withoutMicroIcons()` wordt niet alleen in historische audits/tests gebruikt. Via `withoutFocus()` roept `scripts/embed-focus-mode.mjs` hem ook aan, en dat script schrijft `index.html` terug (`writeFileSync(file,html)`). `scripts/build.mjs` roept `embed-focus-mode.mjs` aan. Reproductie in een schone worktree van `53d2401`:
```
npm run build            # exit 1
grep -o "a.streak>=[0-9]?'Goed onthouden'" index.html   # -> a.streak>=3?'Goed onthouden'
sha256sum index.html     # 4b113f98… = de BASIS-pin, niet f7fdaf24…
# check-syntax: "index.html differs from src/v2 + assets/v2"
# git status: index.html + 6 output/html/* gewijzigd
```
Op de basis `288d889` is `npm run build` exit 0 en blijft de werkboom schoon. Gevolg: `npm run build` en dus ook `npm run release:check` zijn stuk, en wie de build draait zonder op de exitcode te letten, zet de oude drempel 3 terug in `index.html` en de output-kopieën.
Over de strengheid: inhoudelijk is de stap strikt. Hij matcht één exacte expressie, controleert de telling (precies 1× nieuw of precies 1× oud, anders throw) en is idempotent. De **plaats** is echter te ruim: een uitzondering die alleen voor historische vergelijkingen bedoeld is, zit in een gedeelde helper die ook productiebestanden opbouwt. Die hoort in een aparte wrapper die alleen de testen/audits gebruiken (bijvoorbeeld in `schoolblad/discovery/map-hit/focus-mode`-tests of een `historical-source.mjs`), niet in `withoutMicroIcons`/`withoutFocus` die `embed-focus-mode.mjs` deelt.

**B. Criterium 1 is niet volgens de contractmethode getoetst.** `scripts/qa-bl058-speelpad.mjs` bevat geen gevallen voor streak 1 → "Op weg" en streak 0 → "Herhalen". Omdat de characterization-harness stuk is (amendement), is het losse script de enige uitvoerbare toets, en die moet alle vier gevallen afdekken. Het gedrag zelf is correct (zelf gemeten, zie tabel), dus dit is een kleine aanvulling van twee asserts.

## Buiten scope opgemerkt (→ backlog-idee)
- `audit-map-picker-revision.mjs` en `audit-nino-v2.mjs` falen op basis én HEAD (assertion op historische bron). Geen regressie, maar daardoor is `release:check` ook los van BL-058 niet groen. Hoort bij het BL-007-/historie-terrein.
- `nino-art.test.mjs` faalt door de ondiepe clone (commit 8a704cb ontbreekt). Een omgevingsprobleem, al gemeld.
- `scripts/qa-v3-voortgang.py` is niet draaibaar zonder python-playwright in de omgeving.
- Commits heten deels nog `BL-057:` (zie het hernummeren). Bij een squash naar één `BL-058:`-message vervalt dit.

## Les
Een "herstelstap voor historische tests" in een gedeelde bron-helper raakt ook elk script dat die helper gebruikt om bestanden te **schrijven**. Controleer bij een uitzondering in `*-source.mjs` altijd met `grep -rn <helper> scripts/embed-*.mjs scripts/build.mjs` of de helper in het buildpad zit, en draai `npm run build` op een schone worktree vóór de PASS-claim.

---

# Ronde 2 (HEAD `c6ea8c3`: fix `8f0ea4a` + Amendement 2)

VERDICT: PASS

Alles opnieuw gedraaid, één tegelijk, in een schone worktree van `c6ea8c3`. De basis is gemeten in een worktree van `288d889`.

| # | Criterium | Methode | Resultaat | Bewijs |
|---|---|---|---|---|
| 1 | De vier labelgevallen | `qa-bl058-speelpad.mjs` (via `TOPO_V3.voortgang.passport()`, dat `#masteryGrid` leest) | PASS | Exit 0. Er zijn nieuwe asserts voor streak 1 = "Op weg" en streak 0 = "Herhalen" (due in de toekomst), naast de bestaande voor Goed onthouden en Opfrissen. **Mutatietoets:** preview gekopieerd met `a.streak===0?'Herhalen'` → `===-1`: exit 1 ("streak 0 geen Herhalen: Op weg/Opfrissen"). `'Op weg'` → `'Op wegX'`: exit 1 ("streak 1 geen Op weg"). De asserts vangen dus echte fouten en wijzen naar de juiste plekken. |
| 2 | Speelpad 6/45, 6/6, stippen, legenda, pizza 100 | idem | PASS | Exit 0. De nulmeting uit ronde 1 (basis exit 1) blijft geldig, want het speelpaddeel is ongewijzigd. |
| 3 | Na due → Opfrissen/bezig | idem | PASS | Exit 0. |
| 4 | Bron en pin | `assemble-index.mjs`, `npm run lint` | PASS | assemble: "matches pin" f7fdaf24…, exit 0. Lint exit 0. |
| 5 | Geen regressie | `npm test` per segment; `qa-v3-paspoort.mjs` | PASS | 20 van 21 segmenten zijn 0, ook schoolblad, discovery-map, map-hit en focus-mode. Alleen `nino-art.test.mjs` is 1, en die faalt identiek op de basis (ondiepe historie, 8a704cb). qa-v3-paspoort: 0 fouten. |
| 6 | QA-script drempel | diff | PASS | Ongewijzigd sinds ronde 1 (`streak >= 2`). |
| 7 | Besluit vastgelegd | DECISIONS | PASS | Ongewijzigd sinds ronde 1. |
| 8 | `npm run build` laat de drempel staan | build + hashvergelijking | PASS | `npm run build` exit 0. De sha256 van `index.html` en alle `output/html/*.html` is voor en na de build identiek. `git status` is schoon. De drempel in index.html blijft `a.streak>=2?'Goed onthouden'`. (Ronde 1: exit 1 en de drempel ging terug naar 3.) |

**Strengheid en plaatsing van `restoreBL058Threshold`** (`scripts/focus-source.mjs`):
- **Streng:** de functie matcht één letterlijke expressie en eist precies 1× nieuw en 0× oud (vervangt dan) of 0× nieuw en 1× oud (no-op). In elk ander geval gooit hij een fout. Geen regex, geen ruimere uitzondering.
- **Plaatsing:** grep in de hele repo (buiten `node_modules`) vindt alleen de definitie, `map-hit-source.mjs` (`restoreLegacyMapHit`) en `focus-mode.test.mjs`. `restoreLegacyMapHit` wordt alleen gebruikt door `map-hit.test`, `schoolblad.test`, `discovery-map.test` en `audit-release-1-2`. Geen `embed-*.mjs` en geen `build.mjs`. `withoutMicroIcons` en `withoutFocus` zijn terug in de basisvorm.
- **Opmerking:** `restoreLegacyMapHit` is een gedeelde audit-adapter. Elke toekomstige aanroeper erft dus deze herstelstap. Dat is acceptabel zolang die adapter niet in een schrijfpad belandt.

**Audits buiten scope (Amendement 2), zelf gemeten:** `audit-nino-v2`, `audit-map-picker-revision` en `audit-release-1-2` geven exit 1 op zowel `288d889` als `c6ea8c3`. `audit-release-1-2` stopt al vóór de BL-058-code op "nino-guide.webp … not in 047f743" (ondiepe historie). Die audit kan de nieuwe herstelstap hier dus niet bevestigen of ontkrachten.

**Scope:** commit `8f0ea4a` raakt alleen paden die Amendement 2 toestaat (`focus-source.mjs`, `map-hit-source.mjs`, `focus-mode.test.mjs`, `qa-bl058-speelpad.mjs`, progress).

**Buiten scope (r2):** het herstel van de historie-audits (ondiepe clone) blijft een backlog-idee. Voor een volledige `release:check` is een volledige clone nodig.

**Les (r2):** test nieuwe QA-asserts met een mutatie (een kopie van de preview met één bewust kapot label) voordat je ze als bewijs accepteert. Twee mutaties kostten hier minder dan een minuut en toonden aan dat de asserts de juiste plekken raken.
