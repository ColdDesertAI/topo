// BL-073a (crit. 2-6): de les in het artefact (kandidaat) is gelijk aan de release (referentie), op één na: de lesstap of ★ Goud die
// de release niet meer start omdat de verborgen routekaart achterloopt (A1; hier vastgelegd zoals op de referentie gemeten).
// Elk scenario draait per engine in een eigen proces (tests/artifact/les-step.mjs) en geeft een spoor als JSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

const STEP = new URL('./les-step.mjs', import.meta.url).pathname;
function run(engine, scenario, env = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [STEP, scenario], {env: {...process.env, TOPO_ENGINE: engine, ...env}});
        let out = '', err = '';
        const timer = setTimeout(() => child.kill(), 180000);
        child.stdout.on('data', d => { out += d; });
        child.stderr.on('data', d => { err += d; });
        child.on('close', code => {
            clearTimeout(timer);
            if (code !== 0) return reject(new Error(`${engine} ${scenario}: exit ${code}: ${err.slice(0, 600)}`));
            resolve(JSON.parse(out.trim().split('\n').pop()));
        });
    });
}
// Beide engines van één scenario, met 0 DOM-fouten.
async function both(scenario, env = {}) {
    const [reference, candidate] = await Promise.all([run('reference', scenario, env), run('candidate', scenario, env)]);
    assert.deepEqual(reference.errors, [], `${scenario} referentie: 0 DOM-fouten`);
    assert.deepEqual(candidate.errors, [], `${scenario} kandidaat: 0 DOM-fouten`);
    assert.ok(reference.trace.length > 0 && reference.trace.length === candidate.trace.length, `${scenario}: even lange sporen`);
    return {reference, candidate};
}
// Spoor voor spoor, zodat een verschil de actie noemt.
function sameTrace(reference, candidate, upTo = reference.trace.length) {
    for (let n = 0; n < upTo; n++) assert.deepEqual(candidate.trace[n], reference.trace[n], `spoor ${n}: ${reference.trace[n].label}`);
}

// Crit. 2: les en feedback.
for (const [name, what] of [
    ['T1', 'routeles aanwijzen: goed, fout, "Ik weet het nog niet", pauze na 6, resultaat'],
    ['T2', 'namen schrijven: fout en hersteld antwoord, concept na herstart'],
    ['T3a', 'goudronde foutloos met pauze'],
    ['T3b', 'goudronde met één fout'],
    ['T4', 'slim rondje'],
    ['T5a', 'vrij oefenen: ontdekken'],
    ['T5b', 'vrij oefenen: aanwijzen'],
    ['T5c', 'vrij oefenen: schrijven'],
    ['T5d', 'toets van >= 4 vragen']
]) {
    test(`${name}: ${what}: spoor gelijk aan de referentie`, async () => {
        const {reference, candidate} = await both(name);
        sameTrace(reference, candidate);
        assert.deepEqual(candidate.extra, reference.extra);
        if (name === 'T5d') assert.ok(candidate.extra.examTotal >= 4);
    });
}

