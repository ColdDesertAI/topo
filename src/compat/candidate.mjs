// BL-061a/b: de enige geordende lijst van de kandidaatkern; landmodules komen uit het manifest. Verdwijnt/verhuist in stap 5.
import {readFileSync} from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
export const MANIFEST = 'src/lands/it/manifest.json';

export const CANDIDATE_FILES = [
  'src/rewards/rewards.js',
  'src/learning/learning.js',
  'src/learning/route.js',
  'src/learning/grading.js',
  ...JSON.parse(read(MANIFEST)).modules,
  'src/compat/v2-globals.js'
];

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
