#!/usr/bin/env node
// PreToolUse (Edit|Write|MultiEdit): blokkeert schrijven naar root-index.html (AGENTS.md r.3).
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
  process.stderr.write(`guard-index: stdin onleesbaar (${e.message}), doorgelaten\n`);
  process.exit(0);
}
const fp = input.tool_input && input.tool_input.file_path;
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd;
if (typeof fp !== 'string' || !fp || !root) {
  process.stderr.write('guard-index: file_path of projectroot ontbreekt, doorgelaten\n');
  process.exit(0);
}
const abs = path.resolve(root, fp);
const target = path.join(real(path.dirname(abs)), path.basename(abs));
if (target === path.join(real(path.resolve(root)), 'index.html')) {
  process.stderr.write('Geblokkeerd: index.html niet direct wijzigen. Wijzig src/v2/ of assets/v2/ en draai scripts/assemble-index.mjs.\n');
  process.exit(2);
}
process.exit(0);
