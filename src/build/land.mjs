// BL-064: bouwt per land één offline HTML uit het manifest: de shell van het land (bestaande V3-release-build) met de
// bevroren engines en catalogus vervangen door kern + pakket. Landloos: het pad komt uit manifest.id.
// Gebruik: node src/build/land.mjs <manifest>   (schrijft output/lands/<id>/index.html; niet de levering, zie ARCHITECTUUR §2)
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {validateLand, readArtRev} from './manifest.mjs';
import {applyArt, previewArt} from './art.mjs';
import {applyCandidate} from '../compat/candidate.mjs';

const ROOT = new URL('../../', import.meta.url);
const defaults = {
  run: (script, {cwd, env}) => execFileSync(process.execPath, [script], {cwd, env, stdio: 'inherit'}),
  read: path => readFileSync(new URL(path, ROOT)),
  write: (path, text) => { const file = new URL(path, ROOT); mkdirSync(dirname(fileURLToPath(file)), {recursive: true}); writeFileSync(file, text); }
};

export function buildLand(manifestPath, {run = defaults.run, read = defaults.read, write = defaults.write, readRev = readArtRev, art: override, out} = {}) {
  // Guard output before any execution/write, including traversal and URL interpretations.
  if (out !== undefined || (override !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(override))) throw Error('--art verwacht een land-id; --out/bestandsoverrides zijn vervallen (Aanvulling A)');
  // (a) valideren; bij fouten niets uitvoeren en niets schrijven
  const errors = validateLand(manifestPath, {read, readRev});
  if (errors.length) throw new Error('manifest ongeldig:\n' + errors.map(e => `${e.rule}: ${e.message}`).join('\n'));
  const manifest = JSON.parse(String(read(manifestPath)));
  if (!/^[a-z0-9-]+$/.test(manifest.id)) throw new Error(`manifest.id is geen geldig padsegment: ${manifest.id}`);
  const previewId = override && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(override) ? override : null;
  const target = previewId ? `output/lands/preview-${previewId}/index.html` : `output/lands/${manifest.id}/index.html`;
  let art = manifest.art, artRead = read;
  if (previewId) {
    if (!art) throw Error('voorbeeldbuild vereist een bronmanifest met artwork');
    const pack = JSON.parse(String(read(`src/lands/${previewId}/art.json`)));
    const p = previewArt(art, pack, previewId, {read, readRev});
    const corrupt = Object.keys(pack.slots).filter(k => p.errors[k]);
    if (corrupt.length) throw Error('R13: artwork gewijzigd of ongeldig: ' + corrupt.map(k => `${k}: ${p.errors[k]}`).join('; '));
    art = p.art; artRead = p.read;
  }
  const {script, env, output} = manifest.build.shell;
  // (b) de bestaande shell draaien, zoals scripts/build-site.mjs dat doet
  try { run(script, {cwd: fileURLToPath(ROOT), env: {...process.env, ...env}}); } catch (e) { throw new Error(`shell ${script} mislukt: ${e.message}`); }
  // (c) de shell-uitvoer lezen
  const shell = String(read(output));
  // (d) engines en catalogus vervangen door kern + pakket (gooit bij een telling ≠ 1)
  let html = applyCandidate(shell, {manifest: manifestPath, readText: path => String(read(path))});
  // (d2) artwork changes only the V3 header strings, never data/coordinates.
  let artResult;
  if (art !== undefined) { artResult = applyArt(html, art, {read: artRead, readRev}); html = artResult.html; }
  console.log(artResult ? `art: ${artResult.slots} slots, ${artResult.changed} gewijzigd, ${artResult.fallback} fallback` : 'art: shell-standaard');
  if (previewId) {
    console.log(`art: ${artResult.slots - artResult.fallback}/${artResult.slots} eigen, ${artResult.fallback} fallback`);
    // Visible, honest demo notice; never changes the default delivery.
    html = html.replace('</body>', '<aside style="position:fixed;bottom:0;left:0;right:0;z-index:2147483647;background:#fff;color:#2a2440;padding:6px;text-align:center;font:13px sans-serif">Voorbeeldbuild '+previewId+': oorspronkelijke kaart en vragen; '+artResult.fallback+' ontbrekende beelden blijven de oorspronkelijke beelden (fallback).</aside></body>');
  }
  // (e) dezelfde release-bewaking als de shell
  if (html.includes('TOPO_V3_PREVIEW') || html.includes('v3PreviewBar') || html.includes('niets wordt bewaard')) throw new Error('uitvoer bevat demo-code, geen release');
  // (f) schrijven
  const path = target;
  write(path, html);
  const bytes = Buffer.from(html);
  return {path, bytes: bytes.length, gzip: gzipSync(bytes, {level: 9}).length, sha256: createHash('sha256').update(bytes).digest('hex')};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifestPath = process.argv[2];
  if (!manifestPath) { console.error('gebruik: node src/build/land.mjs <manifest>'); process.exit(2); }
  try {
    const options = {};
    for (let n = 3; n < process.argv.length; n++) {
      const a = process.argv[n];
      if (!['--art', '--out'].includes(a) || !process.argv[n + 1] || process.argv[n + 1].startsWith('--') || options[a.substring(2)]) throw Error('ongeldige optie: ' + a);
      options[a.substring(2)] = process.argv[++n];
    }
    const r = buildLand(manifestPath, options);
    console.log(`${r.path}\n  bytes ${r.bytes}\n  gzip-9 ${r.gzip}\n  sha256 ${r.sha256}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
