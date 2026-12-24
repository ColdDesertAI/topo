// BL-063a: pariteit van de opslag. Referentie = de uit de V2-bron gesneden `from`-stukken (S1-S8) plus de bevroren
// engines in een vm; kandidaat = candidateFiles() plus de `to`-stukken in een eigen vm. Beide krijgen een nep-store
// met operatielog, een vaste Date en dezelfde invoer. Vergeleken wordt met deepEqual EN gelijke JSON.stringify,
// plus het operatielog (volgorde van get/set/remove) en de eindinhoud van de store.
process.env.TZ = 'UTC';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {candidateFiles, applyCandidate, applyCandidateFile, CATALOG_PATCHES, STORAGE_PATCHES} from '../../src/compat/candidate.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const NOW = Date.UTC(2026, 10, 10, 12);
const [S1, S2, S3, S4, S5, S6, S7, S8] = STORAGE_PATCHES;
const PROUTE = CATALOG_PATCHES[4];
const seeded = (seed = 0x70f0) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const KERN = read('src/v2/scripts/05-app-kern.js');
const LOCAL_DAY = KERN.slice(KERN.indexOf('function localDay(){'), KERN.indexOf('function localDay(){') + KERN.slice(KERN.indexOf('function localDay(){')).indexOf("')}") + 3);
const BYID = 'const byId=Object.fromEntries(ITEMS.map(i=>[i.id,i]));';
const PROFILE_KEY = 'topo-nino-profile-v1', V3 = 'topo-italie-v3', V2 = 'topo-italie-v2', EXAMS = 'topo-v3-toetsen-v1';

// Nep-store met operatielog en foutinjectie: fail(op, key, n) met n = aantal eerdere aanroepen van dezelfde op+key.
function fakeStore(initial = {}, fail = () => false) {
  const data = new Map(Object.entries(initial)), log = [], seen = new Map();
  const hit = (op, key) => { const id = op + '|' + key, n = seen.get(id) || 0; seen.set(id, n + 1); return fail(op, key, n); };
  return {
    log, data,
    getItem(k) { log.push(['get', k]); if (hit('get', k)) throw new Error('inject get ' + k); return data.has(k) ? data.get(k) : null; },
    setItem(k, v) { log.push(['set', k, String(v)]); if (hit('set', k)) throw new Error('inject set ' + k); data.set(k, String(v)); },
    removeItem(k) { log.push(['remove', k]); if (hit('remove', k)) throw new Error('inject remove ' + k); data.delete(k); }
  };
}

