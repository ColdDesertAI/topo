// BL-061b: pariteit catalogus en naamcontrole. Referentie = uit de V2-bron gesneden stukken + items.js; kandidaat = CANDIDATE_FILES.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createContext, runInContext} from 'node:vm';
import {CANDIDATE_FILES, CATALOG_PATCHES} from '../../src/compat/candidate.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const sha = v => createHash('sha256').update(v).digest('hex');
const baseline = JSON.parse(read('tests/characterization/baseline.json'));
const [PNORM, PMATCH, PGROUPS, PANCHORS, PROUTE] = CATALOG_PATCHES.map(p => p.from);

const ref = createContext({});
runInContext(read('src/v2/data/items.js'), ref);
runInContext(`${PNORM}\n${PGROUPS}\n${PANCHORS}\n${PROUTE}\nconst matchesRef=(i,input)=>${PMATCH};`, ref);
const refEval = code => JSON.parse(runInContext(`JSON.stringify(${code})`, ref));
const ITEMS = refEval('ITEMS');

const cand = createContext({});
runInContext(read('src/v2/data/items.js'), cand);
for (const f of CANDIDATE_FILES) runInContext(read(f), cand, {filename: f});
const candEval = code => JSON.parse(runInContext(`JSON.stringify(${code})`, cand));
const candStr = code => runInContext(`JSON.stringify(${code})`, cand);
const refStr = code => runInContext(`JSON.stringify(${code})`, ref);

const PAIRS = [
  ['GROUPS', 'GROUPS', 'TopoCore.v2.groups()'],
  ['NAME_ANCHORS', 'NAME_ANCHORS', 'TopoCore.v2.anchors()'],
  ['ROUTE_TITLES', 'ROUTE_TITLES', 'TopoCore.v2.titles()'],
  ['ROUTE_CHAPTERS', 'ROUTE_CHAPTERS', 'TopoCore.v2.chapters()']
];

test('GROUPS, NAME_ANCHORS, ROUTE_TITLES en ROUTE_CHAPTERS: deepEqual en gelijke JSON.stringify', () => {
  for (const [name, r, c] of PAIRS) {
    assert.deepEqual(candEval(c), refEval(r), name);
    assert.equal(candStr(c), refStr(r), `${name} sleutelvolgorde`);
  }
  assert.equal(candEval('TopoCore.v2.chapters()').length, 11);
  assert.equal(Object.keys(candEval('TopoCore.v2.anchors()')).length, 22);
});

test('hashes gelijk aan de baseline', () => {
  assert.equal(sha(candStr('TopoCore.v2.chapters()')), baseline.chapters_sha256);
  assert.equal(sha(candStr('TopoCore.v2.anchors()')), baseline.name_anchors_sha256);
  assert.equal(sha(refStr('ROUTE_CHAPTERS')), baseline.chapters_sha256);
});

function seeded(seed = 0x70f0) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
function corpus() {
  const out = [], strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const i of ITEMS) for (const s of [i.name, ...i.aliases]) {
    out.push(s, s.toUpperCase(), s.toLowerCase(), strip(s), s + 'é', 'è' + s, '  ' + s + '  ', s.replace(/ /g, '   '), s + '.', `-${s}!`, s.normalize('NFD'), s.replace(/[aeiou]/g, c => c + '́'));
  }
  const alphabet = 'abcXYZé è ü ñ 0123456789 .,;-\'"!? ŁßЖ中日😀́ \t\n';
  const rnd = seeded();
  for (let n = 0; n < 500; n++) {
    let s = '';
    for (let k = 1 + Math.floor(rnd() * 14); k > 0; k--) s += [...alphabet][Math.floor(rnd() * [...alphabet].length)];
    out.push(s);
  }
  out.push('', null, undefined);
  return out;
}
const CORPUS = corpus();
runInContext('this.__norm=TopoCore.v2.norm;this.__matches=TopoCore.v2.matches', cand);

test('norm gelijk aan de referentie op het corpus', () => {
  assert.ok(CORPUS.length > 545);
  for (const s of CORPUS) assert.equal(cand.__norm(s), runInContext('norm', ref)(s), JSON.stringify(s));
});

test('matches gelijk aan de referentie-expressie voor elk item x corpus', () => {
  const m = runInContext('matchesRef', ref);
  let hits = 0;
  for (const item of ITEMS) for (const input of CORPUS) {
    const expected = m(item, input);
    assert.equal(cand.__matches(item, input), expected, `${item.id} ${JSON.stringify(input)}`);
    if (expected) hits++;
  }
  assert.ok(hits >= ITEMS.length, 'het corpus bevat echte treffers');
});

test('adapter levert per aanroep verse objecten; muteren lekt niet', () => {
  for (const [, , c] of PAIRS) assert.equal(runInContext(`${c}===${c}`, cand), false, c);
  runInContext('const t=TopoCore.v2.titles();t.smart="x";t.city1="mutatie"', cand);
  runInContext('TopoCore.v2.groups().islands.push("x");TopoCore.v2.anchors()["area-a"][0]=1;TopoCore.v2.chapters()[0].itemIds.length=0', cand);
  assert.equal(candStr('TopoCore.v2.titles()'), refStr('ROUTE_TITLES'));
  assert.equal(candStr('TopoCore.v2.groups()'), refStr('GROUPS'));
  assert.equal(candStr('TopoCore.v2.anchors()'), refStr('NAME_ANCHORS'));
  assert.equal(candStr('TopoCore.v2.chapters()'), refStr('ROUTE_CHAPTERS'));
  assert.equal('smart' in candEval('TopoCore.v2.titles()'), false);
});
