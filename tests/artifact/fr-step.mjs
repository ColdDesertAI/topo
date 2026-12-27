// BL-080: één scenario van het Franse land-artefact (output/lands/fr/index.html) in jsdom, in een eigen proces, met vaste seed en klok.
// Gebruik: node tests/artifact/fr-step.mjs <scenario>[:argument]  (env FR_STATE=<bestand>: opslag van de vorige stap in, en weer uit)
// Uitvoer (1 regel JSON): {scenario, ..., errors}. De harnas van tests/characterization/support.mjs (artifactmodus) wordt niet gewijzigd.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
process.env.TOPO_ENGINE = 'artifact';
process.env.TOPO_ARTIFACT ||= 'output/lands/fr/index.html';
process.env.TOPO_ARTIFACT_LOG ||= process.env.FR_LOG || '/dev/null';
const {boot, answer, startExam, finishExam} = await import('../characterization/support.mjs');

const [scenario, arg] = (process.argv[2] || '').split(':');
const STATE = process.env.FR_STATE;
const stateIn = STATE && existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
const fakeTest = {filePath: 'file:///fr-step.test.mjs', name: scenario, fullName: scenario, after() {}};
let a = await boot(fakeTest, {storage: stateIn.storage || {}, ...(scenario === 'kennismaking' ? {} : {})});
const out = {scenario, extra: {}, trace: []};
let confirms = 0;
a.w.confirm = () => { confirms++; return true; };
const settle = async () => { await a.flush(); };
const chapters = () => a.json('ROUTE_CHAPTERS.map(c=>({id:c.id,title:c.title,itemIds:c.itemIds}))');
const cur = () => a.json('state.current&&{id:state.current.id,name:state.current.name}');
const rec = (kind, mode, ok) => out.trace.push({kind, mode, id: cur()?.id, ok});
// Eén vraag in een routeles (zoals een kind): ontdekken = Volgende; aanwijzen = op de plek tikken (kern: chooseMapPlace); schrijven = naam typen.
async function ask(decide, kind) {
    const mode = a.ev('state.questionMode');
    if (mode === 'discover') { rec(kind, mode, true); a.q('#next').click(); await settle(); return; }
    const d = decide(mode) || 'ok';
    if (d === 'skip') a.q('#reveal').click(); else { rec(kind, mode, d === 'ok'); answer(a, {ok: d === 'ok'}); }
    await settle();
    a.q('#next').click(); await settle();
}
async function play(kind, decide = () => 'ok', limit = 120) {
    for (let n = 0; n < limit; n++) {
        if (a.ev('state.route.active.done')) break;
        if (a.ev('roundPaused')) { a.q('#finishScreen button.primary').click(); await settle(); continue; }
        await ask(decide, kind);
    }
    if (!a.ev('state.route.active.done')) throw new Error(`les ${kind} niet af`);
}
const stage = id => a.ev(`TopoRoute.record(state.route,'${id}').stage`);
const closeMoments = async () => { for (const b of [...a.d.querySelectorAll('.earnedMoment button')].filter(b => b.textContent.trim() === 'Later')) { b.click(); await settle(); } };
async function lesson(id, kind) {
    a.ev(`startRouteLesson('${id}','${kind}')`); await settle();
    if (a.ev('state.route.active?.chapterId') !== id) throw new Error(`les ${kind} van ${id} niet gestart`);
    await play(kind);
    const result = a.json('state.route.active&&{kind:state.route.active.kind,done:state.route.active.done,passed:!!state.route.active.result?.passed}');
    a.ev('renderRouteHome()'); await closeMoments(); await settle();
    return result;
}

