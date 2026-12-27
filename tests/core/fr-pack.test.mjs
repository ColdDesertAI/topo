// BL-079: landpakket Frankrijk (src/lands/fr/). Criteria 1-10 van ops/contracts/BL-079.md.
// Alles onafhankelijk van scripts/land/fr-pack.mjs: de oefenkaart wordt zelf met vm geladen en de projectie zelf gerekend.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync, mkdtempSync, mkdirSync, cpSync, rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createContext, runInContext, runInNewContext} from 'node:vm';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validateLand} from '../../src/build/manifest.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const text = rel => readFileSync(join(ROOT, rel), 'utf8');
const json = rel => JSON.parse(text(rel));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const PACK = 'src/lands/fr/';

const kaartBytes = readFileSync(join(ROOT, PACK + 'app/oefenkaart.html'));
const kaartLine = kaartBytes.toString('utf8').split('\n').find(l => l.startsWith('const MAP='));
const {MAP, LES} = JSON.parse(JSON.stringify(runInNewContext(`${kaartLine}\n({MAP, LES})`, Object.create(null))));
const geo = json(PACK + 'geo/geo.json');
const items = json(PACK + 'items.json');
const route = json(PACK + 'route.json');
const boek = json(PACK + 'boek.json');
const manifest = json(PACK + 'manifest.json');

// Het pakket zoals de validator het laadt: data, dan modules, in één verse context; plus grading en rewards.
function loadPack() {
    const ctx = createContext({});
    for (const p of ['src/learning/grading.js', 'src/rewards/rewards.js']) runInContext(text(p), ctx, {filename: p});
    for (const d of manifest.data) runInContext(text(d.path), ctx, {filename: d.path});
    for (const p of manifest.modules) runInContext(text(p), ctx, {filename: p});
    return {ctx, ev: code => runInContext(code, ctx)};
}
const {ev} = loadPack();
const ITEMS = JSON.parse(JSON.stringify(ev('ITEMS')));
const pack = JSON.parse(JSON.stringify(ev('TopoCore.lands.fr')));

const PREFIX = {stad: 'city-', eiland: 'area-', gebergte: 'area-', regio: 'area-', buurland: 'area-', zee: 'water-', rivier: 'water-'};
const KIND = {stad: 'city', eiland: 'area', gebergte: 'area', regio: 'area', buurland: 'area', zee: 'water', rivier: 'river'};
const CHAPTER_IDS = ['city1', 'city2', 'city3', 'islands', 'regions', 'countries', 'city4', 'seas', 'volcanoes', 'rivers', 'mountains'];

test('1 geometrie is die van de oefenkaart', () => {
    assert.equal(geo.importedFrom.sha256, sha(kaartBytes));
    assert.equal(geo.importedFrom.path, PACK + 'app/oefenkaart.html');
    assert.equal(LES.items.length, 44);
    assert.deepEqual(Object.keys(geo.items), LES.items.map(i => i.id));
    for (const it of LES.items) {
        const a = geo.items[it.id], b = MAP.items[it.id];
        for (const f of ['type', 'd', 'x', 'y', 'lon', 'lat', 'lx', 'ly']) assert.deepEqual(a[f], b[f], `${it.id}.${f}`);
    }
    assert.deepEqual(Object.keys(geo.context).sort(), ['france', 'labels', 'lakes', 'land', 'rivers']);
    for (const k of Object.keys(geo.context)) assert.deepEqual(geo.context[k], MAP.context[k], `context.${k}`);
    assert.equal(geo.projection.width, 1000);
    assert.equal(geo.projection.height, 796.4);
    assert.deepEqual(geo.projection.lon, [-7.6, 13.6]);
    assert.deepEqual(geo.projection.lat, [40.8, 52.4]);
});