// Crit. 3: de stapknoppen en ★ Goud.
// Verwachte `confirm`-vragen per klik (nee-ronde, ja-ronde) op Ontdekken, Aanwijzen, Namen schrijven. Een andere, niet-afgeronde les vraagt
// precies 1x; de huidige stap en een latere (disabled) stap 0x. De waarden zijn op de referentie gemeten en moeten hier ook kloppen.
const CONFIRMS = {1: [[1, 0, 0], [1, 0, 0]], 2: [[1, 1, 0], [1, 1, 0]], 3: [[1, 1, 1], [1, 1, 1]]};
const START_KIND = {1: 'point', 2: 'write', 3: 'gold'};
for (const stage of [1, 2, 3]) {
    test(`T6 (stage ${stage}): stapknoppen bij confirm nee en ja, gelijk aan de referentie`, async () => {
        const {reference, candidate} = await both(`T6:${stage}`);
        sameTrace(reference, candidate);
        assert.deepEqual(candidate.extra, reference.extra);
        const kinds = ['discover', 'point', 'write'];
        // Nee: de les, de vraag en de opslag blijven ongewijzigd.
        kinds.forEach((kind, i) => {
            const nee = candidate.extra[`nee ${kind}`];
            assert.equal(nee.confirms, CONFIRMS[stage][0][i], `nee ${kind}: confirms`);
            assert.equal(nee.active.kind, START_KIND[stage], `nee ${kind}: les ongewijzigd`);
            assert.deepEqual(candidate.trace[1 + i].snapshot, candidate.trace[i].snapshot, `nee ${kind}: vraag en invoer`);
            assert.deepEqual(candidate.trace[1 + i].storage, candidate.trace[i].storage, `nee ${kind}: opslag`);
        });
        // Ja: elke vraag start de gekozen les vanaf vraag 1; een klik zonder vraag (huidig of later) start niets.
        let current = START_KIND[stage];
        kinds.forEach((kind, i) => {
            const ja = candidate.extra[`ja ${kind}`];
            assert.equal(ja.confirms, CONFIRMS[stage][1][i], `ja ${kind}: confirms`);
            if (ja.confirms === 1) { assert.deepEqual([ja.active.kind, ja.active.index], [kind, 0], `ja ${kind}: gekozen les`); current = kind; }
            else assert.equal(ja.active.kind, current, `ja ${kind}: geen les gestart`);
        });
        if (stage < 3) assert.equal(Object.fromEntries(candidate.extra.disabled).write, true, 'de latere stap is disabled');
    });
}
test('T7: ★ Goud bij confirm nee en ja, gelijk aan de referentie', async () => {
    const {reference, candidate} = await both('T7:3');
    sameTrace(reference, candidate);
    assert.deepEqual(candidate.extra, reference.extra);
    assert.equal(candidate.extra.nee.confirms, 1);
    assert.equal(candidate.extra.nee.active.kind, 'discover', 'nee: les ongewijzigd');
    assert.deepEqual(candidate.trace[2].snapshot, candidate.trace[1].snapshot);
    assert.deepEqual(candidate.trace[2].storage, candidate.trace[1].storage);
    assert.equal(candidate.extra.ja.confirms, 1);
    assert.deepEqual([candidate.extra.ja.active.kind, candidate.extra.ja.active.index], ['gold', 0]);
});

// Crit. 4: het concept blijft heen en terug bewaard.
test('T8: concept en selectie blijven heen en terug bewaard na een stapsprong', async () => {
    const {reference, candidate} = await both('T8');
    sameTrace(reference, candidate);
    assert.deepEqual(candidate.extra, {'gelijk 0': true, 'gelijk 1': true});
    const concept = candidate.trace.find(t => t.label === 'concept');
    assert.equal(concept.snapshot.input.value, 'Nog niet af');
    for (const t of candidate.trace.filter(t => t.label.startsWith('terug'))) assert.deepEqual(t.snapshot, concept.snapshot, t.label);
});

// Crit. 5: het enige toegestane verschil (A1). Op de referentie gemeten (bundel 0): de klik op de klare stap Aanwijzen (T9) en op
// ★ Goud tijdens een herhaalde les (T10) doet niets, omdat de verborgen routekaart nog van vóór de les is. De kandidaat start de les.
test('T9: klik op de klare stap Aanwijzen na Ontdekken en Aanwijzen zonder tussenstop op Reis', async () => {
    const {reference, candidate} = await both('T9');
    sameTrace(reference, candidate, reference.trace.length - 1); // alles tot en met de klik gelijk
    assert.equal(reference.extra.before.kind, 'write');
    assert.deepEqual([reference.extra.after.kind, reference.extra.confirms], ['write', 0], 'referentie: dood knopje');
    assert.deepEqual([candidate.extra.before.kind, candidate.extra.after.kind, candidate.extra.after.index, candidate.extra.confirms], ['write', 'point', 0, 1], 'kandidaat start Aanwijzen');
});
test('T10: ★ Goud tijdens een herhaalde les na de derde les', async () => {
    const {reference, candidate} = await both('T10');
    sameTrace(reference, candidate, reference.trace.length - 1);
    for (const x of [reference, candidate]) { assert.equal(x.extra.stage, 3); assert.equal(x.extra.repeat.kind, 'discover'); assert.equal(x.extra.goldButton, true, 'de V3-balk toont ★ Goud'); }
    assert.deepEqual([reference.extra.after.kind, reference.extra.confirms], ['discover', 0], 'referentie: dood knopje');
    assert.deepEqual([candidate.extra.after.kind, candidate.extra.after.index, candidate.extra.confirms], ['gold', 0, 1], 'kandidaat start Goud');
});

