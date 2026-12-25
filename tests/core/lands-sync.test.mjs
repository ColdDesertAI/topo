// BL-072: lands-sync.js (reconcile en mirror) op moduleniveau, met een nep-store met operatielog en foutinjectie.
// Elke tabelrij uit het contract heeft een test met de rijnaam; daarna de fixtures F1-F21, idempotentie, verlies, fouten en A1.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {candidateFiles} from '../../src/compat/candidate.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

function load(prepare = () => {}) {
    const vm = createContext({});
    prepare(vm);
    runInContext(read('src/v2/data/items.js'), vm, {filename: 'items.js'});
    for (const path of candidateFiles()) runInContext(read(path), vm, {filename: path});
    // Bundel 1: de modules zitten nog niet in candidateFiles(); daarna laadt dit niets dubbel.
    for (const path of ['src/storage/lands.js', 'src/storage/lands-sync.js']) if (!candidateFiles().includes(path)) runInContext(read(path), vm, {filename: path});
    const core = vm.TopoCore, ctx = {byId: Object.fromEntries(runInContext('ITEMS', vm).map(i => [i.id, i])), chapters: core.v2.chapters(), now: Date.UTC(2026, 10, 10, 12), today: '2026-11-10'};
    ctx.chapterIds = ctx.chapters.map(c => c.id);
    return {vm, core, ctx, lands: core.storage.lands, sync: core.storage.landsSync, keys: core.lands.it.STORAGE};
}
const {core, ctx, lands, sync, keys} = load();
const LANDS = lands.LANDS_KEY, PREV = sync.PREVIOUS_KEY, P = keys.progress, E = keys.exams;
const PROFILE = 'topo-nino-profile-v1', INTRO = 'topo-nino-intro-v1';

const fixtures = Object.fromEntries(readdirSync(new URL('tests/core/fixtures/saves/', ROOT)).filter(f => f.endsWith('.json'))
    .map(f => JSON.parse(read('tests/core/fixtures/saves/' + f))).map(f => [f.name, f]));

// Nep-store met log [op, key, waarde?] en foutinjectie inject(op, key, n) -> 'wrong' | gooit.
function store(initial, inject = () => {}) {
    const data = new Map(Object.entries(initial)), log = [], counts = new Map();
    const hit = (op, key) => { log.push([op, key]); const id = `${op}:${key}`, n = counts.get(id) || 0; counts.set(id, n + 1); return inject(op, key, n); };
    return {log, data, snapshot: () => Object.fromEntries(data),
        getItem(key) { hit('get', key); return data.has(key) ? data.get(key) : null; },
        setItem(key, value) { const result = hit('set', key); data.set(key, result === 'wrong' ? '{wrong' : String(value)); log[log.length - 1].push(String(value)); },
        removeItem(key) { hit('remove', key); data.delete(key); }};
}
const writes = s => s.log.filter(([op]) => op !== 'get');
const writeKeys = s => writes(s).map(([op, key]) => `${op} ${key}`);

const BASE = {[PROFILE]: fixtures.F1.store[PROFILE], [INTRO]: 'done', topoV3PostSeen: '[]'};
const P1 = fixtures.F1.store[P], E1 = fixtures.F1.store[E], P2 = fixtures.F2.store[P], E3 = fixtures.F3.store[E];
assert.notEqual(P1, P2); assert.notEqual(E1, E3);
const part = raw => raw === null || raw === undefined ? null : JSON.parse(raw);
const landsRaw = (p, e, more = {}, before = {}) => JSON.stringify({schema: 1, lands: {...before, it: {progress: part(p), exams: part(e)}, ...more}});
const vorige = (overstap = null, corrupt = {}) => JSON.stringify({schema: 1, overstap, corrupt});
const without = (obj, ...drop) => Object.fromEntries(Object.entries(obj).filter(([k]) => !drop.includes(k)));
const compact = (...pairs) => Object.fromEntries(pairs.filter(([, v]) => v !== null && v !== undefined));

function run(initial, inject) {
    const s = store(initial, inject), result = sync.reconcile(s, 'it', keys, ctx);
    return {s, result: plain(result), after: s.snapshot()};
}
// Controleert een rij: status, progress, volledige eindstore en volgorde van set/remove.
function row(initial, {status, progress, after, order}, inject) {
    const out = run(initial, inject);
    assert.equal(out.result.status, status);
    assert.deepEqual(out.result.progress, progress);
    assert.deepEqual(out.after, after);
    assert.deepEqual(writeKeys(out.s), order);
    assert.ok(out.s.log.every(([, key]) => key !== PROFILE && key !== INTRO), 'profiel en intro: 0 operaties');
    return out;
}

