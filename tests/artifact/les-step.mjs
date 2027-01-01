// BL-073a: één scenario van de les (stappenbalk, feedback, vrij oefenen, toets), in een eigen proces. De engine (reference of candidate)
// wordt bij het laden van support.mjs vastgelegd (TOPO_ENGINE). Gebruik: TOPO_ENGINE=<reference|candidate> node tests/artifact/les-step.mjs <scenario>
// Uitvoer (1 regel JSON): {engine, scenario, trace:[{label, ...}], extra, errors}. Elke trace-regel is het spoor van crit. 2-6, na de actie en flush().
import {boot, answer, startExam, finishExam} from '../characterization/support.mjs';

const scenario = process.argv[2];
const engine = process.env.TOPO_ENGINE || 'reference';
const P3 = 'topo-italie-v3';
const KEYS = [P3, 'topo-italie-v2', 'topo-v3-toetsen-v1', 'topo-nino-profile-v1', 'topo-nino-intro-v1'];
let a = await boot(null);
let confirms = 0, confirmAnswer = true;
// BL-073b: de focus-variant (TOPO_FOCUS=1): tablet-breedte en Focus Mode aan, zodat de schermlezerstatus echt draait. Na elke boot.
const FOCUS = process.env.TOPO_FOCUS === '1';
const focusOn = () => a.ev('Object.defineProperty(document.documentElement,"clientWidth",{configurable:true,get:()=>820});window.innerWidth=820;window.innerHeight=1180;TopoFocus.apply()');
const hook = () => { confirms = 0; a.w.confirm = () => { confirms++; return confirmAnswer; }; if (FOCUS) focusOn(); };
hook();
const trace = [];
const extra = {};
const counts = {}; // BL-075a: aantallen verborgen elementen (crit. 5); apart van `extra`, want referentie en kandidaat verschillen hier bewust

// Het spoor van crit. 2-6. `c` (het hoofdstukobject) blijft weg: dat is geen opslag of weergave.
function snap(label) {
    const bar = a.q('.v3LesBar');
    const model = a.json('(()=>{const m=TOPO_V3.les.model();if(!m)return null;const {c,...rest}=m;return rest;})()');
    const store = a.storage();
    trace.push({
        label,
        snapshot: a.snapshot(),
        storage: Object.fromEntries(KEYS.map(k => [k, store[k] ?? null])),
        model,
        bar: bar && {
            hidden: bar.hidden, text: bar.textContent,
            buttons: [...bar.querySelectorAll('button')].map(b => ({cls: b.className, text: b.textContent, state: b.dataset.state ?? null, disabled: b.disabled, label: b.getAttribute('aria-label'), current: b.getAttribute('aria-current'), li: b.parentElement.getAttribute('aria-current')}))
        },
        message: a.q('#message') && {text: a.q('#message').textContent, cls: a.q('#message').className},
        next: a.q('#next') && {text: a.q('#next').textContent, cls: a.q('#next').className},
        finish: a.q('#finishScreen') && {text: a.q('#finishScreen').textContent, cls: a.q('#finishScreen').className},
        answerDisabled: a.q('#answer')?.disabled ?? null,
        layout: a.q('.layout').className,
        data: Object.fromEntries(Object.entries(a.d.body.dataset).filter(([k]) => k.startsWith('v3')).sort()),
        confirms,
        focus: a.d.activeElement?.id || a.d.activeElement?.tagName || null,
        ...extended(),
        reis: reisState()
    });
}
// BL-075a: het veld `reis` in het spoor (crit. 2, 3): tekst, label en disabled van alle knoppen in .v3Panel; per .v3Row data-state, aria-pressed en
// aria-current; de tab (body.dataset.v3Tab); bestaat het kennismakingsaanbod (dialog.ninoIntroOffer) en staat het open.
function reisState() {
    const panel = a.q('.v3Panel'), offer = a.q('dialog.ninoIntroOffer');
    return {
        buttons: panel ? [...panel.querySelectorAll('button')].map(b => ({text: b.textContent, label: b.getAttribute('aria-label'), disabled: b.disabled})) : null,
        rows: [...a.d.querySelectorAll('.v3Row')].map(r => ({state: r.dataset.state ?? null, pressed: r.getAttribute('aria-pressed'), current: r.getAttribute('aria-current')})),
        tab: a.d.body.dataset.v3Tab ?? null,
        offer: offer ? {open: offer.open} : null
    };
}
// BL-073b: uitbreiding van het spoor (crit. 2-5). Het id van de goudteller (routeLessonCount tegen ninoGoldCount) en het anker van de
// pizzameter (routeLessonBar tegen freeCoach) staan bewust niet in het spoor: ze zijn genormaliseerd (crit. 4).
function extended() {
    const status = a.q('#focusLessonStatus'), head = a.q('#ninoGoldHead'), meter = a.q('#ninoMeter'), finish = a.q('#finishScreen');
    const count = head && head.querySelector('#routeLessonCount,#ninoGoldCount');
    const anchor = id => (id === 'routeLessonBar' || id === 'freeCoach') ? 'anker' : id;
    return {
        status: status && {text: status.textContent, hidden: status.hidden, role: status.getAttribute('role'), live: status.getAttribute('aria-live')},
        goldHead: head && {hidden: head.hidden, text: head.hidden ? null : head.textContent, next: head.nextElementSibling?.id ?? null, live: head.hidden ? null : count?.getAttribute('aria-live') ?? null},
        meter: meter && {
            prev: anchor(meter.previousElementSibling?.id ?? ''),
            parent: meter.parentElement.id || meter.parentElement.className,
            siblings: [...meter.parentElement.children].map(e => e.id || e.className).filter(x => !['routeLessonBar', 'type'].includes(x))
        },
        finishKids: finish && [...finish.children].filter(e => e.tagName === 'P' || e.tagName === 'BUTTON').map(e => ({tag: e.tagName, text: e.textContent, aside: e.dataset.v3Aside !== undefined, second: e.classList.contains('v3Second')}))
    };
}
const settle = async label => { await a.flush(); snap(label); };

