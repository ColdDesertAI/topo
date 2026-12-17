// BL-071: exact reference saves, never normalized. Only writes fixtures/saves.
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {candidateFiles} from '../../../src/compat/candidate.mjs';
process.env.TOPO_ENGINE = 'reference';
const {boot, answer, startExam, finishExam, NOW} = await import('../../characterization/support.mjs');
const directory = new URL('./saves/', import.meta.url);
const P = 'topo-italie-v3', E = 'topo-v3-toetsen-v1', L = 'topo-lands-v1';
const fixtures = [];
function save(n, bron, store, verwacht = 'migrated') {
    const fixture = {name: `F${n}`, bron, verwacht, store};
    if (bron.startsWith('boot:')) for (const key of [P, E]) if (key in store) {
        assert.equal(JSON.stringify(JSON.parse(store[key])), store[key], `STOPREGEL 1: ${fixture.name} ${key}`);
    }
    fixtures.push(fixture);
    return store;
}
async function reference(n, actions, storage = {}) {
    const a = await boot(null, {now: NOW, seed: 0x70f0, storage});
    try {
        await actions(a);
        assert.deepEqual(a.errors, []);
        return save(n, 'boot:tests/characterization/support.mjs:93; reference; NOW; seed=0x70f0; ' + actions.toString(), a.storage());
    } finally { a.close(); }
}
const f1 = await reference(1, async a => { await startExam(a, {form: 'write'}); await finishExam(a); });
const f2 = await reference(2, async a => {
    // Free practice via the real DOM, with the public answer adapter.
    a.w.TOPO_V3.go('oefenen');
    a.q('.v3View-oefenen [data-form="write"]').click();
    a.q('.v3View-oefenen .v3Start').click(); await a.flush();
    answer(a, {ok: false}); a.q('#next').click();
    answer(a); a.q('#next').click(); await a.flush();
    const progress = JSON.parse(a.storage()[P]);
    assert.ok(progress.mistakes.length > 0);
    assert.ok(progress.slices > 0, 'real practice earned a pizza slice');
});
const f3 = await reference(3, async a => {
    for (let n = 0; n < 11; n++) { await startExam(a, {form: 'write'}); await finishExam(a); }
    assert.equal(JSON.parse(a.storage()[E]).results.length, 10);
});
const v2 = {good: 10, pizzas: 1, pizzaSteps: 1, mistakes: []};
await reference(4, async a => {
    await startExam(a, {form: 'write'}); answer(a); a.q('#next').click(); await a.flush();
    assert.ok(a.storage()[P]);
}, {'topo-italie-v2': v2});
await reference(5, async a => { await startExam(a); await finishExam(a); }, {'unrelated-app': 'keep'});
const hand = (n, line, store, status) => save(n, `hand:tests/characterization/storage-contract.test.mjs:${line}`, store, status);
hand(6, 51, {}, 'empty');
hand(7, 52, {'topo-italie-v2': JSON.stringify(v2)}, 'empty');
const progress = JSON.parse(f1[P]), exams = JSON.parse(f1[E]);
const changed = (key, value) => ({...f1, [key]: JSON.stringify(value)});
hand(8, 67, changed(P, {...progress, route: {...progress.route, schema: 1}}));
hand(9, 18, {[E]: f1[E]});
hand(10, 63, {...f1, [P]: '{bad'}, 'invalid');
hand(11, 63, {...f1, [P]: 'null'}, 'invalid');
hand(12, 67, changed(P, {...progress, slices: 8}), 'invalid');
hand(13, 67, changed(P, {...progress, trips: 99}), 'invalid');
hand(14, 63, {...f1, [E]: '{bad'}, 'invalid');
hand(15, 19, changed(E, {...exams, schema: 2}), 'invalid');
hand(16, 18, changed(E, {...exams, results: Array(11).fill(exams.results[0])}), 'invalid');
hand(17, 10, {...f1, [P]: JSON.stringify(progress, null, 2)}, 'invalid');
// F18: obtain the persisted destination from the real migration, not a second serializer.
const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const vm = createContext({ITEMS: JSON.parse(read('index.html').match(/const ITEMS=(\[.*?\]);/s)[1])});
for (const path of [...candidateFiles(), 'src/storage/lands.js']) runInContext(read(path), vm, {filename: path});
const core = vm.TopoCore, chapters = core.v2.chapters();
const migrated = new Map(Object.entries(f1));
assert.equal(core.storage.lands.migrateLand({getItem: k => migrated.get(k) ?? null, setItem: (k, v) => migrated.set(k, v), removeItem: k => migrated.delete(k)}, 'it', core.lands.it.STORAGE,
    {byId: Object.fromEntries(vm.ITEMS.map(i => [i.id, i])), chapters, chapterIds: chapters.map(c => c.id), now: NOW, today: '2026-11-10'}).status, 'migrated');
save(18, 'hand:ops/contracts/BL-071.md:40; F1 after migrateLand', Object.fromEntries(migrated), 'already');
save(19, 'hand:ops/contracts/BL-071.md:40; F2 with existing fr', {...f2, [L]: JSON.stringify({schema: 1, lands: {fr: {progress: {opaque: ['keep', 7]}, exams: null}}})});
save(20, 'hand:ops/contracts/BL-071.md:40; F1 conflicting it', {...f1, [L]: JSON.stringify({schema: 1, lands: {it: {progress: null, exams: null}}})}, 'conflict');
save(21, 'hand:ops/contracts/BL-071.md:40; corrupt destination', {...f1, [L]: '{x'}, 'conflict');
assert.equal(fixtures.length, 21);
mkdirSync(directory, {recursive: true});
for (const fixture of fixtures) writeFileSync(new URL(`${fixture.name}.json`, directory), JSON.stringify(fixture, null, 2) + '\n');
console.log(`Wrote ${fixtures.length} fixtures; boot=${fixtures.filter(f => f.bron.startsWith('boot:')).length}`);
