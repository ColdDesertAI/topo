// BL-075a (crit. 2, 3, 5 en 9): Reis en Oefenen starten en hervatten een les via TopoReis (kandidaat) en niet via klikken op verborgen V2-knoppen.
// Elk scenario draait per engine in een eigen proces (tests/artifact/les-step.mjs, scenario's V1-V9); de sporen van referentie en kandidaat zijn gelijk.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {applyCandidateFile} from '../../src/compat/candidate.mjs';

const STEP = new URL('./les-step.mjs', import.meta.url).pathname;
const ROOT = new URL('../../', import.meta.url);
function run(engine, scenario) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [STEP, scenario], {env: {...process.env, TOPO_ENGINE: engine}});
        let out = '', err = '';
        const timer = setTimeout(() => child.kill(), 240000);
        child.stdout.on('data', d => { out += d; });
        child.stderr.on('data', d => { err += d; });
        child.on('close', code => {
            clearTimeout(timer);
            if (code !== 0) return reject(new Error(`${engine} ${scenario}: exit ${code}: ${err.slice(0, 600)}`));
            resolve(JSON.parse(out.trim().split('\n').pop()));
        });
    });
}
async function both(scenario) {
    const [reference, candidate] = await Promise.all([run('reference', scenario), run('candidate', scenario)]);
    assert.deepEqual(reference.errors, [], `${scenario} referentie: 0 DOM-fouten`);
    assert.deepEqual(candidate.errors, [], `${scenario} kandidaat: 0 DOM-fouten`);
    assert.ok(reference.trace.length > 0 && reference.trace.length === candidate.trace.length, `${scenario}: even lange sporen`);
    return {reference, candidate};
}
function sameTrace(reference, candidate) {
    for (let n = 0; n < reference.trace.length; n++) assert.deepEqual(candidate.trace[n], reference.trace[n], `spoor ${n}: ${reference.trace[n].label}`);
    assert.deepEqual(candidate.extra, reference.extra);
}

// Crit. 2: Reis gelijk aan de referentie. Het veld `reis` (knoppen, rijen, tab, aanbod) zit in elk spoor.
for (const [name, what] of [
    ['V1', 'kennismaking skipped: pil en Slim rondje bieden het aanbod eenmalig aan (Start meteen, Maak kennis)'],
    ['V2', 'de pil in elke toestand (stap 0, 1, 2, Verdien goud, Goud nog eens, Opfrissen)'],
    ['V3', 'herhaalknop op een klare halte, zonder en met actieve les, confirm nee en ja'],
    ['V4', 'namen schrijven met concept en selectie, na een fout antwoord en op het pauzescherm: Reis en Ga verder'],
    ['V5', 'resultaatscherm komt terug via de startpil van de volgende les, en nog een keer'],
    ['V6', 'vrij oefenen, vraag 3, Reis, les starten, Reis, tab Oefenen'],
    ['V7', 'actieve les en geparkeerd vrij oefenen: andere les met confirm nee en ja, tab Oefenen'],
    ['V10', 'nazorg voor knoppen zonder stopPropagation (Instellingen, afbeelding, tegel): state.mode gelijk'],
    ['V9', 'slim rondje: Reis en tab Oefenen geven dezelfde vraag; herstart met opslag en de pil']
]) {
    test(`${name}: ${what}: spoor gelijk aan de referentie`, async () => {
        const {reference, candidate} = await both(name);
        sameTrace(reference, candidate);
    });
}
test('V10: na de afbeelding en de tegel staat state.mode op route, zoals in de referentie (de oude luisteraar)', async () => {
    const {reference, candidate} = await both('V10');
    assert.equal(reference.extra['na wissen'], 'point');
    assert.equal(candidate.extra.zoomKnop, true);
    assert.equal(candidate.extra.tegel, true);
    for (const moment of ['na afbeelding', 'na tegel', 'na tab Oefenen']) { assert.equal(candidate.extra[moment], 'route', moment); assert.equal(reference.extra[moment], 'route', moment); }
});
test('V1: het aanbod komt op de referentie precies in (a), (b) en (c) en niet bij het tweede klikken', async () => {
    const {candidate} = await both('V1');
    assert.equal(candidate.extra.aOffer, true);
    assert.equal(candidate.extra.aAgain.offer, false, 'geen tweede aanbod');
    assert.equal(candidate.extra.bIntro, 'done');
    assert.equal(candidate.extra.cOffer, true);
    assert.equal(candidate.extra.cActive.kind, 'smart');
    assert.ok(candidate.trace.some(t => t.reis.offer?.open === true), 'het aanbod staat in het spoor');
});

