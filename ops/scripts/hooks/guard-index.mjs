#!/usr/bin/env node
// PreToolUse (Edit|Write|MultiEdit): blokkeert schrijven naar root-index.html (AGENTS.md r.3).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function real(p) {
  try { return fs.realpathSync(p); } catch { return p; }
}

// Git-toplevel van de dichtstbijzijnde bestaande map van abs (of null).
function toplevelOf(abs) {
  let d = path.dirname(abs);
  while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d);
  const r = spawnSync('git', ['-C', d, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() ? real(r.stdout.trim()) : null;
}
// Alle projectroots waartegen vergeleken wordt: git-toplevel van het bestand en CLAUDE_PROJECT_DIR/cwd.
function roots(abs, root) {
  const out = [real(path.resolve(root))];
  const t = toplevelOf(abs);
  if (t) out.push(t);
  return out;
}
// Hoofdletterongevoelig (APFS): pad van abs met realpath van de bestaande bovenmap.
function norm(abs) {
  let d = path.dirname(abs), rest = path.basename(abs);
  while (!fs.existsSync(d) && path.dirname(d) !== d) { rest = path.join(path.basename(d), rest); d = path.dirname(d); }
  return path.join(real(d), rest).toLowerCase();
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
const target = norm(abs);
if (roots(abs, root).some(r => target === path.join(r, 'index.html').toLowerCase())) {
  process.stderr.write('Geblokkeerd: index.html niet direct wijzigen. Wijzig src/v2/ of assets/v2/ en draai scripts/assemble-index.mjs.\n');
  process.exit(2);
}
process.exit(0);
