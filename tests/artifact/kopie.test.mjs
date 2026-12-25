// BL-074 (crit. 4-6): reservekopieën tussen release (reference) en land-artefact (candidate), in jsdom met echte acties.
// Elke stap is een eigen proces (tests/artifact/overstap-step.mjs); de opslag gaat als JSON van stap naar stap.
// Bron en doel hebben altijd verschillende voortgang, uitslagen en profielnaam; anders bewijst gelijkheid niets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const STEP = new URL('./overstap-step.mjs', import.meta.url).pathname;
const P = 'topo-italie-v3', E = 'topo-v3-toetsen-v1', LANDS = 'topo-lands-v1', PREV = 'topo-lands-v1-vorige', PROFILE = 'topo-nino-profile-v1';
const DIR = mkdtempSync(join(tmpdir(), 'bl074-kopie-'));
test.after(() => rmSync(DIR, {recursive: true, force: true}));
let seq = 0;
const prof = name => ({[PROFILE]: JSON.stringify({schema: 1, name, coverColor: 'riviera', favoritePizza: 'margherita'})});

// Een kopie gaat altijd via een tijdelijk bestand (een procesargument kan te lang worden); opslag blijft via het argument (< 128 KB, zoals in overstap.test.mjs).
function step(engine, storage, actions, extra = {}) {
    // De harnas zet bij het opstarten een standaardprofiel als de sleutel ontbreekt; null laat hem weg (een kopie zonder profiel maakt het profiel leeg).
    const input = {storage: {[PROFILE]: null, ...storage}, actions: [].concat(actions)};
    if (extra.copy !== undefined) { const file = join(DIR, `kopie-${++seq}.json`); writeFileSync(file, typeof extra.copy === 'string' ? extra.copy : JSON.stringify(extra.copy)); input.copyFile = file; }
    if (extra.copyText !== undefined) input.copyText = extra.copyText;
    if (extra.confirm !== undefined) input.confirm = extra.confirm;
    const run = spawnSync(process.execPath, [STEP, JSON.stringify(input)], {env: {...process.env, TOPO_ENGINE: engine}, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000});
    assert.equal(run.status, 0, `${engine} ${input.actions.join('+')}: ${run.stderr.slice(0, 600)}`);
    const out = JSON.parse(run.stdout.trim().split('\n').pop());
    assert.deepEqual(out.errors, [], `${engine} ${input.actions.join('+') || 'boot'}: 0 DOM-fouten`);
    return out;
}
const R = 'reference', L = 'candidate';
const stand = (out, when = 'after') => ({progress: out[when].progress, exams: out[when].exams, profile: out[when].profile});
const lands = out => JSON.parse(out.storage[LANDS]).lands.it;
// Gespiegeld: lands.it.progress en lands.it.exams geven via JSON.stringify exact de oude sleutels (null = afwezig).
const mirrored = (out, label) => {
    const it = lands(out);
    assert.equal(JSON.stringify(it.progress), out.storage[P], `${label}: progress gespiegeld`);
    assert.equal(it.exams === null ? undefined : JSON.stringify(it.exams), out.storage[E], `${label}: exams gespiegeld`);
};
const noSaved = text => text.replace(/"savedAt": "[^"]*"/, '"savedAt": "X"');
const same = (a, b, label) => { assert.deepEqual(a, b, label); };

// Bron: de release speelt (2 toetsen + oefenen), profiel Ada. Doel: eerst een eigen, andere stand (1 toets, ander profiel).
function source(engine = R, ...more) {
    const out = step(engine, prof('Ada'), ['exam', 'practice', 'exam', ...more, 'export']);
    assert.ok(out.after.exams.length >= 2 && out.after.progress.good > 0);
    return out;
}
function target(engine = L, name = 'Bobbie') { return step(engine, prof(name), ['exam']); }
function different(a, b) {
    assert.notDeepEqual(a.progress, b.progress, 'bron en doel: verschillende voortgang');
    assert.notDeepEqual(a.exams, b.exams, 'bron en doel: verschillende uitslagen');
    assert.notDeepEqual(a.profile, b.profile, 'bron en doel: verschillend profiel');
}

