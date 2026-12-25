// BL-080 (crit. 5-7): het Franse land-artefact (output/lands/fr/index.html) speelbaar in jsdom. Elke stap is een eigen proces
// (tests/artifact/fr-step.mjs, vaste seed en klok); de opslag gaat als JSON van stap naar stap. Eerst `npm run build:land -- fr`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const STEP = new URL('./fr-step.mjs', import.meta.url).pathname;
const ROOT = new URL('../../', import.meta.url);
const DIR = mkdtempSync(join(tmpdir(), 'bl080-spelen-'));
test.after(() => rmSync(DIR, {recursive: true, force: true}));
let seq = 0;
const route = JSON.parse(readFileSync(new URL('src/lands/fr/route.json', ROOT), 'utf8'));
const items = JSON.parse(readFileSync(new URL('src/lands/fr/items.json', ROOT), 'utf8'));

// Eén stap in een eigen proces. `state`: bestand met de opslag van de vorige stap (en na afloop van deze).
function step(scenario, state, seed) {
    const file = state || join(DIR, `state-${++seq}.json`);
    if (seed) writeFileSync(file, JSON.stringify({storage: seed}));
    const run = spawnSync(process.execPath, [STEP, scenario], {env: {...process.env, FR_STATE: file}, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 240000, cwd: new URL('.', ROOT).pathname});
    assert.equal(run.status, 0, `${scenario}: ${run.stderr.slice(0, 800)}`);
    const out = JSON.parse(run.stdout.trim().split('\n').pop());
    assert.deepEqual(out.errors, [], `${scenario}: 0 DOM- en consolefouten`);
    return {out, file};
}

const STATE = join(DIR, 'spel.json');
const gespeeld = [];

test('crit 5: kennismaking, dan alle 11 hoofdstukken Ontdekken, Aanwijzen en Namen schrijven tot de stempel', () => {
    const {out} = step('kennismaking', STATE);
    assert.ok(out.extra.dialog, 'het profielvenster opent bij het eerste bezoek');
    assert.match(out.extra.begroeting, /Frankrijk/, 'begroeting uit TEKST');
    assert.doesNotMatch(out.extra.begroeting + out.extra.routeIntro, /Itali/);
    for (const [n, hoofdstuk] of route.entries()) {
        const {out: o} = step(`hoofdstuk:${n}`, STATE);
        assert.equal(o.extra.chapter.id, hoofdstuk.id, `volgorde: hoofdstuk ${n + 1}`);
        assert.equal(o.extra.chapter.title, hoofdstuk.title, `titel van ${hoofdstuk.id} = route.json`);
        assert.deepEqual(o.extra.chapter.itemIds, hoofdstuk.itemIds, `plekken van ${hoofdstuk.id} = route.json`);
        assert.equal(o.extra.stageBefore, 0);
        assert.equal(o.extra.stageAfter, 3, `${hoofdstuk.id}: stempel (stage 3)`);
        for (const t of o.trace) if (t.id) gespeeld.push(t);
    }
    const aangewezen = new Set(gespeeld.filter(t => t.mode === 'point').map(t => t.id)), geschreven = new Set(gespeeld.filter(t => t.mode === 'write').map(t => t.id));
    for (const i of items) {
        assert.ok(aangewezen.has(i.id), `${i.id} is ≥ 1× aangewezen`);
        assert.ok(geschreven.has(i.id), `${i.id} is ≥ 1× geschreven`);
    }
    assert.equal(items.length, 44);
});

test('crit 6a: een fout antwoord komt terug', () => {
    const {out} = step('fout', join(DIR, 'fout.json'), JSON.parse(readFileSync(STATE, 'utf8')).storage);
    assert.equal(out.extra.queueLength, out.extra.originalTotal + 1, 'de foute plek staat er een keer extra in');
    assert.ok(out.extra.terug, 'de foute plek wordt opnieuw gevraagd');
});