// Een zijde (referentie of kandidaat): eigen vm-context met vaste klok, nep-store en de benodigde globals.
function side(kind, {initial = {}, fail} = {}) {
  const store = fakeStore(initial, fail), noteLog = [], events = [];
  const ctx = createContext({localStorage: store, noteLog, events});
  const run = (code, filename) => runInContext(code, ctx, {filename});
  run(`{const D=Date;globalThis.Date=class extends D{constructor(...a){super(...(a.length?a:[${NOW}]))}static now(){return ${NOW}}}}`, 'clock');
  run(read('src/v2/data/items.js'), 'items.js');
  if (kind === 'ref') {
    run(read('scripts/learning-engine.js'), 'learning-engine.js');
    run(read('scripts/route-engine.js'), 'route-engine.js');
    run([0, 2, 3, 4].map(n => CATALOG_PATCHES[n].from).join('\n'), 'catalogus');
  } else {
    for (const f of candidateFiles()) run(read(f), f);
    run(PROUTE.to, 'ROUTE_CHAPTERS');
  }
  run(BYID + LOCAL_DAY, 'byId+localDay');
  run(kind === 'ref' ? S6.from : S6.to, 'restoreDaily');
  run("window={TopoProfile:{validate:p=>p===null||!!(p&&typeof p==='object'&&p.schema===1&&typeof p.name==='string'),exportProfile:()=>null}};", 'window');
  // Eén aanroep in de vm: levert {thrown, msg, value} terug als gewone (host-)data.
  const call = (fnSource, ...args) => {
    const code = `(function(){try{return {thrown:false,value:(${fnSource})(${args.map(a => `JSON.parse(${JSON.stringify(JSON.stringify(a === undefined ? null : a))})`).join(',')})}}catch(e){return {thrown:true,msg:String(e&&e.message)}}})()`;
    return structuredClone(run(code, 'call'));
  };
  return {kind, store, noteLog, events, run, call, snapshot: () => structuredClone({data: Object.fromEntries(store.data), log: store.log, noteLog, events})};
}
const pair = opts => [side('ref', opts), side('cand', opts)];
// BL-072: de kandidaat spiegelt naar `topo-lands-v1` (+ bewaarsleutel). Die sleutels vallen uit data en log van de kandidaat, en de extra
// `get`s op oude sleutels van reconcile en mirror tellen niet mee. Alle `set`/`remove` (oude sleutels, profiel) blijven in inhoud en volgorde gelijk.
const LANDS_PREFIX = 'topo-lands-v1';
function candidateView(ref, cand) {
  const data = Object.fromEntries(Object.entries(cand.data).filter(([k]) => !k.startsWith(LANDS_PREFIX)));
  const log = [];
  let at = 0;
  for (const entry of cand.log.filter(e => !e[1].startsWith(LANDS_PREFIX))) {
    if (at < ref.log.length && JSON.stringify(entry) === JSON.stringify(ref.log[at])) { log.push(entry); at++; }
    else if (entry[0] !== 'get') log.push(entry);
  }
  return {...cand, data, log};
}
const sameStore = (r, c, label) => { const a = r.snapshot(); same(a, candidateView(a, c.snapshot()), label); };
const same = (a, b, label) => {
  assert.deepEqual(b, a, label);
  assert.equal(JSON.stringify(b), JSON.stringify(a), `${label}: JSON`);
};
// Voert dezelfde invoer uit op beide zijden; `template(code)` bouwt de functiebron rond het stuk (from of to).
function compare(label, patch, template, args, {opts, ignoreMsg = false, expectThrown} = {}) {
  const [r, c] = typeof opts === 'function' ? [side('ref', opts()), side('cand', opts())] : pair(opts);
  const a = r.call(template(patch.from), ...args), b = c.call(template(patch.to), ...args);
  if (ignoreMsg) { delete a.msg; delete b.msg; }
  same(a, b, `${label}: resultaat`);
  sameStore(r, c, `${label}: store, operatielog, melding`);
  if (expectThrown !== undefined) assert.equal(a.thrown, expectThrown, `${label}: gooit`);
  return {a, r};
}

const ROUTE = (() => { const r = side('ref'); return JSON.parse(r.run('JSON.stringify(TopoRoute.fresh())')); })();
const IDS = JSON.parse(side('ref').run('JSON.stringify(ITEMS.map(i=>i.id))'));
const CHAPTER_IDS = JSON.parse(side('ref').run('JSON.stringify(ROUTE_CHAPTERS.map(c=>c.id))'));