// ---------- de tabelrijen
test('rij empty: P en E afwezig, geen lands.it: release-gedrag, geen schrijfacties (ook met topo-italie-v2)', () => {
    row({...BASE}, {status: 'empty', progress: null, after: BASE, order: []});
    const v2 = {...BASE, [keys.legacy]: '{"good":3,"pizzas":1}'};
    row(v2, {status: 'empty', progress: null, after: v2, order: []});
    const other = {...BASE, [LANDS]: JSON.stringify({schema: 1, lands: {fr: {progress: null, exams: null}}})};
    row(other, {status: 'empty', progress: null, after: other, order: []});
});
test('rij migrated: oude delen geldig, geen lands.it: migrateLand en verder niets', () => {
    const init = {...BASE, [P]: P1, [E]: E1};
    row(init, {status: 'migrated', progress: part(P1), after: {...init, [LANDS]: landsRaw(P1, E1)}, order: [`set ${LANDS}`]});
    const examsOnly = {...BASE, [E]: E3};
    row(examsOnly, {status: 'migrated', progress: null, after: {...examsOnly, [LANDS]: landsRaw(null, E3)}, order: [`set ${LANDS}`]});
    const progressOnly = {...BASE, [P]: P2};
    row(progressOnly, {status: 'migrated', progress: part(P2), after: {...progressOnly, [LANDS]: landsRaw(P2, null)}, order: [`set ${LANDS}`]});
    // een bestaande topo-lands-v1 zonder dit land wordt vervangen: de oude string gaat naar `overstap`
    const before = JSON.stringify({schema: 1, lands: {fr: {progress: {opaque: [1]}, exams: null}}});
    const withFr = {...BASE, [P]: P1, [LANDS]: before};
    row(withFr, {status: 'migrated', progress: part(P1), after: {...withFr, [PREV]: vorige(before), [LANDS]: landsRaw(P1, null, {}, {fr: {progress: {opaque: [1]}, exams: null}})}, order: [`set ${PREV}`, `set ${LANDS}`]});
});
test('rij already: oud geldig en gelijk aan lands.it: geen schrijfacties', () => {
    for (const [p, e] of [[P1, E1], [P2, null], [null, E3]]) {
        const init = compact(...Object.entries(BASE), [P, p], [E, e], [LANDS, landsRaw(p, e)]);
        row(init, {status: 'already', progress: part(p), after: init, order: []});
    }
});
test('rij overstap: P geldig en verschilt van lands.it: oud wint, E afwezig is gewist, overstap eerst bewaard', () => {
    const old = landsRaw(P1, E1);
    const played = {...BASE, [P]: P2, [E]: E1, [LANDS]: old};
    row(played, {status: 'overstap', progress: part(P2), after: {...played, [PREV]: vorige(old), [LANDS]: landsRaw(P2, E1)}, order: [`set ${PREV}`, `set ${LANDS}`]});
    const wiped = {...BASE, [P]: P2, [LANDS]: old};
    row(wiped, {status: 'overstap', progress: part(P2), after: {...wiped, [PREV]: vorige(old), [LANDS]: landsRaw(P2, null)}, order: [`set ${PREV}`, `set ${LANDS}`]});
    // alleen de toetsen verschillen
    const examsOnly = {...BASE, [P]: P1, [E]: E3, [LANDS]: old};
    row(examsOnly, {status: 'overstap', progress: part(P1), after: {...examsOnly, [PREV]: vorige(old), [LANDS]: landsRaw(P1, E3)}, order: [`set ${PREV}`, `set ${LANDS}`]});
    // in beide vormen afwezig, met E geldig
    const noProgress = {...BASE, [E]: E3, [LANDS]: landsRaw(null, E1)};
    row(noProgress, {status: 'overstap', progress: null, after: {...noProgress, [PREV]: vorige(landsRaw(null, E1)), [LANDS]: landsRaw(null, E3)}, order: [`set ${PREV}`, `set ${LANDS}`]});
    // een ongeldig land-entry wordt door een geldige oude sleutel vervangen
    const bad = JSON.stringify({schema: 1, lands: {it: {progress: {x: 1}, exams: null}}});
    const overBad = {...BASE, [P]: P1, [LANDS]: bad};
    row(overBad, {status: 'overstap', progress: part(P1), after: {...overBad, [PREV]: vorige(bad), [LANDS]: landsRaw(P1, null)}, order: [`set ${PREV}`, `set ${LANDS}`]});
});
test('rij hersteld (P afwezig of onleesbaar, lands.it.progress geldig): P uit lands.it, E uit oud als geldig', () => {
    const full = landsRaw(P1, E1);
    const absent = {...BASE, [E]: E1, [LANDS]: full};
    row(absent, {status: 'hersteld', progress: part(P1), after: {...absent, [P]: P1}, order: [`set ${P}`]});
    const bothAbsent = {...BASE, [LANDS]: full};
    row(bothAbsent, {status: 'hersteld', progress: part(P1), after: {...bothAbsent, [P]: P1, [E]: E1}, order: [`set ${P}`, `set ${E}`]});
    const unreadable = {...BASE, [P]: '{bad', [E]: E1, [LANDS]: full};
    row(unreadable, {status: 'hersteld', progress: part(P1), after: {...unreadable, [PREV]: vorige(null, {[P]: '{bad'}), [P]: P1}, order: [`set ${PREV}`, `set ${P}`]});
    const nullString = {...BASE, [P]: 'null', [LANDS]: landsRaw(P1, null)};
    row(nullString, {status: 'hersteld', progress: part(P1), after: {...nullString, [PREV]: vorige(null, {[P]: 'null'}), [P]: P1}, order: [`set ${PREV}`, `set ${P}`]});
    // E uit oud als geldig, ook als lands.it een andere E heeft: dan werkt lands.it bij en wordt de oude string bewaard
    const oldExams = {...BASE, [E]: E3, [LANDS]: full};
    row(oldExams, {status: 'hersteld', progress: part(P1), after: {...oldExams, [PREV]: vorige(full), [P]: P1, [LANDS]: landsRaw(P1, E3)}, order: [`set ${PREV}`, `set ${P}`, `set ${LANDS}`]});
    // P en E onleesbaar, lands.it heeft beide: beide terug
    const both = {...BASE, [P]: '{bad', [E]: '[1', [LANDS]: full};
    row(both, {status: 'hersteld', progress: part(P1), after: {...both, [PREV]: vorige(null, {[P]: '{bad', [E]: '[1'}), [P]: P1, [E]: E1}, order: [`set ${PREV}`, `set ${P}`, `set ${E}`]});
    // E onleesbaar, lands.it zonder toetsen: de onleesbare E wordt bewaard en verwijderd
    const noExams = {...BASE, [P]: '{bad', [E]: '[1', [LANDS]: landsRaw(P1, null)};
    row(noExams, {status: 'hersteld', progress: part(P1), after: {...without(noExams, E), [PREV]: vorige(null, {[P]: '{bad', [E]: '[1'}), [P]: P1}, order: [`set ${PREV}`, `set ${P}`, `remove ${E}`]});
});
test('rij hersteld (P en E afwezig, alleen lands.it.exams geldig): E terug, P blijft afwezig', () => {
    const init = {...BASE, [LANDS]: landsRaw(null, E1)};
    row(init, {status: 'hersteld', progress: null, after: {...init, [E]: E1}, order: [`set ${E}`]});
});
test('rij hersteld (P geldig, E onleesbaar, lands.it.exams geldig): P oud, E uit lands.it', () => {
    const full = landsRaw(P1, E1);
    const init = {...BASE, [P]: P1, [E]: '{bad', [LANDS]: full};
    row(init, {status: 'hersteld', progress: part(P1), after: {...init, [PREV]: vorige(null, {[E]: '{bad'}), [E]: E1}, order: [`set ${PREV}`, `set ${E}`]});
    const stale = {...BASE, [P]: P2, [E]: '{bad', [LANDS]: full};
    row(stale, {status: 'hersteld', progress: part(P2), after: {...stale, [PREV]: vorige(full, {[E]: '{bad'}), [E]: E1, [LANDS]: landsRaw(P2, E1)}, order: [`set ${PREV}`, `set ${E}`, `set ${LANDS}`]});
});
test('rij leesbaar: P niet geldig maar schema 3 (de release laadt hem): oud, geen schrijfacties', () => {
    const readable = JSON.stringify(JSON.parse(P1), null, 1);
    for (const lands of [null, landsRaw(P2, E1), '{x']) {
        const init = compact(...Object.entries(BASE), [P, readable], [E, '{bad'], [LANDS, lands]);
        const out = run(init);
        assert.equal(out.result.status, lands === '{x' ? 'lands-onleesbaar' : 'leesbaar');
        assert.equal(out.result.progress, null);
        assert.deepEqual(out.after, init);
        assert.deepEqual(writes(out.s), []);
    }
});
test('rij onleesbaar: P of E onleesbaar of ongeldige lands.it zonder bruikbaars: alleen bewaren', () => {
    const noLands = {...BASE, [P]: '{bad', [E]: E1};
    row(noLands, {status: 'onleesbaar', progress: null, after: {...noLands, [PREV]: vorige(null, {[P]: '{bad'})}, order: [`set ${PREV}`]});
    const examsBad = {...BASE, [P]: P1, [E]: '{bad'};
    row(examsBad, {status: 'onleesbaar', progress: null, after: {...examsBad, [PREV]: vorige(null, {[E]: '{bad'})}, order: [`set ${PREV}`]});
    const both = {...BASE, [P]: 'null', [E]: '5', [LANDS]: landsRaw(null, null)};
    row(both, {status: 'onleesbaar', progress: null, after: {...both, [PREV]: vorige(null, {[P]: 'null', [E]: '5'})}, order: [`set ${PREV}`]});
    // P en E afwezig met een ongeldige lands.it: de ruwe topo-lands-v1 als overstap
    for (const entry of [{progress: {x: 1}, exams: null}, {progress: null, exams: {schema: 1, results: 'x'}}, 7]) {
        const raw = JSON.stringify({schema: 1, lands: {it: entry}});
        const init = {...BASE, [LANDS]: raw};
        row(init, {status: 'onleesbaar', progress: null, after: {...init, [PREV]: vorige(raw)}, order: [`set ${PREV}`]});
    }
    // een tweede, andere onleesbare string vervangt de eerste niet
    const first = run({...BASE, [P]: '{first'});
    assert.equal(first.result.status, 'onleesbaar');
    const second = run({...first.after, [P]: '{second'});
    assert.deepEqual(second.after[PREV], vorige(null, {[P]: '{first'}));
    assert.deepEqual(writes(second.s), []);
});
test('rij lands-onleesbaar: read van topo-lands-v1 faalt: oud, nooit iets op topo-lands-v1 (ook niet met geldige oude delen)', () => {
    for (const raw of ['{x', 'null', '[]', '1', '"s"', '{"schema":2,"lands":{}}', '{"schema":1,"lands":[]}']) {
        const init = {...BASE, [P]: P1, [E]: E1, [LANDS]: raw};
        row(init, {status: 'lands-onleesbaar', progress: null, after: init, order: []});
    }
    const f21 = fixtures.F21.store;
    row(f21, {status: 'lands-onleesbaar', progress: null, after: f21, order: []});
});
test('rij failed: schrijven gooit of leest anders terug: de winnaar in het geheugen, wat geschreven is terug', () => {
    const old = landsRaw(P1, E1), init = {...BASE, [P]: P2, [E]: E1, [LANDS]: old};
    // lands.it kan niet worden geschreven: de bewaarsleutel blijft, de rest is terug
    const quota = run(init, (op, key) => { if (op === 'set' && key === LANDS) throw Error('quota'); });
    assert.equal(quota.result.status, 'failed');
    assert.deepEqual(quota.result.progress, part(P2));
    assert.deepEqual(quota.after, {...init, [PREV]: vorige(old)});
    // bewaren mislukt: verder niets schrijven
    const keep = run(init, (op, key) => { if (op === 'set' && key === PREV) throw Error('quota'); });
    assert.equal(keep.result.status, 'failed');
    assert.deepEqual(keep.result.progress, part(P2));
    assert.deepEqual(keep.after, init);
    assert.deepEqual(writeKeys(keep.s), [`set ${PREV}`, `remove ${PREV}`], 'alleen de eigen mislukte schrijfactie wordt teruggedraaid');
    // een set die iets anders opslaat
    const wrong = run(init, (op, key, n) => { if (op === 'set' && key === LANDS && n === 0) return 'wrong'; });
    assert.equal(wrong.result.status, 'failed');
    assert.equal(wrong.after[LANDS], old);
    // migrated: migrateLand mislukt, winnaar is de oude P
    const mig = run({...BASE, [P]: P1, [E]: E1}, (op, key) => { if (op === 'set' && key === LANDS) throw Error('quota'); });
    assert.equal(mig.result.status, 'failed');
    assert.deepEqual(mig.result.progress, part(P1));
    assert.deepEqual(mig.after, {...BASE, [P]: P1, [E]: E1});
});

