// BL-080 (crit. 8, 9, 10, 11, 12 en UI): echte browser (Chromium) op de Franse land-HTML, met de Italiaanse land-HTML als maat.
// Gebruik: node tests/artifact/fr-browser.mjs <fr.html> <it.html> [--shots <map>] [--perf]   (exit 0/1)
// Playwright komt van een bestaande installatie (require('playwright')); geen dependency van het project.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readFileSync, statSync, mkdirSync} from 'node:fs';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const args = process.argv.slice(2);
const flag = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const [frPath, itPath] = args.filter(a => !a.startsWith('--') && a !== flag('--shots')).map(p => resolve(p));
if (!frPath || !itPath) { console.error('gebruik: node tests/artifact/fr-browser.mjs <fr.html> <it.html> [--shots <map>] [--perf]'); process.exit(2); }
const SHOTS = flag('--shots'); if (SHOTS) mkdirSync(SHOTS, {recursive: true});
const PERF = args.includes('--perf');
const fails = [], notes = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'OK    ' : 'FOUT  ') + msg); };
const note = m => { notes.push(m); console.log('INFO  ' + m); };

const PROFILE = JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'});
const browser = await chromium.launch();
async function open(path, w, h, touch = true) {
    const ctx = await browser.newContext({viewport: {width: w, height: h}, hasTouch: touch});
    await ctx.addInitScript(`try{localStorage.setItem('topo-nino-profile-v1',${JSON.stringify(PROFILE)});localStorage.setItem('topo-nino-intro-v1','done');}catch(e){}`);
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.goto('file://' + path); await p.waitForFunction(() => document.documentElement.classList.contains('v3Ready'));
    if (process.env.FR_INJECT_CSS) await p.addStyleTag({content: readFileSync(process.env.FR_INJECT_CSS, 'utf8')}); // alleen voor mutatiebewijzen
    await p.waitForTimeout(500); return p;
}
const settle = p => p.waitForTimeout(450);