test('2 herkomst en licentie vastgelegd', () => {
    assert.ok(geo.sources.length >= 1);
    for (const s of geo.sources) {
        for (const f of ['id', 'file', 'version', 'license', 'url', 'sha256', 'commit']) assert.ok(typeof s[f] === 'string' && s[f].length > 0, `${s.id}.${f} leeg`);
        assert.match(s.sha256, /^[0-9a-f]{64}$/);
        assert.match(s.commit, /^[0-9a-f]{40}$/);
        assert.match(s.license, /public domain/i);
        assert.ok(s.url.startsWith('https://') && s.url.endsWith(s.file));
    }
    const ids = new Set(geo.sources.map(s => s.id));
    assert.equal(ids.size, geo.sources.length);
    assert.equal(Object.keys(geo.items).length, 44);
    for (const [id, g] of Object.entries(geo.items)) {
        assert.ok(Array.isArray(g.sources) && g.sources.length > 0, `${id} zonder bronrij`);
        for (const s of g.sources) assert.ok(ids.has(s), `${id}: onbekende bron ${s}`);
    }
    assert.equal(Object.values(geo.items).filter(g => g.sources.includes('populated_places')).length, 14);
    for (const k of ['france', 'land', 'lakes', 'rivers', 'labels']) {
        assert.ok(geo.contextSources[k]?.length > 0, `context.${k} zonder bronrij`);
        for (const s of geo.contextSources[k]) assert.ok(ids.has(s));
    }
});