// ---------- fixtures F1-F21 (crit. 2)
const EXPECT = {F1: 'migrated', F2: 'migrated', F3: 'migrated', F4: 'migrated', F5: 'migrated', F6: 'empty', F7: 'empty', F8: 'migrated', F9: 'migrated',
    F10: 'onleesbaar', F11: 'onleesbaar', F12: 'leesbaar', F13: 'leesbaar', F14: 'onleesbaar', F15: 'onleesbaar', F16: 'onleesbaar', F17: 'leesbaar',
    F18: 'already', F19: 'migrated', F20: 'overstap', F21: 'lands-onleesbaar'};
test('fixtures F1-F21: status volgens de situatietabel; F18 already, F19 migrated, F20 overstap, F21 lands-onleesbaar', () => {
    assert.equal(Object.keys(fixtures).length, 21);
    for (const [name, fixture] of Object.entries(fixtures)) {
        const out = run(fixture.store);
        assert.equal(out.result.status, EXPECT[name], name);
        for (const key of [PROFILE, INTRO, 'topoV3PostSeen', 'unrelated-app']) assert.equal(out.after[key], fixture.store[key], `${name} ${key}`);
        if (['migrated', 'already', 'overstap'].includes(out.result.status)) {
            const value = lands.read(out.s).value;
            assert.deepEqual(plain(lands.toLegacy(value, 'it', keys)), {[P]: fixture.store[P] ?? null, [E]: fixture.store[E] ?? null}, `${name}: lands.it gelijk aan de oude sleutels`);
            assert.deepEqual(out.result.progress, part(fixture.store[P] ?? null), name);
        }
    }
    const f20 = run(fixtures.F20.store);
    assert.deepEqual(plain(lands.toLegacy(lands.read(f20.s).value, 'it', keys)), {[P]: fixtures.F20.store[P], [E]: fixtures.F20.store[E]});
    assert.equal(JSON.parse(f20.after[PREV]).overstap, fixtures.F20.store[LANDS]);
    assert.deepEqual(writeKeys(run(fixtures.F20.store).s), [`set ${PREV}`, `set ${LANDS}`]);
    assert.deepEqual(writes(run(fixtures.F21.store).s), []);
    assert.equal(run(fixtures.F18.store).s.log.some(([op]) => op !== 'get'), false);
});

