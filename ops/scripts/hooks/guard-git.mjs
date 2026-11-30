#!/usr/bin/env node
// PreToolUse (Bash): blokkeert git push naar main, force-push, git commit -a/--all, git add -A/--all/.
import fs from 'node:fs';

// Eenvoudige shell-tokenizer: splitst op && || ; | & newline buiten quotes; quotes blijven één token.
function segments(cmd) {
  const segs = [];
  let cur = [], tok = '', has = false, q = null;
  const endTok = () => { if (has) cur.push(tok); tok = ''; has = false; };
  const endSeg = () => { endTok(); if (cur.length) segs.push(cur); cur = []; };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q) {
      if (c === q) q = null;
      else if (c === '\\' && q === '"' && i + 1 < cmd.length) { tok += cmd[++i]; }
      else tok += c;
      continue;
    }
    if (c === '"' || c === "'") { q = c; has = true; }
    else if (c === '\\' && i + 1 < cmd.length) { tok += cmd[++i]; has = true; }
    else if (c === ' ' || c === '\t') endTok();
    else if (c === ';' || c === '&' || c === '|' || c === '\n' || c === '(' || c === ')') endSeg();
    else { tok += c; has = true; }
  }
  endSeg();
  return segs;
}

const GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);
function check(seg) {
  let i = 0;
  while (i < seg.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(seg[i])) i++;
  if (seg[i] === 'sudo' || seg[i] === 'command' || seg[i] === 'env') i++;
  if (seg[i] !== 'git') return null;
  i++;
  while (i < seg.length && seg[i].startsWith('-')) i += GLOBAL_WITH_VALUE.has(seg[i]) ? 2 : 1;
  const sub = seg[i++];
  const args = seg.slice(i);
  if (sub === 'push') {
    for (const a of args) {
      if (a === '--force' || a === '--force-with-lease' || a.startsWith('--force-with-lease=') || a === '--force-if-includes' || /^-[A-Za-z]*f[A-Za-z]*$/.test(a))
        return 'git push --force/-f is niet toegestaan. Push gewoon naar je eigen t/BL-*-branch.';
    }
    for (const a of args.filter(a => !a.startsWith('-'))) {
      const dst = a.split(':').pop().replace(/^\+/, '').replace(/^refs\/heads\//, '');
      if (dst === 'main') return 'git push naar main is niet toegestaan. Push naar je t/BL-*-branch en open een PR.';
    }
  } else if (sub === 'commit') {
    let skip = false;
    for (const a of args) {
      if (skip) { skip = false; continue; }
      if (a === '--all') return 'git commit --all/-a is niet toegestaan. Voeg eigen paden toe met git add <pad>.';
      if (/^-[^-]/.test(a)) {
        // Korte opties: na m/F/C/c/t is de rest van het token (of het volgende token) het argument.
        for (let i = 1; i < a.length; i++) {
          if (a[i] === 'a') return 'git commit --all/-a is niet toegestaan. Voeg eigen paden toe met git add <pad>.';
          if ('mFCct'.includes(a[i])) { if (i === a.length - 1) skip = true; break; }
        }
      } else if (/^--(message|file|reuse-message|reedit-message|author|date|template)$/.test(a)) skip = true;
    }
  } else if (sub === 'add') {
    for (const a of args) {
      if (a === '--all' || /^-[A-Za-z]*A[A-Za-z]*$/.test(a) || a === '.' || a === './')
        return 'git add -A/--all/. is niet toegestaan. Voeg alleen eigen paden toe met git add <pad>.';
    }
  }
  return null;
}

let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (!input || typeof input !== 'object') throw new Error('geen object');
} catch (e) {
  process.stderr.write(`guard-git: stdin onleesbaar (${e.message}), doorgelaten\n`);
  process.exit(0);
}
const cmd = input.tool_input && input.tool_input.command;
if (typeof cmd !== 'string' || !cmd) {
  process.stderr.write('guard-git: command ontbreekt, doorgelaten\n');
  process.exit(0);
}
for (const seg of segments(cmd)) {
  const why = check(seg);
  if (why) { process.stderr.write(`Geblokkeerd: ${why}\n`); process.exit(2); }
}
process.exit(0);
