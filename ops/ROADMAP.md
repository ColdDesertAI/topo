# Roadmap

> Status: **GO door Dennis op 13-11-2026.** Dit is de enige roadmap; `docs/ROADMAP.md` is vervangen.
> Regel: steeds maximaal **1 mijlpaal actief**. Deadlines zijn gebaseerd op overdag 1–2 bouwsessies (geen bouwende nachtrun sinds 25-11).

## Koers (Dennis 26-11)
1. **Portal** ninotopo.nl als voordeur; een land verschijnt vanzelf zodra het live gaat (BL-044).
2. **Eén structuur per land:** een gedeelde kern (de stam) plus per land een pakket met data, kaart en artwork → M1.
3. **Tweede land uitrollen** met eigen kaart en artwork, en live → M2 (Frankrijk).
4. **Af en toe automatische review:** tests, updates en verbeteringen op de stam, die gelden voor alle landen → wekelijkse review (BL-043, `LOOPS.md`).
5. **TOPO Next** als eigen spoor na Frankrijk (BL-045).

**Stand 2-12:** **M0 gesloten** (iPad-test 1-12 positief, geldt als crit. 3 van BL-004). **BL-010 compleet:** 2 testers uit groep 7 (iMac en iPad), beide positief; punten → BL-057. **DECIDE 16 (Dennis 2-12):** M1 blijft op vr 11-12; BL-007 is gestart op 2-12. M1 is nu de actieve mijlpaal.

## M0 — Consolidatie · deadline **vr 20 nov** · **gesloten 2-12**
Doel: `main` is weer de waarheid en Italië V3.0 staat live.
- `ops/` op `main`; branches van 71 naar ≤ 10 (actief ≤ 5), de rest getagd en gearchiveerd
- V3.0 (`codex/topo-v3`) door G3 (Hermes-hertest, iPad-test door Dennis) → `main` → Vercel productie
- Portal/website (`feat/nino-topo-portal-r2`, `art/nino-topo-website-v1`) naar één preview-URL
- `docs/` opruimen: release- en handoff-bestanden naar `docs/archive/`, `ops/STATE.md` vervangt `PROJECT_STATE.md`
- **Exit:** productie-URL werkt, `main` is groen, eerste nachtrun gelogd

## M1 — Eén runtime met landpakket · deadline **vr 11 dec**
**Gesloten 17-12** (akkoord Dennis): exitcheck in `ops/STATE.md`; iPad 9 groen (14-12), back-upcheck niet uitgevoerd (restrisico).
Doel: de kern kent geen land, en Italië is het eerste pakket (`ARCHITECTUUR.md` §3, stappen 1–5).
- Karakterisering groen op de referentie én de kandidaat
- `src/lands/it/` plus manifestvalidatie; build maakt één HTML per land
- Opslagmigratie `topo-italie-v3` → `lands.it` zonder dataverlies
- **Exit (DECIDE 21, 2-12):** gedeelde motor af (ARCHITECTUUR §2 stappen 1–3), `src/lands/it/` met manifest, build per land met dezelfde UI; de Italië-build is functioneel gelijk aan V3.0, iPad 9 groen, en een land toevoegen vraagt nul kernwijzigingen in de motor.

## M1b — Schermen op de motor · vóór de FR-bouw
Doel: BL-063b (migratie `topo-italie-v3` → `lands.it`, DECIDE 22) en ARCHITECTUUR §2 stappen 4–5: V3-schermen rechtstreeks op de status, verborgen V2-DOM weg, nieuw offline bestand vergeleken met de referentie (fysieke iPad, Hermes).
**Gestart 17-12. Herplan (Dennis 17-12, optie A):** M1b kleiner: BL-063b + stap 4 (schermen op de motor) streefdatum **vr 8 jan**; stap 5 voor Italië (levering vervangen, oude assemblage weg) pas na M2. Eerste stap: BL-071 (BL-063b deel 1, opslag per land), bouwer Hermes.

## M2 — Frankrijk via het playbook · deadline **vr 29 jan** (was 15 jan; herplan Dennis 17-12)
**Artworkspoor (parallel, los van de motor):** 36 unieke beelden per land (67 slots incl. afgeleiden). Dennis maakt ze met ChatGPT op kant-en-klare prompts van de regie, ~15/week; regie verwerkt via `art:sync`. Doel: FR compleet ~8 jan, VK ~22 jan. School gebruikt tot dan `/frankrijk/` en `/vk-ierland/`.
Doel: het eerste land dat volledig via `playbooks/NIEUW_LAND.md` gaat, en het playbook leert ervan.
- `land/fr-geo` en `land/fr-inhoud` omzetten naar `src/lands/fr/`
- Website: pagina per land en landkiezer
- **Exit:** FR live, doorlooptijd gemeten, playbook bijgewerkt met alle lessen

## M3 — Landenfabriek · deadline **vr 12 feb**
Doel: "over 2 weken volgt Duitsland" werkt.
- Generatoren: geometrie-import, hoofdstukindeling, artworkbrief voor Nino, websitepagina
- Artwork-pijplijn: één goedkeurmoment voor Dennis per land in plaats van per batch
- Proef: Duitsland van G0 tot live in ≤ 14 dagen
- **Exit:** DE live binnen 14 dagen met ≤ 3 contactmomenten voor Dennis

## TOPO Next (na M2)
Eerst één G0-pagina (BL-045): wat is het, voor wie (B2C/B2B), kill-criterium. Kandidaten: leerkrachtmodus, iPad/macOS-app (PWA of App Store), meerdere landen in één app. Mag M1 en M2 nooit vertragen.

## Later (niet plannen vóór M3)
Japan en verder · leerkrachtmodus · meerdere landen in één app · App Store/PWA-verpakking · monetisering