// ---------- alle toestanden: geen onbekende toestand, idempotent, niets verloren (crit. 4 en 5)
const OLD_P = {afwezig: null, geldig: P2, leesbaar: JSON.stringify(JSON.parse(P2), null, 1), onleesbaar: '{bad'};
const OLD_E = {afwezig: null, geldig: E3, onleesbaar: '[1', ongeldig: '{"schema":2}'};
const OTHER = {schema: 1, lands: {fr: {progress: {opaque: ['keep', 7]}, exams: null}}};
const LANDS_STATES = {
    'sleutel afwezig': null, 'ander land': JSON.stringify(OTHER), 'entry leeg': landsRaw(null, null), 'gelijk (P1,E1)': landsRaw(P1, E1), 'gelijk aan oud (P2,E3)': landsRaw(P2, E3),
    'P2 zonder E': landsRaw(P2, null), 'alleen E': landsRaw(null, E1), 'alleen P': landsRaw(P1, null), 'P ongeldig': JSON.stringify({schema: 1, lands: {it: {progress: {x: 1}, exams: null}}}),
    'P ongeldig, E geldig': JSON.stringify({schema: 1, lands: {it: {progress: {x: 1}, exams: part(E1)}}}),
    'E ongeldig': JSON.stringify({schema: 1, lands: {it: {progress: null, exams: {schema: 1, results: 3}}}}), 'entry geen object': JSON.stringify({schema: 1, lands: {it: 5}}),
    'met fr en extra': JSON.stringify({schema: 1, extra: [1], lands: {fr: OTHER.lands.fr, it: {progress: part(P1), exams: part(E1), extra: {a: 1}}}}), 'onleesbaar': '{x'
};
const KNOWN = ['empty', 'migrated', 'already', 'overstap', 'hersteld', 'leesbaar', 'onleesbaar', 'lands-onleesbaar'];
function everyState(visit) {
    for (const [pName, pRaw] of Object.entries(OLD_P)) for (const [eName, eRaw] of Object.entries(OLD_E)) for (const [lName, lRaw] of Object.entries(LANDS_STATES)) {
        visit(`P ${pName}, E ${eName}, lands ${lName}`, compact(...Object.entries(BASE), [P, pRaw], [E, eRaw], [LANDS, lRaw]));
    }
}
function lossFree(label, before, after, status) {
    const kept = after[PREV] === undefined ? {overstap: null, corrupt: {}} : JSON.parse(after[PREV]);
    const was = before[PREV] === undefined ? {overstap: null, corrupt: {}} : JSON.parse(before[PREV]);
    for (const [key, value] of Object.entries(before)) {
        if (after[key] === value || key === PREV) continue;
        if (key === LANDS) assert.equal(kept.overstap, value, `${label}: vervangen topo-lands-v1 staat in overstap`);
        else if (key === P || key === E) assert.equal(kept.corrupt[key], value, `${label}: ${key} bewaard`);
        else assert.fail(`${label}: ${key} veranderd (${status})`);
    }
    for (const key of Object.keys(was.corrupt)) assert.equal(kept.corrupt[key], was.corrupt[key], `${label}: eerste onleesbare string blijft`);
}
test('alle 4x4x14 toestanden: een bekende rij, 3x idempotent, niets verloren, onbekende velden en andere landen blijven', () => {
    let seen = new Set(), total = 0;
    everyState((label, init) => {
        total++;
        const first = run(init), second = run(first.after), third = run(second.after);
        seen.add(first.result.status);
        assert.ok(KNOWN.includes(first.result.status), `${label}: ${first.result.status}`);
        assert.deepEqual(third.after, second.after, `${label}: 2e = 3e`);
        assert.deepEqual(writes(third.s), [], `${label}: 3e doet geen schrijfacties`);
        if (['migrated', 'overstap', 'hersteld'].includes(first.result.status)) {
            assert.equal(second.result.status, 'already', label);
            assert.deepEqual(writes(second.s), [], label);
            assert.deepEqual(second.result.progress, first.result.progress, label);
        } else assert.equal(second.result.status, first.result.status, label);
        assert.deepEqual(writes(second.s), [], `${label}: 2e doet geen schrijfacties`);
        lossFree(label, init, first.after, first.result.status);
        assert.ok(first.s.log.every(([, key]) => key !== PROFILE && key !== INTRO), label);
        for (const key of [PROFILE, INTRO, 'topoV3PostSeen']) assert.equal(first.after[key], init[key], label);
        if (first.result.status === 'lands-onleesbaar') assert.deepEqual(first.after, init, label);
    });
    assert.equal(total, 4 * 4 * 14);
    for (const status of KNOWN) assert.ok(seen.has(status), `rij ${status} bereikt`);
});
test('crit. 10: andere landen, extra topveld en extra veld in het entry blijven byte-gelijk bewaard (reconcile en mirror)', () => {
    const fr = JSON.stringify(OTHER.lands.fr);
    const start = JSON.stringify({schema: 1, extra: {z: [1, 2]}, lands: {fr: OTHER.lands.fr, it: {progress: part(P1), exams: part(E1), extra: {a: 1}}}});
    const out = run({...BASE, [P]: P2, [E]: E1, [LANDS]: start});
    assert.equal(out.result.status, 'overstap');
    const value = JSON.parse(out.after[LANDS]);
    assert.equal(JSON.stringify(value.lands.fr), fr);
    assert.deepEqual(Object.keys(value.lands), ['fr', 'it']);
    assert.deepEqual(Object.keys(value), ['schema', 'extra', 'lands']);
    assert.equal(JSON.stringify(value.extra), '{"z":[1,2]}');
    assert.deepEqual(Object.keys(value.lands.it), ['progress', 'exams', 'extra']);
    assert.equal(JSON.stringify(value.lands.it.extra), '{"a":1}');
    // mirror na een nieuwe schrijfactie
    const s = store(out.after);
    s.data.set(P, P1);
    assert.equal(sync.mirror(s, 'it', keys), true);
    const after = JSON.parse(s.data.get(LANDS));
    assert.equal(JSON.stringify(after.lands.fr), fr);
    assert.deepEqual(Object.keys(after.lands), ['fr', 'it']);
    assert.deepEqual(Object.keys(after), ['schema', 'extra', 'lands']);
    assert.equal(JSON.stringify(after.lands.it.extra), '{"a":1}');
    assert.deepEqual(after.lands.it.progress, part(P1));
    // mirror voegt het land toe aan een store waar alleen een ander land in staat
    const t = store({[P]: P1, [LANDS]: JSON.stringify(OTHER)});
    assert.equal(sync.mirror(t, 'it', keys), true);
    assert.deepEqual(Object.keys(JSON.parse(t.data.get(LANDS)).lands), ['fr', 'it']);
});

