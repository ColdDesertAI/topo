// BL-072 (crit. 9): overstap release <-> artefact zonder verlies, in jsdom met echte acties. Elke stap is een eigen proces
// (tests/artifact/overstap-step.mjs); de opslag gaat als JSON van stap naar stap, zoals localStorage op één herkomst.
// reference = de release (index.html + V3), candidate = het artefact; land-build.test.mjs (a) en (e) bewijzen die gelijkheid.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

const STEP = new URL('./overstap-step.mjs', import.meta.url).pathname;
const P = 'topo-italie-v3', E = 'topo-v3-toetsen-v1', V2 = 'topo-italie-v2', LANDS = 'topo-lands-v1', PREV = 'topo-lands-v1-vorige';
function step(engine, storage, ...actions) {
    const run = spawnSync(process.execPath, [STEP, JSON.stringify({storage, actions})], {env: {...process.env, TOPO_ENGINE: engine}, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000});
    assert.equal(run.status, 0, `${engine} ${actions.join('+')}: ${run.stderr.slice(0, 600)}`);
    const out = JSON.parse(run.stdout.trim().split('\n').pop());
    assert.deepEqual(out.errors, [], `${engine} ${actions.join('+') || 'boot'}: 0 DOM-fouten`);
    return out;
}
// Na een overstap ziet de volgende engine exact wat de vorige zichtbaar had.
function sees(next, previous, label) {
    assert.deepEqual(next.before.progress, previous.after.progress, `${label}: voortgang`);
    assert.deepEqual(next.before.exams, previous.after.exams, `${label}: toetsuitslagen`);
}
const played = out => out.after.progress.good > 0 && out.after.exams.length > 0;
const empty = out => out.after.progress.good === 0 && out.after.progress.pizzas === 0 && out.after.progress.slices === 0 && out.after.exams.length === 0;
const lands = out => JSON.parse(out.storage[LANDS]).lands.it;
const mirrored = out => {
    const it = lands(out);
    assert.equal(JSON.stringify(it.progress), out.storage[P]);
    assert.equal(it.exams === null ? undefined : JSON.stringify(it.exams), out.storage[E]);
};

test('O1: release (toets + antwoorden) -> kandidaat', () => {
    const release = step('reference', {}, 'exam', 'practice');
    assert.ok(played(release), 'de release heeft echt gespeeld');
    assert.equal(release.storage[LANDS], undefined, 'de release kent topo-lands-v1 niet');
    const candidate = step('candidate', release.storage);
    sees(candidate, release, 'O1');
    mirrored(candidate);
});
test('O2: O1, dan speelt de kandidaat -> release', () => {
    const release = step('reference', {}, 'exam', 'practice');
    const candidate = step('candidate', release.storage, 'practice', 'exam');
    assert.ok(candidate.after.progress.good > release.after.progress.good && candidate.after.exams.length > release.after.exams.length, 'de kandidaat speelde door');
    mirrored(candidate);
    const back = step('reference', candidate.storage);
    sees(back, candidate, 'O2');
});
test('O3: O2, dan speelt de release -> kandidaat (overstap)', () => {
    const first = step('reference', {}, 'exam', 'practice');
    const candidate = step('candidate', first.storage, 'practice');
    const release = step('reference', candidate.storage, 'practice', 'exam');
    assert.ok(release.after.progress.good > candidate.after.progress.good);
    assert.notEqual(release.storage[P], lands(candidate) && JSON.stringify(lands(candidate).progress), 'lands.it loopt achter op de release');
    const again = step('candidate', release.storage);
    sees(again, release, 'O3');
    mirrored(again);
    assert.equal(JSON.parse(again.storage[PREV]).overstap, release.storage[LANDS], 'de oude topo-lands-v1 staat in overstap');
});
test('O4: kandidaat "Wis voortgang" -> release -> kandidaat', () => {
    const start = step('reference', {}, 'exam', 'practice');
    const candidate = step('candidate', start.storage, 'wis');
    assert.ok(empty(candidate), 'wissen leegt voortgang en uitslagen');
    const release = step('reference', candidate.storage);
    sees(release, candidate, 'O4 release');
    assert.ok(empty({after: release.before}));
    const again = step('candidate', release.storage);
    sees(again, release, 'O4 kandidaat');
    assert.ok(empty({after: again.before}), 'de gewiste voortgang en uitslagen komen niet terug');
});
test('O5: release "Wis voortgang" -> kandidaat: gewiste toetsuitslagen komen niet terug', () => {
    const start = step('reference', {}, 'exam', 'practice');
    const candidate = step('candidate', start.storage);
    assert.ok(lands(candidate).exams.results.length > 0, 'lands.it heeft de uitslagen');
    const release = step('reference', candidate.storage, 'wis');
    assert.ok(empty(release));
    assert.equal(release.storage[E], undefined);
    const again = step('candidate', release.storage);
    sees(again, release, 'O5');
    assert.ok(empty({after: again.before}), 'geen voortgang en geen uitslagen');
    assert.equal(again.storage[E], undefined);
    assert.equal(lands(again).exams, null);
});
test('O6: oude sleutels verwijderd -> kandidaat -> release', () => {
    const start = step('reference', {}, 'exam', 'practice');
    const synced = step('candidate', start.storage);
    const {[P]: _p, [E]: _e, ...stripped} = synced.storage;
    assert.ok(!(P in stripped) && !(E in stripped) && LANDS in stripped);
    const candidate = step('candidate', stripped);
    sees(candidate, start, 'O6 kandidaat uit lands.it');
    assert.equal(candidate.storage[P], synced.storage[P], 'oude voortgang byte-gelijk teruggezet (zoals de kandidaat hem na opstart had)');
    assert.equal(candidate.storage[E], synced.storage[E], 'oude toetsen byte-gelijk teruggezet');
    const release = step('reference', candidate.storage);
    sees(release, candidate, 'O6 release');
});
test('O7: alleen topo-italie-v2 -> kandidaat -> release', () => {
    const profile = step('reference', {}).storage;
    const legacy = {...profile, [V2]: JSON.stringify({good: 19, pizzas: 7, pizzaSteps: 4, mistakes: ['city-2']})};
    delete legacy[P]; delete legacy[LANDS];
    const release = step('reference', legacy);
    const candidate = step('candidate', legacy);
    assert.deepEqual(candidate.before, release.before, 'dezelfde voortgang uit v2');
    assert.ok(candidate.after.progress.good === 19 && candidate.after.progress.pizzas === 7);
    const back = step('reference', candidate.storage);
    sees(back, candidate, 'O7');
    assert.equal(candidate.storage[V2], legacy[V2], 'topo-italie-v2 ongemoeid');
});
