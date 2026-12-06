// BL-064: het gebouwde landartefact verschilt alleen waar de transformatie dat doet. Draait na `npm run build:land`
// (de release-HTML komt dan uit de shell van het manifest). Alleen lezen en rekenen; geen browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ALL_PATCHES, REFERENCE_ENGINE_FILES, applyCandidate, candidateEngines, candidateFiles} from '../../src/compat/candidate.mjs';
import {cutV2, stubArtifact} from '../characterization/support.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const sha = text => createHash('sha256').update(text).digest('hex');
const manifest = JSON.parse(read('src/lands/it/manifest.json'));
const release = read(manifest.build.shell.output);
const land = read(`output/lands/${manifest.id}/index.html`);
const count = (text, part) => text.split(part).length - 1;
const dataUris = text => [...text.matchAll(/data:([a-z]+\/[a-z0-9+.-]+);base64,([A-Za-z0-9+/=]+)/g)].map(m => `${m[1]} ${sha(m[2])}`).sort();

test('(a) round trip: patches en kern terugdraaien geeft byte-gelijk de release-HTML (sha256)', () => {
  let out = land;
  for (const [n, {from, to}] of [...ALL_PATCHES.entries()].reverse()) {
    assert.equal(count(out, to), 1, `patch ${n + 1}: to precies 1x in de land-HTML`);
    out = out.replace(to, () => from);
  }
  const [engine1, engine2] = REFERENCE_ENGINE_FILES.map(read);
  const kern = candidateEngines(candidateFiles());
  const stub = '/* BL-061a: engine 2 is part of the candidate in script 1 */\n';
  assert.equal(count(out, stub), 1);
  out = out.replace(stub, () => engine2);
  assert.equal(count(out, kern), 1);
  out = out.replace(kern, () => engine1);
  assert.equal(out.length, release.length);
  assert.equal(sha(out), sha(release));
});

test('(b) data-URI-inventaris: dezelfde multiset (aantal en sha256 per payload)', () => {
  const a = dataUris(release), b = dataUris(land);
  assert.ok(a.length > 0);
  assert.equal(b.length, a.length);
  assert.deepEqual(b, a);
});

test('(c) het aantal externe verwijzingen is gelijk', () => {
  const re = /(src|href)="(https?:)?\/\//g;
  assert.equal((land.match(re) || []).length, (release.match(re) || []).length);
});

test('(d) TopoCore komt 1x of vaker voor in de land-HTML en 0x in de release-HTML', () => {
  assert.ok(count(land, 'TopoCore') >= 1);
  assert.equal(count(release, 'TopoCore'), 0);
});

// BL-066 (e): knip-zelftest. De knip van het harnas (V3-kop en V3-staart eruit, markeringen uit de builder) levert het V2-deel;
// dat is byte-gelijk aan index.html (release) resp. applyCandidate(index.html) (land), allebei met dezelfde stubs.
test('(e) knip-zelftest: V2-deel van de release-HTML = index.html; V2-deel van de land-HTML = applyCandidate(index.html) (sha256)', () => {
  const index = read('index.html');
  const v2Release = cutV2(stubArtifact(release)), v2Land = cutV2(stubArtifact(land));
  const wantRelease = stubArtifact(index), wantLand = stubArtifact(applyCandidate(index));
  assert.equal(v2Release.length, wantRelease.length);
  assert.equal(sha(v2Release), sha(wantRelease));
  assert.equal(v2Land.length, wantLand.length);
  assert.equal(sha(v2Land), sha(wantLand));
});

// BL-066 (f): elke patch uit ALL_PATCHES (door tests/core/patches.test.mjs tegen het slot gecontroleerd) is in de land-HTML
// toegepast (to 1x, from 0x) en zat in de release-HTML (from 1x). S8 (toets.js) staat in de V3-staart, de rest in het V2-deel.
test('(f) per patch: to precies 1x en from 0x in de land-HTML, from precies 1x in de release-HTML', () => {
  assert.ok(ALL_PATCHES.length >= 13);
  for (const [n, {from, to}] of ALL_PATCHES.entries()) {
    assert.equal(count(land, to), 1, `patch ${n + 1}: to 1x in de land-HTML`);
    assert.equal(count(land, from), 0, `patch ${n + 1}: from 0x in de land-HTML`);
    assert.equal(count(release, from), 1, `patch ${n + 1}: from 1x in de release-HTML`);
  }
});