// ---------- (i) load + migrate + restoreDaily + route.restore
const TEMPLATE_LOAD = code => `()=>{${code}\nconst saved=TopoLearning.migrate(previousV3,previousV2);return {previousV3,previousV2,saved,route:TopoRoute.restore(previousV3?.route,ROUTE_CHAPTERS),daily:restoreDaily(previousV3?.daily)}}`;
const j = x => JSON.stringify(x);
const GOOD3 = {schema: 3, good: 12, pizzas: 5, slices: 3, trips: 1, mistakes: ['city-1', 'city-2'], route: ROUTE, daily: {date: '2026-11-09', correct: 4}};
const STATES = {
  leeg: {},
  'geldige v3': {[V3]: j(GOOD3)},
  'v3 null': {[V3]: 'null'},
  'v3 []': {[V3]: '[]'},
  'v3 {bad': {[V3]: '{bad'},
  'alleen v2': {[V2]: j({good: 19, pizzas: 7, pizzaSteps: 4, mistakes: ['city-2', 'city-2', 3]})},
  'v3 geldig, v2 corrupt': {[V3]: j(GOOD3), [V2]: '{bad'},
  'v3 corrupt, v2 geldig': {[V3]: '{bad', [V2]: j({good: 5, pizzas: 3})},
  'v3 schema 2': {[V3]: j({...GOOD3, schema: 2}), [V2]: j({good: 4, pizzas: 6, pizzaSteps: 9})},
  'negatief/gebroken/te groot': {[V3]: j({schema: 3, good: -4, pizzas: 1.5, slices: '3', trips: 2 ** 60, mistakes: 'x', daily: {date: 5, correct: -1}})},
  'slices 9': {[V3]: j({...GOOD3, slices: 9})},
  'mistakes met dubbelen en niet-strings': {[V3]: j({...GOOD3, mistakes: ['city-1', 'city-1', 7, null, 'x', {}]})},
  'v3 route corrupt': {[V3]: j({...GOOD3, route: {schema: 99}})},
  'v3 leeg object en v2 null': {[V3]: '{}', [V2]: 'null'},
  'v3 string': {[V3]: '"abc"'},
  'v3 daily met geldige datum': {[V3]: j({...GOOD3, daily: {date: '2020-01-01', correct: 2}})}
};
test('(i) load + migrate + restoreDaily + route.restore op ' + Object.keys(STATES).length + ' opslagtoestanden', () => {
  assert.ok(Object.keys(STATES).length >= 12);
  for (const [name, initial] of Object.entries(STATES)) compare(`load: ${name}`, S1, TEMPLATE_LOAD, [], {opts: {initial}, expectThrown: false});
});
test('(i) de store wordt per aanroep gebruikt: een wijziging van getItem na het laden telt mee', () => {
  const c = side('cand', {initial: {[V3]: j(GOOD3)}});
  const first = c.call('()=>TopoCore.v2.storage.load()');
  assert.equal(first.value.v3.good, 12);
  c.run("localStorage.getItem=function(k){throw new Error('late patch '+k)}");
  const second = c.call('()=>TopoCore.v2.storage.load()');
  assert.deepEqual(second.value, {v3: {}, v2: {}}, 'een late wijziging van getItem werkt door (alleen de try vangt hem)');
});

// ---------- (ii) record/persist en snapshot
const TEMPLATE_PERSIST = code => `state=>{noteLog.length=0;const $=sel=>({classList:{remove:c=>noteLog.push([sel,c])}});${code[0]}\n${code[1]}\npersist();return {snapshot:progressSnapshot()}}`;
test('(ii) persist en progressSnapshot op 50 LCG-toestanden: byte-gelijke opgeslagen string en gelijke snapshot; falende setItem', () => {
  const rnd = seeded(0x70f0), int = n => Math.floor(rnd() * n);
  for (let n = 0; n < 50; n++) {
    const pizzas = int(40), state = {
      good: int(2000), pizzas, slices: int(8), trips: Math.floor(pizzas / 3),
      mistakes: Array.from({length: int(6)}, () => rnd() < 0.2 ? 'city-1' : IDS[int(IDS.length)]),
      route: n % 7 === 0 ? undefined : {...ROUTE, marker: int(1e6)},
      daily: n % 11 === 0 ? undefined : {date: `2026-11-${String(1 + int(28)).padStart(2, '0')}`, correct: int(50)}
    };
    const [r, c] = pair();
    const a = r.call(TEMPLATE_PERSIST([S2.from, S3.from]), state), b = c.call(TEMPLATE_PERSIST([S2.to, S3.to]), state);
    same(a, b, `persist #${n}`);
    sameStore(r, c, `persist #${n}: store en log`);
    const sets = r.store.log.filter(e => e[0] === 'set');
    assert.equal(sets.length, 1);
    assert.deepEqual(Object.keys(JSON.parse(sets[0][2])).slice(0, 3), ['schema', 'mistakes', 'good'], 'persist-volgorde');
    assert.deepEqual(Object.keys(a.value.snapshot).slice(0, 3), ['schema', 'good', 'pizzas'], 'snapshot-volgorde');
    assert.equal(r.store.log[0][2], c.store.log[0][2], 'byte-gelijk');
  }
  // falende setItem: de melding (#storageNote) verschijnt aan beide zijden, de store blijft leeg
  const state = {good: 1, pizzas: 0, slices: 0, trips: 0, mistakes: [], route: ROUTE, daily: {date: 'x', correct: 0}};
  const {a, r} = compare('persist met falende setItem', S2, code => TEMPLATE_PERSIST([code, S3.from]), [state], {opts: {fail: op => op === 'set'}});
  assert.equal(a.thrown, false);
  assert.deepEqual(r.snapshot().noteLog, [['#storageNote', 'hidden']], 'referentie toont de melding');
});

