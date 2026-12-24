// BL-066: slot op ALL_PATCHES. Een kortere, langere, lege of anders geordende lijst, of een gewijzigde patch, geeft rood;
// een nieuwe patch vraagt een bewuste wijziging van tests/core/patches.lock.json in dezelfde diff.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ALL_PATCHES, CATALOG_PATCHES, STORAGE_PATCHES, SCREEN_PATCHES} from '../../src/compat/candidate.mjs';

const lock = JSON.parse(readFileSync(new URL('patches.lock.json', import.meta.url), 'utf8'));
const sha = text => createHash('sha256').update(text).digest('hex');
const KERN = 'src/v2/scripts/05-app-kern.js';

test('het slot heeft minstens 13 patches en ALL_PATCHES is even lang', () => {
  assert.ok(lock.length >= 13, `slot: ${lock.length}`);
  assert.equal(ALL_PATCHES.length, lock.length);
});
test('ALL_PATCHES is catalogus plus opslag plus schermen', () => {
  assert.equal(CATALOG_PATCHES.length + STORAGE_PATCHES.length + SCREEN_PATCHES.length, ALL_PATCHES.length);
});
test('per index: gelijk bestand, from en to (sha256) en lengte van from', () => {
  assert.equal(ALL_PATCHES.length, lock.length);
  for (const [i, p] of ALL_PATCHES.entries()) {
    const l = lock[i];
    assert.equal(l.n, i + 1, `slot-volgnummer ${i + 1}`);
    assert.equal(p.file ?? KERN, l.file, `patch ${i + 1}: file`);
    assert.equal(sha(p.from), l.fromSha256, `patch ${i + 1}: from`);
    assert.equal(sha(p.to), l.toSha256, `patch ${i + 1}: to`);
    assert.equal(Buffer.byteLength(p.from), l.fromBytes, `patch ${i + 1}: fromBytes`);
  }
});