// ---- crit. 8: bestand ----
{
    const html = readFileSync(frPath, 'utf8');
    check(!/topo-italie-v/.test(html), 'crit 8: geen topo-italie-v in de Franse HTML');
    check(!/window\.TOPO_V3_RELIEF=data:|TOPO_V3_RELIEF=\{/.test(html), 'crit 8: geen reliefdata');
    check(!/"terrain":\{/.test(html), 'crit 8: geen terreinbeeld in TOPO_ATLAS_DATA');
    const p = await open(frPath, 1080, 810);
    const r = await p.evaluate(() => ({
        ids: ITEMS.map(i => i.id), bad: ITEMS.map(i => i.id).filter(i => /^(city-\d+|area-[a-z]$|water-[A-Z])/.test(i)),
        landmark: document.querySelectorAll('[data-landmark]').length, lens: document.querySelectorAll('.romeLens,.microHit').length,
        lensFn: typeof isRomeArea === 'function' ? isRomeArea({id: 'area-o'}) : null, relief: document.documentElement.dataset.relief || document.querySelector('svg#map')?.dataset.relief || null,
        keys: Object.keys(localStorage)
    }));
    check(r.ids.length === 44 && r.bad.length === 0, `crit 8: 44 Franse items, geen Italiaanse id's (${r.ids.length}, slecht: ${r.bad.length})`);
    check(r.landmark === 0 && r.lens === 0, 'crit 8: geen [data-landmark], geen Rome-lens/microHit in de DOM');
    check(p.errs.length === 0, 'crit 8: geen console-/paginafouten bij het laden ' + JSON.stringify(p.errs.slice(0, 3)));
    await p.context().close();
}

// ---- crit. 9: tekst ----
const PAT = /Itali|Rom[ea]\b|Vatica|Sicili|Sardi|Sardeg|Napels|Napoli|Veneti|Venezia|Florence|Bologna|Milaan|Genua|Etna|Vesuvius|vulkaan|Toscan/i;
{
    const p = await open(frPath, 1080, 810);
    const route = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => c.id));
    await p.evaluate(ids => { for (const id of ids) TopoRoute.record(state.route, id).stage = 3; persist(); }, route);
    const collect = () => p.evaluate(() => {
        const out = [document.title];
        for (const e of document.querySelectorAll('body *')) {
            for (const a of ['aria-label', 'title', 'alt']) { const v = e.getAttribute && e.getAttribute(a); if (v) out.push(v); }
        }
        out.push(document.body.innerText);
        for (const d of document.querySelectorAll('dialog[open]')) out.push(d.textContent);
        return out.join('\n');
    });
    const texts = {};
    const grab = async name => { await settle(p); texts[name] = await collect(); };
    for (const s of ['reis', 'rewards', 'voortgang', 'oefenen', 'toets', 'instellingen']) { await p.evaluate(s => TOPO_V3.go(s), s); await grab(s); }
    for (const id of route) { await p.evaluate(id => { TOPO_V3.go('reis'); TOPO_V3.ui.selected = id; TOPO_V3.ui.page = 'hoofdstuk'; TOPO_V3.render(); }, id); await grab('hoofdstuk-' + id); }
    for (const kind of ['discover', 'point', 'write']) {
        for (const id of ['city1', route[6] || route[0]]) { await p.evaluate(([i, k]) => startRouteLesson(i, k), [id, kind]); await grab(`les-${id}-${kind}`); }
    }
    await p.evaluate(() => { TOPO_V3.go('oefenen'); TOPO_V3.shell.practice('point', 'all'); }); await grab('oefen-all');
    await p.evaluate(() => { TOPO_V3.go('reis'); TopoBook.open(null); }); await settle(p);
    let book = '';
    for (let n = 0; n < 20; n++) {
        book += await p.evaluate(() => TopoBook.element.textContent + '\n' + [...TopoBook.element.querySelectorAll('[aria-label],[alt]')].map(x => x.getAttribute('aria-label') || x.getAttribute('alt')).join('\n'));
        const more = await p.evaluate(() => { const b = [...TopoBook.element.querySelectorAll('button')].find(b => b.textContent.trim() === 'Volgende'); if (!b || b.disabled) return false; b.click(); return true; });
        if (!more) break; await settle(p);
    }
    texts.boek = book;
    let n = 0;
    for (const [name, t] of Object.entries(texts)) {
        const hits = [...new Set(t.split('\n').filter(l => PAT.test(l)).map(l => l.trim().slice(0, 100)))];
        // Alleen de buur Italië mag voorkomen (hoofdstuk met buurlanden, oefenen, toets, Voortgang) en de conceptbalk onderaan.
        const bad = hits.filter(l => !/^Italië$|Italië,|, Italië|Concept/.test(l) || /Rome|Florence|Napels/.test(l));
        n += bad.length; if (bad.length) console.log('   ', name, JSON.stringify(bad.slice(0, 5)));
    }
    check(n === 0, `crit 9: geen Italiaanse tekst op ${Object.keys(texts).length} schermen (treffers buiten de toegestane buur/conceptbalk: ${n})`);
    check(p.errs.length === 0, 'crit 9: geen fouten tijdens de rondgang ' + JSON.stringify(p.errs.slice(0, 3)));
    await p.context().close();
}