test('crit 6b: 24 goede antwoorden geven rit 1 naar Lyon; rit 3 Parijs en rit 6 Marseille', () => {
    const {out} = step('beloning', join(DIR, 'beloning.json'), {'topo-nino-profile-v1': JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'}), 'topo-nino-intro-v1': 'done'});
    const [r1, , r3, , , r6] = out.extra.rides;
    assert.equal(r1.antwoorden, 24); assert.equal(r1.naar, 'Lyon'); assert.equal(r1.van, 'Nice');
    assert.equal(r3.naar, 'Parijs'); assert.equal(r6.naar, 'Marseille');
    assert.equal(out.extra.rides.length, 6);
});

test('crit 6c: hoofdstuk 4 geeft de postkaarten Corsica en de Alpen', () => {
    const {out} = step('post', join(DIR, 'post.json'), {'topo-nino-profile-v1': JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'}), 'topo-nino-intro-v1': 'done'});
    assert.equal(out.extra.leeg.captions.length, 0, 'voor de eilandenles geen postkaart');
    assert.deepEqual(out.extra.vol.captions, ['Corsica, na Eiland en gebergten', 'De Alpen, na Eiland en gebergten']);
    assert.match(out.extra.vol.messages.join('|'), /Corsica/); assert.match(out.extra.vol.messages.join('|'), /Alpen/);
});

test('crit 6d: gouden proef, toets over alle hoofdstukken, vrij oefenen per groep', () => {
    const {out: g} = step('gouden', join(DIR, 'gouden.json'), JSON.parse(readFileSync(STATE, 'utf8')).storage);
    assert.ok(g.extra.result.passed && g.extra.goldAt, 'gouden proef geeft goud');
    const {out: t} = step('toets', join(DIR, 'toets.json'), JSON.parse(readFileSync(STATE, 'utf8')).storage);
    assert.equal(t.extra.total, 44); assert.deepEqual(new Set(t.extra.pool), new Set(items.map(i => i.id)));
    assert.deepEqual(t.extra.result.chapters, route.map(h => h.id)); assert.equal(t.extra.result.correct, 44);
    const {out: o} = step('oefenen', join(DIR, 'oefenen.json'), JSON.parse(readFileSync(STATE, 'utf8')).storage);
    assert.equal(o.extra.groepen.length, 11);
    for (const [n, gr] of o.extra.groepen.entries()) {
        assert.deepEqual(gr.ids, route[n].itemIds, `vrij oefenen ${gr.id}: precies de plekken van dat hoofdstuk`);
        assert.equal(gr.optie, route[n].title);
    }
    assert.equal(o.extra.alles, 44);
    assert.deepEqual(o.extra.opties.map(x => x[0]), [...route.map(h => h.id), 'all', 'mistakes']);
});

test('crit 7: opslag gescheiden en veilig', () => {
    const profiel = {'topo-nino-profile-v1': JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'}), 'topo-nino-intro-v1': 'done'};
    const {out} = step('opslag', join(DIR, 'opslag.json'), profiel);
    // (a) alleen topo-fr-*, topo-lands-v1, topoV3PostSeen-fr en de gedeelde profiel-, intro- en weergavesleutels
    const toegestaan = k => /^topo-fr-/.test(k) || ['topo-lands-v1', 'topoV3PostSeen-fr', 'topo-nino-profile-v1', 'topo-nino-intro-v1', 'topo-ui-map-style-v1'].includes(k);
    assert.deepEqual(out.extra.sleutels.filter(k => !toegestaan(k)), [], 'alleen toegestane sleutels');
    assert.ok(!out.extra.sleutels.some(k => /italie/.test(k)));
    // (c) herladen behoudt alles
    assert.ok(out.extra.herlaadGelijk); assert.equal(out.extra.herlaadGoed, 8);
    // (d) eigen kopie heen en terug
    assert.equal(out.extra.kopie.app, 'topo-frankrijk');
    assert.deepEqual(out.extra.terug, {good: 8, progress: true, landsProgress: true});
    // (e) een Italiaanse kopie wordt geweigerd zonder schrijven
    assert.equal(out.extra.italiaans.app, 'topo-italie'); assert.deepEqual(out.extra.italiaans.writes, []); assert.ok(out.extra.italiaans.gelijk);
    assert.match(out.extra.italiaans.status, /Terugzetten lukte niet/);
    // (b) vooraf gevulde Italiaanse sleutels blijven byte-gelijk
    const italie = {...profiel, 'topo-italie-v3': JSON.stringify({schema: 3, mistakes: [], good: 3, pizzas: 0, slices: 3, trips: 0, route: {schema: 2, chapters: {}, items: {}, rewardTokens: [], active: null}, daily: {date: '2026-11-10', correct: 0}}), 'topo-v3-toetsen-v1': JSON.stringify({schema: 1, results: []}), 'topo-frankrijk-v1': '{"oefenkaart":true}', 'topo-italie-v2': '{}'};
    const {out: i} = step('italie', join(DIR, 'italie.json'), italie);
    assert.deepEqual(i.extra.gelijk, {'topo-italie-v3': true, 'topo-v3-toetsen-v1': true, 'topo-frankrijk-v1': true, 'topo-italie-v2': true});
    assert.equal(i.extra.landsIt, null, 'lands.it blijft afwezig'); assert.ok(i.extra.landsFr);
});

test('crit 7b: een vooraf gevuld lands.it blijft byte-gelijk', () => {
    const landsIt = JSON.stringify({schema: 1, lands: {it: {progress: null, exams: null}}});
    const seed = {'topo-nino-profile-v1': JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'}), 'topo-nino-intro-v1': 'done', 'topo-lands-v1': landsIt};
    const {out} = step('italie', join(DIR, 'landsit.json'), seed);
    assert.deepEqual(out.extra.landsIt, {progress: null, exams: null});
    assert.ok(out.extra.landsFr);
});
