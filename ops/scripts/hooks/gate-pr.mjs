#!/usr/bin/env node
// PreToolUse (Bash): blokkeert `gh pr create` op een t/BL-*-branch zonder ops/reports/eval-BL-<id>.md met een regel "VERDICT: PASS".
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (!input || typeof input !== 'object') throw new Error('geen object');
} catch (e) {
  process.stderr.write(`gate-pr: stdin onleesbaar (${e.message}), doorgelaten\n`);
  process.exit(0);
}
const cmd = input.tool_input && input.tool_input.command;
if (typeof cmd !== 'string' || !cmd) {
  process.stderr.write('gate-pr: command ontbreekt, doorgelaten\n');
  process.exit(0);
}
// Eenvoudige tokenizer: segmenten gesplitst op && || ; | & newline buiten quotes.
function segments(c) {
  const segs = []; let cur = [], tok = '', has = false, q = null;
  const endTok = () => { if (has) cur.push(tok); tok = ''; has = false; };
  const endSeg = () => { endTok(); if (cur.length) segs.push(cur); cur = []; };
  for (let i = 0; i < c.length; i++) {
    const ch = c[i];
    if (q) { if (ch === q) q = null; else if (ch === '\\' && q === '"' && i + 1 < c.length) tok += c[++i]; else tok += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; has = true; }
    else if (ch === '\\' && i + 1 < c.length) { tok += c[++i]; has = true; }
    else if (ch === ' ' || ch === '\t') endTok();
    else if (';&|\n()'.includes(ch)) endSeg();
    else { tok += ch; has = true; }
  }
  endSeg();
  return segs;
}

const cwd0 = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
let eff = cwd0, head = null, found = false;
for (const seg of segments(cmd)) {
  if (seg[0] === 'cd' && seg[1]) { eff = path.resolve(eff, seg[1].replace(/^~(?=\/|$)/, process.env.HOME || '~')); continue; }
  const k = seg.findIndex((t, j) => t === 'gh' && seg[j + 1] === 'pr' && seg[j + 2] === 'create');
  if (k < 0) continue;
  found = true;
  const a = seg.slice(k + 3);
  for (let j = 0; j < a.length; j++) {
    if ((a[j] === '--head' || a[j] === '-H') && a[j + 1]) head = a[j + 1];
    else if (a[j].startsWith('--head=')) head = a[j].slice(7);
    else if (a[j].startsWith('-H=')) head = a[j].slice(3);
  }
  break;
}
if (!found) process.exit(0);

const git = (dir, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
let branch;
if (head) branch = head.replace(/^[^:]*:/, '');
else {
  const br = git(eff, 'rev-parse', '--abbrev-ref', 'HEAD');
  if (br.status !== 0) {
    process.stderr.write('gate-pr: branch niet te bepalen, doorgelaten\n');
    process.exit(0);
  }
  branch = br.stdout.trim();
}
const m = branch.match(/^t\/BL-([0-9A-Za-z]+)(?:-|$)/);
if (!m) process.exit(0);
const id = m[1];

// Rapport zoeken: eerst in de worktree van de branch, dan in de repo-root van de effectieve cwd (en de originele cwd).
const dirs = [];
for (const base of [eff, cwd0]) {
  const wl = git(base, 'worktree', 'list', '--porcelain');
  if (wl.status === 0) {
    for (const blk of wl.stdout.split(/\n\n+/)) {
      const wt = blk.match(/^worktree (.+)$/m), b = blk.match(/^branch refs\/heads\/(.+)$/m);
      if (wt && b && b[1] === branch) dirs.push(wt[1]);
    }
  }
}
for (const base of [eff, cwd0]) {
  const top = git(base, 'rev-parse', '--show-toplevel');
  dirs.push(top.status === 0 ? top.stdout.trim() : base);
}
// Het eerste gevonden rapport (worktree van de branch gaat voor) beslist; een oudere PASS elders telt dan niet.
let ok = false;
for (const d of dirs) {
  let txt;
  try { txt = fs.readFileSync(path.join(d, 'ops', 'reports', `eval-BL-${id}.md`), 'utf8'); } catch { continue; }
  ok = txt.split(/\r?\n/).some(l => l.trim() === 'VERDICT: PASS');
  break;
}
if (!ok) {
  process.stderr.write(`Geblokkeerd: ops/reports/eval-BL-${id}.md ontbreekt of heeft geen regel "VERDICT: PASS". Laat eerst de evaluator toetsen.\n`);
  process.exit(2);
}
process.exit(0);
