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
if (!/(^|[\s;&|(])gh\s+pr\s+create(\s|$)/.test(cmd)) process.exit(0);

const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = (...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
const br = git('rev-parse', '--abbrev-ref', 'HEAD');
if (br.status !== 0) {
  process.stderr.write('gate-pr: branch niet te bepalen, doorgelaten\n');
  process.exit(0);
}
const m = br.stdout.trim().match(/^t\/BL-([0-9A-Za-z]+)(?:-|$)/);
if (!m) process.exit(0);
const id = m[1];
const top = git('rev-parse', '--show-toplevel');
const root = top.status === 0 ? top.stdout.trim() : cwd;
const report = path.join(root, 'ops', 'reports', `eval-BL-${id}.md`);
let ok = false;
try {
  ok = fs.readFileSync(report, 'utf8').split(/\r?\n/).some(l => l.trim() === 'VERDICT: PASS');
} catch { /* ontbreekt */ }
if (!ok) {
  process.stderr.write(`Geblokkeerd: ops/reports/eval-BL-${id}.md ontbreekt of heeft geen regel "VERDICT: PASS". Laat eerst de evaluator toetsen.\n`);
  process.exit(2);
}
process.exit(0);