// Crit. 6: de verborgen DOM is echt weg.
test('D: geen dock, geen schooladock-knop en één tekstveld in de kandidaat (referentie: dock en twee velden)', async () => {
    const reference = await run('reference', 'D'), candidate = await run('candidate', 'D');
    assert.deepEqual([reference.errors, candidate.errors], [[], []]);
    for (const when of ['boot', 'naT1']) {
        assert.ok(reference.extra[when].dock >= 7, `referentie ${when}: dock-elementen ${reference.extra[when].dock}`);
        assert.equal(reference.extra[when].fields, 2, `referentie ${when}: tekstvelden`);
        assert.equal(candidate.extra[when].dock, 0, `kandidaat ${when}: dock-elementen`);
        assert.deepEqual(candidate.extra[when].fieldIds, ['answer'], `kandidaat ${when}: enig tekstveld`);
    }
});

// ---------------------------------------------------------------------------------------------------------------------------------
// BL-073b (crit. 3-6, 13): het spoor is uitgebreid met de schermlezerstatus, de goudkop, de pizzameter en het afrondscherm (alinea's en knoppen).
const FOCUS = {TOPO_FOCUS: '1'};
const cache = new Map(); // één run per (engine, scenario, variant), ook voor de tellingen
const once = (engine, scenario, env = {}) => { const key = engine + scenario + JSON.stringify(env); if (!cache.has(key)) cache.set(key, run(engine, scenario, env)); return cache.get(key); };
async function pair(scenario, env = {}) {
    const [reference, candidate] = await Promise.all([once('reference', scenario, env), once('candidate', scenario, env)]);
    assert.deepEqual(reference.errors, [], `${scenario} referentie: 0 DOM-fouten`);
    assert.deepEqual(candidate.errors, [], `${scenario} kandidaat: 0 DOM-fouten`);
    assert.ok(reference.trace.length > 0 && reference.trace.length === candidate.trace.length, `${scenario}: even lange sporen`);
    return {reference, candidate};
}
const at = (x, label) => { const t = x.trace.find(t => t.label === label); assert.ok(t, `spoor ${label}`); return t; };

// Crit. 3: de schermlezerstatus in Focus Mode (iPad-breedte) is gelijk aan de referentie.
for (const name of ['T1', 'T2', 'T3a', 'T3b', 'T4', 'T5a', 'T5b', 'T5c', 'T5d', 'T8']) {
    test(`${name} (focus): spoor en schermlezerstatus gelijk aan de referentie`, async () => {
        const {reference, candidate} = await pair(name, FOCUS);
        sameTrace(reference, candidate);
        assert.deepEqual(candidate.extra, reference.extra);
        for (const t of candidate.trace) {
            assert.equal(typeof t.status.text, 'string', `${t.label}: status is een tekst`);
            // Tijdens een les (route, niet af, status zichtbaar) is de status nooit leeg.
            if (t.model && t.model.type === 'route' && !t.model.done && !t.status.hidden) assert.notEqual(t.status.text, '', `${t.label}: status tijdens een les`);
            assert.deepEqual([t.status.role, t.status.live], ['status', 'polite'], `${t.label}: role en aria-live`);
        }
    });
}
test('T1 (focus): letterlijke status op de referentie gemeten: eerste vraag, na een fout antwoord, de vraag daarna', async () => {
    const {reference, candidate} = await pair('T1', FOCUS);
    for (const x of [reference, candidate]) {
        assert.equal(at(x, 'start').status.text, '6 vragen te gaan · ronde 1', 'eerste vraag');
        assert.equal(at(x, 'T1 1 wrong').status.text, at(x, 'T1 0 volgende').status.text, 'direct ná het fout antwoord: dezelfde tekst als ervoor');
        assert.equal(at(x, 'T1 1 wrong').status.text, '5 vragen te gaan · ronde 1');
        assert.equal(at(x, 'T1 1 volgende').status.text, '5 vragen te gaan · met herhaling · ronde 1', 'de vraag daarna');
        assert.match(at(x, 'T1 1 volgende').status.text, /met herhaling/);
    }
});
test('T3a en T5b (focus): letterlijke status van goudvraag 1 en vrij oefenen', async () => {
    for (const [name, label, text] of [['T3a', 'start', 'Vraag 1 van 12 · Alles goed = goud'], ['T5b', 'start', 'Aanwijzen'], ['T5a', 'start', 'Leren']]) {
        const {reference, candidate} = await pair(name, FOCUS);
        for (const x of [reference, candidate]) assert.equal(at(x, label).status.text, text, `${name} ${label}`);
    }
});

