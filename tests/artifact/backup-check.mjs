// BL-066: valideert een reservekopie (zoals de app die exporteert) met de echte TopoCore.v2.storage.parseBackup uit candidateFiles().
// Gebruik: node tests/artifact/backup-check.mjs <backup.json>   (exit 0/1). Bedoeld voor de iPad 9-test (M1-exitcheck stap 7).
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {candidateFiles} from '../../src/compat/candidate.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
const [file] = process.argv.slice(2);
if (!file) { console.error('gebruik: node tests/artifact/backup-check.mjs <backup.json>'); process.exit(1); }

let data;
try { data = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.log(`ok: false (${e.message})`); process.exit(1); }

// Context zoals in tests/core/storage-parity.test.mjs: de kern uit candidateFiles(), een nep-store, ITEMS uit index.html.
const ITEMS = JSON.parse(read('index.html').match(/const ITEMS=(\[.*?\]);/s)[1]);
const ctx = createContext({localStorage: {getItem: () => null, setItem() {}, removeItem() {}}});
ctx.ITEMS = ITEMS;
for (const f of candidateFiles()) runInContext(read(f), ctx, {filename: f});
runInContext('window={localStorage:localStorage,dispatchEvent(){},CustomEvent:function(){}}', ctx);
runInContext(read('scripts/nino-profile.js'), ctx, {filename: 'scripts/nino-profile.js'});
ctx.data = structuredClone(data);
const result = runInContext(`(()=>{const byId=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
 return TopoCore.v2.storage.parseBackup(data,{byId,chapters:TopoCore.v2.chapters(),today:'2026-01-01',validProfile:window.TopoProfile.validate});})()`, ctx);

const progress = data?.progress, route = progress?.route, profile = data?.profile;
console.log(`app: ${data?.app}`);
console.log(`version: ${data?.version}`);
console.log(`progress.schema: ${progress?.schema}`);
console.log(`route.schema: ${route?.schema}`);
console.log(`profile.schema: ${profile === null || profile === undefined ? 'geen profiel' : profile.schema}`);
if (data?.v3Toetsen !== undefined) console.log(`v3Toetsen: ${Array.isArray(data.v3Toetsen?.results) ? data.v3Toetsen.results.length : 'ongeldige vorm'} toetsuitslagen`);
if (result.ok === true) { console.log('ok'); process.exit(0); }
// parseBackup geeft alleen {ok:false}; de reden hieronder is een hulpmiddel voor de lezer, het oordeel blijft van parseBackup.
const reasons = [];
if (data?.app !== 'topo-italie') reasons.push(`app is ${JSON.stringify(data?.app)}, verwacht "topo-italie"`);
if (data?.version !== 1) reasons.push(`version is ${JSON.stringify(data?.version)}, verwacht 1`);
if (progress?.schema !== 3) reasons.push(`progress.schema is ${JSON.stringify(progress?.schema)}, verwacht 3`);
for (const k of ['good', 'pizzas', 'slices', 'trips']) if (!Number.isSafeInteger(progress?.[k]) || progress[k] < 0) reasons.push(`progress.${k} is geen geheel getal >= 0`);
if (progress?.slices > 7) reasons.push(`progress.slices is ${progress.slices}, maximaal 7`);
if (Number.isSafeInteger(progress?.pizzas) && progress.trips !== Math.floor(progress.pizzas / 3)) reasons.push('progress.trips is niet floor(pizzas/3)');
if (!Array.isArray(progress?.mistakes)) reasons.push('progress.mistakes is geen lijst');
console.log(`ok: false (parseBackup weigert de reservekopie${reasons.length ? ': ' + reasons.join('; ') : ': route of profiel is ongeldig'})`);
process.exit(1);