// ---------- mirror
test('mirror: kopieert de oude sleutels, E onleesbaar houdt de bestaande exams, ongewijzigd geen set, geen terugschrijven bij schema 3 ontbreekt', () => {
    const base = {...BASE, [P]: P2, [E]: E3};
    const s = store(base);
    assert.equal(sync.mirror(s, 'it', keys), true);
    assert.deepEqual(s.snapshot(), {...base, [LANDS]: landsRaw(P2, E3)});
    assert.deepEqual(writeKeys(s), [`set ${LANDS}`]);
    assert.deepEqual(plain(lands.toLegacy(lands.read(s).value, 'it', keys)), {[P]: P2, [E]: E3});
    s.log.length = 0;
    assert.equal(sync.mirror(s, 'it', keys), true);
    assert.deepEqual(writes(s), [], 'ongewijzigd: geen set');
    // E onleesbaar als JSON: de bestaande exams blijven
    const bad = store({...base, [E]: '{bad', [LANDS]: landsRaw(P1, E1)});
    assert.equal(sync.mirror(bad, 'it', keys), true);
    assert.deepEqual(bad.snapshot()[LANDS], landsRaw(P2, E1));
    // E rechtstreeks verwijderd: exams null
    const gone = store({...without(base, E), [LANDS]: landsRaw(P2, E3)});
    assert.equal(sync.mirror(gone, 'it', keys), true);
    assert.equal(gone.snapshot()[LANDS], landsRaw(P2, null));
    // P zonder schema 3, P afwezig: niets schrijven
    for (const raw of [null, '{bad', '[]', 'null', '{"schema":2}']) {
        const t = store(compact(...Object.entries(BASE), [P, raw], [E, E1]));
        assert.equal(sync.mirror(t, 'it', keys), false, String(raw));
        assert.deepEqual(writes(t), []);
    }
    // onleesbare topo-lands-v1: nooit schrijven
    for (const raw of ['{x', 'null', '[]', '{"schema":2,"lands":{}}']) {
        const t = store({...base, [LANDS]: raw});
        assert.equal(sync.mirror(t, 'it', keys), false, raw);
        assert.deepEqual(writes(t), []);
        assert.equal(t.snapshot()[LANDS], raw);
    }
    // schrijffouten: nooit een worp, geen restant
    for (const mode of ['throw', 'wrong']) {
        const f = store({...base, [LANDS]: landsRaw(P1, E1)}, (op, key, n) => { if (op === 'set' && key === LANDS && n === 0) { if (mode === 'throw') throw Error('quota'); return 'wrong'; } });
        assert.equal(sync.mirror(f, 'it', keys), false, mode);
        assert.equal(f.snapshot()[LANDS], landsRaw(P1, E1), mode);
    }
    const g = store(base, (op, key) => { if (op === 'get') throw Error('get'); });
    assert.equal(sync.mirror(g, 'it', keys), false);
});

// ---------- crit. 8: een worp op elke afzonderlijke get/set/remove en een set die iets anders opslaat
const ROWS = {
    migrated: {...BASE, [P]: P2, [E]: E3},
    'migrated met fr': {...BASE, [P]: P2, [E]: E3, [LANDS]: JSON.stringify(OTHER)},
    overstap: {...BASE, [P]: P2, [E]: E1, [LANDS]: landsRaw(P1, E1)},
    'overstap, E gewist': {...BASE, [P]: P2, [LANDS]: landsRaw(P1, E1)},
    'hersteld, P afwezig': {...BASE, [E]: E1, [LANDS]: landsRaw(P1, E1)},
    'hersteld, P onleesbaar, E onleesbaar': {...BASE, [P]: '{bad', [E]: '[1', [LANDS]: landsRaw(P1, E1)},
    'hersteld, E onleesbaar': {...BASE, [P]: P1, [E]: '{bad', [LANDS]: landsRaw(P2, E1)},
    'rij A: P afwezig, E geldig, lands.it.progress ongeldig': {...BASE, [E]: E1, [LANDS]: JSON.stringify({schema: 1, lands: {it: {progress: {x: 1}, exams: part(E1)}}})},
    'rij B1: P onleesbaar, E afwezig, alleen lands.it.exams': {...BASE, [P]: '{bad', [LANDS]: landsRaw(null, E1)},
    'rij B2: P en E afwezig, alleen lands.it.exams': {...BASE, [LANDS]: landsRaw(null, E1)}
};
test('crit. 8: een worp of verkeerde opslag op elke afzonderlijke get/set/remove geeft nooit een worp naar buiten en verliest niets', () => {
    for (const [name, init] of Object.entries(ROWS)) {
        const clean = run(init), cleanOps = clean.s.log.map(([op, key]) => [op, key]);
        assert.ok(['migrated', 'overstap', 'hersteld'].includes(clean.result.status), name);
        const winner = clean.result.progress;
        const seen = new Map(), points = [];
        for (const [op, key] of cleanOps) { const id = `${op}:${key}`, n = seen.get(id) || 0; seen.set(id, n + 1); points.push([op, key, n]); }
        let faults = 0;
        for (const [fop, fkey, fn] of points) for (const mode of fop === 'set' ? ['throw', 'wrong'] : ['throw']) {
            const label = `${name}: ${mode} op ${fop} ${fkey} #${fn}`;
            const out = run(init, (op, key, n) => { if (op === fop && key === fkey && n === fn) { if (mode === 'throw') throw Error('inject'); return 'wrong'; } });
            faults++;
            assert.ok([...KNOWN, 'failed'].includes(out.result.status), `${label}: ${out.result.status}`);
            // P wordt eerst gelezen: is P geldig en gelezen, dan is de winnaar bekend, ook bij een worp op de get van E (geen uitzonderingen)
            const pFirst = fop === 'get' && fkey === P && fn === 0;
            if (out.result.status === 'failed' && !pFirst && (init[P] === P1 || init[P] === P2)) assert.deepEqual(out.result.progress, winner, `${label}: winnaar bij failed (P geldig)`);
            if (out.result.status === 'failed' && fop !== 'get') assert.deepEqual(out.result.progress, winner, `${label}: winnaar bij failed`);
            if (!['failed', 'lands-onleesbaar', 'leesbaar', 'onleesbaar', 'empty'].includes(out.result.status)) assert.deepEqual(out.result.progress, winner, `${label}: winnaar`);
            const legacy = lands.read(store(out.after));
            for (const [key, name2] of [[P, 'progress'], [E, 'exams']]) {
                if (init[key] === undefined || !['geldig'].includes(key === P ? (init[key] === P2 || init[key] === P1 ? 'geldig' : '') : (init[key] === E3 || init[key] === E1 ? 'geldig' : ''))) continue;
                const inLands = legacy.ok && legacy.value.lands.it && JSON.stringify(legacy.value.lands.it[name2]) === init[key];
                assert.ok(out.after[key] === init[key] || inLands, `${label}: ${key} byte-gelijk of in lands.it`);
            }
            // een tweede, schone opstart herstelt en komt op dezelfde winnaar uit
            const again = sync.reconcile(store(out.after), 'it', keys, ctx);
            assert.ok(KNOWN.includes(again.status), `${label}: herstel ${again.status}`);
        }
        assert.ok(faults >= 6, `${name}: ${faults} foutpunten`);
    }
});