// Crit. 4: goudkop en pizzameter, in beide varianten.
const goudKop = (x, label) => {
    for (const t of x.trace) {
        const gold = t.model && t.model.kind === 'gold' && !t.model.done && !t.model.paused && t.snapshot.current;
        if (gold && t.model.type === 'route' && t.data.v3Kind === 'gold') {
            assert.equal(t.goldHead.hidden, false, `${label} ${t.label}: kop zichtbaar tijdens goud`);
            assert.equal(t.goldHead.next, 'prompt', `${label} ${t.label}: kop direct boven #prompt`);
            assert.match(t.goldHead.text, /Vraag \d+ van 12 · Alles goed = goud$/, `${label} ${t.label}: tekst van de kop`);
            assert.equal(t.goldHead.live, 'polite', `${label} ${t.label}: aria-live van de teller`);
        }
    }
};
for (const [name, env, variant] of [['T3a', {}, 'gewoon'], ['T3a', FOCUS, 'focus'], ['T3b', {}, 'gewoon'], ['T3b', FOCUS, 'focus'], ['T7:3', {}, 'gewoon'], ['T7:3', FOCUS, 'focus'], ['T11', {}, 'gewoon'], ['T11', FOCUS, 'focus']]) {
    test(`${name} (${variant}): goudkop en pizzameter gelijk aan de referentie`, async () => {
        const {reference, candidate} = await pair(name, env);
        sameTrace(reference, candidate);
        assert.deepEqual(candidate.extra, reference.extra);
        goudKop(candidate, name);
        for (const t of candidate.trace) {
            if (t.goldHead.hidden) assert.equal(t.goldHead.text, null);
            // buiten Focus Mode direct na het anker (#freeCoach / #routeLessonBar), in Focus Mode in het antwoordblad
            assert.ok(t.meter.parent === 'quiz' ? t.meter.prev === 'anker' : t.meter.parent === 'focusAnswerSheet', `${t.label}: pizzameter ${t.meter.prev} in ${t.meter.parent}`);
        }
    });
}
test('T11: goud, naar Reis en terug, vrij oefenen en terug: de goudkop gaat weg en komt terug', async () => {
    const {candidate} = await pair('T11');
    assert.equal(at(candidate, 'T11 1 volgende').goldHead.text, '★ GoudrondeVraag 3 van 12 · Alles goed = goud');
    assert.equal(at(candidate, 'T11 vrij oefenen').goldHead.hidden, true, 'vrij oefenen: geen goudkop');
    assert.equal(at(candidate, 'T11 Ga verder na vrij oefenen').goldHead.hidden, false, 'terug in de goudles: kop terug');
});
test('M: de pizzameter staat na #freeCoach (kandidaat) of #routeLessonBar (referentie)', async () => {
    const [reference, candidate] = await Promise.all([run('reference', 'M'), run('candidate', 'M')]);
    assert.deepEqual([reference.errors, candidate.errors], [[], []]);
    assert.equal(reference.extra.prevId, 'routeLessonBar');
    assert.equal(candidate.extra.prevId, 'freeCoach');
    assert.equal(candidate.extra.prevPrevId, null, 'de kandidaat heeft geen balk tussen #freeCoach en #ninoMeter');
});

