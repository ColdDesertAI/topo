// BL-069: artwork is build-time data; no runtime/UI or country identifiers.
import {readFileSync, readdirSync, realpathSync, writeFileSync, mkdirSync} from 'node:fs';
import {extname, resolve, relative, sep, dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validateArt, readArtRev} from './manifest.mjs';
const ROOT = new URL('../../', import.meta.url);
const defaultRead = p => readFileSync(new URL(p, ROOT));
export const sha = b => createHash('sha256').update(b).digest('hex');
const image = v => typeof v === 'string' && v.startsWith('data:image/');
// BL-083 A: de 31 uploadnamen van het reisboek (stempels, hoofdstukplaten, postkaarten, omslag, medaille, aankomst, panorama). Ze horen niet
// bij de 67 slots van de shell: `art:sync` neemt ze aan, `art:status` telt ze op een eigen regel, het Franse manifest keurt ze goed via build.beelden.
export const BOEK_SLOTS = Object.freeze([
  ...Array.from({length: 11}, (_, n) => `art.boek.stamp${n}`), ...Array.from({length: 11}, (_, n) => `art.boek.chapter${n}`),
  ...[1, 2, 3, 4].map(n => `art.boek.post${n}`), 'art.boek.omslag', 'art.boek.medaille', 'art.boek.aankomst', 'art.boek.aankomstscene', 'art.boek.panorama'
]);
const MARKS = ['\nwindow.TOPO_V3_SCENES=', ';window.TOPO_V3_RELIEF=', ';window.TOPO_V3_ART='];
function parse(html) {
  const at = MARKS.map(m => {
    const n = html.indexOf(m);
    if (n < 0 || html.indexOf(m, n + m.length) >= 0) throw Error(`V3-kopmarkering moet precies 1× voorkomen: ${m.trim()}`);
    return n;
  });
  const end = html.indexOf(';\n</script>', at[2]);
  if (!(at[0] < at[1] && at[1] < at[2] && end > at[2])) throw Error('V3-kop mist ;\\n</script> of verkeerde volgorde');
  const s = html.substring(at[0] + MARKS[0].length, at[1]), a = html.substring(at[2] + MARKS[2].length, end);
  const scenes = JSON.parse(s), art = JSON.parse(a);
  if (JSON.stringify(scenes) !== s || JSON.stringify(art) !== a) throw Error('V3-kop JSON roundtrip verschilt');
  return {scenes, art, at, end};
}
function slots(p) {
  const land = [], kern = [], unknown = [];
  function walk(v, path, parent, field, exportLeaf = false) {
    if (image(v)) {
      const key = path.join('.');
      const core = path[0] === 'art' && (['portrait', 'poses', 'vespa', 'vespaRijdend'].includes(path[1]) || key === 'art.icons.vespa');
      const isLand = path[0] === 'scenes' && path.length === 3 || path[0] === 'art' && (
        ['bg', 'bgThumbs', 'icons'].includes(path[1]) && path.length === 3 && key !== 'art.icons.vespa' ||
        exportLeaf);
      if (core) kern.push({key});
      else if (isLand) land.push({key, value: v, parent, field});
      else unknown.push(key);
    } else if (v && typeof v === 'object') {
      for (const [k, child] of Object.entries(v)) {
        // Flatten items[].exports[size].src to the public slot key; retain only src as the writable leaf.
        if (path[0] === 'art' && path.length === 2 && ['landmarks', 'lifestyle'].includes(path[1]) && k === 'items') {
          for (const item of child) {
            for (const [size, e] of Object.entries(item.exports || {})) {
              walk(e.src, [...path, item.id, size], e, 'src', true);
              for (const [name, value] of Object.entries(e)) if (name !== 'src') walk(value, [...path, item.id, size, name], e, name);
            }
            for (const [name, value] of Object.entries(item)) if (name !== 'exports') walk(value, [...path, 'items', item.id, name], item, name);
          }
        } else walk(child, [...path, k], v, k);
      }
    }
  }
  walk(p.scenes, ['scenes']); walk(p.art, ['art']);
  if (new Set(land.map(s => s.key)).size !== land.length) throw Error('dubbele landslots in shell');
  return {land, kern, unknown};
}
export function landSlots(html) {
  const r = slots(parse(html));
  return {...r, land: r.land.map(({key, value}) => ({key, value}))};
}
export function imageURI(e, {read = defaultRead, readRev = readArtRev, diet = null, nodiet = process.env.TOPO_V3_NODIET} = {}) {
  const b = Buffer.from(e.rev ? readRev(e.rev, e.path) : read(e.path));
  if (sha(b) !== e.sha256.toLowerCase()) throw Error(`sha256 klopt niet voor ${e.path}`);
  const mime = {webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg'}[e.path.split('.').pop()];
  let uri = `data:${mime};base64,${b.toString('base64')}`;
  const d = !nodiet && diet?.images[sha(b)];
  if (d?.action === 'placeholder') uri = diet.placeholder;
  if (d?.action === 'scale') {
    const b = Buffer.from(read(d.path));
    if (sha(b) !== d.sha256) throw Error(`Diet export differs from manifest: ${d.path}`);
    uri = `data:${d.mime};base64,${b.toString('base64')}`;
  }
  return uri;
}
export function applyArt(html, art, {read = defaultRead, readRev = readArtRev, diet, nodiet} = {}) {
  const p = parse(html), r = slots(p);
  if (r.unknown.length) throw Error('onbekend beeld in de shell: ' + r.unknown.join(', '));
  const errors = validateArt(art, {read, readRev});
  if (errors.length) throw Error(errors.map(e => `${e.rule}: ${e.message}`).join('\n'));
  const keys = new Set(r.land.map(s => s.key));
  const missing = [...keys].filter(k => !Object.hasOwn(art.slots, k)), extra = Object.keys(art.slots).filter(k => !keys.has(k));
  if (missing.length || extra.length) throw Error(`ontbrekende slots: ${missing.join(', ')}; onbekende slots: ${extra.join(', ')}`);
  if (diet === undefined) { try { diet = JSON.parse(String(read('assets/v3/dieet/manifest.json'))); } catch { diet = null; } }
  let changed = 0, fallback = 0;
  for (const s of r.land) {
    const e = art.slots[s.key], value = imageURI(e, {read, readRev, diet, nodiet});
    if (value !== s.value) changed++;
    if (e.fallback) fallback++;
    s.parent[s.field] = value;
  }
  const result = html.substring(0, p.at[0] + MARKS[0].length) + JSON.stringify(p.scenes) +
    html.substring(p.at[1], p.at[2] + MARKS[2].length) + JSON.stringify(p.art) + html.substring(p.end);
  return {html: result, slots: keys.size, changed, fallback};
}
// Header validation, not an image transcoder. Reject malformed/truncated headers and MIME mismatches.
export function imageInfo(bytes, extension) {
  const b = Buffer.from(bytes); let width, height, mime;
  if (b.length >= 33 && b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && b.toString('ascii', 12, 16) === 'IHDR') {
    width = b.readUInt32BE(16); height = b.readUInt32BE(20); mime = 'image/png';
    if (!b.includes(Buffer.from('IEND'))) throw Error('PNG header mist IEND');
  } else if (b.length >= 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' && b.readUInt32LE(4) + 8 === b.length) {
    const kind = b.toString('ascii', 12, 16); mime = 'image/webp';
    if (kind === 'VP8X') { width = b.readUIntLE(24, 3) + 1; height = b.readUIntLE(27, 3) + 1; }
    else if (kind === 'VP8 ' && b.subarray(23, 26).equals(Buffer.from([0x9d, 1, 0x2a]))) { width = b.readUInt16LE(26) & 0x3fff; height = b.readUInt16LE(28) & 0x3fff; }
    else if (kind === 'VP8L' && b[20] === 0x2f) { const n = b.readUInt32LE(21); width = (n & 0x3fff) + 1; height = ((n >>> 14) & 0x3fff) + 1; }
  } else if (b.length >= 4 && b[0] === 255 && b[1] === 216 && b[b.length - 2] === 255 && b[b.length - 1] === 217) {
    mime = 'image/jpeg'; let p = 2;
    while (p + 4 < b.length) {
      if (b[p++] !== 255) break;
      while (b[p] === 255) p++;
      const marker = b[p++], len = b.readUInt16BE(p);
      if (len < 2 || p + len > b.length) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && len >= 8) { height = b.readUInt16BE(p + 3); width = b.readUInt16BE(p + 5); break; }
      p += len;
    }
  }
  const expected = {'.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'}[extension];
  if (!width || !height || !mime || (extension && mime !== expected)) throw Error('beeldheader/mime ongeldig: ' + extension);
  return {width, height, mime};
}
export const slotName = key => key.replace(/^scenes\./, 'scene-').replace(/^art\./, '').replaceAll('.', '-');
const validId = id => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
const safePath = p => typeof p === 'string' && !p.includes('..') && !/[\\\x00-\x1f%?#:]/.test(p) && !p.startsWith('/');
function distance(a, b) {
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}
export function syncArt(keys, {id, files, read, map = {}, rev = null}) {
  if (!validId(id)) throw Error('ongeldig artwork-id');
  if (!map || Array.isArray(map) || typeof map !== 'object') throw Error('slots.map.json moet een object zijn');
  const names = Object.fromEntries(keys.map(k => [slotName(k), k])), candidates = {}, slots = {}, errors = {}, warnings = [];
  const prefix = `assets/art/${id}/`;
  const add = (name, p) => {
    if (!Object.hasOwn(names, name)) { const near = Object.keys(names).sort((a, b) => distance(name, a) - distance(name, b) || a.localeCompare(b))[0]; warnings.push(`onbekende bestandsnaam ${name}; bedoel je ${near}?`); return; }
    (candidates[names[name]] ||= []).push(p);
  };
  for (const p of [...files].sort()) if (p.startsWith('slots/')) add(p.substring(6).replace(/\.[^.]+$/, ''), prefix + p);
  for (const [name, p] of Object.entries(map).sort(([a], [b]) => a.localeCompare(b))) add(name, p);
  for (const key of [...keys].sort()) {
    const list = candidates[key]; if (!list) continue;
    if (new Set(list).size !== 1) { errors[key] = 'dubbele bestanden voor slot'; continue; }
    const p = list[0];
    if (!safePath(p) || !p.startsWith(prefix)) { errors[key] = 'pad moet onder ' + prefix + ' liggen'; continue; }
    try {
      const bytes = Buffer.from(read(p.substring(prefix.length)));
      if (bytes.length > 2 * 1024 * 1024) throw Error('beeld groter dan 2 MB');
      imageInfo(bytes, extname(p)); slots[key] = {path: p, sha256: sha(bytes)};
    } catch (e) { errors[key] = e.message; }
  }
  return {schema: 1, rev, slots, errors, warnings: [...new Set(warnings)].sort()};
}
// --dir records a local source locator, never embeds or copies uploaded binaries into the worktree.
// Revision-backed packages need no locator; only their exact Git blobs are read.
export function packageReader(pack, id, read = defaultRead, readRev = readArtRev) {
  if (!validId(id) || pack.schema !== 1 || !pack.slots || Array.isArray(pack.slots) || typeof pack.slots !== 'object') throw Error('ongeldig artworkpakket');
  if (pack.rev !== null && !/^[a-f0-9]{40}$/.test(pack.rev)) throw Error('ongeldige pakketrev');
  const prefix = `assets/art/${id}/`;
  const local = p => {
    if (!safePath(p) || !p.startsWith(prefix)) throw Error('ongeldig uploadpad');
    if (!pack.dir) return read(p);
    const base = realpathSync(resolve(fileURLToPath(ROOT), pack.dir)), file = realpathSync(resolve(base, p.substring(prefix.length)));
    if (!file.startsWith(base + sep)) throw Error('uploadpad buiten bronmap');
    return readFileSync(file);
  };
  return {read: p => p.startsWith(prefix) ? local(p) : read(p), readRev};
}
export function previewArt(base, pack, id, {read = defaultRead, readRev = readArtRev} = {}) {
  const io = packageReader(pack, id, read, readRev), slots = {}, errors = Object.fromEntries(Object.entries(pack.errors || {}).filter(([k]) => !BOEK_SLOTS.includes(k)));
  // BL-083: de reisboekslots (BOEK_SLOTS) horen bij het pakket maar niet bij de 67 shellslots: ze tellen hier niet mee.
  for (const key of Object.keys(pack.slots)) if (!Object.hasOwn(base.slots, key) && !BOEK_SLOTS.includes(key)) throw Error('onbekende uploadslot: ' + key);
  for (const [key, fallback] of Object.entries(base.slots)) {
    const e = pack.slots[key];
    if (e) {
      const candidate = {...e, ...(pack.rev ? {rev: pack.rev} : {})};
      const failures = validateArt({slots: {[key]: candidate}}, io);
      if (failures.length) errors[key] = failures.map(e => e.message).join('; ');
      else {
        try { const bytes = candidate.rev ? readRev(candidate.rev, candidate.path) : io.read(candidate.path); imageInfo(bytes, extname(candidate.path)); slots[key] = candidate; continue; }
        catch (e) { errors[key] = e.message; }
      }
    }
    slots[key] = {...fallback, fallback: true};
  }
  return {art: {note: `Voorbeeldbuild ${id}: oorspronkelijke kaart en vragen; ontbrekend artwork gebruikt de standaardbeelden.`, slots}, errors, ...io};
}
// BL-083 A: de namen die `art:sync` aanneemt (67 shellslots + 31 reisboekslots) en de telling van de reisboekslots (eigen regel in `art:status`).
export const syncKeys = keys => [...keys, ...BOEK_SLOTS];
export function boekStatus(pack, id, {read = defaultRead, readRev = readArtRev} = {}) {
  const io = packageReader(pack, id, read, readRev), errors = {};
  let filled = 0;
  for (const key of BOEK_SLOTS) {
    const e = pack.slots[key]; if (!e) continue;
    const candidate = {...e, ...(pack.rev ? {rev: pack.rev} : {})}, failures = validateArt({slots: {[key]: candidate}}, io);
    if (failures.length) { errors[key] = failures.map(f => f.message).join('; '); continue; }
    try { imageInfo(candidate.rev ? readRev(candidate.rev, candidate.path) : io.read(candidate.path), extname(candidate.path)); filled++; } catch (err) { errors[key] = err.message; }
  }
  return {filled, total: BOEK_SLOTS.length, errors};
}
export function catalog(html, base, read = defaultRead) {
  const r = landSlots(html);
  if (r.unknown.length) throw Error('onbekend beeld in de shell');
  const parsed = parse(html);
  const rows = r.land.map(({key}) => {
    const e = base.slots[key]; if (!e) throw Error('catalogus mist bron: ' + key);
    const size = imageInfo(read(e.path), extname(e.path));
    const group = key.startsWith('scenes.') ? 'scenes' : key.split('.')[1];
    const label = parsed.art[group]?.items?.find(i => i.id === key.split('.')[2])?.label;
    const description = String(label || e.path.split('/').pop().replace(/\.[^.]+$/, '')).replace(/[|\r\n]/g, ' ');
    return `| ${slotName(key)} | ${key} | ${group} | ${size.width} × ${size.height} | ${description} | ${e.path} |`;
  });
  return '# Artworkslots\n\nGegenereerde maatlijst van de oorspronkelijke bronbeelden, vóór het assetdieet.\nUpload: `assets/art/<id>/slots/<bestandsnaam>.{webp,png,jpg}` op art/master.\nEen voorbeeldbuild behoudt de oorspronkelijke kaart en vragen; ontbrekende beelden blijven zichtbaar als fallback.\n\n| Bestandsnaam | Slot | Groep | Maat | Toont (bronbenaming) | Voorbeeldbestand |\n|---|---|---|---|---|---|\n' + rows.join('\n') + '\n';
}
function sourceManifest(htmlFile) {
  for (const id of readdirSync(new URL('src/lands/', ROOT)).sort()) {
    try { const m = JSON.parse(String(defaultRead(`src/lands/${id}/manifest.json`))); if (m.art && m.build.shell.output === htmlFile) return m; } catch { /* not every directory is a package */ }
  }
  throw Error('geen bronmanifest voor ' + htmlFile);
}
function uploadCLI(mode, id, args) {
  if (!validId(id)) throw Error('ongeldig artwork-id');
  const options = {};
  for (let n = 0; n < args.length; n++) {
    const a = args[n]; if (a === '--strict') options.strict = true;
    else if (['--rev', '--dir'].includes(a) && args[n + 1]) options[a.substring(2)] = args[++n];
    else throw Error('onbekende optie: ' + a);
  }
  if (options.dir && options.rev) throw Error('kies --dir of --rev');
  const manifests = readdirSync(new URL('src/lands/', ROOT)).sort().flatMap(id => { try { const m = JSON.parse(String(defaultRead(`src/lands/${id}/manifest.json`))); return m.art ? [m] : []; } catch { return []; } });
  if (!manifests.length) throw Error('geen bronpakket met slots');
  const base = manifests[0].art, keys = Object.keys(base.slots), path = `src/lands/${id}/art.json`;
  let pack;
  if (mode === '--sync') {
    let files, read, rev = null, map = {};
    if (options.dir) {
      const dir = realpathSync(resolve(options.dir));
      const walk = (sub = '') => readdirSync(resolve(dir, sub), {withFileTypes: true}).flatMap(e => {
        if (e.isSymbolicLink()) throw Error('symlink niet toegestaan in upload: ' + e.name);
        const p = sub + e.name; return e.isDirectory() ? walk(p + '/') : [p];
      });
      files = walk(); read = p => {
        if (!safePath(p)) throw Error('ongeldig bronpad');
        const f = realpathSync(resolve(dir, p)); if (!f.startsWith(dir + sep)) throw Error('bronpad buiten uploadmap'); return readFileSync(f);
      };
    } else {
      rev = execFileSync('git', ['rev-parse', '--verify', (options.rev || 'origin/art/master') + '^{commit}'], {cwd: ROOT, encoding: 'utf8'}).trim();
      const prefix = `assets/art/${id}/`;
      files = execFileSync('git', ['ls-tree', '-r', '--name-only', rev, '--', prefix], {cwd: ROOT, encoding: 'utf8'}).trim().split('\n').filter(Boolean).map(p => p.substring(prefix.length));
      read = p => readArtRev(rev, prefix + p);
    }
    if (files.includes('slots.map.json')) map = JSON.parse(String(read('slots.map.json')));
    pack = syncArt(syncKeys(keys), {id, files, read, map, rev});
    if (options.dir) pack.dir = relative(fileURLToPath(ROOT), realpathSync(resolve(options.dir)));
    const file = new URL(path, ROOT); mkdirSync(dirname(fileURLToPath(file)), {recursive: true}); writeFileSync(file, JSON.stringify(pack, null, 2) + '\n');
    for (const w of pack.warnings) console.warn(w);
  } else pack = JSON.parse(String(defaultRead(path)));
  const preview = previewArt(base, pack, id), groups = {};
  for (const key of keys) {
    const g = key.startsWith('scenes.') ? 'scenes' : key.split('.')[1], c = groups[g] ||= {filled: 0, missing: 0, error: 0};
    if (preview.errors[key]) c.error++;
    else if (preview.art.slots[key].fallback) c.missing++;
    else c.filled++;
  }
  for (const [g, c] of Object.entries(groups)) console.log(`${g}: ${c.filled} gevuld / ${c.missing} ontbrekend (fallback) / ${c.error} fout`);
  for (const [key, reason] of Object.entries(preview.errors)) console.log(`fout ${key}: ${reason}`);
  const filled = Object.values(preview.art.slots).filter(e => !e.fallback).length;
  console.log(`art: ${filled}/${keys.length} eigen, ${keys.length - filled} fallback (${(100 * filled / keys.length).toFixed(1)}%)`);
  const boek = boekStatus(pack, id);
  for (const [key, reason] of Object.entries(boek.errors)) console.log(`fout ${key}: ${reason}`);
  console.log(`boek: ${boek.filled}/${boek.total} eigen`);
  if (options.strict && (filled !== keys.length || boek.filled !== boek.total)) process.exitCode = 1;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const [mode, file, ...args] = [...process.argv].splice(2);
    if (['--sync', '--status'].includes(mode)) uploadCLI(mode, file, args);
    else if (mode === '--catalog' && file) process.stdout.write(catalog(String(defaultRead(file)), sourceManifest(file).art));
    else {
      if (mode !== '--list' || !file) throw Error('gebruik: art.mjs --list|--catalog <html> of --sync|--status <id>');
      const r = landSlots(String(defaultRead(file))), counts = {};
      for (const s of r.land) { const g = s.key.startsWith('scenes.') ? 'scenes' : s.key.split('.')[1]; counts[g] = (counts[g] || 0) + 1; }
      console.log(JSON.stringify({land: r.land.length, groups: counts, kern: r.kern.length, unknown: r.unknown.length, unknownKeys: r.unknown}));
      if (r.unknown.length) process.exitCode = 1;
    }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