// ---------- (iii) parseBackup
const TEMPLATE_IMPORT = code => `data=>{${code}\nreturn restored}`;
const GOOD_BACKUP = {app: 'topo-italie', version: 1, savedAt: '2026-11-10T12:00:00.000Z', progress: {...GOOD3, mistakes: ['city-1', 'city-1', 'onbekend', 'city-2'], pizzas: 7, trips: 2}, profile: {schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: null}};
const mut = fn => { const d = structuredClone(GOOD_BACKUP); fn(d); return d; };
const ACCEPT = {
  'geldige kopie': GOOD_BACKUP,
  'met v3Toetsen': mut(d => { d.v3Toetsen = {schema: 1, results: []}; }),
  'route schema 1': mut(d => { d.progress.route = {...ROUTE, schema: 1}; }),
  'profiel undefined': mut(d => { delete d.profile; }),
  'profiel null': mut(d => { d.profile = null; }),
  'zonder daily': mut(d => { delete d.progress.daily; })
};
const REJECT = {
  app: mut(d => { d.app = 'other'; }),
  version: mut(d => { d.version = 2; }),
  'geen progress': mut(d => { delete d.progress; }),
  schema: mut(d => { d.progress.schema = 4; }),
  'good niet geheel': mut(d => { d.progress.good = 1.5; }),
  'good negatief': mut(d => { d.progress.good = -1; }),
  'pizzas string': mut(d => { d.progress.pizzas = '7'; }),
  'slices negatief': mut(d => { d.progress.slices = -1; }),
  'trips niet geheel': mut(d => { d.progress.trips = 2.5; }),
  'slices 8': mut(d => { d.progress.slices = 8; }),
  'trips != floor(pizzas/3)': mut(d => { d.progress.trips = 99; }),
  'mistakes geen array': mut(d => { d.progress.mistakes = 'city-1'; }),
  'corrupte route': mut(d => { d.progress.route = {schema: 99}; }),
  'route ontbreekt': mut(d => { delete d.progress.route; }),
  'ongeldig profiel': mut(d => { d.profile = {schema: 2, name: 'x'}; }),
  'progress null': mut(d => { d.progress = null; }),
  'data null': null
};
test('(iii) parseBackup: 6 geldige en ' + Object.keys(REJECT).length + ' afgewezen kopieën, elk met precies één reden', () => {
  assert.ok(Object.keys(REJECT).length >= 14);
  for (const [name, data] of Object.entries(ACCEPT)) {
    const {a} = compare(`import ${name}`, S5, TEMPLATE_IMPORT, [data], {expectThrown: false});
    assert.deepEqual(a.value.mistakes, ['city-1', 'city-2'], `${name}: mistakes gefilterd en ontdubbeld`);
  }
  for (const [name, data] of Object.entries(REJECT)) compare(`import ${name}`, S5, TEMPLATE_IMPORT, [data], {ignoreMsg: true, expectThrown: true});
});
test('(iii) parseBackup op de kern zelf: {ok:false} of {ok:true, restored}', () => {
  const c = side('cand');
  const out = data => c.call(`d=>TopoCore.v2.storage.parseBackup(d,{byId,chapters:ROUTE_CHAPTERS,today:localDay(),validProfile:window.TopoProfile.validate})`, data).value;
  assert.equal(out(GOOD_BACKUP).ok, true);
  assert.deepEqual(out(mut(d => { d.app = 'x'; })), {ok: false});
  assert.deepEqual(out(null), {ok: false});
});