// Een halte met `stage` lessen af; opent de les via Reis (Ga verder), zoals een kind.
async function viaReis(stage = 0, chapter = 'city1') {
    a.ev(`TopoRoute.record(state.route,'${chapter}').stage=${stage};state.route=TopoRoute.restore(state.route,ROUTE_CHAPTERS);renderRouteHome()`);
    a.w.TOPO_V3.render(); a.w.TOPO_V3.go('reis'); await a.flush();
    a.q('.v3Panel .v3Actions button').click(); await a.flush();
}
const start = async (kind, stage, chapter = 'city1') => {
    a.ev(`TopoRoute.record(state.route,'${chapter}').stage=${stage};state.route=TopoRoute.restore(state.route,ROUTE_CHAPTERS);startRouteLesson('${chapter}','${kind}')`);
    await a.flush();
};
// Eén vraag in de les. decide(n, mode) → 'ok' | 'wrong' | 'skip'. Ontdekken: alleen Volgende.
async function ask(n, decide, label) {
    const mode = a.ev('state.questionMode');
    if (mode === 'discover') { a.q('#next').click(); await settle(`${label} ${n} ontdekt`); return; }
    const d = decide(n, mode);
    if (d === 'skip') a.q('#reveal').click(); else answer(a, {ok: d === 'ok'});
    await settle(`${label} ${n} ${d}`);
    a.q('#next').click();
    await settle(`${label} ${n} volgende`);
}
// Speel de actieve les uit (pauzes en resultaat inbegrepen). Stopt zodra de les af is; het resultaatscherm is dan getoond.
async function play(decide, label, limit = 80) {
    for (let n = 0; n < limit; n++) {
        if (a.ev('state.route.active.done')) break;
        if (a.ev('roundPaused')) { a.q('#finishScreen button.primary').click(); await settle(`${label} ${n} pauze verder`); continue; }
        await ask(n, decide, label);
    }
    if (!a.ev('state.route.active.done')) throw new Error(`${label}: les niet af`);
    await settle(`${label} resultaat`);
}
// BL-073b: een latere halte start pas als de halten ervoor klaar zijn (stage 3).
const startLater = (kind, stage, chapter) => {
    a.ev(`for(const c of ROUTE_CHAPTERS){if(c.id==='${chapter}')break;TopoRoute.record(state.route,c.id).stage=3}`);
    return start(kind, stage, chapter);
};
// BL-073b: speel tot de eerste pauze (roundPaused); het pauzescherm is dan getoond.
async function playToPause(decide, label, limit = 80) {
    for (let n = 0; n < limit && !a.ev('roundPaused'); n++) await ask(n, decide || ok, label);
    if (!a.ev('roundPaused')) throw new Error(`${label}: geen pauze`);
    await settle(`${label} pauze`);
}
// BL-073b: sluit de stempel of de goudkaart met "Later", als die er is (R5, R6, R8).
async function laterIfStamp(label) {
    const later = [...a.d.querySelectorAll('.earnedMoment button')].find(b => b.textContent.trim() === 'Later');
    extra[label + ' stempel'] = !!later;
    if (later) { later.click(); await settle(`${label} na Later`); }
}
const finishGo = async label => { a.q('#finishScreen button.primary').click(); await settle(label); };
const ok = () => 'ok';
// BL-075a: een verse boot (met eigen beginopslag of een bewaarde opslag) binnen één scenario, en de pil van de gekozen halte.
const reboot = async (extraStorage, saved) => { a.close(); a = await boot(null, {storage: saved ?? extraStorage}); hook(); };
const pill = () => a.q('.v3Panel .v3Actions button');
const GEWEEST = ['#routeCards', '.routeCard', '#routeReview', '#smartStart', '.smartNote', '#chapterScene'], HEEL = ['#routeContinue', '#groupSelect', '#dailyGoal', 'details.mastery'];
const count75 = label => { counts[label] = {weg: Object.fromEntries(GEWEEST.map(sel => [sel, a.d.querySelectorAll(sel).length])), heel: Object.fromEntries(HEEL.map(sel => [sel, a.d.querySelectorAll(sel).length]))}; };
const bar = stage => a.q(`.v3LesBar .v3LesStep[data-stage="${stage}"]`);
const goldBtn = () => a.q('.v3LesBar .v3LesGoldBtn');
const active = () => a.json('state.route.active&&{chapterId:state.route.active.chapterId,kind:state.route.active.kind,index:state.route.active.index,done:state.route.active.done}');

