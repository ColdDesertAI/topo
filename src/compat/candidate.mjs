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
function cut(start, end) {
  const text = read(KERN), a = text.indexOf(start);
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

// Alle patchlijsten in toepassingsvolgorde (latere patches, bijv. BL-063a, komen hier bij).
export const ALL_PATCHES = [...CATALOG_PATCHES];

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
  // BL-061b: catalogus-patches; `from` is uit de V2-bron gesneden.
  ALL_PATCHES.forEach(({from, to}, n) => {
    must(count(out, from) === 1, `catalog patch ${n + 1}: from must occur exactly once before`);
    out = out.replace(from, () => to);
    must(count(out, from) === 0, `catalog patch ${n + 1}: from must be gone after`);
    must(count(out, to) === 1, `catalog patch ${n + 1}: to must occur exactly once after`);
  });
  return out;
}