test('K1: oud -> nieuw: R speelt en exporteert, L (andere stand) importeert, L start opnieuw, R start op dezelfde opslag', () => {
    const src = source(R), tgt = target(L);
    different(stand(src), stand(tgt));
    const imp = step(L, tgt.storage, 'import', {copy: src.exported});
    same(stand(imp), stand(src), 'na de import: stand = bron');
    assert.match(imp.status, /^Je voortgang is teruggezet/);
    mirrored(imp, 'direct na de import (vóór een nieuwe start)');
    const again = step(L, imp.storage, []);
    same(stand(again, 'before'), stand(src), 'L start opnieuw');
    mirrored(again, 'L start opnieuw');
    const back = step(R, again.storage, []);
    same(stand(back, 'before'), stand(src), 'R start op dezelfde opslag');
    const last = step(L, back.storage, []);
    same(stand(last, 'before'), stand(src), 'L nog eens');
});
test('K2: nieuw -> oud: L speelt en exporteert, R (andere stand) importeert, R start opnieuw, L start op die opslag', () => {
    const src = source(L), tgt = target(R, 'Bobbie');
    different(stand(src), stand(tgt));
    const imp = step(R, tgt.storage, 'import', {copy: src.exported});
    same(stand(imp), stand(src), 'na de import: stand = bron');
    assert.match(imp.status, /^Je voortgang is teruggezet/);
    const again = step(R, imp.storage, []);
    same(stand(again, 'before'), stand(src), 'R start opnieuw');
    const next = step(L, again.storage, []);
    same(stand(next, 'before'), stand(src), 'L start op die opslag');
    mirrored(next, 'L na de overstap');
    const back = step(R, next.storage, []);
    same(stand(back, 'before'), stand(src), 'R weer');
});

// K3 en K5: de vorm van een nieuwe kopie
const ORDER = ['app', 'version', 'savedAt', 'progress', 'profile', 'v3Toetsen'];
function vorm(text, label) {
    const data = JSON.parse(text);
    assert.deepEqual(Object.keys(data), ORDER, `${label}: sleutels in volgorde`);
    assert.equal(data.app, 'topo-italie', label);
    assert.equal(data.version, 1, label);
    const keys = o => o === null || typeof o !== 'object' ? [] : Object.entries(o).flatMap(([k, v]) => [k, ...keys(v)]);
    assert.equal(keys(data).includes('lands'), false, `${label}: nergens een sleutel lands`);
    assert.equal(text.includes('topo-lands'), false, `${label}: nergens de tekst topo-lands`);
}
test('K3: zelfde beginopslag: de kopie van R en van L is (op savedAt na) byte-gelijk, met en zonder toetsuitslagen', () => {
    const withExams = step(R, prof('Ada'), ['exam', 'practice', 'exam']);
    const withoutExams = step(R, prof('Ada'), ['practice']);
    assert.ok(withExams.after.exams.length > 0 && withoutExams.after.exams.length === 0);
    for (const [name, begin] of [['met uitslagen', withExams.storage], ['zonder uitslagen', withoutExams.storage]]) {
        const r = step(R, begin, 'export'), l = step(L, begin, 'export');
        vorm(r.exported, `R ${name}`); vorm(l.exported, `L ${name}`);
        assert.equal(noSaved(l.exported), noSaved(r.exported), `${name}: byte-gelijk op savedAt na`);
        assert.equal(JSON.parse(r.exported).v3Toetsen.results.length, name === 'met uitslagen' ? withExams.after.exams.length : 0, name);
    }
});