// Crit. 5: het afrondscherm uit het lesresultaat (R1-R15).
const RS = Array.from({length: 15}, (_, n) => `R${n + 1}`);
for (const name of RS) {
    test(`${name}: afrondscherm gelijk aan de referentie`, async () => {
        const {reference, candidate} = await pair(name);
        sameTrace(reference, candidate);
        assert.deepEqual(candidate.extra, reference.extra);
        const last = candidate.trace.at(-1);
        assert.ok(last.finishKids && last.finishKids.length >= 4, `${name}: het afrondscherm is getoond`);
    });
}
test('R1-R15: elk van de vijf regels van markFinish komt minstens 1x als waar en 1x als onwaar voor', async () => {
    const seen = {lead: new Set(), details: new Set(), last: new Set(), second: new Set(), v3Second: new Set()};
    // R13 (slim rondje) telt niet mee: de V3-les kent geen hoofdstuk "smart", dus markFinish draait daar nooit (zie de test hieronder).
    for (const name of RS.filter(n => n !== 'R13')) {
        const x = await once('candidate', name);
        for (const t of x.trace.filter(t => t.finishKids && /resultaat|pauze$|na Later|zonder answers/.test(t.label))) {
            const ps = t.finishKids.filter(k => k.tag === 'P'), buttons = t.finishKids.filter(k => k.tag === 'BUTTON');
            const lead = ps.find(k => !/^★ Goudronde$/.test(k.text)), details = ps.find(k => /^(Deze ronde:|Nog eens oefenen:|Rondegegevens)/.test(k.text)), last = ps.find(k => /^Hele les:/.test(k.text));
            assert.ok(lead && details && last && buttons.length === 2, `${name} ${t.label}: alinea's en knoppen op plaats`);
            seen.lead.add(lead.aside); seen.details.add(details.aside); seen.last.add(last.aside); seen.second.add(buttons[1].aside);
            for (const b of buttons) seen.v3Second.add(b.second);
        }
    }
    for (const rule of ['lead', 'details', 'second', 'v3Second']) assert.deepEqual([...seen[rule]].sort(), [false, true], `regel ${rule}: waar en onwaar`);
    assert.deepEqual([...seen.last], [true], 'laatste alinea: altijd stil');
});
test('R13: het slim rondje krijgt in de referentie geen markering (het model kent geen hoofdstuk smart); de kandidaat ook niet', async () => {
    const {reference, candidate} = await pair('R13');
    for (const x of [reference, candidate]) for (const k of x.trace.at(-1).finishKids) assert.equal(k.aside, false, 'geen markering');
});

// Crit. 6 en 13: de verborgen DOM is echt weg; lessonStatus staat nergens in de opslag.
test('E: de 11 verborgen elementen (H3 vervalt: .mapTools>strong blijft): referentie 11, kandidaat 0; de zes echte bestaan precies 1x; lessonStatus nergens in opslag', async () => {
    const [reference, candidate] = await Promise.all([run('reference', 'E'), run('candidate', 'E')]);
    assert.deepEqual([reference.errors, candidate.errors], [[], []]);
    for (const when of ['boot', 'naT1', 'naT5d']) {
        assert.equal(reference.extra[when].gone, 11, `referentie ${when}`);
        assert.equal(candidate.extra[when].gone, 0, `kandidaat ${when}: ${JSON.stringify(candidate.extra[when].each)}`);
        for (const x of [reference, candidate]) assert.deepEqual(Object.values(x.extra[when].once), [1, 1, 1, 1, 1], `${when}: #freeCoach, #prompt, #answer, #message, #next`);
    }
    for (const x of [reference, candidate]) assert.deepEqual([x.extra.opslag, x.extra.snapshot], [[], false], 'lessonStatus komt niet in de opslag of snapshot()');
    assert.deepEqual(candidate.trace.map(t => t.snapshot), reference.trace.map(t => t.snapshot), 'zelfde snapshot() in E');
});