// ---------- (iv) commit
const TEMPLATE_COMMIT = code => `(progress,p)=>{const KEY='${PROFILE_KEY}',root=globalThis,validate=window.TopoProfile.validate,copy=p=>p===null?null:{...p};const announce=()=>events.push(['announce']);let value=null;${code}\ncommitImport(progress,p);return {value}}`;
const PROF = j({schema: 1, name: 'Oud', coverColor: 'lemon', favoritePizza: null});
const NEWP = {schema: 1, name: 'Nieuw', coverColor: 'riviera', favoritePizza: 'salami'};
const PROG = j(GOOD3);
const CASES = {
  'alles goed, oud profiel aanwezig': {init: {[PROFILE_KEY]: PROF, [V3]: 'oud'}, p: NEWP},
  'alles goed, geen oud profiel': {init: {}, p: NEWP},
  'p = null, oud profiel aanwezig': {init: {[PROFILE_KEY]: PROF}, p: null},
  'p = null, geen oud profiel': {init: {}, p: null},
  'setItem faalt op de profielsleutel': {init: {[PROFILE_KEY]: PROF}, p: NEWP, fail: (op, k) => op === 'set' && k === PROFILE_KEY},
  'setItem faalt op de voortgangssleutel, oud profiel aanwezig': {init: {[PROFILE_KEY]: PROF}, p: NEWP, fail: (op, k) => op === 'set' && k === V3},
  'setItem faalt op de voortgangssleutel, oud profiel null': {init: {}, p: NEWP, fail: (op, k) => op === 'set' && k === V3},
  'voortgang faalt, p = null, oud profiel aanwezig': {init: {[PROFILE_KEY]: PROF}, p: null, fail: (op, k) => op === 'set' && k === V3},
  'removeItem faalt (p = null)': {init: {[PROFILE_KEY]: PROF}, p: null, fail: op => op === 'remove'},
  'voortgang faalt en herstel faalt': {init: {[PROFILE_KEY]: PROF}, p: NEWP, fail: (op, k, n) => op === 'set' && (k === V3 || (k === PROFILE_KEY && n >= 1))},
  'voortgang faalt, herstel via removeItem faalt': {init: {}, p: NEWP, fail: (op, k) => op === 'remove' || (op === 'set' && k === V3)},
  'beide setItem falen': {init: {[PROFILE_KEY]: PROF}, p: NEWP, fail: op => op === 'set'},
  'ongeldig profiel': {init: {[PROFILE_KEY]: PROF}, p: {schema: 2}},
  'voortgang geen string': {init: {[PROFILE_KEY]: PROF}, p: NEWP, progress: 5}
};
test('(iv) commit: atomair met rollback, op ' + Object.keys(CASES).length + ' scenario\'s met foutinjectie (inhoud, gooien en operatielog gelijk)', () => {
  for (const [name, c] of Object.entries(CASES)) {
    const {a, r} = compare(`commit ${name}`, S7, TEMPLATE_COMMIT, [c.progress === undefined ? PROG : c.progress, c.p], {opts: () => ({initial: c.init, fail: c.fail}), ignoreMsg: false});
    if (name === 'voortgang faalt, herstel via removeItem faalt') assert.equal(r.store.log.filter(e => e[0] === 'remove').length, 1);
    if (name.startsWith('setItem faalt op de voortgangssleutel, oud profiel aanwezig')) assert.equal(r.store.data.get(PROFILE_KEY), PROF, 'oud profiel hersteld');
    if (name === 'alles goed, oud profiel aanwezig') assert.equal(a.thrown, false);
  }
});

// ---------- (v) exams
const TEMPLATE_EXAMS = code => `(fn,arg)=>{const KEY='${EXAMS}',MAX=10,chapterIds=ROUTE_CHAPTERS.map(c=>c.id);${code}\nconst f={valid,validResult,load,store};return f[fn](arg)}`;
const RESULT = {at: '2026-11-10T12:00:00.000Z', chapters: ['islands'], form: 'both', length: 10, total: 2, correct: 1,
  items: [{id: 'area-a', mode: 'point', ok: true, given: null}, {id: 'area-b', mode: 'write', ok: false, given: 'x'.repeat(80)}]};
