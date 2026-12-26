// BL-061b: landloze validator voor een landpakket-manifest (build-tijd). Gebruik: node src/build/manifest.mjs <manifest>
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createContext, runInContext} from 'node:vm';
import {fileURLToPath} from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const defaultRead = path => readFileSync(new URL(path, ROOT));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const isStr = v => typeof v === 'string' && v.length > 0;
const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = v => Number.isInteger(v) && v >= 0;

export const readArtRev = (rev, path) => {
  if (!/^[a-fA-F0-9]{40}$/.test(rev)) throw Error('rev moet 40 hex zijn');
  return execFileSync('git', ['cat-file', 'blob', `${rev}:${path}`], {cwd: ROOT, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']});
};

export function validateArt(art, {read = defaultRead, readRev = readArtRev} = {}) {
  const errors = [], err = message => errors.push({rule: 'R13', message});
  if (!isPlainObject(art)) return [{rule: 'R13', message: 'art moet een object zijn'}];
  if ('note' in art && typeof art.note !== 'string') err('art.note moet een string zijn');
  if (Object.keys(art).some(k => !['slots', 'note'].includes(k))) err('onbekend veld in art');
  if (!isPlainObject(art.slots) || !Object.keys(art.slots).length) return [...errors, {rule: 'R13', message: 'art.slots moet een niet-leeg object zijn'}];
  for (const [key, e] of Object.entries(art.slots)) {
    if (!/^(scenes|art)(\.[A-Za-z0-9_]+){2,3}$/.test(key) || key.split('.').some(k => ['__proto__', 'constructor', 'prototype'].includes(k))) { err(`ongeldige slotsleutel: ${key}`); continue; }
    if (!isPlainObject(e) || Object.keys(e).some(k => !['path', 'sha256', 'rev', 'fallback'].includes(k))) { err(`${key}: ongeldige slotwaarde/extra veld`); continue; }
    if ('rev' in e && !/^[a-fA-F0-9]{40}$/.test(e.rev)) { err(`${key}: rev moet 40 hex zijn`); continue; }
    if ('fallback' in e && typeof e.fallback !== 'boolean') { err(`${key}: fallback moet boolean zijn`); continue; }
    const p = e.path;
    if (!isStr(p) || p.includes('\\') || p.includes('..') || !/^(assets\/|src\/lands\/)/.test(p) || (e.rev && !p.startsWith('assets/')) || !/\.(webp|png|jpe?g)$/.test(p) || /[\x00-\x1f?#%:]/.test(p)) { err(`${key}: ongeldig beeldpad: ${p}`); continue; }
    if (typeof e.sha256 !== 'string' || !/^[a-fA-F0-9]{64}$/.test(e.sha256)) { err(`${key}: sha256 moet 64 hex zijn`); continue; }
    try { if (sha(e.rev ? readRev(e.rev, p) : read(p)) !== e.sha256.toLowerCase()) err(`${key}: sha256 klopt niet voor ${p}`); }
    catch { err(`${key}: bestand niet leesbaar: ${p}`); }
  }
  return errors;
}

// R14: zie validateLand.
function validateBase(m, pack, itemIds, chapters, {read, manifestPath}) {
  const errors = [], err = message => errors.push({rule: 'R14', message});
  const base = m.build.base;
  if (!isStr(base) || base.startsWith('/') || base.split('/').includes('..') || !/^src\/lands\/[a-z0-9-]+\/manifest\.json$/.test(base)) return [{rule: 'R14', message: 'build.base moet het pad van een landmanifest zijn (src/lands/<id>/manifest.json)'}];
  if (base === manifestPath) return [{rule: 'R14', message: 'build.base mag niet het manifest zelf zijn'}];
  let bm;
  try { bm = JSON.parse(String(read(base))); } catch { return [{rule: 'R14', message: `build.base bestaat niet of is geen JSON: ${base}`}]; }
  if (bm && bm.build && Object.hasOwn(bm.build, 'base')) err('build.base mag niet naar een manifest wijzen dat zelf een build.base heeft');
  // BL-083: build.beelden is de lijst van goedgekeurde beeldslots of groepen ("art.bg."); verplicht bij build.base, mag leeg zijn.
  const lijst = m.build.beelden;
  if (!Array.isArray(lijst)) err('build.beelden moet een lijst zijn (mag leeg zijn)');
  else {
    const gezien = new Set();
    for (const e of lijst) {
      if (!isStr(e) || !/^(scenes|art)(\.[A-Za-z0-9_]+){1,3}\.?$/.test(e) || e.split('.').some(k => ['__proto__', 'constructor', 'prototype'].includes(k))) err(`build.beelden: ongeldige regel ${JSON.stringify(e)}`);
      else if (gezien.has(e)) err(`build.beelden: dubbele regel ${e}`);
      else gezien.add(e);
    }
  }
  const globals = x => (Array.isArray(x && x.data) ? x.data.map(d => d.global) : []).sort().join(',');
  if (globals(bm) !== globals(m)) err(`build.base heeft andere data-globals (${globals(bm)}) dan dit manifest (${globals(m)})`);
  const tekst = pack.TEKST;
  const dir = (m.modules.find(p => p.endsWith('/tekst.js')) || '').replace(/tekst\.js$/, '');
  if (!dir) { err('modules bevat geen tekst.js'); return errors; }
  if (!isPlainObject(tekst)) { err('TEKST ontbreekt'); return errors; }
  let boek;
  try { boek = JSON.parse(String(read(dir + 'boek.json'))); } catch { err(`${dir}boek.json is niet leesbaar`); return errors; }
  for (const k of Object.keys(boek)) if (!Object.hasOwn(tekst, k)) err(`TEKST mist het veld ${k} van boek.json`);
  const kd = tekst.kaartdata;
  if (!isPlainObject(kd)) { err('TEKST.kaartdata ontbreekt'); return errors; }
  const items = new Set(itemIds), chapterIds = new Set((Array.isArray(chapters) ? chapters : []).map(h => h.id));
  for (const k of ['punten', 'landlaag', 'eilanden']) {
    if (!Array.isArray(kd[k])) { err(`TEKST.kaartdata.${k} moet een lijst zijn`); continue; }
    for (const id of kd[k]) if (!items.has(id)) err(`TEKST.kaartdata.${k}: onbekend item ${id}`);
  }
  if (!Array.isArray(kd.omgeving)) err('TEKST.kaartdata.omgeving moet een lijst zijn');
  else for (const id of kd.omgeving) if (!chapterIds.has(id)) err(`TEKST.kaartdata.omgeving: onbekend hoofdstuk ${id}`);
  if (!isPlainObject(kd.iconen)) err('TEKST.kaartdata.iconen ontbreekt');
  else for (const id of chapterIds) if (!isStr(kd.iconen[id])) err(`TEKST.kaartdata.iconen: hoofdstuk ${id} heeft geen icoon`);
  if (isPlainObject(kd.iconen)) for (const id of Object.keys(kd.iconen)) if (!chapterIds.has(id)) err(`TEKST.kaartdata.iconen: onbekend hoofdstuk ${id}`);
  if (isPlainObject(tekst.ontdekken)) for (const id of Object.keys(tekst.ontdekken)) if (!chapterIds.has(id)) err(`TEKST.ontdekken: onbekend hoofdstuk ${id}`);
  return errors;
}

export function validateLand(manifestPath, {read = defaultRead, readRev = readArtRev} = {}) {
  const errors = [];
  const err = (rule, message) => errors.push({rule, message});
  let m;
  try { m = JSON.parse(String(read(manifestPath))); } catch (e) { return [{rule: 'R1', message: `manifest niet leesbaar: ${e.message}`}]; }

  // R1
  const pr = m && m.projection, ct = m && m.counts;
  if (!m || typeof m !== 'object') return [{rule: 'R1', message: 'manifest is geen object'}];
  if (m.schema !== 1) err('R1', 'schema moet 1 zijn');
  if (!isStr(m.id)) err('R1', 'id ontbreekt');
  if (!(ct && isInt(ct.items) && isInt(ct.chapters))) err('R1', 'counts.items en counts.chapters moeten gehele getallen zijn');
  if (!(pr && pr.width > 0 && pr.height > 0)) err('R1', 'projection.width en projection.height moeten positief zijn');
  if (!Array.isArray(m.data) || !m.data.length || !m.data.every(d => d && isStr(d.global) && isStr(d.path) && isStr(d.sha256))) err('R1', 'data moet een lijst {global, path, sha256} zijn');
  if (!Array.isArray(m.modules) || !m.modules.length || !m.modules.every(isStr)) err('R1', 'modules moet een lijst paden zijn');
  if (errors.length) return errors;

  // R11 (BL-064): de bestaande shell die dit land gebruikt totdat de UI-herbedrading hem vervangt
  const shell = m.build && m.build.shell;
  const under = (p, dir) => isStr(p) && !p.startsWith('/') && !p.split('/').includes('..') && p.startsWith(dir) && p.length > dir.length;
  if (!isPlainObject(shell)) err('R11', 'build.shell ontbreekt');
  else {
    if (!under(shell.script, 'scripts/')) err('R11', 'build.shell.script moet een relatief pad onder scripts/ zijn zonder ..');
    else { try { read(shell.script); } catch { err('R11', `build.shell.script bestaat niet: ${shell.script}`); } }
    if (!isPlainObject(shell.env) || !Object.values(shell.env).every(v => typeof v === 'string')) err('R11', 'build.shell.env moet een object van strings zijn');
    if (!under(shell.output, 'output/')) err('R11', 'build.shell.output moet een relatief pad onder output/ zijn zonder ..');
  }
  if (errors.length) return errors;

  // R2, R3
  const sources = new Map();
  for (const path of [...m.data.map(d => d.path), ...m.modules]) {
    try { sources.set(path, read(path)); } catch { err('R2', `bestand ontbreekt: ${path}`); }
  }
  for (const d of m.data) {
    if (sources.has(d.path) && sha(sources.get(d.path)) !== d.sha256) err('R3', `sha256 klopt niet voor ${d.path}`);
  }
  if (errors.some(e => e.rule === 'R2')) return errors;

  // Laden: eerst data, dan modules, in één verse context.
  const ctx = createContext({});
  try {
    for (const d of m.data) runInContext(String(sources.get(d.path)), ctx, {filename: d.path});
    for (const p of m.modules) runInContext(String(sources.get(p)), ctx, {filename: p});
  } catch (e) { err('R2', `laden mislukt: ${e.message}`); return errors; }
  const ev = code => { try { return runInContext(code, ctx); } catch { return undefined; } };
  const pack = ev(`TopoCore.lands[${JSON.stringify(m.id)}]`);
  if (!pack) { err('R2', `TopoCore.lands.${m.id} niet geregistreerd door de modules`); return errors; }
  const globalName = n => m.data.find(d => d.global === n) && ev(n);

  // R4
  const items = globalName('ITEMS');
  const ids = new Set();
  if (!Array.isArray(items)) err('R4', 'ITEMS ontbreekt of is geen lijst');
  else {
    for (const i of items) { if (ids.has(i.id)) err('R4', `dubbel item-ID ${i.id}`); ids.add(i.id); }
    if (items.length !== ct.items) err('R4', `aantal items ${items.length} is niet ${ct.items}`);
  }

  // R5
  const chapters = pack.CHAPTERS;
  if (!Array.isArray(chapters)) err('R5', 'CHAPTERS ontbreekt of is geen lijst');
  else {
    if (chapters.length !== ct.chapters) err('R5', `aantal hoofdstukken ${chapters.length} is niet ${ct.chapters}`);
    const seen = new Set();
    for (const h of chapters) {
      if (seen.has(h.id)) err('R5', `dubbel hoofdstuk-ID ${h.id}`);
      seen.add(h.id);
      if (!isStr(h.title)) err('R5', `hoofdstuk ${h.id} heeft geen titel`);
      if (!Array.isArray(h.itemIds) || !h.itemIds.length) err('R5', `hoofdstuk ${h.id} heeft geen itemIds`);
    }
    // R7
    const count = new Map();
    for (const h of chapters) for (const id of Array.isArray(h.itemIds) ? h.itemIds : []) count.set(id, (count.get(id) || 0) + 1);
    for (const id of ids) if ((count.get(id) || 0) !== 1) err('R7', `item ${id} zit in ${count.get(id) || 0} hoofdstukken`);
    // R8
    for (const k of Object.keys(pack.GROUPS || {})) if (!seen.has(k)) err('R8', `GROUPS-sleutel ${k} is geen hoofdstuk-ID`);
  }

  // R6
  const known = id => ids.has(id);
  for (const h of Array.isArray(chapters) ? chapters : []) for (const id of Array.isArray(h.itemIds) ? h.itemIds : []) if (!known(id)) err('R6', `hoofdstuk ${h.id}: onbekend item ${id}`);
  for (const [k, list] of Object.entries(pack.GROUPS || {})) for (const id of Array.isArray(list) ? list : []) if (!known(id)) err('R6', `GROUPS ${k}: onbekend item ${id}`);
  for (const id of Object.keys(pack.NAME_ANCHORS || {})) if (!known(id)) err('R6', `NAME_ANCHORS: onbekend item ${id}`);

  // R9
  for (const [id, a] of Object.entries(pack.NAME_ANCHORS || {})) {
    const ok = Array.isArray(a) && a.length === 2 && a.every(Number.isFinite) && a[0] >= 0 && a[0] <= pr.width && a[1] >= 0 && a[1] <= pr.height;
    if (!ok) err('R9', `anker ${id} is geen [x, y] binnen de projectie`);
  }

  // R10
  const stops = pack.STOPS;
  if (!Array.isArray(stops) || stops.length < 2 || !stops.every(isStr)) err('R10', 'STOPS moet een lijst van ≥ 2 niet-lege strings zijn');

  // R12 (BL-063a): opslagsleutels van het land
  const st = pack.STORAGE;
  if (!isPlainObject(st)) err('R12', 'STORAGE ontbreekt');
  else {
    const keys = [st.progress, st.legacy, st.exams];
    if (!keys.every(isStr)) err('R12', 'STORAGE.progress, legacy en exams moeten niet-lege strings zijn');
    else if (new Set(keys).size !== 3) err('R12', 'STORAGE.progress, legacy en exams moeten onderling verschillen');
    if (!(isPlainObject(st.backup) && isStr(st.backup.app) && Number.isInteger(st.backup.version) && st.backup.version > 0)) err('R12', 'STORAGE.backup moet {app: niet-lege string, version: positief geheel getal} zijn');
  }
  // R13 (BL-069): optioneel artwork; R1–R12 blijven ongewijzigd.
  if (Object.hasOwn(m, 'art')) errors.push(...validateArt(m.art, {read, readRev}));
  // R14 (BL-080): is build.base aanwezig, dan bestaat dat manifest, heeft het dezelfde drie data-globals, en heeft TEKST alle velden van boek.json
  // (BL-079) met alleen bestaande item- en hoofdstuk-id's.
  if (Object.hasOwn(m.build, 'base')) errors.push(...validateBase(m, pack, ids, chapters, {read, manifestPath}));
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) { console.error('gebruik: node src/build/manifest.mjs <manifest>'); process.exit(2); }
  const errors = validateLand(path, {read: p => readFileSync(new URL(p, ROOT))});
  if (errors.length) { for (const e of errors) console.error(`${e.rule}: ${e.message}`); process.exit(1); }
  const m = JSON.parse(readFileSync(new URL(path, ROOT), 'utf8'));
  console.log(`${m.id}: ${m.counts.items} items, ${m.counts.chapters} hoofdstukken, ${m.data.length} data-hashes OK`);
}
