// BL-072: één stap van de overstaptest. Eigen proces (TOPO_ENGINE=reference of candidate wordt bij het laden van support.mjs vastgelegd).
// Gebruik: TOPO_ENGINE=<reference|candidate> node tests/artifact/overstap-step.mjs '<json>', met json = {storage:{sleutel:string}, actions:['exam'|'practice'|'wis']}.
// Uitvoer (1 regel JSON): {engine, before, after, storage, errors}; before en after = {progress: progressSnapshot(), exams: TOPO_V3.toets.load()}.
// BL-074: ook acties 'export' en 'import'. Invoer: copy (object) | copyText (ruwe tekst, rechtstreeks aan #backupFile.onchange) | copyFile (pad, voor kopieën > 100 KB),
// confirm (false = "nee" bij de bevestiging). Uitvoer: ook profile (TopoProfile.current()), status (#backupStatus) en exported (tekst van de laatste download), en in before/after ook profile.
import {readFileSync} from 'node:fs';
import {boot, startExam, finishExam, answer} from '../characterization/support.mjs';

const input = JSON.parse(process.argv[2] || '{}');
const engine = process.env.TOPO_ENGINE || 'reference';
const a = await boot(null, {storage: input.storage || {}});
const view = () => ({progress: a.json('progressSnapshot()'), exams: a.json('TOPO_V3.toets.load()'), profile: a.json('TopoProfile.current()')});
let exported = null;
const before = view();
const doing = {
    // Een toets met alle antwoorden goed (zoals fixture F1): schrijft voortgang en een toetsuitslag.
    async exam() { await startExam(a, {form: 'write'}); await finishExam(a); },
    // Vrij oefenen met een fout en een goed antwoord (zoals fixture F2): schrijft voortgang, geen toetsuitslag.
    async practice() {
        a.w.TOPO_V3.go('oefenen');
        a.q('.v3View-oefenen [data-form="write"]').click();
        a.q('.v3View-oefenen .v3Start').click(); await a.flush();
        answer(a, {ok: false}); a.q('#next').click();
        answer(a); a.q('#next').click(); await a.flush();
    },
    // "Wis voortgang" (#resetAll, bevestiging akkoord): wist voortgang en toetsuitslagen.
    async wis() { a.q('#resetAll').click(); await a.flush(); },
    // "Bewaar reservekopie" (#exportProgress): de tekst van de download.
    async export() { a.q('#exportProgress').click(); await a.flush(); exported = a.downloads.at(-1); },
    // "Zet reservekopie terug": #backupFile.onchange rechtstreeks met een nepbestand (ook voor tekst die geen JSON is).
    async import() {
        const text = input.copyFile ? readFileSync(input.copyFile, 'utf8') : input.copyText !== undefined ? input.copyText : JSON.stringify(input.copy);
        a.w.confirm = () => input.confirm !== false;
        await a.d.getElementById('backupFile').onchange({target: {files: [{size: Buffer.byteLength(text), text: async () => text}], value: 'backup.json'}});
        await a.flush();
    }
};
for (const action of input.actions || []) {
    if (!doing[action]) throw new Error('onbekende actie ' + action);
    await doing[action]();
}
const after = view();
const out = {engine, before, after, storage: a.storage(), errors: [...a.errors], profile: after.profile, status: a.q('#backupStatus')?.textContent ?? null, exported};
a.close();
process.stdout.write(JSON.stringify(out) + '\n', () => process.exit(0));
