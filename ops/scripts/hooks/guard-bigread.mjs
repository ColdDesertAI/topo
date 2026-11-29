#!/usr/bin/env node
// PreToolUse (Read): blokkeert Read van index.html / docs/DECISIONS.md zonder limit <= 400.
import fs from 'node:fs';
import path from 'node:path';

function real(p) {
  try { return fs.realpathSync(p); } catch { return p; }
}
let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (!input || typeof input !== 'object') throw new Error('geen object');
} catch (e) {
  process.stderr.write(`guard-bigread: stdin onleesbaar (${e.message}), doorgelaten\n`);
  process.exit(0);
}
const ti = input.tool_input || {};
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd;
if (typeof ti.file_path !== 'string' || !ti.file_path || !root) {
  process.stderr.write('guard-bigread: file_path of projectroot ontbreekt, doorgelaten\n');
  process.exit(0);
}
const r = real(path.resolve(root));
const abs = path.resolve(root, ti.file_path);
const target = path.join(real(path.dirname(abs)), path.basename(abs));
const big = [path.join(r, 'index.html'), path.join(r, 'docs', 'DECISIONS.md')];
if (big.includes(target)) {
  const lim = Number(ti.limit);
  if (!(Number.isFinite(lim) && lim > 0 && lim <= 400)) {
    process.stderr.write(`Geblokkeerd: ${path.basename(target)} is te groot om volledig te lezen. Zoek gericht met grep -n, of lees met limit <= 400.\n`);
    process.exit(2);
  }
}
process.exit(0);