// ---- crit. 10: kader en panelen (herstel BL-080 r2: F1-F4) ----
// Meting op ECHTE elementen: de panelen (alles wat op de pagina getekend wordt buiten de kaart, of #focusAnswerSheet bij Aanwijzen)
// worden uit de DOM verzameld. Vindt de meting geen enkel paneelelement (of niet de verwachte), dan is de toets rood: een meting die
// niets vindt telt niet als groen. Land: steekproef van het Franse land (isPointInFill); plekken: alle puntitems en de hoofdstukpennen.
const SIZES = [[1080, 810], [810, 1080], [1440, 900]];
const MAX_LAND = 0.02;
const MEASURE = () => {
    const vw = innerWidth, vh = innerHeight;
    const visible = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
    const alpha = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const q = m[1].split(',').map(Number); return q.length > 3 ? q[3] : 1; };
    const svg = [...document.querySelectorAll('svg#map,svg.v3Map')].filter(e => e.getBoundingClientRect().width > 200).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
    const rects = [], sheet = document.querySelector('#focusAnswerSheet');
    const les = document.body.classList.contains('v3Les');
    if (les && sheet && visible(sheet)) { const r = sheet.getBoundingClientRect(); rects.push({n: '#focusAnswerSheet', l: r.left, t: r.top, r: r.right, b: r.bottom}); }
    else if (!les) {
        const reis = document.querySelector('.v3Reis');
        for (const e of reis ? reis.querySelectorAll('*') : []) {
            if (e.closest('svg') || (e.closest('.v3MapStage') && !e.closest('.v3MapTools')) || !visible(e)) continue;
            const r = e.getBoundingClientRect(); if (r.width * r.height > .4 * vw * vh) continue;
            const cs = getComputedStyle(e), own = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
            if (own || e.classList.contains('v3Locked') || alpha(cs.backgroundColor) > .05 || cs.backgroundImage !== 'none' || /^(IMG|BUTTON|INPUT|CANVAS)$/.test(e.tagName)) rects.push({n: e.tagName.toLowerCase() + '.' + [...e.classList].join('.'), l: r.left, t: r.top, r: r.right, b: r.bottom});
        }
    }
    const covered = (x, y) => rects.find(q => x >= q.l - 3 && x <= q.r + 3 && y >= q.t - 3 && y <= q.b + 3);
    const out = {rects: rects.map(q => q.n), nRects: rects.length, svg: !!svg};
    if (!svg) return out;
    const ctm = svg.getScreenCTM(), inv = ctm.inverse(), sr = svg.getBoundingClientRect();
    const land = [...svg.querySelectorAll('.italy')].map(n => ({n, m: n.getScreenCTM().inverse().multiply(ctm)}));
    let total = 0, cov = 0;
    for (let x = Math.max(0, sr.left); x <= Math.min(vw, sr.right); x += 6) for (let y = Math.max(0, sr.top); y <= Math.min(vh, sr.bottom); y += 6) {
        const p = new DOMPoint(x, y).matrixTransform(inv);
        if (!land.some(({n, m}) => { try { return n.isPointInFill(new DOMPoint(p.x, p.y).matrixTransform(m)); } catch (e) { return false; } })) continue;
        total++; if (covered(x, y)) cov++;
    }
    out.landSamples = total; out.landShare = total ? cov / total : NaN;
    const bad = [];
    for (const i of ITEMS) if (i.px != null && !i.shape) {
        const q = new DOMPoint(i.px, i.py).matrixTransform(ctm);
        if (q.x < 0 || q.y < 0 || q.x > vw || q.y > vh) { bad.push(i.id + ' buiten beeld'); continue; }
        const c = covered(q.x, q.y); if (c) bad.push(i.id + ' onder ' + c.n);
    }
    for (const m of document.querySelectorAll('.v3Marker')) { const r = m.getBoundingClientRect(); if (!r.width) continue; const c = covered(r.left + r.width / 2, r.top + r.height / 2); if (c) bad.push('pin ' + (m.textContent || '').trim() + ' onder ' + c.n); }
    out.bad = bad;
    // kaartvak en verhouding (Aanwijzen) en punten binnen het vak
    const vb = svg.viewBox.baseVal;
    out.mapW = sr.width; out.mapH = sr.height; out.ratio = sr.width / sr.height; out.vb = [vb.width, vb.height];
    out.inside = ITEMS.filter(i => i.kind === 'city').map(i => new DOMPoint(i.px, i.py).matrixTransform(ctm)).every(q => q.x >= sr.left - 1 && q.x <= sr.right + 1 && q.y >= sr.top - 1 && q.y <= sr.bottom + 1);
    out.freeShare = Math.max(sr.width / vw, sr.height / vh); out.sw = document.documentElement.scrollWidth; out.cw = document.documentElement.clientWidth;
    // F1: afgekapte tekst (ellipsis) in de lijsten
    out.cut = [...document.querySelectorAll('.v3Name,.v3VgName,.v3CardTitle,.v3Row *')].filter(e => visible(e) && getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth).map(e => (e.textContent || '').trim().slice(0, 40));
    return out;
};
const frames = {};
for (const [w, h] of SIZES) {
    const p = await open(frPath, w, h);
    const [route, titles] = await p.evaluate(() => [TopoCore.lands.fr.CHAPTERS.map(c => c.id), TopoCore.lands.fr.CHAPTERS.map(c => c.title || c.name || '')]);
    const shot = async name => { if (SHOTS) await p.screenshot({path: `${SHOTS}/BL-080-${name}-${w}x${h}-v2.jpg`, type: 'jpeg', quality: 70}); };
    const set = async (name, fn, arg, expect) => {
        await p.evaluate(fn, arg); await settle(p); await p.waitForTimeout(450);
        const r = await p.evaluate(MEASURE); r.expect = expect; frames[`${name}@${w}x${h}`] = r; await shot(name); return r;
    };
    // F4: hoofdstuk 1, 6 en 9 = route[0], route[5], route[8]; de pagina moet de titel van dat hoofdstuk tonen
    await set('reis', () => TOPO_V3.go('reis'), undefined, null);
    for (const n of [1, 6, 9]) {
        await set('hoofdstuk' + n, id => { TOPO_V3.go('reis'); TOPO_V3.ui.selected = id; TOPO_V3.ui.page = 'hoofdstuk'; TOPO_V3.render(); }, route[n - 1], {n, id: route[n - 1]});
        frames[`hoofdstuk${n}@${w}x${h}`].title = await p.evaluate(() => (document.querySelector('.v3CardKicker')?.textContent || '').trim() + ' | ' + (document.querySelector('.v3CardTitle')?.textContent || '').replace(/\s+/g, ' ').trim());
        frames[`hoofdstuk${n}@${w}x${h}`].selected = await p.evaluate(() => TOPO_V3.ui.selected);
    }
    await p.evaluate(ids => { for (const id of ids) TopoRoute.record(state.route, id).stage = 2; persist(); }, route);
    await set('aanwijzen', () => startRouteLesson('city1', 'point'), undefined, null);
    await set('aanwijzen-goed', () => { grade(true, state.current); }, undefined, null);
    await set('voortgang', () => TOPO_V3.go('voortgang'), undefined, null);
    for (const [k, r] of Object.entries(frames).filter(([k]) => k.endsWith(`@${w}x${h}`))) {
        const nm = k.split('@')[0], kaart = nm === 'reis' || nm.startsWith('hoofdstuk') || nm.startsWith('aanwijzen');
        if (nm === 'aanwijzen') check(Math.abs(r.ratio / (1000 / 796.4) - 1) <= 0.01, `crit 10: ${k} verhouding ${r.ratio.toFixed(3)} (verwacht ${(1000 / 796.4).toFixed(3)} +-1%)`);
        if (kaart) {
            const wantSheet = nm.startsWith('aanwijzen');
            check(r.svg && r.nRects > 0 && r.landSamples > 100, `crit 10: ${k} de meting vindt kaart (${r.svg}), paneelelementen (${r.nRects}) en land (${r.landSamples} punten)`);
            check(wantSheet ? r.rects.includes('#focusAnswerSheet') : r.rects.some(x => /v3cardtitle/i.test(x)) && r.rects.some(x => /^button\.v3Btn\.primary|v3Locked/.test(x)), `crit 10: ${k} meting vond het echte paneel (${r.rects.filter(x => /v3CardTitle|primary|v3Locked|focusAnswerSheet/.test(x)).join(' ') || 'NIETS'})`);
            check(r.bad && r.bad.length === 0, `crit 10: ${k} 0 plekken bedekt door een paneel of buiten beeld (${JSON.stringify(r.bad)})`);
            check(r.landShare <= MAX_LAND, `crit 10: ${k} paneel bedekt ${(r.landShare * 100).toFixed(1)}% van het land (max ${MAX_LAND * 100}%)`);
            if (r.expect) check(String(r.selected) === r.expect.id && new RegExp('(^|\\D)' + r.expect.n + '\\b').test(r.title), `F4: ${k} toont hoofdstuk ${r.expect.n} (${r.title}; gekozen ${r.selected})`);
            if (nm === 'reis' || nm.startsWith('hoofdstuk') || nm === 'aanwijzen') check(r.inside, `crit 10: ${k} alle steden binnen het kaartvak`);
        }
        if (nm === 'reis' || nm === 'voortgang') check(r.cut.length === 0, `F1/UI: ${k} geen afgekapte namen (${JSON.stringify(r.cut)})`);
        check(r.sw <= r.cw, `UI: ${k} geen horizontale scroll (${r.sw}/${r.cw})`);
    }
    await p.context().close();
}
for (const [k, r] of Object.entries(frames)) if (k.startsWith('reis@')) note(`${k}: kaart ${Math.round(r.mapW)}x${Math.round(r.mapH)}, aandeel van vrije breedte/hoogte ${(r.freeShare * 100).toFixed(0)}%`);
for (const [k, r] of Object.entries(frames)) if (r.freeShare < 0.45 && k.startsWith('reis@')) check(false, `crit 10: ${k} kaart is kleiner dan 45% van de vrije ruimte`);

