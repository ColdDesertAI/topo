import test from 'node:test';
import {readFileSync, mkdirSync} from 'node:fs';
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

// BL-083 A: de 31 reisboekslots (stempels, platen, postkaarten, omslag, medaille, aankomst, panorama) kunnen later met alleen data worden vervangen.
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
test('BOEK_SLOTS: 31 namen met de afgesproken vorm, los van de 67 shellslots', () => {
  assert.equal(art.BOEK_SLOTS.length, 31);
  assert.equal(new Set(art.BOEK_SLOTS).size, 31);
  assert.equal(art.BOEK_SLOTS.filter(k => /^art\.boek\.stamp\d+$/.test(k)).length, 11);
  assert.equal(art.BOEK_SLOTS.filter(k => /^art\.boek\.chapter\d+$/.test(k)).length, 11);
  for (const k of ['art.boek.post1', 'art.boek.post4', 'art.boek.omslag', 'art.boek.medaille', 'art.boek.aankomst', 'art.boek.aankomstscene', 'art.boek.panorama']) assert.ok(art.BOEK_SLOTS.includes(k), k);
  assert.deepEqual(art.syncKeys(keys), [...keys, ...art.BOEK_SLOTS]);
});
test('upload: boek-stamp1.png in een tijdelijke map wordt herkend, zonder waarschuwing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl083-sync-'));
  try {
    mkdirSync(join(dir, 'slots'), {recursive: true}); writeFileSync(join(dir, 'slots', 'boek-stamp1.png'), png); writeFileSync(join(dir, 'slots', 'boek-post4.png'), png);
    const files = ['slots/boek-stamp1.png', 'slots/boek-post4.png'];
    const r = art.syncArt(art.syncKeys(keys), {id: 'xx', files, read: p => readFileSync(join(dir, p)), rev: null});
    assert.deepEqual(Object.keys(r.slots).sort(), ['art.boek.post4', 'art.boek.stamp1']);
    assert.deepEqual(r.warnings, []); assert.deepEqual(r.errors, {});
    // zonder de uitbreiding is de naam onbekend (dit is wat er vóór BL-083 gebeurde)
    assert.match(art.syncArt(keys, {id: 'xx', files, read: p => readFileSync(join(dir, p)), rev: null}).warnings.join(' | '), /onbekende bestandsnaam boek-stamp1/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});
test('boekStatus telt de reisboekslots op een eigen regel; previewArt laat ze met rust', () => {
  const sha = art.sha(png), slot = {path: 'assets/art/xx/slots/boek-stamp1.png', sha256: sha};
  const pack = {schema: 1, rev: null, slots: {'art.bg.one': {path: 'assets/art/xx/slots/bg-one.png', sha256: sha}, 'art.boek.stamp1': slot, 'art.boek.post2': {...slot, sha256: '0'.repeat(64)}}, errors: {}, warnings: []};
  const read = p => { if (p.startsWith('assets/art/xx/')) return png; throw Error('onverwacht pad ' + p); };
  const b = art.boekStatus(pack, 'xx', {read});
  assert.equal(b.filled, 1); assert.equal(b.total, 31); assert.match(b.errors['art.boek.post2'], /sha256/);
  const base = {slots: {'art.bg.one': {path: 'assets/art/xx/slots/bg-one.png', sha256: sha}}};
  const p = art.previewArt(base, pack, 'xx', {read});
  assert.deepEqual(Object.keys(p.art.slots), ['art.bg.one'], 'de 67-telling blijft gelijk');
  assert.deepEqual(p.errors, {}, 'een fout in een reisboekslot telt niet mee in de voorbeeldbuild');
  assert.throws(() => art.previewArt(base, {...pack, slots: {...pack.slots, 'art.boek.nietbestaand': slot}}, 'xx', {read}), /onbekende uploadslot/);
});
test('art:status fr: 34/67 blijft gelijk en de reisboekregel staat erbij', () => {
  const r = spawnSync(process.execPath, ['src/build/art.mjs', '--status', 'fr'], {cwd: new URL('../../', import.meta.url).pathname, encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^art: 34\/67 eigen, 33 fallback/m);
  assert.match(r.stdout, /^boek: 0\/31 eigen$/m);
});