const SCENARIOS = {
    async T1() { // routeles aanwijzen: goed, fout, "Ik weet het nog niet", pauze na 6, tot en met het resultaat
        await start('point', 1); await settle('start');
        await play((n) => n === 1 ? 'wrong' : n === 2 ? 'skip' : 'ok', 'T1');
        await finishGo('T1 na resultaat');
    },
    async T2() { // namen schrijven: fout antwoord, hersteld antwoord, en na een herstart het concept
        await start('write', 2); await settle('start');
        await ask(0, () => 'wrong', 'T2'); await ask(1, () => 'ok', 'T2');
        a.q('#answer').value = 'Ro'; a.q('#answer').focus(); a.q('#answer').setSelectionRange(1, 2, 'backward'); await settle('concept');
        const saved = a.storage(); a.close(); a = await boot(null, {storage: saved}); hook();
        a.q('#routeContinue').click(); await settle('hersteld na herstart');
        await play(ok, 'T2');
    },
    async T3a() { await start('gold', 3); await settle('start'); await play(ok, 'T3a'); await finishGo('T3a na resultaat'); },
    async T3b() { await start('gold', 3); await settle('start'); await play(n => n === 3 ? 'wrong' : 'ok', 'T3b'); },
    async T4() { // slim rondje
        a.ev("for(const mode of ['point','write'])for(let n=0;n<2;n++)TopoRoute.track(state.route,'city-1',mode,true,Date.now())");
        await start('smart', 2, 'smart'); await settle('start'); await play((n) => n === 2 ? 'wrong' : 'ok', 'T4');
    },
    async T5a() { a.w.TOPO_V3.shell.practice('learn', 'city2'); await settle('start'); for (let n = 0; n < 6; n++) { a.q('#next').click(); await settle('T5a ' + n); } },
    async T5b() { a.w.TOPO_V3.shell.practice('point', 'city2'); await settle('start'); for (let n = 0; n < 6; n++) { answer(a, {ok: n !== 2}); await settle('T5b ' + n + ' antwoord'); a.q('#next').click(); await settle('T5b ' + n + ' volgende'); } },
    async T5c() { a.w.TOPO_V3.shell.practice('write', 'city2'); await settle('start'); for (let n = 0; n < 6; n++) { answer(a, {ok: n !== 1}); await settle('T5c ' + n + ' antwoord'); a.q('#next').click(); await settle('T5c ' + n + ' volgende'); } },
    async T5d() { // toets van >= 4 vragen
        await startExam(a, {chapters: a.json('ROUTE_CHAPTERS.map(c=>c.id)'), form: 'write', length: 10}); await settle('start');
        extra.examTotal = a.ev('state.examTotal');
        await finishExam(a, n => ({ok: n % 3 !== 1})); await settle('klaar');
    },
    // T6 en T7: klik op de stappen en op Goud, bij confirm = nee en ja. `stage` = aantal klare lessen (2 of 3).
    async T6(stage) {
        await viaReis(stage); await settle('via Reis');
        for (const [flag, yes] of [[false, 'nee'], [true, 'ja']]) {
            for (const s of ['discover', 'point', 'write']) {
                confirmAnswer = flag; confirms = 0;
                const b = bar(s); if (!b) throw new Error('geen stapknop ' + s);
                b.click(); await settle(`T6 ${yes} klik ${s}`); extra[`${yes} ${s}`] = {active: active(), confirms};
                confirms = 0;
            }
        }
        // De latere stap is disabled (alleen bij stage 2 is er een latere stap bij een actieve Namen schrijven).
        extra.disabled = [...a.d.querySelectorAll('.v3LesBar .v3LesStep')].map(b => [b.dataset.stage || 'gold', b.disabled]);
    },
    async T7(stage = 3) {
        await viaReis(stage); await settle('via Reis');
        confirmAnswer = true; bar('discover').click(); await settle('T7 eerst Ontdekken herhalen');
        for (const [flag, label] of [[false, 'nee'], [true, 'ja']]) {
            confirmAnswer = flag; confirms = 0;
            const g = goldBtn(); if (!g) throw new Error('geen Goud-knop');
            g.click(); await settle('T7 ' + label); extra[label] = {active: active(), confirms};
        }
    },
    async T8() { // concept en selectie blijven heen en terug bewaard na een stapsprong
        await viaReis(2); confirmAnswer = true;
        bar('point').click(); await settle('naar point'); bar('write').click(); await settle('naar write');
        const input = a.q('#answer'); input.value = 'Nog niet af'; input.focus(); input.setSelectionRange(2, 7, 'backward'); await settle('concept');
        const before = a.snapshot();
        for (let n = 0; n < 2; n++) {
            a.w.TOPO_V3.go('reis'); await a.flush(); a.q('.v3Panel .v3Actions button').click(); await settle('terug ' + n);
            extra['gelijk ' + n] = JSON.stringify(a.snapshot()) === JSON.stringify(before);
        }
    },
    async T9() { // A1: Ontdekken tot in Namen schrijven zonder tussenstop op Reis, dan op de klare stap Aanwijzen
        await viaReis(0); await settle('start');
        await play(ok, 'T9 discover'); await finishGo('T9 -> point');
        await play(ok, 'T9 point'); await finishGo('T9 -> write');
        extra.before = active(); confirmAnswer = true; confirms = 0;
        bar('point').click(); await settle('T9 klik op klare stap Aanwijzen'); extra.after = active(); extra.confirms = confirms;
    },
    async T10() { // A1: na de derde les; Goud tijdens een herhaalde les
        await viaReis(0);
        for (const k of ['discover', 'point', 'write']) { await play(ok, 'T10 ' + k); if (k !== 'write') await finishGo('T10 volgende'); }
        extra.stage = a.ev("TopoRoute.record(state.route,'city1').stage"); confirmAnswer = true;
        bar('discover').click(); await settle('T10 herhaal Ontdekken'); extra.repeat = active();
        const g = goldBtn(); extra.goldButton = !!g; confirms = 0;
        if (g) { g.click(); await settle('T10 klik Goud'); }
        extra.after = active(); extra.confirms = confirms;
    },
    async D() { // crit. 6: verborgen DOM
        const count = () => ({
            dock: a.d.querySelectorAll('#routeMapDock,[id^="routeDock"],.schoolbladDockButton').length,
            fields: a.d.querySelectorAll('.layout input:not([type]),#focusAnswerSheet input:not([type])').length,
            fieldIds: [...a.d.querySelectorAll('.layout input:not([type]),#focusAnswerSheet input:not([type])')].map(i => i.id)
        });
        extra.boot = count();
        await start('point', 1); await play((n) => n === 1 ? 'wrong' : 'ok', 'D'); extra.naT1 = count();
    },
    // BL-073b crit. 6: het aantal treffers van de verborgen elementen, na boot, na T1 en na T5d. Referentie 11, kandidaat 0.
    async E() {
        const GONE = '#routeLessonBar,#routeBack,#routeLessonTitle,#routeLessonIntro,#routeLessonCount,#routeLessonProgress,#lessonReward,#lessonRewardText,#lessonArt,.ninoLesson,#type';
        const count = () => ({
            gone: a.d.querySelectorAll(GONE).length,
            each: Object.fromEntries(GONE.split(',').map(sel => [sel, a.d.querySelectorAll(sel).length])),
            once: Object.fromEntries(['#freeCoach', '#prompt', '#answer', '#message', '#next'].map(sel => [sel, a.d.querySelectorAll(sel).length]))
        });
        extra.boot = count();
        await start('point', 1); await play((n) => n === 1 ? 'wrong' : 'ok', 'E'); extra.naT1 = count();
        await startExam(a, {chapters: a.json('ROUTE_CHAPTERS.map(c=>c.id)'), form: 'write', length: 10}); await settle('toets');
        await finishExam(a, n => ({ok: n % 3 !== 1})); await settle('klaar'); extra.naT5d = count();
        extra.opslag = Object.entries(a.storage()).filter(([, v]) => String(v).includes('lessonStatus')).map(([k]) => k);
        extra.snapshot = JSON.stringify(a.ev('progressSnapshot()')).includes('lessonStatus');
    },
    // BL-073b crit. 4: het anker van de pizzameter (ruw): #routeLessonBar in de referentie, #freeCoach in de kandidaat.
    async M() {
        await start('point', 1); await settle('start');
        const meter = a.q('#ninoMeter');
        extra.prevId = meter.previousElementSibling?.id ?? null; extra.prevPrevId = meter.previousElementSibling?.previousElementSibling?.id === 'routeLessonBar' ? 'routeLessonBar' : null;
    },
    // BL-073b crit. 4: goudles, 2 vragen, naar Reis en terug, dan vrij oefenen en terug naar Reis.
    async T11() {
        await start('gold', 3); await settle('start');
        await ask(0, ok, 'T11'); await ask(1, ok, 'T11');
        a.w.TOPO_V3.go('reis'); await settle('T11 naar Reis');
        a.q('.v3Panel .v3Actions button').click(); await settle('T11 Ga verder');
        a.w.TOPO_V3.shell.practice('point', 'city2'); await settle('T11 vrij oefenen');
        a.w.TOPO_V3.go('reis'); await settle('T11 terug naar Reis');
        a.q('.v3Panel .v3Actions button').click(); await settle('T11 Ga verder na vrij oefenen');
    },
    // BL-073b crit. 5: het afrondscherm uit het lesresultaat (R1-R15), elk tot en met het afrondscherm.
    async R1() { await startLater('discover', 0, 'countries'); await settle('start'); await playToPause(null, 'R1'); },
    async R2() { await start('discover', 0); await settle('start'); await play(ok, 'R2'); },
    async R3() { await start('point', 1); await settle('start'); await play(ok, 'R3'); },
    async R4() { await start('point', 1); await settle('start'); await play(n => n === 1 || n === 7 ? 'wrong' : 'ok', 'R4'); },
    async R5() { await start('write', 2); await settle('start'); await play(ok, 'R5'); await laterIfStamp('R5'); },
    async R6() { const last = a.ev('ROUTE_CHAPTERS.at(-1).id'); extra.chapter = last; await startLater('write', 2, last); await settle('start'); await play(ok, 'R6'); await laterIfStamp('R6'); },
    async R7() { await start('point', 3); await settle('start'); await play(ok, 'R7'); },
    async R8() { await start('gold', 3); await settle('start'); await play(ok, 'R8'); await laterIfStamp('R8'); },
    async R9() { await start('gold', 3); await settle('start'); await play(n => n === 3 ? 'wrong' : 'ok', 'R9'); },
    async R10() { a.ev("TopoRoute.record(state.route,'city1').goldAt=1"); await start('gold', 3); await settle('start'); await play(ok, 'R10'); },
    async R11() { a.ev("TopoRoute.record(state.route,'city1').goldAt=1"); await start('review', 3); await settle('start'); await play(ok, 'R11'); },
    async R12() { a.ev("TopoRoute.record(state.route,'city1').goldAt=1"); await start('review', 3); await settle('start'); await play(n => n === 1 || n === 7 ? 'wrong' : 'ok', 'R12'); },
    async R13() {
        a.ev("for(const mode of ['point','write'])for(let n=0;n<2;n++)TopoRoute.track(state.route,'city-1',mode,true,Date.now())");
        await start('smart', 2, 'smart'); await settle('start'); await play(ok, 'R13');
    },
    async R14() { // opslag zonder `answers` (van vóór de update): rondegegevens onbekend
        await start('point', 1); await settle('start'); await play(ok, 'R14');
        a.ev('state.route.active.answers=undefined;renderRouteResult()'); await settle('R14 zonder answers');
        // Deels bewaard: één (foute) antwoord van een ronde van zes; de rondegegevens blijven onbekend (een onbekende ronde telt niet als bekend).
        a.ev('state.route.active.answers=[{ok:false}];renderRouteResult()'); await settle('R14 zonder answers (deels)');
    },
    // BL-075a V1-V9 (crit. 2 en 3): Reis en Oefenen. Alleen via de V3-knoppen, zoals een kind; referentie naast kandidaat.
    async V1() { // kennismaking `skipped`, geen voortgang
        const SKIPPED = {'topo-nino-intro-v1': 'skipped'};
        const offerBtn = text => [...a.d.querySelectorAll('dialog.ninoIntroOffer button')].find(b => b.textContent.trim() === text);
        // (a) pil -> aanbod -> Start meteen -> les; terug en opnieuw: geen aanbod
        await reboot(SKIPPED); a.w.TOPO_V3.go('reis'); await settle('a Reis');
        pill().click(); await settle('a aanbod'); extra.aOffer = !!a.q('dialog.ninoIntroOffer'); extra.aIntro = a.w.localStorage.getItem('topo-nino-intro-v1');
        offerBtn('Start meteen').click(); await settle('a les'); extra.aActive = active(); extra.aIntro2 = a.w.localStorage.getItem('topo-nino-intro-v1');
        a.w.TOPO_V3.go('reis'); await settle('a terug naar Reis'); pill().click(); await settle('a opnieuw'); extra.aAgain = {offer: !!a.q('dialog.ninoIntroOffer'), active: active()};
        // (b) pil -> Maak kennis -> opslaan -> les
        await reboot(SKIPPED); a.w.TOPO_V3.go('reis'); await settle('b Reis');
        pill().click(); await settle('b aanbod'); offerBtn('Maak kennis met Nino').click(); await settle('b profiel');
        const dlg = a.q('dialog.ninoProfile'); extra.bProfile = !!dlg;
        const name = dlg.querySelector('input:not([type=radio]):not([type=checkbox])'); name.value = 'Bo';
        dlg.querySelector('form').dispatchEvent(new a.w.Event('submit', {cancelable: true, bubbles: true})); await settle('b opgeslagen');
        extra.bActive = active(); extra.bIntro = a.w.localStorage.getItem('topo-nino-intro-v1'); extra.bProfileSaved = a.w.localStorage.getItem('topo-nino-profile-v1');
        // (c) Oefenen > Slim rondje -> aanbod -> les
        await reboot(SKIPPED); a.w.TOPO_V3.go('oefenen'); await settle('c Oefenen');
        a.q('.v3FormBtn[data-form="smart"]').click(); await settle('c Slim rondje'); a.q('.v3Start').click(); await settle('c aanbod');
        extra.cOffer = !!a.q('dialog.ninoIntroOffer'); offerBtn('Start meteen').click(); await settle('c les'); extra.cActive = active();
    },
    async V2() { // de pil in elke toestand
        const states = [
            ['stap 0', 'TopoRoute.record(state.route,"city1").stage=0'],
            ['stap 1', 'TopoRoute.record(state.route,"city1").stage=1'],
            ['stap 2', 'TopoRoute.record(state.route,"city1").stage=2'],
            ['Verdien goud', 'TopoRoute.record(state.route,"city1").stage=3'],
            ['Goud nog eens', 'const r=TopoRoute.record(state.route,"city1");r.stage=3;r.goldAt=1;r.nextReviewAt=Date.now()+86400000*5'],
            ['Opfrissen', 'const r=TopoRoute.record(state.route,"city1");r.stage=3;r.goldAt=1;r.nextReviewAt=1']
        ];
        count75('boot');
        for (const [label, code] of states) {
            await reboot({});
            a.ev(`${code};state.route=TopoRoute.restore(state.route,ROUTE_CHAPTERS);renderRouteHome()`);
            a.w.TOPO_V3.ui.selected = 'city1'; a.w.TOPO_V3.render(); a.w.TOPO_V3.go('reis'); await settle(`V2 ${label} Reis`);
            extra[`${label} pil`] = pill().textContent;
            pill().click(); await settle(`V2 ${label} pil`); extra[label] = active();
        }
        count75('naV2');
    },
    async V3() { // herhaalknop op een klare halte: zonder actieve les, en met een actieve les bij confirm nee en ja
        const again = n => [...a.d.querySelectorAll('.v3Panel .v3Again button')][n];
        const toReis = async label => { a.w.TOPO_V3.ui.selected = 'city1'; a.w.TOPO_V3.render(); a.w.TOPO_V3.go('reis'); await settle(label); };
        a.ev('TopoRoute.record(state.route,"city1").stage=3;state.route=TopoRoute.restore(state.route,ROUTE_CHAPTERS);renderRouteHome()');
        await toReis('V3 Reis'); extra.knoppen = [...a.d.querySelectorAll('.v3Panel .v3Again button')].map(b => b.getAttribute('aria-label'));
        again(1).click(); await settle('V3 zonder les: herhaal Aanwijzen'); extra.zonder = active();
        for (const [flag, label] of [[false, 'nee'], [true, 'ja']]) {
            await toReis(`V3 ${label} Reis`); confirmAnswer = flag; confirms = 0;
            again(0).click(); await settle(`V3 ${label}: herhaal Ontdekken`); extra[label] = {active: active(), confirms};
            confirms = 0;
        }
    },
    async V4() { // namen schrijven met concept en selectie -> Reis -> Ga verder
        const conceptThenBack = async label => {
            const input = a.q('#answer'); input.value = 'Ro'; input.focus(); input.setSelectionRange(0, 1, 'backward'); await settle(`${label} concept`);
            a.w.TOPO_V3.go('reis'); await settle(`${label} Reis`); extra[`${label} pil`] = pill().textContent; pill().click(); await settle(`${label} Ga verder`);
        };
        await start('write', 2); await settle('start'); await conceptThenBack('V4 a');
        answer(a, {ok: false}); await settle('V4 fout antwoord'); await conceptThenBack('V4 b');
        await playToPause(ok, 'V4 c'); a.w.TOPO_V3.go('reis'); await settle('V4 c Reis'); pill().click(); await settle('V4 c Ga verder');
    },
    async V5() { // resultaatscherm -> Reis -> startpil van de volgende les (viaContinue), en nog een keer
        await start('discover', 0); await settle('start'); await play(ok, 'V5');
        for (let n = 0; n < 2; n++) {
            a.w.TOPO_V3.go('reis'); await settle(`V5 Reis ${n}`); extra[`pil ${n}`] = pill().textContent; pill().click(); await settle(`V5 startpil ${n}`); extra[`actief ${n}`] = active();
        }
        await finishGo('V5 volgende les'); await settle('V5 les'); extra.daarna = active();
    },
    async V6() { // vrij oefenen, vraag 3 -> Reis -> les starten -> Reis -> tab Oefenen
        a.w.TOPO_V3.shell.practice('point', 'city2'); await settle('V6 start');
        for (let n = 0; n < 2; n++) { answer(a, {ok: true}); await settle(`V6 ${n} antwoord`); a.q('#next').click(); await settle(`V6 ${n} volgende`); }
        a.w.TOPO_V3.go('reis'); await settle('V6 Reis'); pill().click(); await settle('V6 les gestart'); extra.les = active();
        a.w.TOPO_V3.go('reis'); await settle('V6 Reis 2'); a.w.TOPO_V3.go('oefenen'); await settle('V6 tab Oefenen');
        a.w.TOPO_V3.go('oefenen'); await settle('V6 tab Oefenen opnieuw');
    },
    async V7() { // actieve les én geparkeerd vrij oefenen -> Reis -> andere les (confirm nee) -> tab Oefenen: dezelfde vrije vraag
        await start('point', 1); await settle('V7 les');
        a.w.TOPO_V3.shell.practice('point', 'city2'); await settle('V7 vrij'); extra.vrij = a.ev('state.current.id');
        const again = n => [...a.d.querySelectorAll('.v3Panel .v3Again button')][n];
        for (const [flag, label] of [[false, 'nee'], [true, 'ja']]) {
            a.w.TOPO_V3.go('reis'); await settle(`V7 ${label} Reis`); confirmAnswer = flag; confirms = 0;
            again(0).click(); await settle(`V7 ${label} andere les`); extra[`${label} actief`] = active(); extra[`${label} confirms`] = confirms;
            a.w.TOPO_V3.go('oefenen'); await settle(`V7 ${label} tab Oefenen`); extra[`${label} vraag`] = a.ev('state.current?.id ?? null'); extra[`${label} modus`] = a.ev('state.mode');
        }
    },
    async V8() { // Oefenen: elke vorm met elke groep, telkens 4 vragen, in één proces (de toevalsstroom loopt door)
        a.ev("state.mistakes=['city-1','city-2','city-3','city-8','area-a'];persist()"); a.w.TOPO_V3.render();
        const ids = {}; count75('boot');
        for (const form of ['learn', 'point', 'write']) for (const group of ['city2', 'rivers', 'all', 'mistakes']) {
            const tag = `${form} ${group}`;
            a.w.TOPO_V3.go('oefenen'); await settle(`V8 ${tag} keuze`);
            a.q(`.v3FormBtn[data-form="${form}"]`).click(); await settle(`V8 ${tag} vorm`);
            a.q(`.v3OefGroep .v3Chip[data-group="${group}"]`).click(); await settle(`V8 ${tag} groep`);
            a.q('.v3Start').click(); await settle(`V8 ${tag} start`);
            ids[tag] = [];
            for (let n = 0; n < 4; n++) {
                // Ontdekken toont de plek in #learnPrompt (id op de gekozen knop van #learnList) en gaat door met #learnNext; de andere vormen lezen state.current.
                ids[tag].push(form === 'learn' ? (a.q('#learnList button.selected')?.dataset.id ?? null) : a.ev('state.current?.id ?? null'));
                if (form === 'learn') { (extra.learnPrompts ??= {})[tag] = [...(extra.learnPrompts[tag] ?? []), a.q('#learnPrompt').textContent]; a.q('#learnNext').click(); }
                else { answer(a, {ok: n !== 2}); await settle(`V8 ${tag} ${n} antwoord`); a.q('#next').click(); }
                await settle(`V8 ${tag} ${n} volgende`);
            }
        }
        extra.ids = ids; count75('naV8');
        // dan een andere vorm zonder herstart: van Aanwijzen naar Namen schrijven met dezelfde groep
        a.w.TOPO_V3.go('oefenen'); a.q('.v3FormBtn[data-form="point"]').click(); a.q('.v3Start').click(); await settle('V8 wissel: Aanwijzen');
        a.w.TOPO_V3.go('oefenen'); a.q('.v3FormBtn[data-form="write"]').click(); a.q('.v3Start').click(); await settle('V8 wissel: Namen schrijven');
        extra.wissel = a.ev('state.current?.id ?? null');
    },
    async V9() { // slim rondje, vraag 2 -> Reis -> tab Oefenen: zelfde vraag; en een herstart met opslag -> pil
        a.ev("for(const mode of ['point','write'])for(let n=0;n<2;n++)TopoRoute.track(state.route,'city-1',mode,true,Date.now())");
        a.w.TOPO_V3.go('oefenen'); await settle('V9 Oefenen'); a.q('.v3FormBtn[data-form="smart"]').click(); a.q('.v3Start').click(); await settle('V9 start');
        answer(a, {ok: true}); await settle('V9 0 antwoord'); a.q('#next').click(); await settle('V9 vraag 2'); extra.vraag2 = a.ev('state.current.id');
        a.w.TOPO_V3.go('reis'); await settle('V9 Reis'); a.w.TOPO_V3.go('oefenen'); await settle('V9 tab Oefenen'); extra.terug = a.ev('state.current.id');
        const saved = a.storage(); await reboot({}, saved);
        a.w.TOPO_V3.go('reis'); await settle('V9 herstart Reis'); extra.pil = pill().textContent; pill().click(); await settle('V9 pil na herstart'); extra.na = active();
    },
    async V10() { // de nazorg van de oude luisteraar voor knoppen zonder stopPropagation: Oefenen Start, tab Reis, Instellingen > wis, halte, afbeelding en tegel, tab Oefenen
        const mode = label => { extra[label] = a.ev('state.mode'); };
        a.w.Element.prototype.animate = function () { return {finished: Promise.resolve(), cancel() {}, addEventListener() {}, onfinish: null}; }; // jsdom kent animate niet (afbeelding groot)
        a.w.TOPO_V3.shell.practice('point', 'city2'); await settle('V10 vrij oefenen'); mode('na start');
        a.w.TOPO_V3.go('reis'); await settle('V10 tab Reis'); mode('na tab Reis');
        a.w.TOPO_V3.go('instellingen'); await settle('V10 Instellingen');
        a.q('#resetAll').click(); await settle('V10 wis voortgang bevestigd'); mode('na wissen');
        a.q('dialog.ninoSettings').close(); await settle('V10 Instellingen dicht'); mode('na Escape');
        a.w.TOPO_V3.ui.selected = 'city1'; a.w.TOPO_V3.render(); await settle('V10 halte');
        const zoom = a.q('.v3Panel .v3SceneZoom'); extra.zoomKnop = !!zoom;
        if (zoom) { zoom.click(); await settle('V10 afbeelding groot'); a.d.dispatchEvent(new a.w.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true})); await settle('V10 afbeelding dicht'); }
        mode('na afbeelding');
        a.w.TOPO_V3.go('rewards'); await settle('V10 Beloningen');
        const tile = a.q('.v3TileGold'); extra.tegel = !!tile;
        if (tile) { tile.click(); await settle('V10 tegel'); a.d.querySelectorAll('dialog[open]').forEach(d => d.close()); await settle('V10 tegel dicht'); }
        mode('na tegel');
        a.w.TOPO_V3.go('oefenen'); await settle('V10 tab Oefenen'); mode('na tab Oefenen');
    },
    async R15() { await start('gold', 3); await settle('start'); await playToPause(ok, 'R15'); }
};
const [name, arg] = scenario.split(':');
if (!SCENARIOS[name]) throw new Error('onbekend scenario ' + scenario);
await SCENARIOS[name](arg === undefined ? undefined : Number(arg));
const out = {engine, scenario, trace, extra, counts, errors: [...a.errors]};
a.close();
// Pas afsluiten als de pijp leeg is: een groot spoor wordt anders afgekapt.
process.stdout.write(JSON.stringify(out) + '\n', () => process.exit(0));
