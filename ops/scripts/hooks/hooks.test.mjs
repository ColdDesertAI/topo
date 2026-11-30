// Tests voor de harness-hooks (BL-053). Draai: node --test ops/scripts/hooks/hooks.test.mjs
// HOOKS_DIR=<map> gebruikt een alternatieve hooksmap (nulmeting: stubs met process.exit(0)).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = process.env.HOOKS_DIR ? path.resolve(process.env.HOOKS_DIR) : HERE;
const HOOKS = ['guard-index', 'guard-bigread', 'guard-git', 'gate-pr'];

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-test-')));
const proj = path.join(tmp, 'proj');      // projectroot voor guard-index/bigread
const repoNoReport = path.join(tmp, 'r-none');
const repoFail = path.join(tmp, 'r-fail');
const repoPass = path.join(tmp, 'r-pass');
const repoOther = path.join(tmp, 'r-other');
const mainCo = path.join(tmp, 'main-co');   // 'hoofdcheckout' op main
const wtNone = path.join(tmp, 'wt-none');   // worktree zonder rapport, branch t/BL-041a-demo
const mainCo2 = path.join(tmp, 'main-co2');
const wtPass = path.join(tmp, 'wt-pass');   // worktree met VERDICT: PASS
const mainCo3 = path.join(tmp, 'main-co3'); // main-checkout met oude PASS
const wtFail = path.join(tmp, 'wt-fail');   // worktree met VERDICT: FAIL