// Het reisboekje bladeren (Volgende tot het niet meer verandert); levert de paginalabels en de berichten achter de postkaarten.
async function bookPages() {
    a.ev('TopoBook.open(null)'); await settle();
    const dlg = a.w.TopoBook.element, labels = new Set(), messages = new Set(), captions = new Set();
    const next = () => [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === 'Volgende');
    for (let n = 0; n < 20; n++) {
        for (const x of dlg.querySelectorAll('[aria-label]')) labels.add(x.getAttribute('aria-label'));
        for (const x of dlg.querySelectorAll('.postcardMessage')) messages.add(x.textContent);
        for (const x of dlg.querySelectorAll('figcaption')) captions.add(x.textContent);
        const b = next(); if (!b || b.disabled) break;
        const before = dlg.textContent; b.click(); await settle(); if (dlg.textContent === before) break;
    }
    return {labels: [...labels], messages: [...messages], captions: [...captions], text: dlg.textContent};
}
// Kanonieke vorm (gesorteerde sleutels): "behouden" gaat over de inhoud, niet over de volgorde van de sleutels.
const canon = v => { try { v = JSON.parse(v); } catch { return v; } const sort = x => Array.isArray(x) ? x.map(sort) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sort(x[k])])) : x; return JSON.stringify(sort(v)); };
const SCENARIOS = {
    // Eerste bezoek: het profielvenster (geen profiel, intro niet gedaan), invullen, kaart blijft Frans.
    async kennismaking() {
        a.close(); a = await boot(fakeTest, {storage: {'topo-nino-profile-v1': null, 'topo-nino-intro-v1': null}});
        a.w.confirm = () => true;
        const dlg = a.q('dialog.ninoProfile');
        out.extra.dialog = !!dlg;
        out.extra.dialogText = dlg ? dlg.textContent.trim().slice(0, 300) : null;
        if (dlg) {
            const name = dlg.querySelector('[name=name]'); if (name) name.value = 'Ada';
            dlg.querySelector('[type=submit]')?.click(); await settle();
        }
        out.extra.profile = a.storage()['topo-nino-profile-v1'] || null;
        out.extra.begroeting = a.ev('TopoNino.resolve("ENTRY.FIRST")');
        out.extra.routeIntro = a.q('#routeIntro')?.textContent || null;
    },
    // Alle drie de lessen van één hoofdstuk (arg = index 0..10) tot en met de stempel.
    async hoofdstuk() {
        const list = chapters(), c = list[Number(arg)];
        out.extra.chapter = c;
        out.extra.stageBefore = stage(c.id);
        for (const kind of ['discover', 'point', 'write']) out.trace.push({les: kind, result: await lesson(c.id, kind)});
        out.extra.stageAfter = stage(c.id);
        out.extra.titleInRoute = a.q('#routeCards')?.textContent.includes(c.title) || false;
        out.extra.state = {good: a.ev('state.good'), pizzas: a.ev('state.pizzas'), slices: a.ev('state.slices'), trips: a.ev('state.trips')};
    },
    // Een fout antwoord komt terug in dezelfde les; stap voor stap.
    async fout() {
        a.ev("startRouteLesson('city1','point')"); await settle();
        const first = cur().id, total = a.ev('state.route.active.originalTotal');
        answer(a, {ok: false}); await settle(); a.q('#next').click(); await settle();
        out.extra.queueLength = a.ev('state.route.active.queue.length'); out.extra.originalTotal = total; out.extra.first = first;
        const seen = [];
        for (let n = 0; n < 40 && !a.ev('state.route.active.done'); n++) { if (a.ev('roundPaused')) { a.q('#finishScreen button.primary').click(); await settle(); continue; } seen.push(cur().id); answer(a, {ok: true}); await settle(); a.q('#next').click(); await settle(); }
        out.extra.terug = seen.includes(first);
        out.extra.mistakes = a.json('state.mistakes');
    },
    // 24 goede antwoorden = 3 pizza's = rit 1 (Lyon); rit 3 en 6 geven de postkaarten Parijs en Marseille.
    async beloning() {
        a.w.TOPO_V3.shell.practice('point', 'city1'); await settle();
        const rides = [];
        for (let n = 0; n < 144; n++) {
            answer(a, {ok: true}); await settle(); a.q('#next').click(); await settle();
            const trips = a.ev('state.trips');
            if (trips > rides.length) rides.push({trips, antwoorden: n + 1, naar: a.json(`TopoLearning.journey(${trips}).to`), van: a.json(`TopoLearning.journey(${trips}).from`)});
        }
        out.extra.rides = rides;
        out.extra.stops = a.json('TopoLearning.STOPS');
        out.extra.state = {pizzas: a.ev('state.pizzas'), trips: a.ev('state.trips')};
        a.ev('TopoBook.element.close&&0'); const b = await bookPages();
        out.extra.postkaarten = {captions: b.captions.filter(c => /rit|Corsica|Alpen/.test(c)), messages: b.messages};
    },
    // Hoofdstuk 4 (islands) geeft de postkaarten Corsica en Alpen in het reisboekje; voor die les staan ze er niet.
    async post() {
        out.extra.voor = a.ev('state.route.chapters.islands.stage');
        const leeg = await bookPages(); out.extra.leeg = {captions: leeg.captions, post: leeg.text.includes('Je postkaarten verschijnen')};
        a.ev('TopoBook.element.close()');
        a.ev("TopoRoute.record(state.route,'islands').stage=3;persist();"); await settle();
        const vol = await bookPages(); out.extra.vol = {captions: vol.captions, messages: vol.messages};
    },
    // De gouden proef van hoofdstuk 1 (alles goed = goud).
    async gouden() {
        out.extra.result = await (async () => { a.ev("startRouteLesson('city1','gold')"); await settle(); await play('gold'); return a.json('state.route.active&&{kind:state.route.active.kind,passed:!!state.route.active.result?.passed}'); })();
        a.ev('renderRouteHome()'); await closeMoments();
        out.extra.goldAt = a.ev("TopoRoute.record(state.route,'city1').goldAt>0");
    },
    // Toets over alle hoofdstukken, in beide vormen.
    async toets() {
        const ids = chapters().map(c => c.id);
        await startExam(a, {chapters: ids, form: 'both', length: 0}); await settle();
        out.extra.total = a.ev('state.examTotal'); out.extra.pool = a.json('state.examPool.map(i=>i.id)');
        const res = await finishExam(a, () => ({ok: true})); await settle();
        out.extra.result = res && {total: res.total, correct: res.correct, chapters: res.chapters};
    },
    // Vrij oefenen per groep (hoofdstuk): precies de plekken van dat hoofdstuk.
    async oefenen() {
        out.extra.groepen = [];
        for (const c of chapters()) {
            a.w.TOPO_V3.shell.practice('learn', c.id); await settle();
            out.extra.groepen.push({id: c.id, select: a.ev("$('#groupSelect').value"), ids: a.json('groupItems().map(i=>i.id)'), verwacht: c.itemIds, optie: a.ev("$('#groupSelect').selectedOptions[0].textContent")});
        }
        out.extra.opties = a.json("[...$('#groupSelect').options].map(o=>[o.value,o.textContent])");
        // alle plekken in één keer: 'all'
        a.ev("$('#groupSelect').value='all'"); out.extra.alles = a.ev('groupItems().length');
    },
    // Opslag (crit. 7): wat er geschreven wordt, herladen, eigen kopie heen en terug, een Italiaanse kopie.
    async opslag() {
        const before = {...a.storage()};
        a.w.TOPO_V3.shell.practice('point', 'city1'); await settle();
        for (let n = 0; n < 9; n++) { answer(a, {ok: n !== 1}); await settle(); a.q('#next').click(); await settle(); }
        out.extra.sleutels = Object.keys(a.storage()).sort();
        const snap = a.storage();
        a.close(); a = await boot(fakeTest, {storage: snap}); a.w.confirm = () => true;
        out.extra.herlaadGelijk = Object.keys(snap).every(k => canon(snap[k]) === canon(a.storage()[k]));
        out.extra.herlaadGoed = a.ev('state.good');
        const kopie = a.exportBackup(); out.extra.kopie = {app: kopie.app, version: kopie.version, schema: kopie.progress && kopie.progress.schema, toetsen: !!kopie.v3Toetsen || 'geen'};
        const fresh = {'topo-nino-profile-v1': snap['topo-nino-profile-v1'], 'topo-nino-intro-v1': 'done'};
        a.close(); a = await boot(fakeTest, {storage: fresh}); a.w.confirm = () => true;
        await a.importBackup(kopie); await settle();
        out.extra.terug = {good: a.ev('state.good'), progress: canon(a.storage()['topo-fr-v3']) === canon(snap['topo-fr-v3']), landsProgress: canon(JSON.stringify(JSON.parse(a.storage()['topo-lands-v1']).lands.fr.progress)) === canon(JSON.stringify(JSON.parse(snap['topo-lands-v1']).lands.fr.progress))};
        // Een Italiaanse kopie (app topo-italie) wordt geweigerd, zonder één schrijfactie.
        const italiaans = JSON.parse(readFileSync(new URL('./fixtures/backup-ok.json', import.meta.url), 'utf8'));
        const vooraf = JSON.stringify(a.storage());
        const writes = []; const orig = a.w.Storage.prototype.setItem; a.w.Storage.prototype.setItem = function (k, v) { writes.push(k); return orig.call(this, k, v); };
        const rm = a.w.Storage.prototype.removeItem; a.w.Storage.prototype.removeItem = function (k) { writes.push('-' + k); return rm.call(this, k); };
        await a.importBackup(italiaans); await settle();
        a.w.Storage.prototype.setItem = orig; a.w.Storage.prototype.removeItem = rm;
        out.extra.italiaans = {app: italiaans.app, writes, gelijk: JSON.stringify(a.storage()) === vooraf, status: a.q('#backupStatus')?.textContent || null};
    },
    // Vooraf gevulde Italiaanse sleutels blijven byte-gelijk (crit. 7b); de eerste vraag wordt gespeeld en herladen.
    async italie() {
        const keys = ['topo-italie-v3', 'topo-v3-toetsen-v1', 'topo-frankrijk-v1', 'topo-italie-v2'];
        const vooraf = Object.fromEntries(keys.map(k => [k, stateIn.storage?.[k] ?? null]));
        a.w.TOPO_V3.shell.practice('point', 'city1'); await settle();
        for (let n = 0; n < 5; n++) { answer(a, {ok: true}); await settle(); a.q('#next').click(); await settle(); }
        const na = a.storage();
        out.extra.gelijk = Object.fromEntries(keys.map(k => [k, (na[k] ?? null) === vooraf[k]]));
        out.extra.landsIt = JSON.parse(na['topo-lands-v1'] || '{"lands":{}}').lands.it ?? null;
        out.extra.landsFr = !!JSON.parse(na['topo-lands-v1'] || '{"lands":{}}').lands.fr;
        out.extra.sleutels = Object.keys(na).sort();
    }
};
if (!SCENARIOS[scenario]) throw new Error('onbekend scenario ' + scenario);
await SCENARIOS[scenario]();
out.confirms = confirms;
out.errors = [...a.errors];
if (STATE) writeFileSync(STATE, JSON.stringify({storage: a.storage()}));
a.close();
process.stdout.write(JSON.stringify(out) + '\n', () => process.exit(0));