// ---------- A1: geen nieuwere builtins in de kandidaatkern (crit. 11)
const A1 = /\bObject\.hasOwn\b|\.at\s*\(|\bstructuredClone\b|\.replaceAll\s*\(/;
test('crit. 11a: geen Object.hasOwn, .at(, structuredClone of .replaceAll( in een bestand uit candidateFiles()', () => {
    const files = candidateFiles();
    assert.ok(files.includes('src/storage/lands.js') && files.includes('src/storage/lands-sync.js'), 'de twee modules zitten in de kandidaatkern');
    for (const path of files) assert.equal(A1.test(read(path)), false, path);
    assert.ok(A1.test('x.at(-1)') && A1.test('Object.hasOwn(a,b)') && A1.test('structuredClone(1)') && A1.test('s.replaceAll("a","b")'), 'het patroon vangt de vier');
});
test('crit. 11b: zonder Object.hasOwn, Array/String.prototype.at, replaceAll en structuredClone: F1 migrated, F20 overstap', () => {
    const bare = load(vm => {});
    // De vm heeft eigen intrinsics; haal de functies weg vóór het laden van de kern.
    const stripped = createContext({});
    runInContext('delete Object.hasOwn; delete Array.prototype.at; delete String.prototype.at; delete String.prototype.replaceAll; delete globalThis.structuredClone;', stripped);
    assert.equal(runInContext('[typeof Object.hasOwn, typeof [].at, typeof "".at, typeof "".replaceAll, typeof structuredClone].join()', stripped), 'undefined,undefined,undefined,undefined,undefined');
    runInContext(read('src/v2/data/items.js'), stripped);
    for (const path of candidateFiles()) runInContext(read(path), stripped, {filename: path});
    for (const path of ['src/storage/lands.js', 'src/storage/lands-sync.js']) if (!candidateFiles().includes(path)) runInContext(read(path), stripped, {filename: path});
    const c = stripped.TopoCore, sctx = {...bare.ctx, chapters: c.v2.chapters()};
    for (const [name, status] of [['F1', 'migrated'], ['F20', 'overstap']]) {
        const s = store(fixtures[name].store);
        assert.equal(plain(c.storage.landsSync.reconcile(s, 'it', c.lands.it.STORAGE, sctx)).status, status, name);
    }
});

// ---------- de adapter (TopoCore.v2.storage) in een vm met de nep-store als localStorage (crit. 3, 6, 7)
const NOW = Date.UTC(2026, 10, 10, 12);
function adapter(initial, inject) {
    const s = store(initial, inject), vm = createContext({localStorage: s});
    runInContext(`{const D=Date;globalThis.Date=class extends D{constructor(...a){super(...(a.length?a:[${NOW}]))}static now(){return ${NOW}}}}`, vm);
    runInContext(read('src/v2/data/items.js'), vm, {filename: 'items.js'});
    for (const path of candidateFiles()) runInContext(read(path), vm, {filename: path});
    const api = vm.TopoCore.v2.storage, byId = ctx.byId;
    return {s, api, load: (withCtx = true) => plain(withCtx ? api.load({byId, today: '2026-11-10'}) : api.load())};
}
const STATE = JSON.parse(P2);
const RESULTS = JSON.parse(E3).results;
const PROFILE_OBJ = JSON.parse(BASE[PROFILE]);
const ACTIONS = {
    persist: {key: P, run: api => api.persist(STATE)},
    commit: {key: P, run: api => api.commit(P2, PROFILE_OBJ)},
    'exams.save': {key: E, run: api => api.exams.save(RESULTS)}
};
// Beginstand: opgestart en gespiegeld (P1, E1 in beide vormen).
const SYNCED = {...BASE, [P]: P1, [E]: E1, [LANDS]: landsRaw(P1, E1)};

test('crit. 3: de voortgang komt echt uit lands.it (a), niet zonder ctx (b) en ook als het terugzetten mislukt (c)', () => {
    const saved = run({...BASE, [P]: P2, [E]: E3}).after[LANDS];
    const only = {...BASE, [LANDS]: saved}, want = part(P2);
    const a = adapter(only);
    assert.deepEqual(a.load().v3, want, '(a) v3 uit lands.it');
    assert.equal(a.s.snapshot()[P], P2, '(a) oude sleutel byte-gelijk teruggezet');
    assert.equal(a.s.snapshot()[E], E3, '(a) toetsen teruggezet');
    const b = adapter(only);
    assert.deepEqual(b.load(false).v3, {}, '(b) zonder ctx: leeg');
    assert.deepEqual(writes(b.s), []);
    const c = adapter(only, (op, key) => { if (op === 'set' && key === P) throw Error('quota'); });
    assert.deepEqual(c.load().v3, want, '(c) v3 is nog steeds lands.it.progress');
    assert.equal(c.s.snapshot()[P], undefined);
    // bij migratie en overstap is v3 de oude waarde
    assert.deepEqual(adapter({...BASE, [P]: P1}).load().v3, part(P1));
    assert.deepEqual(adapter({...BASE, [P]: P2, [LANDS]: landsRaw(P1, null)}).load().v3, part(P2));
    // release-gedrag: leeg, en alleen topo-italie-v2
    assert.deepEqual(adapter({...BASE}).load(), {v3: {}, v2: {}});
    assert.deepEqual(adapter({...BASE, [keys.legacy]: '{"good":3}'}).load().v2, {good: 3});
});
test('crit. 6: een onleesbare topo-lands-v1 wordt nooit aangeraakt: load, persist, commit en exams.save', () => {
    for (const raw of ['{x', 'null', '[]', '{"schema":2,"lands":{}}']) for (const [name, action] of Object.entries(ACTIONS)) {
        const a = adapter({...BASE, [P]: P1, [E]: E1, [LANDS]: raw});
        assert.equal(a.load().v3.good, part(P1).good);
        a.s.log.length = 0;
        const out = action.run(a.api);
        assert.ok(out === undefined || out === true, `${raw} ${name}`);
        assert.equal(a.s.log.filter(([op, key]) => key.startsWith('topo-lands-v1') && op !== 'get').length, 0, `${raw} ${name}: 0 set/remove`);
        assert.equal(a.s.snapshot()[LANDS], raw);
        assert.equal(a.s.snapshot()[PREV], undefined);
        assert.ok(writes(a.s).some(([, key]) => key === action.key), `${name}: oude sleutel normaal geschreven`);
    }
});
test('crit. 7: schrijfvolgorde (a), spiegel gelijk aan de oude sleutels (b), oude set faalt (c), alleen lands.it faalt (d), E verwijderd (e)', () => {
    for (const [name, action] of Object.entries(ACTIONS)) {
        // (a) en (b)
        const a = adapter(SYNCED);
        a.s.log.length = 0;
        action.run(a.api);
        const order = writes(a.s).map(([, key]) => key);
        assert.ok(order.indexOf(action.key) >= 0 && order.indexOf(LANDS) > order.indexOf(action.key), `${name}: (a) ${order}`);
        const after = a.s.snapshot();
        assert.deepEqual(plain(lands.toLegacy(lands.read(a.s).value, 'it', keys)), {[P]: after[P] ?? null, [E]: after[E] ?? null}, `${name}: (b)`);
        assert.equal(a.s.snapshot()[PREV], undefined);
        // (c) baseline zonder spiegel (onleesbare lands.it) en met falende oude set
        const fail = (op, key) => { if (op === 'set' && key === action.key) throw Error('quota'); };
        const run1 = adapter(SYNCED, fail), run0 = adapter({...SYNCED, [LANDS]: '{x'}, fail);
        const res = []; for (const t of [run1, run0]) { try { res.push(['ok', action.run(t.api)]); } catch (error) { res.push(['throw', error.message]); } }
        assert.deepEqual(res[0], res[1], `${name}: (c) gelijke returnwaarde of worp als zonder spiegel`);
        run1.s.log.length = 0;
        assert.equal(run1.s.snapshot()[LANDS], SYNCED[LANDS], `${name}: (c) lands.it ongemoeid`);
        assert.equal(run1.s.log.filter(([, key]) => key === LANDS).length, 0, `${name}: (c) 0 operaties op topo-lands-v1`);
        const full = adapter(SYNCED, fail); try { action.run(full.api); } catch {}
        assert.equal(full.s.log.filter(([, key]) => key === LANDS).length, 0, `${name}: (c) 0 operaties op topo-lands-v1 tijdens de actie`);
        // (d) alleen de set op topo-lands-v1 faalt
        const d = adapter(SYNCED, (op, key) => { if (op === 'set' && key === LANDS) throw Error('quota'); });
        const outD = action.run(d.api);
        assert.ok(outD === undefined || outD === true, `${name}: (d) geen melding`);
        assert.ok(d.s.snapshot()[action.key] !== SYNCED[action.key] || name === 'exams.save', `${name}: (d) oude sleutel geschreven`);
        assert.equal(d.s.snapshot()[LANDS], SYNCED[LANDS]);
    }
    // (e) E rechtstreeks verwijderd, daarna persist: lands.it.exams is null
    const e = adapter(SYNCED);
    e.s.removeItem(E);
    e.api.persist(STATE);
    assert.equal(JSON.parse(e.s.snapshot()[LANDS]).lands.it.exams, null);
    assert.equal(e.s.snapshot()[E], undefined);
});
test('opstart in de adapter: oude sleutels onveranderd bij migratie, profiel en intro nooit aangeraakt', () => {
    const a = adapter({...BASE, [P]: P1, [E]: E1});
    a.load();
    assert.deepEqual(writeKeys(a.s), [`set ${LANDS}`]);
    assert.ok(a.s.log.every(([, key]) => key !== PROFILE && key !== INTRO));
});

// ---------- regie 24-12 na eval r1: rij A, rijen B, volgorde P/E en terugdraaien bij failed
test('rij overstap (A: P afwezig, E geldig, lands.it.progress ongeldig): oud wint, overstap eerst bewaard', () => {
    const raw = JSON.stringify({schema: 1, lands: {it: {progress: {x: 1}, exams: part(E1)}}});
    const init = {...BASE, [E]: E1, [LANDS]: raw};
    const out = run(init);
    assert.equal(out.result.status, 'overstap');
    assert.deepEqual(out.result.progress, null);
    assert.deepEqual(writeKeys(out.s), [`set ${PREV}`, `set ${LANDS}`]);
    assert.equal(out.after[PREV], vorige(raw));
    assert.equal(out.after[E], E1);
    assert.equal(P in out.after, false);
    assert.deepEqual(part(out.after[LANDS]).lands.it, {progress: null, exams: part(E1)});
});
test('rij hersteld (B1: P onleesbaar, E afwezig, alleen lands.it.exams geldig): E terug uit lands.it, onleesbare P bewaard', () => {
    const init = {...BASE, [P]: '{bad', [LANDS]: landsRaw(null, E1)};
    const out = run(init);
    assert.equal(out.result.status, 'hersteld');
    assert.deepEqual(out.result.progress, null);
    assert.equal(out.after[E], E1, 'toetsuitslagen terug');
    assert.equal(part(out.after[PREV]).corrupt[P], '{bad');
    assert.equal(part(out.after[LANDS]).lands.it.exams.schema, part(E1).schema);
    assert.equal(run(out.after).result.status, 'already');
});
test('rij hersteld (B2: P en E afwezig, alleen lands.it.exams geldig): E terug', () => {
    const init = {...BASE, [LANDS]: landsRaw(null, E1)};
    row(init, {status: 'hersteld', progress: null, after: {...init, [E]: E1}, order: [`set ${E}`]});
});
test('crit. 8 volgorde: P wordt voor E gelezen; een worp op de get van E laat de winnaar P intact (migrated, overstap, hersteld)', () => {
    const cases = {migrated: {...BASE, [P]: P2, [E]: E3}, overstap: {...BASE, [P]: P2, [E]: E1, [LANDS]: landsRaw(P1, E1)},
        hersteld: {...BASE, [P]: P1, [E]: '{bad', [LANDS]: landsRaw(P2, E1)}};
    for (const [name, init] of Object.entries(cases)) {
        const s = store(init, (op, key) => { if (op === 'get' && key === E) throw Error('inject'); });
        const result = plain(sync.reconcile(s, 'it', keys, ctx));
        assert.equal(result.status, 'failed', name);
        assert.deepEqual(result.progress, part(init[P]), `${name}: winnaar P ondanks worp op E`);
        const gets = s.log.filter(([op]) => op === 'get').map(([, key]) => key);
        assert.ok(gets.indexOf(P) >= 0 && gets.indexOf(P) < gets.indexOf(E), `${name}: P voor E`);
        assert.deepEqual(s.snapshot(), init, `${name}: niets geschreven`);
    }
});
test('failed: oude sleutels worden teruggezet als een latere schrijfactie faalt (hersteld, onleesbare E)', () => {
    const full = landsRaw(P1, E1), stale = {...BASE, [P]: P2, [E]: '{bad', [LANDS]: full};
    const clean = run(stale);
    assert.equal(clean.result.status, 'hersteld');
    assert.deepEqual(writeKeys(clean.s), [`set ${PREV}`, `set ${E}`, `set ${LANDS}`]);
    const failing = run(stale, (op, key) => { if (op === 'set' && key === LANDS) throw Error('quota'); });
    assert.equal(failing.result.status, 'failed');
    assert.deepEqual(failing.result.progress, part(P2));
    assert.equal(failing.after[E], '{bad', 'E teruggezet');
    assert.equal(failing.after[P], P2);
    assert.equal(failing.after[LANDS], full, 'lands.it onveranderd');
    assert.deepEqual(without(failing.after, PREV), stale, 'alle oude sleutels en lands.it terug; alleen de bewaarsleutel blijft');
    // P onleesbaar en hersteld uit lands.it: P en E worden gezet en daarna teruggezet
    const bad = {...BASE, [P]: '{bad', [E]: '[1', [LANDS]: landsRaw(P1, E1, {fr: {a: 1}})};
    const back = run(bad, (op, key, n) => { if (op === 'set' && key === E) throw Error('quota'); });
    assert.equal(back.result.status, 'failed');
    assert.equal(back.after[P], '{bad', 'P teruggezet');
    assert.equal(back.after[E], '[1');
});

// ---------- BL-074: P en E onleesbaar of ongeldig, lands.it.progress niet bruikbaar, lands.it.exams geldig: hersteld (eval-BL-072 r2 P2-2)
const E_BAD = ['{"schema":2}', '[1'];
const LANDS_EXAMS = {
    'alleen exams in lands.it': landsRaw(null, E1),
    'ongeldige progress en geldige exams': JSON.stringify({schema: 1, lands: {it: {progress: {x: 1}, exams: part(E1)}}})
};
test('rij hersteld (BL-074: P en E onleesbaar of ongeldig, lands.it.progress niet bruikbaar, exams geldig): E terug, P weg, beide strings bewaard', () => {
    const examsRaw = JSON.stringify(part(E1)), want = landsRaw(null, E1);
    for (const eBad of E_BAD) for (const [name, raw] of Object.entries(LANDS_EXAMS)) {
        const init = {...BASE, [P]: '{bad', [E]: eBad, [LANDS]: raw}, label = `E ${eBad}, ${name}`;
        const changes = raw !== want;
        const out = run(init);
        assert.equal(out.result.status, 'hersteld', label);
        assert.equal(out.result.progress, null, label);
        const prev = vorige(changes ? raw : null, {[P]: '{bad', [E]: eBad});
        assert.deepEqual(out.after, {...without(init, P), [PREV]: prev, [E]: examsRaw, [LANDS]: want}, label);
        assert.equal(out.after[E], examsRaw, `${label}: E byte-gelijk aan lands.it.exams`);
        assert.deepEqual(writeKeys(out.s), [`set ${PREV}`, `remove ${P}`, `set ${E}`, ...(changes ? [`set ${LANDS}`] : [])], label);
        const second = run(out.after);
        assert.equal(second.result.status, 'already', label);
        assert.equal(second.result.progress, null, label);
        assert.deepEqual(writes(second.s), [], label);
        assert.deepEqual(second.after, out.after, label);
        // via de adapter: load, daarna persist; de toetsuitslagen blijven in E en in lands.it.exams
        const a = adapter(init);
        assert.deepEqual(a.load().v3, {}, `${label}: adapter load`);
        assert.equal(a.s.snapshot()[E], examsRaw, `${label}: E na load`);
        assert.equal(P in a.s.snapshot(), false, `${label}: P na load`);
        a.api.persist(STATE);
        const snap = a.s.snapshot();
        assert.equal(snap[E], examsRaw, `${label}: E na persist`);
        assert.equal(JSON.stringify(JSON.parse(snap[LANDS]).lands.it.exams), examsRaw, `${label}: lands.it.exams na persist`);
        assert.deepEqual(JSON.parse(snap[LANDS]).lands.it.progress, STATE, `${label}: progress na persist`);
    }
});
test('failed (BL-074): twee oude sleutels (P verwijderd, E gezet) worden in één run teruggedraaid als topo-lands-v1 niet te schrijven is', () => {
    const raw = LANDS_EXAMS['ongeldige progress en geldige exams'], init = {...BASE, [P]: '{bad', [E]: '{"schema":2}', [LANDS]: raw};
    const out = run(init, (op, key) => { if (op === 'set' && key === LANDS) throw Error('quota'); });
    const ops = writeKeys(out.s), failAt = ops.indexOf(`set ${LANDS}`);
    assert.ok(ops.indexOf(`remove ${P}`) >= 0 && ops.indexOf(`remove ${P}`) < failAt, `P in deze run echt verwijderd: ${ops}`);
    assert.ok(ops.indexOf(`set ${E}`) >= 0 && ops.indexOf(`set ${E}`) < failAt, `E in deze run echt gezet: ${ops}`);
    assert.equal(out.result.status, 'failed');
    assert.equal(out.after[P], '{bad', 'P byte-gelijk');
    assert.equal(out.after[E], '{"schema":2}', 'E byte-gelijk');
    assert.equal(out.after[LANDS], raw, 'topo-lands-v1 byte-gelijk');
    assert.deepEqual(out.after, {...init, [PREV]: vorige(raw, {[P]: '{bad', [E]: '{"schema":2}'})}, 'alleen de bewaarsleutel blijft');
});