// ---- crit. 11: aanraken ----
const tapReport = {};
for (const [w, h] of [[1080, 810], [810, 1080]]) {
    const p = await open(frPath, w, h);
    await p.evaluate(() => { for (const c of TopoCore.lands.fr.CHAPTERS) TopoRoute.record(state.route, c.id).stage = 2; persist(); startRouteLesson('city1', 'point'); });
    await settle(p);
    await p.evaluate(() => { window.__r = null; const g = grade; grade = function (ok, item) { window.__r = {ok, id: item && item.id}; return g.apply(this, arguments); }; });
    const ids = await p.evaluate(() => ITEMS.map(i => i.id));
    const res = {direct: 0, picker: 0, fail: [], pickerIds: []};
    for (const id of ids) {
        await p.evaluate(() => startRouteLesson('city1', 'point')); await p.waitForTimeout(550);
        // zet de vraag op dit item en bepaal een binnenpunt (punt: px,py; vlak/rivier: eerste raster-punt in de vorm)
        await p.evaluate(id => { const item = ITEMS.find(i => i.id === id); state.answered = false; state.current = item; window.__r = null; }, id);
        await p.waitForTimeout(350);
        const pos = await p.evaluate(id => {
            const item = ITEMS.find(i => i.id === id);
            const svg = document.querySelector('#map'), cls = mapFeatureClass(item);
            const m = svg.getScreenCTM();
            if (cls === 'point') { const q = new DOMPoint(item.px, item.py).matrixTransform(m); return {x: q.x, y: q.y}; }
            const shape = cls === 'river' ? svg.querySelector('[data-hit-id="' + id + '"]') : elements[id];
            if (cls === 'river') { const pt = shape.getPointAtLength(shape.getTotalLength() / 2); const q = new DOMPoint(pt.x, pt.y).matrixTransform(shape.getScreenCTM()); return {x: q.x, y: q.y}; }
            const b = shape.getBBox(); const c = {x: b.x + b.width / 2, y: b.y + b.height / 2};
            let best = null;
            for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) {
                const pt = new DOMPoint(b.x + b.width * i / 40, b.y + b.height * j / 40);
                const ok = cls === 'river' ? shape.isPointInStroke(pt) : shape.isPointInFill(pt);
                if (ok) { const d = Math.hypot(pt.x - c.x, pt.y - c.y); if (!best || d < best.d) best = {d, pt}; }
            }
            if (!best) return null;
            const q = new DOMPoint(best.pt.x, best.pt.y).matrixTransform(shape.getScreenCTM()); return {x: q.x, y: q.y};
        }, id);
        if (!pos) { res.fail.push(id + ' (geen raakpunt)'); continue; }
        await p.touchscreen.tap(pos.x, pos.y); await p.waitForTimeout(120);
        let via = 'direct';
        if (await p.evaluate(() => document.querySelector('#mapPicker')?.open)) {
            via = 'picker';
            const btn = p.locator(`#mapPicker [data-map-choice="${id}"]`);
            if (await btn.count()) await btn.first().tap(); else { res.fail.push(id + ' (niet in picker)'); await p.evaluate(() => document.querySelector('#mapPicker').close()); continue; }
            await p.waitForTimeout(80);
        }
        const r = await p.evaluate(() => window.__r);
        if (r && r.ok && r.id === id) { res[via === 'direct' ? 'direct' : 'picker']++; if (via === 'picker') res.pickerIds.push(id); } else res.fail.push(`${id} (${JSON.stringify(r)})`);
        await p.evaluate(() => { state.answered = false; });
    }
    tapReport[`${w}x${h}`] = res;
    check(res.fail.length === 0, `crit 11: ${w}x${h} 44/44 plaatsen met echte aanraking te kiezen (direct ${res.direct}, via picker ${res.picker}, fouten ${JSON.stringify(res.fail)}; via picker: ${res.pickerIds.join(', ')})`);
    const cls = await p.evaluate(() => Object.fromEntries(['area-monaco', 'area-andorra', 'city-nice'].map(i => [i, mapFeatureClass(ITEMS.find(x => x.id === i))])));
    check(cls['area-monaco'] === 'point' && cls['area-andorra'] === 'point' && cls['city-nice'] === 'point', `crit 11: ${w}x${h} Monaco en Andorra zijn aan te tikken als punt, net als Nice ${JSON.stringify(cls)}`);
    check(res.pickerIds.includes('area-monaco') && res.pickerIds.includes('city-nice'), `crit 11: ${w}x${h} Monaco en Nice komen samen in de keuzekaart`);
    const nice = await p.evaluate(() => ({monaco: ITEMS.find(i => /monaco/i.test(i.name))?.id, nice: ITEMS.find(i => i.id === 'city-nice')?.id, atl: ITEMS.find(i => /Atlantische/i.test(i.name))?.id, biskaje: ITEMS.find(i => /Biskaje/i.test(i.name))?.id}));
    note(`crit 11: ${w}x${h} ids voor de twee paren ${JSON.stringify(nice)}`);
    check(p.errs.length === 0, `crit 11: ${w}x${h} geen fouten ${JSON.stringify(p.errs.slice(0, 3))}`);
    await p.context().close();
}

