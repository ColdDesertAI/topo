import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {applyArt, landSlots} from '../../src/build/art.mjs';
import {buildLand} from '../../src/build/land.mjs';
import {readFileSync} from 'node:fs';
const sha = b => createHash('sha256').update(b).digest('hex');
const uri = b => 'data:image/webp;base64,' + Buffer.from(b).toString('base64');
const source = Buffer.from('source'), other = Buffer.from('other');
const image = uri(source);
const scene = {chapter: {kop: image}};
const art = {bg: {test: image}, icons: {vespa: image}, landmarks: {items: [{id: 'ITEM', label: 'Keep', point: [1, 2], exports: {'128': {src: image, sha256: 'metadata'}}}]}};
const shell = (s = scene, a = art) => '<script>\nwindow.TOPO_V3_SCENES=' + JSON.stringify(s) + ';window.TOPO_V3_RELIEF={};window.TOPO_V3_ART=' + JSON.stringify(a) + ';\n</script>';
const entry = () => ({path: 'assets/test.webp', sha256: sha(source)});
const config = () => ({slots: Object.fromEntries(['scenes.chapter.kop', 'art.bg.test', 'art.landmarks.ITEM.128'].map(k => [k, entry()]))});
const read = p => { if(p === 'assets/test.webp') return source; if(p === 'assets/other.webp') return other; throw Error('ENOENT'); };
test('identiteit en land/kern inventaris', () => {
  assert.deepEqual(landSlots(shell()).land.map(s => s.key), Object.keys(config().slots));
  assert.equal(landSlots(shell()).kern.length, 1);
  assert.deepEqual(landSlots(shell()).unknown, []);
  const r = applyArt(shell(), config(), {read, diet: null});
  assert.equal(r.html, shell()); assert.equal(r.changed, 0); assert.equal(r.slots, 3);
});
for (const key of Object.keys(config().slots)) test('vervang alleen ' + key, () => {
  const a = config(); a.slots[key] = {path: 'assets/other.webp', sha256: sha(other)};
  const r = applyArt(shell(), a, {read, diet: null});
  assert.equal(r.changed, 1);
  assert.equal(r.html.split(uri(other)).length - 1, 1);
  if (key.startsWith('art.landmarks')) assert.ok(r.html.includes('"label":"Keep","point":[1,2],"exports":{"128":{"src":"' + uri(other) + '","sha256":"metadata"}}'));
});
test('ontbrekend, onbekend en onbekend shellbeeld', () => {
  const a = config(); delete a.slots['art.bg.test'];
  assert.throws(() => applyArt(shell(), a, {read}), /ontbrekende slots: art.bg.test/);
  a.slots['art.bg.test'] = entry(); a.slots['art.bg.extra'] = entry();
  assert.throws(() => applyArt(shell(), a, {read}), /onbekende slots: art.bg.extra/);
  assert.throws(() => applyArt(shell(scene, {...art, surprise: image}), config(), {read}), /onbekend beeld.*art.surprise/);
  const extra = structuredClone(art); extra.landmarks.items[0].unexpected = image;
  assert.throws(() => applyArt(shell(scene, extra), config(), {read}), /onbekend beeld.*unexpected/);
});
test('kopmarkeringen 0× en 2×, afsluiting en JSON roundtrip', () => {
  for (const mark of ['\nwindow.TOPO_V3_SCENES=', ';window.TOPO_V3_RELIEF=', ';window.TOPO_V3_ART=']) {
    assert.throws(() => applyArt(shell().replace(mark, ''), config(), {read}), /kopmarkering/);
    assert.throws(() => applyArt(shell() + mark, config(), {read}), /kopmarkering/);
  }
  assert.throws(() => applyArt(shell().replace(';\n</script>', ''), config(), {read}), /mist/);
  assert.throws(() => applyArt(shell().replace('={"chapter"', '= {"chapter"'), config(), {read}), /roundtrip/);
});
test('dieet placeholder, scale, export hash, NODIET en rev', () => {
  const placeholder = 'data:image/png;base64,eA==';
  const diet = {placeholder, images: {[sha(source)]: {action: 'placeholder'}}};
  assert.equal(applyArt(shell(), config(), {read, diet}).html.split(placeholder).length - 1, 3);
  diet.images[sha(source)] = {action: 'scale', path: 'assets/other.webp', sha256: sha(other), mime: 'image/webp'};
  assert.equal(applyArt(shell(), config(), {read, diet}).html.split(uri(other)).length - 1, 3);
  assert.equal(applyArt(shell(), config(), {read, diet, nodiet: '1'}).html, shell());
  diet.images[sha(source)].sha256 = '0'.repeat(64);
  assert.throws(() => applyArt(shell(), config(), {read, diet}), /Diet export/);
  const a = config(); a.slots['art.bg.test'].rev = 'a'.repeat(40);
  assert.equal(applyArt(shell(), a, {read, readRev: () => source, diet: null}).html, shell());
});
test('land-build art zonder V3-kop faalt en schrijft niets', () => {
  const real = p => readFileSync(new URL('../../' + p, import.meta.url));
  const m = JSON.parse(real('src/lands/it/manifest.json')); m.art = config();
  const writes = [];
  assert.throws(() => buildLand('m.json', {run() {}, read: p => p === 'm.json' ? JSON.stringify(m) : p === m.build.shell.output ? real('index.html') : p === 'assets/test.webp' ? source : real(p), write: (...args) => writes.push(args)}), /V3-kopmarkering/);
  assert.equal(writes.length, 0);
});
test('Aanvulling A vervangt bestandsoverride door land-id, ook met veilige --out', () => {
  const real = p => readFileSync(new URL('../../' + p, import.meta.url));
  const base = JSON.parse(real('src/lands/it/manifest.json')), writes = [];
  assert.throws(() => buildLand('src/lands/it/manifest.json', {art: 'old.json', out: 'output/lands/demo/index.html', run() {}, read: p => p === 'old.json' ? JSON.stringify({art: base.art}) : real(p), write: (...args) => writes.push(args)}), /--art.*land-id/);
  assert.equal(writes.length, 0);
});
test('land-build override/out afgewezen vóór run of write', () => {
  for (const out of [undefined, 'output/lands/it/index.html', 'dist/x.html', 'output/lands/../x.html']) {
    const writes = [], runs = [];
    assert.throws(() => buildLand('src/lands/it/manifest.json', {art: 'x.json', out, run: () => runs.push(1), write: (...args) => writes.push(args)}), /--out/);
    assert.equal(writes.length, 0); assert.equal(runs.length, 0);
  }
});
