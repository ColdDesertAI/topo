// BL-079: landpakket Frankrijk (src/lands/fr/). Geen netwerk, geen dependency, geen tijdstempel.
//   node scripts/land/fr-pack.mjs --import   leest MAP en LES uit de oefenkaart (vm) en schrijft geo/geo.json
//   node scripts/land/fr-pack.mjs            genereert data/{items,land,context-land}.js en tekst.js uit de JSON-bestanden
//   node scripts/land/fr-pack.mjs --check    schrijft niets; exit 1 als de uitvoer op schijf afwijkt
// Optioneel: --root <map> werkt in een kopie van de repo (voor de reproduceerbaarheidstest).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {dirname, join, resolve} from 'node:path';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const ROOT = rootIdx >= 0 ? resolve(args[rootIdx + 1]) : resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PACK = join(ROOT, 'src/lands/fr');
const KAART = 'src/lands/fr/app/oefenkaart.html';
const W = 1000, H = 796.4;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = rel => JSON.parse(readFileSync(join(PACK, rel), 'utf8'));

// Herkomst: land/fr-geo @ dc9d094 (data/fr/bron/natural-earth.sha256, docs/v4/fr-geo.md, scripts/fr/build-map.py).
const GEO_COMMIT = 'dc9d094dd9aeff635021ae897d25337f64a76982';
const NE_COMMIT = 'ca96624a56bd078437bca8184e78163e5039ad19';
const NE_VERSION = '5.2.0-pre';
const NE_LICENSE = 'public domain (Natural Earth, https://www.naturalearthdata.com/about/terms-of-use/)';
const NE_FILES = [
    ['admin_0_countries', '239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255'],
    ['admin_1_states_provinces', '22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5'],
    ['geography_marine_polys', '53f865e8ffa966cdd402145c82c5cd14ee7ce974cd0eb9a3f59f03a4cfd2d66c'],
    ['geography_regions_polys', 'b7b26e50ea917d3696aec87f932def2bf5f890f5770e441d59c162c6f4c92a77'],
    ['lakes', '2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9'],
    ['lakes_europe', 'b4dd9e7a5edd0d07b54768b5404d1ebe77f80b9d579c85fff65f90cf50369769'],
    ['populated_places', '9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b'],
    ['rivers_lake_centerlines', 'bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a']
];
const SOURCES = NE_FILES.map(([id, sha]) => ({
    id, file: `ne_10m_${id}.geojson`, version: NE_VERSION, license: NE_LICENSE,
    url: `https://github.com/nvkelso/natural-earth-vector/blob/${NE_COMMIT}/geojson/ne_10m_${id}.geojson`,
    sha256: sha, upstreamCommit: NE_COMMIT, commit: GEO_COMMIT, evidence: 'data/fr/bron/natural-earth.sha256'
}));
const SEA_SRC = ['geography_marine_polys', 'admin_0_countries'];
// Welke bronlaag hoort bij welke vorm (volgens scripts/fr/build-map.py op land/fr-geo).
const ITEM_SOURCES = {
    corsica: ['admin_1_states_provinces'], bretagne: ['admin_1_states_provinces'], dordogne: ['admin_1_states_provinces'],
    elzas: ['admin_1_states_provinces'], normandie: ['admin_1_states_provinces'], provence: ['admin_1_states_provinces'],
    alpen: ['geography_regions_polys'], pyreneeen: ['geography_regions_polys'], vogezen: ['geography_regions_polys'],
    andorra: ['admin_0_countries'], belgie: ['admin_0_countries'], duitsland: ['admin_0_countries'],
    'groot-brittannie': ['admin_0_countries'], italie: ['admin_0_countries'], luxemburg: ['admin_0_countries'],
    monaco: ['admin_0_countries'], spanje: ['admin_0_countries'], zwitserland: ['admin_0_countries'],
    noordzee: SEA_SRC, 'atlantische-oceaan': SEA_SRC, 'middellandse-zee': SEA_SRC, 'het-kanaal': SEA_SRC,
    'golf-van-biskaje': SEA_SRC, 'nauw-van-calais': ['admin_0_countries'],
    garonne: ['rivers_lake_centerlines'], loire: ['rivers_lake_centerlines'], maas: ['rivers_lake_centerlines'],
    rhone: ['rivers_lake_centerlines'], rijn: ['rivers_lake_centerlines'], seine: ['rivers_lake_centerlines']
};
const CONTEXT_SOURCES = {
    france: ['admin_0_countries'], land: ['admin_0_countries'], labels: ['admin_0_countries'],
    lakes: ['lakes', 'lakes_europe'], rivers: ['rivers_lake_centerlines']
};

// Een JSON-bestand: vaste opmaak, einde met nieuwe regel.
const toJson = v => JSON.stringify(v, null, 1) + '\n';

function loadKaart() {
    const bytes = readFileSync(join(ROOT, KAART));
    const line = bytes.toString('utf8').split('\n').find(l => l.startsWith('const MAP='));
    if (!line) throw Error('oefenkaart: regel met "const MAP=" niet gevonden');
    const {MAP, LES} = runInNewContext(`${line}\n({MAP, LES})`, Object.create(null), {filename: 'oefenkaart.html'});
    return {bytes, MAP, LES};
}

