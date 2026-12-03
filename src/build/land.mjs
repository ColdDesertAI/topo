// BL-064: bouwt per land één offline HTML uit het manifest: de shell van het land (bestaande V3-release-build) met de
// bevroren engines en catalogus vervangen door kern + pakket. Landloos: het pad komt uit manifest.id.
// Gebruik: node src/build/land.mjs <manifest>   (schrijft output/lands/<id>/index.html; niet de levering, zie ARCHITECTUUR §2)
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {validateLand} from './manifest.mjs';
import {applyCandidate} from '../compat/candidate.mjs';

const ROOT = new URL('../../', import.meta.url);
const defaults = {
  run: (script, {cwd, env}) => execFileSync(process.execPath, [script], {cwd, env, stdio: 'inherit'}),
  read: path => readFileSync(new URL(path, ROOT)),
  write: (path, text) => { const file = new URL(path, ROOT); mkdirSync(dirname(fileURLToPath(file)), {recursive: true}); writeFileSync(file, text); }
};

export function buildLand(manifestPath, {run = defaults.run, read = defaults.read, write = defaults.write} = {}) {
  // (a) valideren; bij fouten niets uitvoeren en niets schrijven
  const errors = validateLand(manifestPath, {read});
  if (errors.length) throw new Error('manifest ongeldig:\n' + errors.map(e => `${e.rule}: ${e.message}`).join('\n'));
  const manifest = JSON.parse(String(read(manifestPath)));
  if (!/^[a-z0-9-]+$/.test(manifest.id)) throw new Error(`manifest.id is geen geldig padsegment: ${manifest.id}`);
  const {script, env, output} = manifest.build.shell;
  // (b) de bestaande shell draaien, zoals scripts/build-site.mjs dat doet
  try { run(script, {cwd: fileURLToPath(ROOT), env: {...process.env, ...env}}); } catch (e) { throw new Error(`shell ${script} mislukt: ${e.message}`); }
  // (c) de shell-uitvoer lezen
  const shell = String(read(output));
  // (d) engines en catalogus vervangen door kern + pakket (gooit bij een telling ≠ 1)
  const html = applyCandidate(shell, {manifest: manifestPath, readText: path => String(read(path))});
  // (e) dezelfde release-bewaking als de shell
  if (html.includes('TOPO_V3_PREVIEW') || html.includes('v3PreviewBar') || html.includes('niets wordt bewaard')) throw new Error('uitvoer bevat demo-code, geen release');
  // (f) schrijven
  const path = `output/lands/${manifest.id}/index.html`;
  write(path, html);
  const bytes = Buffer.from(html);
  return {path, bytes: bytes.length, gzip: gzipSync(bytes, {level: 9}).length, sha256: createHash('sha256').update(bytes).digest('hex')};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifestPath = process.argv[2];
  if (!manifestPath) { console.error('gebruik: node src/build/land.mjs <manifest>'); process.exit(2); }
  try {
    const r = buildLand(manifestPath);
    console.log(`${r.path}\n  bytes ${r.bytes}\n  gzip-9 ${r.gzip}\n  sha256 ${r.sha256}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
