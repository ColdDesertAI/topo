// BL-073a (crit. 2-6): de les in het artefact (kandidaat) is gelijk aan de release (referentie), op één na: de lesstap of ★ Goud die
// de release niet meer start omdat de verborgen routekaart achterloopt (A1; hier vastgelegd zoals op de referentie gemeten).
// Elk scenario draait per engine in een eigen proces (tests/artifact/les-step.mjs) en geeft een spoor als JSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

const STEP = new URL('./les-step.mjs', import.meta.url).pathname;
function run(engine, scenario) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [STEP, scenario], {env: {...process.env, TOPO_ENGINE: engine}});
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
async function both(scenario) {
    const [reference, candidate] = await Promise.all([run('reference', scenario), run('candidate', scenario)]);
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