test('(v) exams.valid op 6 orakelmutaties en 200 LCG-resultaten; load op corrupt, 11 resultaten en schema 2; save met falende store', () => {
  const validOf = (patch, fn, arg, opts) => compare(`exams.${fn}`, patch, TEMPLATE_EXAMS, [fn, arg], opts);
  const records = Array.from({length: 10}, (_, n) => ({...RESULT, at: new Date(NOW + n).toISOString()}));
  const base = {schema: 1, results: records};
  assert.equal(validOf(S8, 'valid', base).a.value, true);
  for (const m of [d => d.schema = 2, d => d.results.push(records[0]), d => d.results[0].at = 'bad', d => d.results[0].items[0].id = 'unknown', d => d.results[0].correct = 0, d => d.results[0].items[0].given = 'x'.repeat(81)]) {
    const bad = structuredClone(base); m(bad);
    assert.equal(validOf(S8, 'valid', bad).a.value, false);
  }
  const rnd = seeded(0x70f0), int = n => Math.floor(rnd() * n), pick = list => list[int(list.length)];
  let good = 0, bad = 0;
  for (let n = 0; n < 200; n++) {
    const total = 1 + int(4), items = Array.from({length: total}, () => ({id: rnd() < 0.1 ? 'nope' : pick(IDS), mode: rnd() < 0.1 ? 'x' : pick(['point', 'write']), ok: rnd() < 0.5, given: pick([null, undefined, 'abc', 'y'.repeat(int(100)), 5])}));
    const r = {at: rnd() < 0.1 ? 'kapot' : RESULT.at, chapters: rnd() < 0.1 ? [] : [pick(CHAPTER_IDS), ...(rnd() < 0.1 ? ['nope'] : [])], form: pick(['point', 'write', 'both', 'both', 'x']), length: pick([0, 10, 20, 20, 5]), total: rnd() < 0.1 ? total + 1 : total,
      correct: items.filter(i => i.ok).length + (rnd() < 0.1 ? 1 : 0), items};
    for (const fn of ['valid', 'validResult']) { const o = validOf(S8, fn, fn === 'valid' ? {schema: 1, results: [r]} : r); if (fn === 'valid') o.a.value ? good++ : bad++; }
  }
  assert.ok(good >= 15 && bad >= 15, `mix geldig/ongeldig: ${good}/${bad}`);
  for (const v of [null, undefined, 0, '', [], {}, {schema: 1}, {schema: 1, results: 'x'}]) validOf(S8, 'valid', v);
  // load
  const loads = {leeg: undefined, corrupt: '{bad json', 'geldig (10)': j(base), '11 resultaten': j({schema: 1, results: [...records, records[0]]}), 'schema 2': j({schema: 2, results: records}), 'null': 'null'};
  for (const [name, raw] of Object.entries(loads)) {
    const {a} = compare(`exams.load ${name}`, S8, TEMPLATE_EXAMS, ['load', null], {opts: {initial: raw === undefined ? {} : {[EXAMS]: raw}}});
    assert.equal(a.value.length, name === 'geldig (10)' ? 10 : 0, name);
  }
  // save
  const twelve = Array.from({length: 12}, (_, n) => ({...RESULT, at: new Date(NOW + n).toISOString()}));
  const saved = compare('exams.save 12 resultaten', S8, TEMPLATE_EXAMS, ['store', twelve], {});
  assert.equal(saved.a.value, true);
  assert.equal(JSON.parse(saved.r.store.data.get(EXAMS)).results.length, 10);
  const failed = compare('exams.save met falende store', S8, TEMPLATE_EXAMS, ['store', twelve], {opts: {fail: op => op === 'set'}});
  assert.equal(failed.a.value, false);
  // load met falende get
  compare('exams.load met falende get', S8, TEMPLATE_EXAMS, ['load', null], {opts: {initial: {[EXAMS]: j(base)}, fail: op => op === 'get'}});
});

