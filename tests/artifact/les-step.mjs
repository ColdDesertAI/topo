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
const hook = () => { confirms = 0; a.w.confirm = () => { confirms++; return confirmAnswer; }; };
hook();
const trace = [];
const extra = {};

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
        focus: a.d.activeElement?.id || a.d.activeElement?.tagName || null
    });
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
const finishGo = async label => { a.q('#finishScreen button.primary').click(); await settle(label); };
const ok = () => 'ok';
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
    }
};
const [name, arg] = scenario.split(':');
if (!SCENARIOS[name]) throw new Error('onbekend scenario ' + scenario);
await SCENARIOS[name](arg === undefined ? undefined : Number(arg));
const out = {engine, scenario, trace, extra, errors: [...a.errors]};
a.close();
// Pas afsluiten als de pijp leeg is: een groot spoor wordt anders afgekapt.
process.stdout.write(JSON.stringify(out) + '\n', () => process.exit(0));
