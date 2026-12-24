// BL-061a/b: de enige geordende lijst van de kandidaatkern; landmodules komen uit het manifest. Verdwijnt/verhuist in stap 5.
import {readFileSync} from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
export const MANIFEST = 'src/lands/it/manifest.json';

// BL-064: de lijst hangt af van het manifest dat je meegeeft; CANDIDATE_FILES is de standaard (Italië).
export function candidateFiles(manifestPath = MANIFEST, readText = read) {
  return [
    'src/rewards/rewards.js',
    'src/learning/learning.js',
    'src/learning/route.js',
    'src/learning/grading.js',
    'src/storage/storage.js',
    'src/storage/lands.js',
    'src/storage/lands-sync.js',
    ...JSON.parse(readText(manifestPath)).modules,
    'src/compat/v2-globals.js'
  ];
}
export const CANDIDATE_FILES = candidateFiles();

export function candidateEngines(files = CANDIDATE_FILES) {
  return files.map(read).join('\n');
}

// Catalogus-patches voor de kandidaat. `from` wordt uit de V2-bron gesneden (begin- en eindmarkering, inclusief), nooit overgetypt.
const KERN = 'src/v2/scripts/05-app-kern.js';
function cut(start, end, file = KERN) {
  const text = read(file), a = text.indexOf(start);
  if (a < 0 || text.indexOf(start, a + 1) >= 0) throw new Error(`beginmarkering niet uniek: ${start}`);
  const b = text.indexOf(end, a);
  if (b < 0) throw new Error(`eindmarkering ontbreekt: ${end}`);
  return text.slice(a, b + end.length);
}
export const CATALOG_PATCHES = [
  {from: cut('function norm(', ".replace(/\\s+/g,' ')}"), to: 'function norm(s){return TopoCore.v2.norm(s)}'},
  {from: cut('[i.name,...i.aliases]', 'norm(input))'), to: 'TopoCore.v2.matches(i,input)'},
  {from: cut('const GROUPS={', '};'), to: 'const GROUPS=TopoCore.v2.groups();'},
  {from: cut('const NAME_ANCHORS={', '};'), to: 'const NAME_ANCHORS=TopoCore.v2.anchors();'},
  {from: cut('const ROUTE_TITLES=', '}));'), to: 'const ROUTE_TITLES=TopoCore.v2.titles();const ROUTE_CHAPTERS=TopoCore.v2.chapters();'}
];

// BL-063a: opslag-patches S1-S8. `from` is gesneden uit de bron (begin- en eindmarkering, inclusief), nooit overgetypt;
// `to` is een korte aanroep van TopoCore.v2.storage. S1-S6 horen bij de V2-kern, S7 bij het profielscript (beide in de index),
// S8 bij de V3-toetsen (alleen in de V3-HTML en, in kandidaatmodus, als apart ge-evalueerd bestand).
const PROFILE_JS = 'scripts/nino-profile.js', TOETS_JS = 'scripts/v3/toets.js';
export const STORAGE_PATCHES = [
  {file: KERN, from: cut('let previousV3={},previousV2={};', 'catch{}'), to: 'let {v3:previousV3,v2:previousV2}=TopoCore.v2.storage.load({byId,today:localDay()});'},
  {file: KERN, from: cut('function persist(){', "remove('hidden')}}"), to: "function persist(){if(!TopoCore.v2.storage.persist(state))$('#storageNote').classList.remove('hidden')}"},
  {file: KERN, from: cut('function progressSnapshot(){', '}}'), to: 'function progressSnapshot(){return TopoCore.v2.storage.snapshot(state)}'},
  {file: KERN, from: cut('{app:', 'exportProfile()}'), to: 'TopoCore.v2.storage.envelope(new Date().toISOString(),progressSnapshot(),window.TopoProfile.exportProfile())'},
  {file: KERN, from: cut('const raw=data.progress;', 'restoreDaily(raw.daily);'), to: 'const parsed=TopoCore.v2.storage.parseBackup(data,{byId,chapters:ROUTE_CHAPTERS,today:localDay(),validProfile:window.TopoProfile.validate});if(!parsed.ok)throw Error();const restored=parsed.restored;'},
  {file: KERN, from: cut('function restoreDaily(raw){', ':0}}'), to: 'function restoreDaily(raw){return TopoCore.v2.storage.restoreDaily(raw,localDay())}'},
  {file: PROFILE_JS, from: cut('function commitImport(progress,p){', 'announce();\n }', PROFILE_JS), to: "function commitImport(progress,p){\n  if(!validate(p)||typeof progress!=='string')throw Error('Ongeldige reservekopie');\n  TopoCore.v2.storage.commit(progress,p);\n  value=copy(p);announce();\n }"},
  {file: TOETS_JS, from: cut('const validItem=', 'catch{return false;}}', TOETS_JS), to: 'const validResult=r=>TopoCore.v2.storage.exams.valid({schema:1,results:[r]},{byId,chapterIds});\n const valid=d=>TopoCore.v2.storage.exams.valid(d,{byId,chapterIds});\n function load(){return TopoCore.v2.storage.exams.load({byId,chapterIds});}\n function store(results){return TopoCore.v2.storage.exams.save(results);}'}
];
// Herkenning van een tekst die de V3-toetsen bevat (gesneden uit de bron).
const TOETS_MARK = cut('const KEY=', ';', TOETS_JS);