// ---- UI: kleine letters t.o.v. de Italiaanse land-HTML ----
{
    const small = async path => {
        const p = await open(path, 1080, 810); let n = 0;
        for (const s of ['reis', 'voortgang', 'rewards']) { await p.evaluate(s => TOPO_V3.go(s), s); await settle(p); n += await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.childNodes.length && [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13).length); }
        await p.context().close(); return n;
    };
    const [a, b] = [await small(frPath), await small(itPath)];
    check(a <= b, `UI: elementen met tekst < 13 px: Frankrijk ${a}, Italie ${b} (niets nieuws)`);
}

// ---- crit. 12: laadtijd en bytes ----
if (PERF) {
    const time = async path => {
        const t = [];
        for (let i = 0; i < 5; i++) {
            const ctx = await browser.newContext({viewport: {width: 1080, height: 810}}); const p = await ctx.newPage();
            const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', {rate: 4});
            const t0 = Date.now(); await p.goto('file://' + path); await p.waitForFunction(() => document.documentElement.classList.contains('v3Ready')); t.push(Date.now() - t0); await ctx.close();
        }
        return t.sort((x, y) => x - y)[2];
    };
    const [fr, it] = [await time(frPath), await time(itPath)];
    const bf = statSync(frPath).size, bi = statSync(itPath).size;
    note(`crit 12: mediaan laadtijd (5 runs, CPU 4x) Frankrijk ${fr} ms, Italie ${it} ms, verhouding ${(fr / it).toFixed(2)}; bytes ${bf} vs ${bi}`);
    check(fr <= it * 1.15, 'crit 12: mediane laadtijd <= 1,15 x Italie');
    check(bf <= bi, 'crit 12: bytes <= Italie');
}

await browser.close();
console.log(fails.length ? `\n${fails.length} FOUT(EN)` : '\nalles OK');
process.exit(fails.length ? 1 : 0);