// Crit. 3: Oefenen geeft dezelfde vragen: het spoor (met de getrokken vragen) en per combinatie dezelfde 4 plek-id's in dezelfde volgorde.
test('V8: elke vorm met city2, rivers, all en mistakes geeft dezelfde vragen, en een andere vorm zonder herstart ook', async () => {
    const {reference, candidate} = await both('V8');
    sameTrace(reference, candidate);
    const tags = Object.keys(reference.extra.ids);
    assert.equal(tags.length, 12);
    for (const tag of tags) {
        assert.equal(candidate.extra.ids[tag].length, 4, `${tag}: 4 vragen`);
        assert.ok(candidate.extra.ids[tag].every(id => typeof id === 'string' && id.length > 0), `${tag}: geen lege plek-id's`);
        if (tag.startsWith('learn')) {
            assert.ok(candidate.extra.learnPrompts[tag].every(t => t && t.trim()), `${tag}: de getoonde plek (#learnPrompt) is niet leeg`);
            assert.deepEqual(candidate.extra.learnPrompts[tag], reference.extra.learnPrompts[tag], `${tag}: dezelfde getoonde plekken`);
        }
        assert.deepEqual(candidate.extra.ids[tag], reference.extra.ids[tag], `${tag}: dezelfde plek-id's in dezelfde volgorde`);
    }
    assert.equal(candidate.extra.wissel, reference.extra.wissel);
});

// Crit. 5: de verborgen DOM is weg in de kandidaat en heel in de referentie; de tweede groep blijft in beide precies 1x.
const WEG = ['#routeCards', '.routeCard', '#routeReview', '#smartStart', '.smartNote', '#chapterScene'];
const HEEL = ['#routeContinue', '#groupSelect', '#dailyGoal', 'details.mastery'];
for (const [scenario, momenten] of [['V2', ['boot', 'naV2']], ['V8', ['boot', 'naV8']]]) {
    test(`crit. 5 (${scenario}): verborgen routekaarten weg in de kandidaat, de rest heel`, async () => {
        const {reference, candidate} = await both(scenario);
        for (const moment of momenten) {
            for (const sel of WEG) {
                assert.equal(candidate.counts[moment].weg[sel], 0, `kandidaat ${moment}: ${sel}`);
                assert.ok(reference.counts[moment].weg[sel] >= 1, `referentie ${moment}: ${sel}`);
            }
            for (const sel of HEEL) {
                assert.equal(candidate.counts[moment].heel[sel], 1, `kandidaat ${moment}: ${sel}`);
                assert.equal(reference.counts[moment].heel[sel], 1, `referentie ${moment}: ${sel}`);
            }
        }
    });
}

// Crit. 9: V3 klikt in Reis en Oefenen niet meer op V2 (op het gepatchte bronbestand, zoals de kandidaat het laadt).
test('crit. 9: het gepatchte reis.js en shell.js bevatten geen v2Card, legacyTab, #smartStart, #routeContinue of V.v2Nav(', () => {
    const files = ['scripts/v3/reis.js', 'scripts/v3/shell.js'].map(path => { const raw = readFileSync(new URL(path, ROOT), 'utf8'); return {path, raw, patched: applyCandidateFile(path, raw)}; });
    const count = (text, part) => text.split(part).length - 1;
    for (const part of ['v2Card', 'legacyTab', '#smartStart', '#routeContinue', 'V.v2Nav(']) {
        for (const {path, patched} of files) assert.equal(count(patched, part), 0, `${path} (gepatcht): ${part}`);
        assert.ok(files.some(({raw}) => count(raw, part) > 0), `ongepatcht: ${part} komt in minstens een van de twee voor`);
    }
});