function geoFromKaart() {
    const {bytes, MAP, LES} = loadKaart();
    const p = MAP.projectie;
    if (MAP.viewBox[2] !== W || MAP.viewBox[3] !== H) throw Error('viewBox wijkt af van 1000 x 796.4');
    const items = {};
    for (const it of LES.items) {
        const m = MAP.items[it.id];
        if (!m) throw Error(`MAP mist ${it.id}`);
        const o = {...m};
        o.sources = it.type === 'stad' ? ['populated_places'] : ITEM_SOURCES[it.id];
        if (!o.sources) throw Error(`geen bronrij voor ${it.id}`);
        items[it.id] = o;
    }
    const context = {};
    for (const k of Object.keys(CONTEXT_SOURCES)) context[k] = MAP.context[k];
    return {
        schema: 1, land: 'fr',
        projection: {
            width: W, height: H, kind: p.soort, x: '47.169811 * (lon + 7.6)', y: '68.651825 * (52.4 - lat)',
            kx: 47.169811, ky: 68.651825, middenbreedte: p.middenbreedte, lon: p.uitsnede.lon, lat: p.uitsnede.lat
        },
        sources: SOURCES,
        importedFrom: {path: KAART, sha256: sha256(bytes), note: 'MAP en LES uit de oefenkaart; herkomst en hashes uit land/fr-geo ' + GEO_COMMIT},
        contextSources: CONTEXT_SOURCES,
        context,
        items
    };
}

const PREFIX = {stad: 'city-', eiland: 'area-', gebergte: 'area-', regio: 'area-', buurland: 'area-', zee: 'water-', rivier: 'water-'};
const KIND = {stad: 'city', eiland: 'area', gebergte: 'area', regio: 'area', buurland: 'area', zee: 'water', rivier: 'river'};
const MICRO = new Set(['andorra', 'monaco']);
const r2 = v => Math.round(v * 100) / 100;

function bboxCenter(d) {
    const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
    return [r2((x0 + x1) / 2), r2((y0 + y1) / 2)];
}

export function buildItems(items, geo) {
    return items.map(it => {
        const g = geo.items[it.slug];
        if (!g) throw Error(`geo.json mist ${it.slug}`);
        const city = it.type === 'stad';
        const [px, py] = city ? [g.x, g.y] : MICRO.has(it.slug) ? bboxCenter(g.d) : [g.lx, g.ly];
        const o = {
            id: it.id, name: it.nl, kind: KIND[it.type], code: it.code,
            x: 100 * px / W, y: 100 * py / H, r: city ? 2.4 : 7, aliases: it.aliases, px, py, shape: city ? null : g.d
        };
        if (city) { o.lon = g.lon; o.lat = g.lat; o.reference = 'Natural Earth populated places 10m'; }
        return o;
    });
}

export const idOf = (type, slug) => PREFIX[type] + slug;

function generate() {
    const geo = readJson('geo/geo.json'), items = readJson('items.json'), boek = readJson('boek.json');
    const built = buildItems(items, geo);
    const cl = geo.context;
    const tekst = JSON.stringify(boek, null, 4).replace(/\n/g, '\n    ');
    return {
        'data/items.js': `const ITEMS=${JSON.stringify(built)};\n`,
        'data/land.js': `const italy=${JSON.stringify(cl.france)};\n`,
        'data/context-land.js': `const CONTEXT_LAND=${JSON.stringify({land: cl.land, lakes: cl.lakes, rivers: cl.rivers, labels: cl.labels})};\n`,
        'tekst.js': `/* BL-079: landteksten van Frankrijk. Gegenereerd door scripts/land/fr-pack.mjs uit boek.json; niet met de hand wijzigen. */
(function (root) {
    'use strict';
    const TEKST = ${tekst};
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    Object.assign(lands.fr = lands.fr || {}, { TEKST });
})(globalThis);
`
    };
}

function main() {
    if (args.includes('--import')) {
        mkdirSync(join(PACK, 'geo'), {recursive: true});
        writeFileSync(join(PACK, 'geo/geo.json'), toJson(geoFromKaart()));
        console.log('geo/geo.json geschreven');
        return;
    }
    if (args.includes('--check')) {
        const bad = [];
        const want = {'geo/geo.json': toJson(geoFromKaart()), ...generate()};
        for (const [rel, text] of Object.entries(want)) {
            let have = null;
            try { have = readFileSync(join(PACK, rel), 'utf8'); } catch { /* ontbreekt */ }
            if (have !== text) bad.push(rel);
        }
        if (bad.length) { console.error(`fr-pack --check: wijkt af: ${bad.join(', ')}`); process.exit(1); }
        console.log(`fr-pack --check: ${Object.keys(want).length} bestanden gelijk`);
        return;
    }
    const out = generate();
    mkdirSync(join(PACK, 'data'), {recursive: true});
    for (const [rel, text] of Object.entries(out)) writeFileSync(join(PACK, rel), text);
    console.log(`fr-pack: ${Object.keys(out).length} bestanden geschreven`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
