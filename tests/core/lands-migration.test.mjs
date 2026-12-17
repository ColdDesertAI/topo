import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {candidateFiles} from '../../src/compat/candidate.mjs';
const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const vm = createContext({ITEMS: JSON.parse(read('index.html').match(/const ITEMS=(\[.*?\]);/s)[1])});
for (const path of candidateFiles()) runInContext(read(path), vm, {filename: path});
const modulePath = 'src/storage/lands.js';
// A missing implementation is an assertion failure, not an import/setup exception.
let source = '';
try { source = read(modulePath); } catch {}
if (source) runInContext(source, vm, {filename: modulePath});
const core = vm.TopoCore, lands = core.storage.lands;
const keys = core.lands.it.STORAGE;
const ctx = {byId: Object.fromEntries(vm.ITEMS.map(i => [i.id, i])), chapters: core.v2.chapters(), now: Date.UTC(2026, 10, 10, 12), today: '2026-11-10'};
ctx.chapterIds = ctx.chapters.map(c => c.id);
const plain = value => JSON.parse(JSON.stringify(value));
const fixtures = readdirSync(new URL('tests/core/fixtures/saves/', ROOT)).filter(f => f.endsWith('.json')).map(f => JSON.parse(read('tests/core/fixtures/saves/' + f)));
test('fixture inventory, provenance, canonical boot values and real action outcomes', () => {
    assert.equal(fixtures.length, 21);
    assert.deepEqual(fixtures.map(f => f.name).sort(), Array.from({length: 21}, (_, n) => `F${n + 1}`).sort());
    assert.ok(fixtures.filter(f => f.bron.startsWith('boot:')).length >= 5);
    for (const f of fixtures) {
        assert.ok(f.name && f.bron && f.verwacht && f.store);
        assert.ok(Object.values(f.store).every(value => typeof value === 'string'));
        if (f.bron.startsWith('boot:')) for (const key of [keys.progress, keys.exams]) if (key in f.store) assert.equal(JSON.stringify(JSON.parse(f.store[key])), f.store[key]);
    }
    const f2 = JSON.parse(fixtures.find(f => f.name === 'F2').store[keys.progress]);
    assert.ok(f2.mistakes.length && f2.slices > 0);
    assert.equal(JSON.parse(fixtures.find(f => f.name === 'F3').store[keys.exams]).results.length, 10);
});
function store(initial, inject = () => {}) {
    const data = new Map(Object.entries(initial)), log = [], counts = new Map();
    const hit = (op, key) => {
        log.push([op, key]); const id = `${op}:${key}`, n = counts.get(id) || 0; counts.set(id, n + 1);
        return inject(op, key, n);
    };
    return {log, snapshot: () => Object.fromEntries(data),
        getItem(key) { hit('get', key); return data.get(key) ?? null; },
        setItem(key, value) { const result = hit('set', key); data.set(key, result === 'wrong' ? '{wrong' : String(value)); },
        removeItem(key) { hit('remove', key); data.delete(key); }
    };
}
for (const fixture of fixtures) test(`${fixture.name}: ${fixture.verwacht}; round-trip, isolation, validation, idempotence`, () => {
    const s = store(fixture.store), first = lands.migrateLand(s, 'it', keys, ctx);
    assert.equal(first.status, fixture.verwacht);
    const after = s.snapshot();
    for (const [key, value] of Object.entries(fixture.store)) if (key !== lands.LANDS_KEY) assert.equal(after[key], value);
    assert.ok(s.log.every(([op, key]) => key === lands.LANDS_KEY || op === 'get'));
    assert.ok(s.log.every(([, key]) => !['topo-nino-profile-v1', 'topo-nino-intro-v1'].includes(key)));
    if (['empty', 'invalid', 'conflict'].includes(first.status)) {
        assert.deepEqual(after, fixture.store); assert.ok(s.log.every(([op]) => op === 'get'));
    }
    const reasons = {F10: 'corrupt', F11: 'progress', F12: 'progress', F13: 'progress', F14: 'corrupt', F15: 'exams', F16: 'exams', F17: 'niet-canoniek'};
    if (first.status === 'invalid') assert.equal(first.reason, reasons[fixture.name]);
    if (first.status === 'migrated') {
        const value = lands.read(s).value, entry = value.lands.it;
        assert.deepEqual(plain(entry), {progress: JSON.parse(fixture.store[keys.progress] ?? 'null'), exams: JSON.parse(fixture.store[keys.exams] ?? 'null')});
        assert.deepEqual(plain(lands.toLegacy(value, 'it', keys)), {[keys.progress]: fixture.store[keys.progress] ?? null, [keys.exams]: fixture.store[keys.exams] ?? null});
        assert.deepEqual(Object.keys(value), ['schema', 'lands']);
        assert.deepEqual(Object.keys(entry), ['progress', 'exams']);
        assert.equal(s.log.filter(([op]) => op === 'set').length, 1);
    }
    for (let n = 0; n < 2; n++) {
        s.log.length = 0;
        assert.equal(lands.migrateLand(s, 'it', keys, ctx).status, first.status === 'migrated' ? 'already' : first.status);
        assert.ok(s.log.every(([op]) => op === 'get'));
        assert.deepEqual(s.snapshot(), after);
    }
    if (fixture.name === 'F19') {
        const before = JSON.parse(fixture.store[lands.LANDS_KEY]).lands.fr;
        const value = lands.read(s).value;
        assert.equal(JSON.stringify(value.lands.fr), JSON.stringify(before));
        assert.deepEqual(Object.keys(value.lands), ['fr', 'it']);
    }
});
test('read rejects invalid envelopes and returns an empty value for absent storage', () => {
    assert.deepEqual(plain(lands.read(store({}))), {ok: true, value: {schema: 1, lands: {}}});
    for (const raw of ['{x', 'null', '[]', '1', '{"schema":2,"lands":{}}', '{"schema":1,"lands":[]}', '{"schema":1,"lands":null}']) {
        assert.equal(lands.read(store({[lands.LANDS_KEY]: raw})).ok, false, raw);
    }
});
for (const name of ['F1', 'F9', 'F19']) for (const fault of ['quota', 'wrong', 'rollback-remove', 'get', 'legacy-get', 'verify-get']) test(`${name}: atomic ${fault}`, () => {
    const fixture = fixtures.find(f => f.name === name), key = lands.LANDS_KEY;
    const s = store(fixture.store, (op, k, n) => {
        if (k === keys.progress && op === 'get' && fault === 'legacy-get') throw Error('legacy read');
        if (k !== key) return;
        if (op === 'get' && fault === 'get') throw Error('read');
        if (op === 'get' && fault === 'verify-get' && n === 2) throw Error('verify');
        if (op === 'set' && n === 0) {
            if (fault === 'quota') throw Error('quota');
            if (['wrong', 'rollback-remove'].includes(fault)) return 'wrong';
        }
        if (op === 'remove' && fault === 'rollback-remove') throw Error('remove');
    });
    assert.equal(lands.migrateLand(s, 'it', keys, ctx).status, 'failed');
    if (fault !== 'rollback-remove') assert.deepEqual(s.snapshot(), fixture.store);
    for (const [k, value] of Object.entries(fixture.store)) if (k !== key) assert.equal(s.snapshot()[k], value);
    assert.ok(s.log.every(([op, k]) => op === 'get' || k === key));
});
test('destination conflict takes precedence; canonical checks precede semantic validation', () => {
    const p = fixtures.find(f => f.name === 'F1').store;
    assert.equal(lands.migrateLand(store({...p, [keys.progress]: '{bad', [lands.LANDS_KEY]: '{x'}), 'it', keys, ctx).status, 'conflict');
    assert.equal(lands.legacyEntry(store({...p, [keys.progress]: 'null', [keys.exams]: '{bad'}), keys, ctx).reason, 'corrupt');
});
test('additive lands API is registered', () => {
    assert.ok(lands, 'storage.lands must exist');
    assert.deepEqual(Object.keys(lands), ['LANDS_KEY', 'SCHEMA', 'read', 'legacyEntry', 'migrateLand', 'toLegacy']);
});