test('2b hashes gelijk aan land/fr-geo (alleen als die commit lokaal beschikbaar is)', t => {
    const rev = 'dc9d094dd9aeff635021ae897d25337f64a76982';
    let list;
    try { list = execFileSync('git', ['show', `${rev}:data/fr/bron/natural-earth.sha256`], {cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore']}).toString(); }
    catch { t.skip('land/fr-geo niet beschikbaar'); return; }
    const byFile = Object.fromEntries(list.trim().split('\n').map(l => l.trim().split(/\s+/).reverse()));
    for (const s of geo.sources) assert.equal(byFile[s.file], s.sha256, s.file);
});

test('3 projectie klopt onafhankelijk', () => {
    const rings = geo.context.france.split('M').filter(Boolean).map(r => r.replace(/Z\s*$/, '').split('L').map(p => p.trim().split(/\s+/).map(Number)));
    const inside = (x, y) => {
        let c = false;
        for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
            const [xi, yi] = r[i], [xj, yj] = r[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
        }
        return c;
    };
    const dist = (x, y) => {
        let best = Infinity;
        for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
            const [ax, ay] = r[j], [bx, by] = r[i];
            const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
            const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
            best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
        }
        return best;
    };
    const cities = Object.entries(geo.items).filter(([, g]) => g.type === 'stad');
    assert.equal(cities.length, 14);
    const kust = [];
    for (const [slug, g] of cities) {
        const x = 47.169811 * (g.lon + 7.6), y = 68.651825 * (52.4 - g.lat);
        assert.ok(Math.abs(x - g.x) <= 0.1, `${slug} x ${x} tegen ${g.x}`);
        assert.ok(Math.abs(y - g.y) <= 0.1, `${slug} y ${y} tegen ${g.y}`);
        if (!inside(g.x, g.y)) {
            const d = dist(g.x, g.y);
            assert.ok(d <= 3, `${slug} ligt ${d.toFixed(2)} buiten Frankrijk`);
            kust.push(`${slug} (${d.toFixed(2)})`);
        }
    }
    console.log(`# steden buiten de omtrek maar ≤ 3 eenheden van de kust: ${kust.join(', ') || 'geen'}`);
});

test('4 lijst compleet en gelijk aan het schoolblad', () => {
    assert.equal(items.length, 44);
    const extra = {lille: ['Rijsel'], 'groot-brittannie': ['Groot Brittannië']};
    LES.items.forEach((l, k) => {
        const it = items[k];
        assert.equal(it.slug, l.id);
        assert.equal(it.nl, l.nl, l.id); assert.equal(it.fr, l.fr, l.id); assert.equal(it.code, l.code, l.id); assert.equal(it.type, l.type, l.id);
        assert.equal(it.source, l.blad, l.id);
        assert.equal(it.id, PREFIX[l.type] + l.id);
        assert.deepEqual(it.aliases, [...l.aliases, ...(extra[l.id] || []).filter(a => !l.aliases.includes(a))], `aliassen ${l.id}`);
    });
    const per = {};
    for (const it of items) per[it.type] = (per[it.type] || 0) + 1;
    assert.deepEqual(per, {stad: 14, eiland: 1, gebergte: 3, regio: 5, buurland: 9, zee: 6, rivier: 6});
    // geen conceptsteden
    for (const n of ['Amiens', 'Dijon', 'Grenoble', 'Orléans', 'Reims']) assert.ok(!items.some(i => i.nl === n), n);
    // hoofdstukken
    assert.deepEqual(route.map(h => h.id), CHAPTER_IDS);
    assert.equal(route.length, LES.chapters.length);
    route.forEach((h, k) => {
        assert.equal(h.title, LES.chapters[k].titel);
        assert.equal(h.slug, LES.chapters[k].id);
        assert.deepEqual(h.itemIds, LES.chapters[k].items.map(s => items.find(i => i.slug === s).id));
    });
    assert.deepEqual(pack.CHAPTERS, route.map(h => ({id: h.id, title: h.title, itemIds: h.itemIds})));
    assert.deepEqual(Object.keys(pack.GROUPS), ['islands', 'regions', 'countries', 'city4', 'seas', 'volcanoes', 'rivers', 'mountains']);
    assert.equal(manifest.counts.items, 44);
    assert.equal(manifest.counts.chapters, 11);
});

test('ITEMS volgen items.json en geo.json', () => {
    assert.equal(ITEMS.length, 44);
    const centre = d => {
        const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
        return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    };
    items.forEach((it, k) => {
        const o = ITEMS[k], g = geo.items[it.slug], city = it.type === 'stad';
        assert.equal(o.id, it.id); assert.equal(o.name, it.nl); assert.equal(o.code, it.code); assert.equal(o.kind, KIND[it.type]);
        assert.deepEqual(o.aliases, it.aliases);
        const [px, py] = city ? [g.x, g.y] : ['andorra', 'monaco'].includes(it.slug) ? centre(g.d) : [g.lx, g.ly];
        assert.ok(Math.abs(o.px - px) <= 0.01 && Math.abs(o.py - py) <= 0.01, `${it.id} px/py`);
        assert.ok(Math.abs(o.x - 100 * o.px / 1000) < 1e-9 && Math.abs(o.y - 100 * o.py / 796.4) < 1e-9, `${it.id} x/y`);
        assert.equal(o.r, city ? 2.4 : 7);
        assert.equal(o.shape, city ? null : g.d);
        if (city) { assert.equal(o.lon, g.lon); assert.equal(o.lat, g.lat); assert.ok(o.reference); } else assert.ok(!('lon' in o) && !('reference' in o));
        if (!city) assert.deepEqual(pack.NAME_ANCHORS[it.id], [g.lx, g.ly], `anker ${it.id}`);
    });
    assert.equal(Object.keys(pack.NAME_ANCHORS).length, 30);
    assert.ok(ITEMS[0].id.startsWith('city'));
});

test('5 geen botsing met Italiaanse betekenis', () => {
    const v2 = createContext({});
    runInContext(text('src/v2/data/items.js'), v2);
    const itIds = new Set(runInContext('ITEMS', v2).map(i => i.id));
    assert.ok(itIds.size > 40);
    const fr = items.map(i => i.id);
    assert.deepEqual(fr.filter(id => itIds.has(id)), []);
    assert.equal(new Set(fr).size, 44);
    for (const id of fr) {
        assert.match(id, /^(city|area|water)-[a-z]+(-[a-z]+)*$/, id);
        assert.ok(id.replace(/^[a-z]+-/, '').replace(/-/g, '').length >= 3, id);
    }
});

test('6 manifest geldig', () => {
    assert.deepEqual(validateLand(PACK + 'manifest.json', {read: p => readFileSync(join(ROOT, p))}), []);
    assert.equal(manifest.id, 'fr');
    assert.equal(manifest.status, 'draft');
    assert.ok(!('art' in manifest), 'geen art-sectie');
    assert.deepEqual(manifest.projection, {width: 1000, height: 796.4});
    const it = json('src/lands/it/manifest.json');
    // BL-080: het Franse manifest wijst met build.base naar de Italiaanse shell; de rest van build is gelijk. BL-083: plus build.beelden (goedgekeurde beeldslots; leeg tot BL-081).
    assert.deepEqual(manifest.build, {base: 'src/lands/it/manifest.json', beelden: [], ...it.build});
    assert.deepEqual(manifest.data.map(d => d.global), ['ITEMS', 'italy', 'CONTEXT_LAND']);
});

test('7 antwoorden worden goed beoordeeld', () => {
    const {matches} = loadPack().ctx.TopoCore.learning.grading;
    const strip = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    for (const it of ITEMS) {
        assert.ok(matches(it, it.name), `${it.name}`);
        assert.ok(matches(it, it.name.toLowerCase()), `${it.name} klein`);
        assert.ok(matches(it, strip(it.name)), `${it.name} zonder accenten`);
    }
    const by = n => ITEMS.find(i => i.name === n);
    for (const [n, a] of [['Le Havre', 'lehavre'], ['Le Havre', 'LeHavre'], ['Het Kanaal', 'kanaal'], ['Lille', 'rijsel'], ['Lille', 'Rijsel'], ['Groot-Brittannië', 'groot brittannie'], ['Groot-Brittannië', 'Groot Brittannië']]) assert.ok(matches(by(n), a), `${a} bij ${n}`);
    for (const [n, a] of [['Parijs', 'Paris'], ['Straatsburg', 'Strasbourg'], ['Garonne', 'Dordogne'], ['Garonne', ''], ['Lille', ''], ['Rijn', 'Rhin']]) assert.ok(!matches(by(n), a), `${a} bij ${n} moet fout zijn`);
    for (const it of ITEMS) assert.ok(!matches(it, ''), `lege invoer bij ${it.name}`);
});

test('8 reis, boek en opslag kloppen onderling', () => {
    const {ev: e} = loadPack();
    const names = new Set(ITEMS.map(i => i.name)), cityNames = new Set(ITEMS.filter(i => i.kind === 'city').map(i => i.name));
    assert.deepEqual(pack.STOPS, ['Nice', 'Lyon', 'Straatsburg', 'Parijs', 'Nantes', 'Bordeaux', 'Marseille']);
    for (const s of pack.STOPS) assert.ok(cityNames.has(s), `stop ${s} is geen stad`);
    assert.equal(e('TopoCore.rewards.journey(TopoCore.lands.fr.STOPS, 3).to'), 'Parijs');
    assert.equal(e('TopoCore.rewards.journey(TopoCore.lands.fr.STOPS, 6).to'), 'Marseille');
    assert.equal(e('TopoCore.rewards.journey(TopoCore.lands.fr.STOPS, 1).from'), 'Nice');
    assert.equal(boek.postkaarten.length, 4);
    for (const k of boek.postkaarten) assert.ok(names.has(k.plaats), `postkaart ${k.plaats}`);
    assert.deepEqual(boek.postkaarten.map(k => k.sleutel), ['sicilia', 'sardegna', 'venezia', 'napoli']);
    const ids = new Set(ITEMS.map(i => i.id)), chapters = new Set(pack.CHAPTERS.map(h => h.id));
    const kd = boek.kaartdata;
    for (const id of [...kd.punten, ...kd.landlaag, ...kd.eilanden]) assert.ok(ids.has(id), id);
    assert.equal(kd.landlaag.length, 9);
    for (const c of kd.omgeving) assert.ok(chapters.has(c), c);
    assert.deepEqual(Object.keys(kd.iconen), CHAPTER_IDS);
    // opslag
    const st = pack.STORAGE;
    assert.deepEqual(st, {progress: 'topo-fr-v3', legacy: 'topo-fr-v2', exams: 'topo-fr-toetsen-v1', backup: {app: 'topo-frankrijk', version: 1}});
    const tokens = [st.progress, st.legacy, st.exams, st.backup.app];
    assert.equal(new Set(tokens).size, 4);
    const files = [];
    const walk = dir => {
        for (const n of readdirSync(join(ROOT, dir))) {
            const rel = `${dir}/${n}`;
            if (n === 'node_modules' || n.startsWith('.')) continue;
            if (statSync(join(ROOT, rel)).isDirectory()) walk(rel);
            else if (/\.(m?js|cjs|json|html|css|py)$/.test(n) && rel !== PACK + 'storage.js') files.push(rel);
        }
    };
    for (const d of ['src/lands', 'scripts', 'src/v2']) walk(d);
    assert.ok(files.length > 50);
    for (const f of files) {
        const body = text(f);
        for (const t of tokens) assert.ok(!new RegExp(`(['"\`])${t}\\1`).test(body), `${t} komt ook voor in ${f}`);
    }
    assert.ok(text(PACK + 'app/oefenkaart.html').includes("'topo-frankrijk-v1'"));
});

test('9 teksten passen bij het land', () => {
    const verboden = /Itali|Rome|Ciao|Sicili|Sardeg|Napoli|Napels|Venet/;
    const zonderSleutels = s => s.replace(/"sleutel":\s*"[^"]*"/g, '"sleutel": ""');
    for (const rel of [PACK + 'boek.json', PACK + 'tekst.js']) assert.ok(!verboden.test(zonderSleutels(text(rel))), `${rel} bevat Italiaanse tekst`);
    assert.deepEqual(pack.TEKST, boek);
    for (const k of boek.postkaarten) assert.ok(k.bericht.length <= 160, `${k.sleutel}: ${k.bericht.length} tekens`);
    assert.equal(boek.postTitel, 'Post uit Frankrijk');
    assert.match(boek.begroeting, /Bonjour/);
});

test('10 reproduceerbaar', () => {
    const run = (root, ...a) => execFileSync(process.execPath, [join(ROOT, 'scripts/land/fr-pack.mjs'), '--root', root, ...a], {stdio: ['ignore', 'pipe', 'pipe']});
    const tmp = mkdtempSync(join(tmpdir(), 'fr-pack-'));
    try {
        const fr = join(tmp, 'src/lands/fr');
        mkdirSync(join(fr, 'app'), {recursive: true}); mkdirSync(join(fr, 'geo'));
        for (const f of ['items.json', 'route.json', 'boek.json']) cpSync(join(ROOT, PACK, f), join(fr, f));
        cpSync(join(ROOT, PACK, 'app/oefenkaart.html'), join(fr, 'app/oefenkaart.html'));
        run(tmp, '--import');
        assert.equal(readFileSync(join(fr, 'geo/geo.json'), 'utf8'), text(PACK + 'geo/geo.json'), '--import in een kopie');
        run(tmp); const first = {};
        const out = ['data/items.js', 'data/land.js', 'data/context-land.js', 'tekst.js'];
        for (const f of out) first[f] = readFileSync(join(fr, f), 'utf8');
        run(tmp);
        for (const f of out) {
            assert.equal(readFileSync(join(fr, f), 'utf8'), first[f], `${f}: 2e run`);
            assert.equal(first[f], text(PACK + f), `${f}: kopie tegen repo`);
        }
        run(tmp, '--check');
    } finally { rmSync(tmp, {recursive: true, force: true}); }
    execFileSync(process.execPath, [join(ROOT, 'scripts/land/fr-pack.mjs'), '--check'], {stdio: 'pipe'});
});
