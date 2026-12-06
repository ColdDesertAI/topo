// BL-066: controleert het log van een artefactrun (TOPO_ARTIFACT_LOG). Gebruik:
//   node tests/artifact/coverage.mjs <log> <artifact> --core=object|undefined
// Exit 0 als alle 30 orakels echt op het artefact draaiden, anders 1 met de reden.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const fail = msg => { console.error(`coverage: ${msg}`); process.exit(1); };
const args = process.argv.slice(2);
const core = args.find(a => a.startsWith('--core='))?.slice(7);
const [logPath, artifactPath] = args.filter(a => !a.startsWith('--'));
if (!logPath || !artifactPath || !['object', 'undefined'].includes(core)) fail('usage: coverage.mjs <log> <artifact> --core=object|undefined');
let text, bytes;
try { text = readFileSync(logPath, 'utf8'); } catch (e) { fail(`log unreadable: ${logPath} (${e.message})`); }
try { bytes = readFileSync(artifactPath); } catch (e) { fail(`artifact unreadable: ${artifactPath} (${e.message})`); }
// Verwachte geladen HTML: v3:true = het artefact met payload-stubs; v3:false = daarvan het V2-deel (knip). Zelfde functies als het harnas.
const {stubArtifact, cutV2} = await import('../characterization/support.mjs');
const sha256 = text => createHash('sha256').update(text).digest('hex');
const expectV3 = stubArtifact(bytes.toString('utf8'));
const expectedHtml = {true: sha256(expectV3), false: sha256(cutV2(expectV3))};
const sha = createHash('sha256').update(bytes).digest('hex');
const rows = text.split('\n').filter(Boolean).map((l, n) => { try { return JSON.parse(l); } catch { return fail(`log line ${n + 1} is not JSON`); } });
if (!rows.length) fail('log is empty');
const tests = new Map();
for (const [n, r] of rows.entries()) {
  const at = `line ${n + 1} (${r.file} / ${r.test})`;
  if (!['artifact-v3', 'artifact-v2'].includes(r.kind)) fail(`${at}: kind is ${r.kind}`);
  if (r.sha256 !== sha) fail(`${at}: sha256 ${r.sha256} differs from ${artifactPath} (${sha})`);
  if (r.htmlSha256 !== expectedHtml[r.v3]) fail(`${at}: geladen HTML (htmlSha256 ${r.htmlSha256}) is niet ${r.v3 ? 'het artefact' : 'het V2-deel van het artefact'} (${expectedHtml[r.v3]})`);
  if (r.core !== core) fail(`${at}: core is ${r.core}, expected ${core}`);
  if (r.v3 === true && r.v3api !== 'object') fail(`${at}: v3:true but v3api is ${r.v3api}`);
  if (r.v3 === false && (r.v3api !== 'undefined' || r.kind !== 'artifact-v2')) fail(`${at}: v3:false but v3api is ${r.v3api}, kind ${r.kind}`);
  if (r.v3 !== true && r.v3 !== false) fail(`${at}: v3 is ${r.v3}`);
  const key = `${r.file}\u0000${r.test}`;
  const t = tests.get(key) || {boots: 0, v3false: 0};
  t.boots++; if (r.v3 === false) t.v3false++;
  tests.set(key, t);
}
if (tests.size !== 30) fail(`${tests.size} distinct (file, test) pairs, expected 30`);
const m = [...tests.values()].filter(t => t.v3false > 0).length;
if (m < 1) fail('no test with a v3:false boot');
console.log(`${tests.size} tests, ${rows.length} boots, ${m} tests met v3:false, alle op ${sha.slice(0, 8)}`);