// Alle patchlijsten in toepassingsvolgorde (latere patches komen hier bij).
export const ALL_PATCHES = [...CATALOG_PATCHES, ...STORAGE_PATCHES];

// BL-064: de bevroren referentie-engines (inline script 1 en 2 van de V2-bron en dus van de V3-release-HTML).
export const REFERENCE_ENGINE_FILES = ['scripts/learning-engine.js', 'scripts/route-engine.js'];

const count = (text, part) => text.split(part).length - 1;
const must = (ok, message) => { if (!ok) throw new Error(message); };

// Zuiver: HTML-tekst in, HTML-tekst uit. Vervangt de twee referentie-engines door de kandidaatkern en past ALL_PATCHES toe.
// (Verplaatst uit tests/characterization/support.mjs, `withEngines`; dezelfde vervangingen en tellingen.)
// `readText` (optioneel) laat tests het manifest en de modules injecteren; standaard leest hij van schijf.
export function applyCandidate(source, {manifest = MANIFEST, readText = read} = {}) {
  const references = REFERENCE_ENGINE_FILES.map(readText);
  const candidate = candidateFiles(manifest, readText).map(readText).join('\n');
  let out = source;
  references.forEach((reference, n) => {
    must(count(out, reference) === 1, `reference engine ${n + 1} must occur exactly once before replacement`);
    out = out.replace(reference, () => n === 0 ? candidate : '/* BL-061a: engine 2 is part of the candidate in script 1 */\n');
  });
  for (const [n, reference] of references.entries()) must(count(out, reference) === 0, `reference engine ${n + 1} must be gone in candidate mode`);
  must(count(out, candidate) === 1, 'candidate engines must occur exactly once');
  must(count(out, 'root.TopoLearning =') === 1, 'candidate defines TopoLearning once');
  must(count(out, 'root.TopoRoute =') === 1, 'candidate defines TopoRoute once');
  // BL-061b/BL-063a: alle patches; `from` is uit de bron gesneden. De V3-toetsen (S8) alleen op tekst die ze bevat.
  ALL_PATCHES.forEach((patch, n) => { if (patch.file !== TOETS_JS || out.includes(TOETS_MARK)) out = applyPatch(out, patch, n + 1); });
  return out;
}

function applyPatch(text, {from, to}, n) {
  const label = n <= CATALOG_PATCHES.length ? 'catalog patch' : 'storage patch';
  must(count(text, from) === 1, `${label} ${n}: from must occur exactly once before`);
  const out = text.replace(from, () => to);
  must(count(out, from) === 0, `${label} ${n}: from must be gone after`);
  must(count(out, to) === 1, `${label} ${n}: to must occur exactly once after`);
  return out;
}

// BL-063a: voor de apart ge-evalueerde V3-bestanden in kandidaatmodus (de harnas-eval van V3_FILES).
// Past alleen de patches toe die bij dit bestand horen; elk ander bestand blijft ongewijzigd.
export function applyCandidateFile(path, text) {
  let out = text;
  STORAGE_PATCHES.forEach((patch, n) => { if (patch.file === path) out = applyPatch(out, patch, CATALOG_PATCHES.length + n + 1); });
  return out;
}