// K4: elke rij uit de tabel "Regels bij een kopie"
function variants(good) {
    const copy = f => { const c = JSON.parse(JSON.stringify(good)); f(c); return c; };
    return {
        'volledig': {copy: good, ok: true},
        'zonder v3Toetsen': {copy: copy(c => { delete c.v3Toetsen; }), ok: true},
        'ongeldige v3Toetsen': {copy: copy(c => { c.v3Toetsen = {schema: 99, results: []}; }), ok: true},
        'zonder profile': {copy: copy(c => { delete c.profile; }), ok: true},
        'app anders': {copy: copy(c => { c.app = 'ander'; }), ok: false},
        'version 2': {copy: copy(c => { c.version = 2; }), ok: false},
        'progress.schema 4': {copy: copy(c => { c.progress.schema = 4; }), ok: false},
        'route.schema 99': {copy: copy(c => { c.progress.route.schema = 99; }), ok: false},
        'geen JSON': {copyText: 'dit is geen json', ok: false},
        'geldig, nee bij de bevestiging': {copy: good, ok: false, confirm: false}
    };
}
test('K4: kopievarianten: R en L importeren dezelfde kopie vanaf dezelfde beginopslag en eindigen gelijk, volgens de tabel', () => {
    const src = source(R), good = JSON.parse(src.exported);
    // Beginopslag: een eigen stand na één start van L (dus mét topo-lands-v1), zodat "byte-gelijk" ook de spiegel dekt.
    const begin = step(L, target(L).storage, []);
    assert.ok(begin.storage[LANDS]);
    different(stand(src), stand(begin, 'before'));
    const beginStand = stand(begin, 'before');
    for (const [name, v] of Object.entries(variants(good))) {
        const extra = {confirm: v.confirm};
        if (v.copy !== undefined) extra.copy = v.copy; else extra.copyText = v.copyText;
        const r = step(R, begin.storage, 'import', extra), l = step(L, begin.storage, 'import', extra);
        same(stand(l), stand(r), `${name}: stand L = R`);
        assert.equal(l.status, r.status, `${name}: #backupStatus L = R`);
        if (!v.ok) {
            same(stand(l), beginStand, `${name}: niets verandert`);
            assert.deepEqual(l.storage, begin.storage, `${name}: volledige opslag van L byte-gelijk aan vóór (ook topo-lands-v1 en -vorige)`);
            assert.deepEqual(r.storage, begin.storage, `${name}: volledige opslag van R byte-gelijk aan vóór`);
            assert.doesNotMatch(l.status, /^Je voortgang is teruggezet/, name);
            continue;
        }
        assert.match(l.status, /^Je voortgang is teruggezet/, name);
        same(l.after.progress, src.after.progress, `${name}: voortgang uit de kopie`);
        if (name === 'zonder v3Toetsen' || name === 'ongeldige v3Toetsen') same(l.after.exams, beginStand.exams, `${name}: lokale uitslagen blijven`);
        else same(l.after.exams, src.after.exams, `${name}: uitslagen uit de kopie`);
        if (name === 'zonder profile') { same(l.after.profile, r.after.profile, `${name}: profiel gelijk`); assert.notDeepEqual(l.after.profile, src.after.profile, `${name}: profiel is niet dat van de bron`); assert.notDeepEqual(l.after.profile, beginStand.profile, `${name}: profiel wordt leeg`); }
        else same(l.after.profile, src.after.profile, `${name}: profiel uit de kopie`);
        mirrored(l, `${name}: L direct gespiegeld`);
        // en na een nieuwe start blijft het zo
        same(stand(step(L, l.storage, []), 'before'), stand(l), `${name}: L start opnieuw`);
        same(stand(step(R, l.storage, []), 'before'), stand(l), `${name}: R op de opslag van L`);
    }
});

// Afwijking van de letterlijke tekst van crit. 5 (in het rapport): de release zet bij het terugzetten de sleutels van progress.items in een andere volgorde
// (R en L precies gelijk aan elkaar). Daarom: (1) kopie na import uit L en uit R byte-gelijk op savedAt na, (2) eerste en laatste kopie gelijk met gesorteerde sleutels,
// (3) een tweede ronde verandert niets meer (byte-gelijk op savedAt na).
const sorted = v => Array.isArray(v) ? v.map(sorted) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
const canon = text => JSON.stringify(sorted(JSON.parse(noSaved(text))));
test('K5: rondje: kopie R -> L -> export -> R -> export; de laatste kopie is de eerste, op savedAt en de volgorde van progress.items na', () => {
    const src = source(R), c1 = src.exported;
    const l = step(L, target(L).storage, ['import', 'export'], {copy: c1});
    same(stand(l), stand(src), 'L na import');
    vorm(l.exported, 'kopie uit L');
    assert.equal(canon(l.exported), canon(c1), 'kopie uit L = eerste (gesorteerde sleutels)');
    const r = step(R, target(R, 'Carla').storage, ['import', 'export'], {copy: l.exported});
    same(stand(r), stand(src), 'R na import');
    vorm(r.exported, 'kopie uit R');
    assert.equal(canon(r.exported), canon(c1), 'laatste kopie = eerste (gesorteerde sleutels)');
    assert.equal(noSaved(r.exported), noSaved(l.exported), 'tweede ronde: byte-gelijk op savedAt na');
    const rr = step(R, target(R, 'Dora').storage, ['import', 'export'], {copy: c1});
    assert.equal(noSaved(rr.exported), noSaved(l.exported), 'R en L geven na dezelfde import dezelfde tekst');
});

test('K6: onleesbare topo-lands-v1: L importeert een geldige kopie; voortgang uit de kopie, topo-lands-v1 blijft exact {x', () => {
    const src = source(R), tgt = target(R);
    const begin = {...tgt.storage, [LANDS]: '{x'};
    const l = step(L, begin, 'import', {copy: src.exported});
    same(stand(l), stand(src), 'stand = bron');
    assert.match(l.status, /^Je voortgang is teruggezet/);
    assert.equal(l.storage[LANDS], '{x', 'topo-lands-v1 ongemoeid');
    assert.equal(l.storage[PREV], undefined, 'geen bewaarsleutel');
    assert.deepEqual(JSON.parse(l.storage[P]), JSON.parse(src.storage[P]), 'oude voortgangssleutel = bron (zelfde inhoud; de volgorde van items verschilt, zie K5)');
    same(stand(step(L, l.storage, []), 'before'), stand(src), 'nieuwe start van L');
});
