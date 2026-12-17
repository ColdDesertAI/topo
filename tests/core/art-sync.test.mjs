import test from 'node:test';
import assert from 'node:assert/strict';
import * as art from '../../src/build/art.mjs';
// A real 1×1 PNG; generated from a pinned, embedded fixture; no network/dependency.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const keys = ['art.bg.one', 'scenes.chapter.kop', 'art.icons.reward'];
test('upload: 3 slots, deterministisch en onbekende naam met suggestie', () => {
  const files = {'slots/bg-one.png': png, 'slots/scene-chapter-kop.png': png, 'slots/icons-reward.png': png, 'slots/bg-on.png': png};
  const r = art.syncArt(keys, {id: 'xx', files: Object.keys(files), read: p => files[p], rev: null});
  assert.equal(Object.keys(r.slots).length, 3); assert.equal(Object.keys(r.errors).length, 0);
  assert.match(r.warnings[0], /bg-one/);
  assert.equal(JSON.stringify(r), JSON.stringify(art.syncArt(keys, {id: 'xx', files: Object.keys(files).reverse(), read: p => files[p], rev: null})));
});
test('upload: corrupt webp en >2 MB worden fout, geen geldig slot', () => {
  const files = {'slots/bg-one.webp': Buffer.from('not webp'), 'slots/scene-chapter-kop.png': Buffer.alloc(2 * 1024 * 1024 + 1)};
  const r = art.syncArt(keys, {id: 'xx', files: Object.keys(files), read: p => files[p], rev: null});
  assert.equal(Object.keys(r.slots).length, 0); assert.equal(Object.keys(r.errors).length, 2);
  assert.match(r.errors['art.bg.one'], /header|webp/i); assert.match(r.errors['scenes.chapter.kop'], /2 MB/);
});
test('upload: mapping, traversal, dubbele slots en header/extensie', () => {
  const r = art.syncArt(keys, {id: 'xx', files: ['hero/a.png'], read: () => png, map: {'bg-one': 'assets/art/xx/hero/a.png'}, rev: 'a'.repeat(40)});
  assert.equal(r.slots['art.bg.one'].path, 'assets/art/xx/hero/a.png');
  assert.equal(art.imageInfo(png, '.png').width, 1);
  assert.throws(() => art.imageInfo(png, '.webp'), /header|mime/i);
  assert.throws(() => art.syncArt(keys, {id: '../x', files: [], read() {}}), /id/);
  const bad = art.syncArt(keys, {id: 'xx', files: [], read() {throw Error('must not read');}, map: {'bg-one': 'assets/art/xx/../secret.png'}});
  assert.match(bad.errors['art.bg.one'], /pad/);
  const dup = art.syncArt(keys, {id: 'xx', files: ['slots/bg-one.png','slots/bg-one.jpg'], read: () => png});
  assert.match(dup.errors['art.bg.one'], /dubbel/);
});