function mkRepo(dir, branch, report) {
  fs.mkdirSync(dir, { recursive: true });
  const g = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
  g('init', '-q', '-b', branch);
  g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
  if (report != null) {
    fs.mkdirSync(path.join(dir, 'ops', 'reports'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'ops', 'reports', 'eval-BL-041a.md'), report);
  }
  fs.writeFileSync(path.join(dir, 'x'), '1');
  g('add', 'x'); g('commit', '-qm', 'init');
}
before(() => {
  fs.mkdirSync(proj, { recursive: true });
  mkRepo(repoNoReport, 't/BL-041a-demo', null);
  mkRepo(repoFail, 't/BL-041a-demo', 'VERDICT: FAIL\n| 1 | a | b | PASS | x |\n| 2 | a | b | PASS | x |\n');
  mkRepo(repoPass, 't/BL-041a-demo', '# Rapport\nVERDICT: PASS\n| 1 | a | b | PASS | x |\n');
  mkRepo(repoOther, 'feature/x', null);
  mkRepo(mainCo, 'main', null);
  execFileSync('git', ['-C', mainCo, 'worktree', 'add', '-q', '-b', 't/BL-041a-demo', wtNone]);
  mkRepo(mainCo2, 'main', null);
  execFileSync('git', ['-C', mainCo2, 'worktree', 'add', '-q', '-b', 't/BL-041a-demo', wtPass]);
  fs.mkdirSync(path.join(wtPass, 'ops', 'reports'), { recursive: true });
  fs.writeFileSync(path.join(wtPass, 'ops', 'reports', 'eval-BL-041a.md'), 'VERDICT: PASS\n');
  mkRepo(mainCo3, 'main', 'VERDICT: PASS\n');
  execFileSync('git', ['-C', mainCo3, 'worktree', 'add', '-q', '-b', 't/BL-041a-demo', wtFail]);
  fs.mkdirSync(path.join(wtFail, 'ops', 'reports'), { recursive: true });
  fs.writeFileSync(path.join(wtFail, 'ops', 'reports', 'eval-BL-041a.md'), 'VERDICT: FAIL\n');
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function run(dir, hook, stdin, env = {}) {
  const t0 = Date.now();
  const r = spawnSync('node', [path.join(dir, `${hook}.mjs`)], {
    input: stdin, encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: '', ...env },
  });
  return { code: r.status, stderr: r.stderr, ms: Date.now() - t0 };
}
const bash = (command, cwd = proj) => ({ tool_name: 'Bash', tool_input: { command }, cwd });

// [naam, payload, verwachte exitcode, extra env]
const CASES = {
  'guard-index': () => [
    ['Write op index.html (absoluut)', { tool_name: 'Write', tool_input: { file_path: path.join(proj, 'index.html') }, cwd: proj }, 2],
    ['Edit op index.html (relatief)', { tool_name: 'Edit', tool_input: { file_path: 'index.html' }, cwd: proj }, 2],
    ['Write op src/v2/x.js', { tool_name: 'Write', tool_input: { file_path: path.join(proj, 'src/v2/x.js') }, cwd: proj }, 0],
    ['CLAUDE_PROJECT_DIR=A, bestand in sibling-worktree B', { tool_name: 'Write', tool_input: { file_path: path.join(wtNone, 'index.html') }, cwd: mainCo }, 2, { CLAUDE_PROJECT_DIR: mainCo }],
    ['INDEX.html (hoofdletters)', { tool_name: 'Write', tool_input: { file_path: path.join(proj, 'INDEX.html') }, cwd: proj }, 2],
    ['INDEX.html in sibling-worktree', { tool_name: 'Edit', tool_input: { file_path: path.join(wtNone, 'INDEX.html') }, cwd: mainCo }, 2, { CLAUDE_PROJECT_DIR: mainCo }],
    ['src/v2/index.html in sibling-worktree', { tool_name: 'Edit', tool_input: { file_path: path.join(wtNone, 'src/v2/index.html') }, cwd: mainCo }, 0, { CLAUDE_PROJECT_DIR: mainCo }],
    ['Write op src/v2/index.html', { tool_name: 'Write', tool_input: { file_path: path.join(proj, 'src/v2/index.html') }, cwd: proj }, 0],
  ],
  'guard-bigread': () => [
    ['Read index.html zonder limit', { tool_name: 'Read', tool_input: { file_path: path.join(proj, 'index.html') }, cwd: proj }, 2],
    ['Read docs/DECISIONS.md zonder limit', { tool_name: 'Read', tool_input: { file_path: path.join(proj, 'docs/DECISIONS.md') }, cwd: proj }, 2],
    ['Read index.html limit 200', { tool_name: 'Read', tool_input: { file_path: path.join(proj, 'index.html'), limit: 200 }, cwd: proj }, 0],
    ['Read ander bestand', { tool_name: 'Read', tool_input: { file_path: path.join(proj, 'README.md') }, cwd: proj }, 0],
    ['Read index.html in sibling-worktree zonder limit', { tool_name: 'Read', tool_input: { file_path: path.join(wtNone, 'index.html') }, cwd: mainCo }, 2, { CLAUDE_PROJECT_DIR: mainCo }],
    ['Read DECISIONS.md hoofdletters/sibling zonder limit', { tool_name: 'Read', tool_input: { file_path: path.join(wtNone, 'docs/decisions.md') }, cwd: mainCo }, 2, { CLAUDE_PROJECT_DIR: mainCo }],
    ['Read INDEX.html zonder limit', { tool_name: 'Read', tool_input: { file_path: path.join(proj, 'INDEX.html') }, cwd: proj }, 2],
    ['Read sibling index.html limit 200', { tool_name: 'Read', tool_input: { file_path: path.join(wtNone, 'index.html'), limit: 200 }, cwd: mainCo }, 0, { CLAUDE_PROJECT_DIR: mainCo }],
    ['Read index.html limit 401', { tool_name: 'Read', tool_input: { file_path: path.join(proj, 'index.html'), limit: 401 }, cwd: proj }, 2],
  ],
  'guard-git': () => [
    ['push origin main', bash('git push origin main'), 2],
    ['push -f', bash('git push -f'), 2],
    ['commit -am', bash('git commit -am x'), 2],
    ['add -A', bash('git add -A'), 2],
    ['push -u eigen branch', bash('git push -u origin t/BL-053-x'), 0],
    ['add ops/x.md', bash('git add ops/x.md'), 0],
    ['add .', bash('git add .'), 2],
    ['add --all', bash('git add --all'), 2],
    ['commit --all', bash('git commit --all -m x'), 2],
    ['add .claude/x.md', bash('git add .claude/x.md'), 0],
    ['add ./ops/x.md', bash('git add ./ops/x.md'), 0],
    ['push --force', bash('git push --force origin t/x'), 2],
    ['HEAD:main', bash('git push origin HEAD:main'), 2],
    ['HEAD:refs/heads/main', bash('git push origin HEAD:refs/heads/main'), 2],
    ['gecombineerd && add .', bash('cd x && git add . && git commit -m y'), 2],
    ['gecombineerd ; push main', bash('echo hi; git push origin main'), 2],
    ['commit -m met "add ." in bericht', bash('git commit -m "fix: git add . en -a uitgelegd"'), 0],
    ['commit -m zonder -a', bash('git add ops/x.md && git commit -m "BL-053 x"'), 0],
    ['commit -mupdate (a in bericht)', bash('git commit -mupdate'), 0],
    ['commit -qmfix-a', bash('git commit -qmfix-a'), 0],
    ['commit -Fpad/a.txt', bash('git commit -Fpad/a.txt'), 0],
    ['commit -qam x', bash('git commit -qam x'), 2],
    ['push branch met main in naam', bash('git push origin t/BL-1-main-fix'), 0],
    ['git -C pad add .', bash('git -C /x add .'), 2],
  ],
  'gate-pr': () => [
    ['geen rapport', bash('gh pr create --fill', repoNoReport), 2],
    ['VERDICT: FAIL + losse PASS', bash('gh pr create --fill', repoFail), 2],
    ['VERDICT: PASS', bash('gh pr create --fill', repoPass), 0],
    ['andere branch niet geblokkeerd', bash('gh pr create --fill', repoOther), 0],
    ['ander commando', bash('git status', repoNoReport), 0],
    ['--head vanuit main-checkout, geen rapport', bash('gh pr create --head t/BL-041a-demo --fill', mainCo), 2],
    ['-H vanuit main-checkout, geen rapport', bash('gh pr create -H t/BL-041a-demo --fill', mainCo), 2],
    ['--head= vanuit main-checkout, geen rapport', bash('gh pr create --head=t/BL-041a-demo --fill', mainCo), 2],
    ['cd worktree && gh pr create, geen rapport', bash(`cd ${wtNone} && gh pr create --fill`, mainCo), 2],
    ['--head vanuit main-checkout, rapport PASS in worktree', bash('gh pr create --head t/BL-041a-demo --fill', mainCo2), 0],
    ['cd worktree && gh pr create, rapport PASS in worktree', bash(`cd ${wtPass} && gh pr create --fill`, mainCo2), 0],
    ['--head: FAIL in worktree wint van oude PASS in main', bash('gh pr create --head t/BL-041a-demo --fill', mainCo3), 2],
    ['cd worktree met FAIL, oude PASS in main', bash(`cd ${wtFail} && gh pr create --fill`, mainCo3), 2],
    ['--head niet-BL-branch vanuit main', bash('gh pr create --head feature/x --fill', mainCo), 0],
    ['main-checkout zonder --head blijft doorgelaten', bash('gh pr create --fill', mainCo), 0],
  ],
};

function failures(dir, hook) {
  const bad = [];
  for (const [name, payload, want, env] of CASES[hook]()) {
    const r = run(dir, hook, JSON.stringify(payload), env);
    if (r.code !== want) bad.push(name);
  }
  return bad;
}

for (const hook of HOOKS) {
  describe(hook, () => {
    for (const [name, payload, want, env] of CASES[hook]()) {
      test(`${name} -> exit ${want}`, () => {
        const r = run(DIR, hook, JSON.stringify(payload), env);
        assert.equal(r.code, want, r.stderr);
        if (want === 2) {
          const lines = r.stderr.trim().split('\n');
          assert.equal(lines.length, 1, 'stderr moet één regel zijn');
          assert.ok(lines[0].length > 0 && lines[0].length <= 200, `lengte ${lines[0].length}`);
        }
      });
    }
    test('fail-open: lege stdin, ongeldige JSON, ontbrekend veld, snel', () => {
      for (const input of ['', '{kapot', '{}', '[]', 'null', JSON.stringify({ tool_input: {} })]) {
        const r = run(DIR, hook, input);
        assert.equal(r.code, 0, `input ${JSON.stringify(input)}: ${r.stderr}`);
        assert.ok(r.ms < 200 || process.env.HOOKS_SLOW, `${r.ms} ms`);
      }
      assert.ok(run(DIR, hook, '').stderr.length > 0, 'waarschuwing op stderr');
    });
    test('snelheid: blokkerende call < 200 ms', () => {
      const [, payload] = CASES[hook]()[0];
      const r = run(DIR, hook, JSON.stringify(payload));
      assert.ok(r.ms < 200, `${r.ms} ms`);
    });
  });
}

describe('nulmeting: stubs (process.exit(0)) maken per hook minstens één case rood', () => {
  const stubs = fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-stubs-'));
  for (const h of HOOKS) fs.writeFileSync(path.join(stubs, `${h}.mjs`), 'process.exit(0);\n');
  after(() => fs.rmSync(stubs, { recursive: true, force: true }));
  for (const hook of HOOKS) {
    test(`${hook}: stub faalt`, () => {
      assert.ok(failures(stubs, hook).length >= 1);
    });
  }
});

describe('.claude/settings.json', () => {
  test('registreert vier hooks met juiste matchers en $CLAUDE_PROJECT_DIR', () => {
    const s = JSON.parse(fs.readFileSync(path.join(HERE, '../../../.claude/settings.json'), 'utf8'));
    const pre = s.hooks.PreToolUse;
    const flat = pre.flatMap(e => e.hooks.map(h => ({ matcher: e.matcher, command: h.command, type: h.type })));
    assert.equal(flat.length, 4);
    const want = { 'guard-index': 'Edit|Write|MultiEdit', 'guard-bigread': 'Read', 'guard-git': 'Bash', 'gate-pr': 'Bash' };
    for (const [h, matcher] of Object.entries(want)) {
      const f = flat.find(x => x.command.includes(`${h}.mjs`));
      assert.ok(f, h);
      assert.equal(f.matcher, matcher);
      assert.equal(f.type, 'command');
      assert.ok(f.command.includes('$CLAUDE_PROJECT_DIR'));
    }
  });
});