// ---------- (vi) envelope
const TEMPLATE_ENVELOPE = code => `({progress,profile})=>{const calls=[];const progressSnapshot=()=>{calls.push('progress');return progress};const window={TopoProfile:{exportProfile:()=>{calls.push('profile');return profile}}};const out=${code};return {text:JSON.stringify(out,null,2),calls}}`;
test('(vi) envelope onder JSON.stringify(...,null,2) voor 5 combinaties, evaluatievolgorde gelijk', () => {
  const combos = [
    {progress: GOOD3, profile: NEWP}, {progress: GOOD3, profile: null}, {progress: {schema: 3, good: 0, pizzas: 0, slices: 0, trips: 0, mistakes: [], route: ROUTE, daily: {date: 'x', correct: 0}}, profile: NEWP},
    {progress: {...GOOD3, mistakes: ['city-1']}, profile: null}, {progress: GOOD3, profile: {schema: 1, name: 'Zoë', coverColor: 'lemon', favoritePizza: null}}
  ];
  assert.equal(combos.length, 5);
  for (const [n, combo] of combos.entries()) {
    const {a} = compare(`envelope ${n}`, S4, TEMPLATE_ENVELOPE, [combo], {expectThrown: false});
    assert.deepEqual(a.value.calls, ['progress', 'profile']);
    assert.match(a.value.text, /^\{\n  "app": "topo-italie",\n  "version": 1,\n  "savedAt": "2026-11-10T12:00:00.000Z",\n  "progress": \{/);
  }
});

// ---------- BL-065 en inventaris (crit. 7)
test('(crit. 7a) één schrijver voor de voortgang en de toetsuitslagen in de kandidaat; de referentie heeft er twee of meer', () => {
  const index = read('index.html'), toets = read('scripts/v3/toets.js');
  const countMatches = (text, re) => (text.match(re) || []).length;
  const progress = /setItem\(\s*'topo-italie-v3'/g, exams = /setItem\(KEY/g;
  const cIndex = applyCandidate(index), cToets = applyCandidateFile('scripts/v3/toets.js', toets);
  assert.ok(countMatches(index, progress) >= 2, 'referentie: persist en commitImport');
  assert.ok(countMatches(toets, exams) >= 1, 'referentie: toets.js store');
  assert.equal(countMatches(cIndex, progress), 0);
  assert.equal(countMatches(cToets, exams), 0);
  assert.notEqual(cToets, toets);
  assert.equal(applyCandidateFile('scripts/v3/reis.js', 'x'), 'x');
});

// ---------- BL-066: late binding ook voor schrijven (persist/commit lezen localStorage en de methode per aanroep)
const WRITE_STATE = {good: 1, pizzas: 0, slices: 0, trips: 0, mistakes: [], route: ROUTE, daily: {date: 'x', correct: 0}};
test('(BL-066 a) late binding: een wijziging van setItem na het laden telt mee voor persist', () => {
  const c = side('cand');
  assert.equal(c.call('s=>TopoCore.v2.storage.persist(s)', WRITE_STATE).value, true, 'voor de wijziging slaagt persist');
  const before = c.store.log.length;
  c.run("localStorage.setItem=function(k){globalThis.__oldSetItem=(globalThis.__oldSetItem||0)+1;throw new Error('late patch '+k)}");
  assert.equal(c.call('s=>TopoCore.v2.storage.persist(s)', WRITE_STATE).value, false, 'een late wijziging van setItem werkt door (persist vangt de worp)');
  assert.equal(c.run('globalThis.__oldSetItem'), 1, 'de vervangende functie is aangeroepen');
  assert.equal(c.store.log.length, before, 'de oorspronkelijke setItem is niet aangeroepen');
});
test('(BL-066 b) late binding: een vervangen localStorage-object telt mee voor persist', () => {
  const c = side('cand'), fresh = fakeStore();
  c.run('globalThis').localStorage = fresh;
  assert.equal(c.call('s=>TopoCore.v2.storage.persist(s)', WRITE_STATE).value, true);
  assert.equal(fresh.log.filter(e => e[0] === 'set' && e[1] === V3).length, 1, 'de schrijfactie staat in het log van de nieuwe store');
  assert.equal(c.store.log.length, 0, 'en niet in dat van de oude');
});
test('(BL-066 c) late binding: een wijziging van removeItem na het laden telt mee voor commit(progress, null)', () => {
  const c = side('cand', {initial: {[PROFILE_KEY]: PROF}});
  c.run("localStorage.removeItem=function(k){globalThis.__oldRemove=(globalThis.__oldRemove||0)+1;throw new Error('late patch '+k)}");
  const out = c.call('(p)=>TopoCore.v2.storage.commit(p,null)', PROG);
  assert.equal(out.thrown, true, 'een late wijziging van removeItem werkt door (commit gooit)');
  assert.match(out.msg, /late patch/);
  assert.equal(c.run('globalThis.__oldRemove'), 1);
  assert.equal(c.store.log.filter(e => e[0] === 'remove').length, 0, 'de oorspronkelijke removeItem is niet aangeroepen');
  assert.equal(c.store.data.get(PROFILE_KEY), PROF, 'het profiel is niet verwijderd');
});
