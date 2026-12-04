// BL-061b: structuurtoets op CANDIDATE_FILES: geen `let`/`var` op moduleniveau of direct in de IIFE-body (geen module-brede status).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {CANDIDATE_FILES} from '../../src/compat/candidate.mjs';

const read = path => readFileSync(new URL(path, new URL('../../', import.meta.url)), 'utf8');

// Haalt commentaar en stringinhoud weg en geeft voor elk `let`/`var`-sleutelwoord de accoladediepte terug.
export function declarationDepths(source) {
  let code = '', i = 0;
  while (i < source.length) {
    const c = source[i], d = source[i + 1];
    if (c === '/' && d === '/') { while (i < source.length && source[i] !== '\n') i++; }
    else if (c === '/' && d === '*') { const e = source.indexOf('*/', i + 2); i = e < 0 ? source.length : e + 2; code += ' '; }
    else if (c === '"' || c === "'" || c === '`') {
      const q = c; i++;
      while (i < source.length && source[i] !== q) { if (source[i] === '\\') i++; i++; }
      i++; code += '""';
    } else if (c === '/' && /[=(,:;!&|?{}\n]\s*$/.test(code.slice(-8) + ' ') && /[^\s*\/]/.test(d || '')) {
      // regex-literal
      i++; let cls = false;
      while (i < source.length && (cls || source[i] !== '/')) { if (source[i] === '\\') i++; else if (source[i] === '[') cls = true; else if (source[i] === ']') cls = false; i++; }
      i++; code += '/r/';
    } else { code += c; i++; }
  }
  const found = [];
  let depth = 0, parens = 0;
  for (const m of code.matchAll(/[{}()]|\b(?:let|var)\b/g)) {
    if (m[0] === '{') depth++; else if (m[0] === '}') depth--;
    else if (m[0] === '(') parens++; else if (m[0] === ')') parens--;
    else found.push({keyword: m[0], depth, parens});
  }
  return found;
}

// Module-niveau is diepte 0, de IIFE-body diepte 1 (de wrapper `(function (root) {` geeft één accolade). Elke let/var op diepte <= 1 is module-brede status.

test('geen let/var op moduleniveau of in de IIFE-body van de kandidaatbestanden', () => {
  assert.ok(CANDIDATE_FILES.length >= 7);
  for (const file of CANDIDATE_FILES) {
    const hits = declarationDepths(read(file)).filter(d => d.depth <= 1);
    assert.deepEqual(hits, [], `${file}: module-brede status (let/var)`);
  }
});

test('zelftest: let/var binnen een functie telt niet mee, op moduleniveau of in de IIFE-body wel', () => {
  const wrap = body => `/* c */\n(function (root) {\n'use strict';\n${body}\n})(globalThis);`;
  assert.equal(declarationDepths(wrap('function f() { let probe = 0; return probe; }')).filter(d => d.depth <= 1).length, 0);
  assert.equal(declarationDepths(wrap('const f = () => { var probe = 0; return probe; };')).filter(d => d.depth <= 1).length, 0);
  assert.equal(declarationDepths(wrap('let probe = 0;')).filter(d => d.depth <= 1).length, 1);
  assert.equal(declarationDepths(wrap('var probe = 0;')).filter(d => d.depth <= 1).length, 1);
  assert.equal(declarationDepths('let top = 1;').filter(d => d.depth <= 1).length, 1);
  assert.equal(declarationDepths(wrap("const s = 'let x = 1'; // let y\n/* var z */")).filter(d => d.depth <= 1).length, 0);
});

// BL-065 (BL-063a): TopoCore.learning wordt additief geschreven; de laadvolgorde van grading.js en learning.js doet er niet toe.
test('BL-065: grading.js vóór learning.js laden geeft zowel learning.grading als learning.session', () => {
  const ctx = createContext({});
  for (const f of ['src/rewards/rewards.js', 'src/learning/grading.js', 'src/learning/learning.js']) runInContext(read(f), ctx, {filename: f});
  assert.deepEqual(runInContext('Object.keys(TopoCore.learning).sort()', ctx).join(), 'draw,grading,matchesCode,session,shuffle');
  const other = createContext({});
  for (const f of ['src/rewards/rewards.js', 'src/learning/learning.js', 'src/learning/grading.js']) runInContext(read(f), other, {filename: f});
  assert.deepEqual(runInContext('Object.keys(TopoCore.learning).sort()', other).join(), 'draw,grading,matchesCode,session,shuffle');
});

// BL-066: storage-parity (late binding, pariteit S1-S8) is verplicht in `npm test`.
const PARITY = 'tests/core/storage-parity.test.mjs';
test('BL-066 (a): storage-parity.test.mjs bestaat', () => {
  assert.ok(existsSync(new URL(`../../${PARITY}`, import.meta.url)));
});
test('BL-066 (b): het test-script in package.json draait tests/core/*.test.mjs', () => {
  const script = JSON.parse(read('package.json')).scripts.test;
  assert.ok(script.includes('tests/core/*.test.mjs') || script.includes(PARITY), 'test-script bevat de kernglob');
});
test('BL-066 (c): storage-parity heeft geen skip, todo of only', () => {
  const text = read(PARITY);
  for (const re of [/\.skip\(/, /\.todo\(/, /\.only\(/, /\bskip\s*:/, /\btodo\s*:/]) assert.ok(!re.test(text), `verboden in storage-parity: ${re}`);
});
test('BL-066 (d): storage-parity heeft minstens 10 aanroepen van test(', () => {
  const n = (read(PARITY).match(/^test\(/gm) || []).length;
  assert.ok(n >= 10, `test( aan het begin van een regel: ${n}`);
});
