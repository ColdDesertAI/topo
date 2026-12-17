// BL-064: buildLand met geïnjecteerde run/read/write: geen schrijfactie bij fouten, pad uit manifest.id.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildLand} from '../../src/build/land.mjs';
import {CATALOG_PATCHES} from '../../src/compat/candidate.mjs';

const ROOT = new URL('../../', import.meta.url);
const real = path => readFileSync(new URL(path, ROOT));
const base = JSON.parse(real('src/lands/it/manifest.json').toString('utf8'));
const releaseHtml = () => real('index.html').toString('utf8'); // geen V3 nodig: applyCandidate werkt op de V2-bron

// Bouwt de fixture: manifest `m.json`, shell-uitvoer `shell.html`.
function setup({manifest = x => x, shell = releaseHtml(), exit = 0} = {}) {
  const m = manifest(structuredClone(base));
  delete m.art; // BL-069: V2-shell-fixture heeft geen V3-kop; art-gedrag staat in tests/core/art.test.mjs
  m.build.shell.output = 'output/html/fixture-shell.html';
  const calls = {run: [], write: []};
  return {
    calls,
    io: {
      run: (script, opts) => { calls.run.push({script, ...opts}); if (exit) throw new Error('exit ' + exit); },
      read: path => path === 'm.json' ? JSON.stringify(m) : path === m.build.shell.output ? shell : real(path),
      write: (path, text) => calls.write.push({path, length: text.length})
    }
  };
}

test('een ongeldig manifest leidt tot 0x run en 0x write', () => {
  const {calls, io} = setup({manifest: m => { m.counts.items = 44; return m; }});
  assert.throws(() => buildLand('m.json', io), /R4/);
  assert.equal(calls.write.length, 0);
  assert.equal(calls.run.length, 0);
});

test('een shell met exit != 0 leidt tot 0x write', () => {
  const {calls, io} = setup({exit: 1});
  assert.throws(() => buildLand('m.json', io), /mislukt/);
  assert.equal(calls.run.length, 1);
  assert.equal(calls.write.length, 0);
});

test('een patch-telling != 1 (from weggehaald uit de shell-uitvoer) geeft een fout en 0x write', () => {
  const html = releaseHtml(), from = CATALOG_PATCHES[0].from;
  assert.ok(html.includes(from));
  const {calls, io} = setup({shell: html.replace(from, () => '')});
  assert.throws(() => buildLand('m.json', io), /catalog patch 1: from must occur exactly once before/);
  assert.equal(calls.write.length, 0);
});

test('demo-code in de uitvoer wordt geweigerd', () => {
  const {calls, io} = setup({shell: releaseHtml().replace('</body>', '<!--v3PreviewBar--></body>')});
  assert.throws(() => buildLand('m.json', io), /demo-code/);
  assert.equal(calls.write.length, 0);
});

test('het pad komt uit manifest.id: fixture-land "xx" schrijft naar output/lands/xx/index.html', () => {
  // Fixture-pakket in het geheugen: dezelfde modules, geregistreerd onder id xx. De build kent geen vast land.
  const {calls, io} = setup({manifest: m => { m.id = 'xx'; m.modules = ['fx/reis.js', 'fx/catalog.js', 'fx/storage.js']; m.build.shell.env = {TOPO_V3_RELEASE: '1', EXTRA: 'a'}; return m; }});
  const fx = name => String(real('src/lands/it/' + name)).replace(/lands\.it\b/g, 'lands.xx');
  const read = path => path === 'fx/reis.js' ? fx('reis.js') : path === 'fx/catalog.js' ? fx('catalog.js') : path === 'fx/storage.js' ? fx('storage.js') : io.read(path);
  const out = buildLand('m.json', {...io, read});
  assert.equal(out.path, 'output/lands/xx/index.html');
  assert.deepEqual(calls.write.map(w => w.path), ['output/lands/xx/index.html']);
  assert.equal(calls.run.length, 1);
  assert.equal(calls.run[0].script, 'scripts/build-v3-preview.mjs');
  assert.deepEqual([calls.run[0].env.TOPO_V3_RELEASE, calls.run[0].env.EXTRA], ['1', 'a']);
  assert.ok(calls.run[0].cwd.endsWith('/'));
});
