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
const [frPath, itPath] = args.filter(a => !a.startsWith('--') && a !== flag('--shots') && a !== flag('--only')).map(p => resolve(p));
// BL-083: --only <lijst> draait alleen de genoemde onderdelen (les, concept, stempels, rivieren, reis); zonder lijst alles.
const ONLY = (flag('--only') || '').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);
if (!frPath || !itPath) { console.error('gebruik: node tests/artifact/fr-browser.mjs <fr.html> <it.html> [--shots <map>] [--perf] [--only les,concept,...]'); process.exit(2); }
const SHOTS = flag('--shots'); if (SHOTS) mkdirSync(SHOTS, {recursive: true});
const PERF = args.includes('--perf');
const fails = [], notes = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'OK    ' : 'FOUT  ') + msg); };
const note = m => { notes.push(m); console.log('INFO  ' + m); };

const PROFILE = JSON.stringify({schema: 1, name: 'Ada', coverColor: 'riviera', favoritePizza: 'margherita'});
const browser = await chromium.launch();
// BL-084: een nagebootste visualViewport (eigen height en offsetTop, resize- en scroll-events); innerHeight blijft gelijk, zoals in iPadOS Safari.
const FAKE_VV = `const fake=new EventTarget();Object.defineProperties(fake,{width:{get:()=>innerWidth},height:{value:innerHeight,writable:true},offsetTop:{value:0,writable:true},offsetLeft:{value:0,writable:true},pageTop:{get(){return this.offsetTop}},pageLeft:{value:0},scale:{value:1}});Object.defineProperty(window,'visualViewport',{value:fake,configurable:true});window.__vv=(hh,t)=>{fake.height=hh==null?innerHeight:hh;fake.offsetTop=t||0;fake.dispatchEvent(new Event('resize'));fake.dispatchEvent(new Event('scroll'));};`;
async function open(path, w, h, touch = true, fakeVV = false) {
    const ctx = await browser.newContext({viewport: {width: w, height: h}, hasTouch: touch});
    if (fakeVV) await ctx.addInitScript(FAKE_VV);
    await ctx.addInitScript(`try{localStorage.setItem('topo-nino-profile-v1',${JSON.stringify(PROFILE)});localStorage.setItem('topo-nino-intro-v1','done');}catch(e){}`);
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.goto('file://' + path); await p.waitForFunction(() => document.documentElement.classList.contains('v3Ready'));
    if (process.env.FR_INJECT_CSS) await p.addStyleTag({content: readFileSync(process.env.FR_INJECT_CSS, 'utf8')}); // alleen voor mutatiebewijzen
    await p.waitForTimeout(500); return p;
}
const settle = p => p.waitForTimeout(450);

const SIZES = [[1080, 810], [810, 1080], [1440, 900]].slice(0, +process.env.FR_SIZES || 3); // FR_SIZES=1: alleen 1080x810 (mutatieproeven)
if (!ONLY.length || ONLY.includes('basis')) {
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

}
// ---- BL-083: lessen (crit. 3, 4, 5, 15) ----
// "Vrij" (contract): op het moment dat de vraag echt op het scherm staat geldt voor een punt: het midden en 8 punten op 12 px eromheen;
// voor een vlak of rivier: >= 95% van minstens 30 steekproefpunten in de vorm (binnen de kaart). Al die punten liggen in de zichtbare
// kaartruimte en het bovenste element daar hoort bij de kaart. Het vak van elk zichtbaar paneel telt mee, ook met pointer-events:none.
// Vindt de meting geen paneel, geen kaart of niet de verwachte vraag, dan is ze rood.
const FREE = () => {
    const vw = innerWidth, vh = innerHeight;
    // BL-084: het zichtbare scherm is het vak van de visualViewport (met een nagebootst toetsenbord kleiner dan innerHeight); punten erbuiten zijn niet vrij.
    const vv = window.visualViewport, scr = {l: vv ? vv.offsetLeft : 0, t: vv ? vv.offsetTop : 0, r: (vv ? vv.offsetLeft + vv.width : vw), b: (vv ? vv.offsetTop + vv.height : vh)};
    const visible = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
    const alpha = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const q = m[1].split(',').map(Number); return q.length > 3 ? q[3] : 1; };
    const out = {cur: state.mode === 'learn' ? (groupItems()[state.lessonIndex] || {}).id : state.current && state.current.id, panels: [], n: 0, free: 0, why: [], ok: false};
    const svg = document.querySelector('svg#map'), area = svg && svg.closest('.mapArea');
    if (!svg || !area || !visible(area)) { out.why.push('geen kaart'); return out; }
    const ar = area.getBoundingClientRect(), view = {l: Math.max(0, ar.left), t: Math.max(0, ar.top), r: Math.min(vw, ar.right), b: Math.min(vh, ar.bottom)};
    const sview = {l: Math.max(scr.l, ar.left), t: Math.max(scr.t, ar.top), r: Math.min(scr.r, ar.right), b: Math.min(scr.b, ar.bottom)}; // kaartruimte binnen het zichtbare scherm
    out.view = [sview.l, sview.t, sview.r, sview.b].map(Math.round); out.scr = [scr.l, scr.t, scr.r, scr.b].map(Math.round);
    const panels = [];
    for (const e of document.body.querySelectorAll('*')) {
        if (svg.contains(e) || e.contains(svg) || e.closest('svg') || !visible(e)) continue;
        const r = e.getBoundingClientRect();
        if (r.right <= view.l || r.left >= view.r || r.bottom <= view.t || r.top >= view.b || r.width * r.height > .4 * vw * vh) continue;
        const cs = getComputedStyle(e), own = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
        if (own || alpha(cs.backgroundColor) > .05 || cs.backgroundImage !== 'none' || /^(IMG|BUTTON|INPUT|CANVAS|SELECT)$/.test(e.tagName))
            panels.push({n: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + [...e.classList].join('.'), l: r.left, t: r.top, r: r.right, b: r.bottom});
    }
    out.panels = panels.map(q => q.n);
    out.stepCut = [...document.querySelectorAll('.v3LesBar .v3LesStepName')].filter(e => e.offsetWidth > 1 && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim()); // regie P2-3: stapnaam niet afgekapt
    { // BL-084 regie P2-1: de knoppen bij de kaart (zoom, Heel Frankrijk, Zoom op hoofdstuk) liggen niet over het getekende kaartvlak (de viewBox op het scherm)
        const m = svg.getScreenCTM(), vbx = svg.viewBox.baseVal, mr = {l: m.e, t: m.f, r: m.e + vbx.width * m.a, b: m.f + vbx.height * m.d};
        let worst = 0, nm = '';
        for (const b of document.querySelectorAll('.mapTools button, .mapTools .button')) { if (!visible(b)) continue; const r = b.getBoundingClientRect(), ow = Math.min(r.right, mr.r) - Math.max(r.left, mr.l), oh = Math.min(r.bottom, mr.b) - Math.max(r.top, mr.t); if (ow > 1 && oh > 1 && ow * oh > worst) { worst = ow * oh; nm = (b.textContent || b.id || '').trim().slice(0, 20); } }
        out.toolsOver = Math.round(worst); out.toolsName = nm;
    }
    for (const sel of ['#focusAnswerSheet', '#focusLearnBar']) {
        const e = document.querySelector(sel);
        if (e && visible(e)) {
            const r = e.getBoundingClientRect(); out.bar = {sel, l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height)};
            for (const b of e.querySelectorAll('.buttons .button')) if (visible(b)) { const q = b.getBoundingClientRect(); out.btnGap = Math.min(out.btnGap ?? 1e9, q.top - r.top, r.bottom - q.bottom); } // BL-084 regie P2-2: ruimte van de knoppen (Volgende) tot boven- en onderrand van de balk
            if (!panels.some(q => q.n.includes(sel))) panels.push({n: sel, l: r.left, t: r.top, r: r.right, b: r.bottom});
        }
    }
    const hit = (x, y) => {
        if (x < scr.l || x >= scr.r - 1 || y < scr.t || y >= scr.b - 1) return 'buiten het zichtbare scherm';
        if (x < view.l || x >= view.r - 1 || y < view.t || y >= view.b - 1) return 'buiten de kaartruimte';
        const q = panels.find(q => x >= q.l && x <= q.r && y >= q.t && y <= q.b); if (q) return 'onder ' + q.n;
        const t = document.elementsFromPoint(x, y)[0];
        if (!t || !(t === svg || svg.contains(t) || t === area || (area.contains(t) && t.contains(svg)))) return 'bedekt door ' + (t ? t.tagName.toLowerCase() + (t.id ? '#' + t.id : '') : 'niets');
        return null;
    };
    const item = out.cur && ITEMS.find(i => i.id === out.cur);
    if (!item) { out.why.push('geen huidige vraag'); return out; }
    const ctm = svg.getScreenCTM(), vb = svg.viewBox.baseVal, pts = [];
    out.scale = ctm.a;
    const cls = mapFeatureClass(item); out.cls = cls;
    if (cls === 'point') {
        const c = new DOMPoint(item.px, item.py).matrixTransform(ctm); pts.push([c.x, c.y]);
        for (let k = 0; k < 8; k++) pts.push([c.x + 12 * Math.cos(k * Math.PI / 4), c.y + 12 * Math.sin(k * Math.PI / 4)]);
    } else if (cls === 'river') {
        const el = svg.querySelector('[data-hit-id="' + item.id + '"]'); if (!el) { out.why.push('geen rivier'); return out; }
        const L = el.getTotalLength(), m = el.getScreenCTM();
        for (let k = 0; k <= 80; k++) { const p = el.getPointAtLength(L * k / 80); if (p.x < 0 || p.y < 0 || p.x > vb.width || p.y > vb.height) continue; const q = new DOMPoint(p.x, p.y).matrixTransform(m); pts.push([q.x, q.y]); }
    } else {
        const el = elements[item.id]; if (!el) { out.why.push('geen vorm'); return out; }
        const b = el.getBBox(), m = el.getScreenCTM();
        for (const g of [24, 40, 64]) {
            pts.length = 0;
            for (let i = 0; i <= g; i++) for (let j = 0; j <= g; j++) {
                const p = new DOMPoint(b.x + b.width * i / g, b.y + b.height * j / g);
                if (p.x < 0 || p.y < 0 || p.x > vb.width || p.y > vb.height) continue;
                let inside = false; try { inside = el.isPointInFill(p); } catch (e) {}
                if (inside) { const q = p.matrixTransform(m); if (q.x >= view.l && q.x < view.r - 1 && q.y >= view.t && q.y < view.b - 1) pts.push([q.x, q.y]); } // BL-084: alleen het deel buiten de kaartruimte (zoom) valt af; het deel buiten het scherm telt als niet vrij
            }
            if (pts.length >= 30) break;
        }
    }
    out.n = pts.length;
    for (const [x, y] of pts) { const w = hit(x, y); if (!w) out.free++; else if (out.why.length < 3 && !out.why.includes(w)) out.why.push(w); }
    out.ok = cls === 'point' ? out.n === 9 && out.free === 9 : out.n >= 30 && out.free / out.n >= .95;
    // Kaartaandeel (crit. 15): zichtbaar kaartoppervlak / scherm, en het deel van de vrije ruimte tussen de lesbalk en de kop dat de kaart vult.
    const sr = svg.getBoundingClientRect(), vis = Math.max(0, Math.min(sr.right, sview.r) - Math.max(sr.left, sview.l)) * Math.max(0, Math.min(sr.bottom, sview.b) - Math.max(sr.top, sview.t));
    out.mapShare = vis / (vw * vh);
    out.fillW = Math.min(sr.width, sview.r - sview.l) / (sview.r - sview.l); out.fillH = Math.min(sr.height, sview.b - sview.t) / (sview.b - sview.t);
    out.areaRect = [ar.left, ar.top, ar.width, ar.height].map(Math.round);
    return out;
};
const stable = async (p, ms = 140, max = 4000) => {
    let last = '', same = 0; const t0 = Date.now();
    while (Date.now() - t0 < max) {
        const s = await p.evaluate(() => { const m = document.querySelector('svg#map'), a = m && m.closest('.mapArea'), r = m ? m.getBoundingClientRect() : {}, b = document.querySelector('#focusAnswerSheet:not([hidden]),#focusLearnBar:not([hidden])'), q = b ? b.getBoundingClientRect() : {}; return [r.left, r.top, r.width, r.height, a && a.scrollLeft, a && a.scrollTop, q.top, q.height, (state.mode === 'learn' ? (groupItems()[state.lessonIndex] || {}).id : state.current && state.current.id)].map(x => typeof x === 'number' ? Math.round(x) : x).join(); });
        if (s === last) { if (++same >= 2) return true; } else { same = 0; last = s; }
        await p.waitForTimeout(ms);
    }
    return false;
};
// BL-084 crit 6 en UI: lettergrootte, afkapping, overlap en contrast van de leerlingtekst (leerwoord, vraag, melding) en de delen van het antwoordblad.
const TXT = () => {
    const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > .05; };
    const pick = sels => { for (const s of sels) for (const e of document.querySelectorAll(s)) if (vis(e) && (e.textContent || '').trim()) return e; return null; };
    const lum = c => { const q = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; };
    const rgba = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return [255, 255, 255, 0]; const q = m[1].split(',').map(Number); return [q[0], q[1], q[2], q.length > 3 ? q[3] : 1]; };
    const contrast = e => { // achtergrond: de lagen van binnen naar buiten over wit samengesteld (benadering; kaart of foto eronder telt niet mee)
        const fg = rgba(getComputedStyle(e).color); let bg = [255, 255, 255];
        const layers = []; for (let n = e; n; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c[3] > 0) layers.push(c); }
        for (const c of layers.reverse()) bg = bg.map((v, i) => c[i] * c[3] + v * (1 - c[3]));
        const a = lum(fg.slice(0, 3)), b = lum(bg), hi = Math.max(a, b), lo = Math.min(a, b); return (hi + .05) / (lo + .05);
    };
    // afgekapt = de inhoud is groter dan het vak EN het vak knipt (overflow niet visible); een lettertype dat iets hoger is dan zijn regelhoogte telt niet
    const clipped = e => { const cs = getComputedStyle(e); return (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible') || (e.scrollHeight > e.clientHeight + 1 && cs.overflowY !== 'visible'); };
    const info = e => e && {fs: parseFloat(getComputedStyle(e).fontSize), txt: e.textContent.trim().slice(0, 140), cut: clipped(e), cr: contrast(e), box: (r => [r.left, r.top, r.right, r.bottom].map(Math.round))(e.getBoundingClientRect())};
    const disc = typeof state !== 'undefined' && !!(state.route && state.route.active && state.route.active.kind === 'discover'), pr = info(pick(['#focusAnswerSheet #prompt', '#quiz #prompt'])); // Ontdekken: het woord in de balk is het leerwoord
    const out = {learn: info(pick(['#focusLearnBar #learnPrompt', '#learnPrompt'])) || (disc ? pr : null), prompt: disc ? null : pr, message: info(pick(['#focusAnswerSheet #message', '#quiz #message'])), ui: []};
    const sheet = document.querySelector('#focusAnswerSheet:not([hidden])') || document.querySelector('#focusLearnBar:not([hidden])') || document.querySelector('#quiz');
    if (sheet) {
        const sb = sheet.getBoundingClientRect(), parts = ['#prompt', '#message', '#inputWrap:not(.hidden) #answer', '#check', '.buttons .button', '#learnPrompt', '#learnNext', '#ninoGoldHead .ninoGoldBadge', '#ninoGoldCount'].map(q => [...sheet.querySelectorAll(q)]).flat().filter(vis);
        const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, nm = e => e.id || e.className || e.tagName;
        if (sheet.scrollHeight > sheet.clientHeight + 1 || sheet.scrollWidth > sheet.clientWidth + 1) out.ui.push('blad loopt over (' + sheet.scrollWidth + 'x' + sheet.scrollHeight + ' in ' + sheet.clientWidth + 'x' + sheet.clientHeight + ')');
        for (const a of parts) { const r = box(a); if (r[0] < sb.left - 1 || r[2] > sb.right + 1 || r[1] < sb.top - 1 || r[3] > sb.bottom + 1) out.ui.push(nm(a) + ' buiten het blad'); if (/^(prompt|message|learnPrompt|ninoGoldCount)$/.test(a.id)) { if (clipped(a)) out.ui.push(nm(a) + ' afgekapt'); const rg = document.createRange(); rg.selectNodeContents(a); const t = rg.getBoundingClientRect(); if (t.width > 0 && (t.left < sb.left - 1 || t.right > sb.right + 1 || t.top < sb.top - 1 || t.bottom > sb.bottom + 1)) out.ui.push(nm(a) + ' tekst buiten het blad'); } }
        for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = box(parts[i]), b = box(parts[j]); if (!parts[i].contains(parts[j]) && !parts[j].contains(parts[i]) && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1) out.ui.push(nm(parts[i]) + ' over ' + nm(parts[j])); }
    }
    out.pageW = document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;
    return out;
};
const LES_FORMATS = [[1080, 810, true, 'aanraking'], [810, 1080, true, 'aanraking'], [1440, 900, true, 'aanraking'], [1440, 900, false, 'muis'], [1366, 1024, true, 'aanraking'], [1280, 800, true, 'aanraking']];
// BL-084 regie P2-1: 1366x1024 (iPad 13 inch liggend) en 1280x800 zijn de krapste formaten voor de kaartknoppen van Aanwijzen (marge naast de kaart).
// Alle hoofdstukken behaald. De stempelmeldingen die daardoor komen (een voor een) worden eerst weggeklikt, zodat ze niet midden in een les
// over de kaart vallen. (Opnieuw laden helpt niet: de bewaarde voortgang wordt bij het laden gecontroleerd en valt dan terug.)
const lesOpen = async (w, h, touch, path = frPath, fakeVV = false) => {
    const p = await open(path, w, h, touch, fakeVV);
    await p.evaluate(() => { for (const c of TopoCore.lands.fr.CHAPTERS) TopoRoute.record(state.route, c.id).stage = 3; persist(); });
    for (let k = 0, idle = 0; k < 40 && idle < 3; k++) { await p.waitForTimeout(350); if (await dismiss(p)) idle = 0; else idle++; }
    return p;
};
const lesBegin = (p, id, kind) => p.evaluate(([id, kind]) => { TOPO_V3.go('reis'); state.route.active = null; startRouteLesson(id, kind); const a = state.route.active; return !!a && a.chapterId === id && a.kind === kind; }, [id, kind]);
const nextBtn = (p, re) => p.getByRole('button', {name: re}).first();
const NEXT = /Volgende|Bekeken/;
// Beloningsvensters (pizza, stempel) leggen zich bewust over de kaart: sluit ze met een echte klik voordat de volgende vraag gemeten wordt.
const dismiss = async p => {
    // De postmelding ("Post voor jou!") schuift na 4 s zelf weg; wacht daarop (alleen als ze er is).
    await p.locator('.v3PostCard').first().waitFor({state: 'hidden', timeout: 9000}).catch(() => {});
    for (let k = 0; k < 10; k++) {
        const m = p.locator('.earnedMoment:visible').first();
        if (await m.count()) { await m.getByRole('button', {name: 'Later'}).click({timeout: 3000}).catch(() => {}); await p.waitForTimeout(250); continue; }
        const d = p.locator('dialog[open], [role=dialog]:not([hidden])').filter({visible: true}).first();
        if (!await d.count()) return k;
        const b = d.locator('button:visible').last();
        if (await b.count()) await b.click({timeout: 3000}).catch(() => {}); else await p.keyboard.press('Escape');
        await p.waitForTimeout(300);
    }
    return 10;
};
// Doorloopt één hoofdstuk in één lesvorm; zet de metingen in `rows`. `answer`: null (discover), 'goed' of 'fout'.
async function lesRun(p, id, kind, answer, rows, tag, shot) {
    const ch = await p.evaluate(id => TopoCore.lands.fr.CHAPTERS.find(c => c.id === id).itemIds, id);
    if (!await lesBegin(p, id, kind)) { rows.push({tag, id, kind, step: 'start', ok: false, why: ['les startte niet'], panels: []}); return; }
    await stable(p);
    const seen = new Set();
    const total = kind === 'gold' ? ch.length * 2 : ch.length; // goud: elke plek twee keer, aanwijzen en schrijven
    for (let n = 0; n < total; n++) {
        // Na zes vragen (pizzameter) staat er een pauzescherm; 'Volgende ronde' zet dezelfde ronde voort.
        let pauseY = null; // BL-084 crit 5: staat de pagina na een echte klik op 'Volgende ronde' weer bovenaan?
        for (let k = 0; k < 3; k++) { const pb = p.getByRole('button', {name: /Volgende ronde/}).first(); if (await pb.count() && await pb.isVisible()) { await pb.click({timeout: 4000}); await p.waitForTimeout(600); pauseY = await p.evaluate(() => Math.max(window.scrollY, document.scrollingElement.scrollTop)); } else break; }
        await stable(p); const r = await p.evaluate(FREE); Object.assign(r, {tag, id, kind, step: 'vraag', n_q: n, pauseY}); r.txt = await p.evaluate(TXT);
        if (kind === 'gold') r.goldBad = (await p.evaluate(GOLDGEO)).bad;
        const name = r.cur && await p.evaluate(c => (ITEMS.find(i => i.id === c) || {}).name, r.cur);
        const prompt = kind === 'discover' ? await p.evaluate(() => (document.querySelector('#focusAnswerSheet #prompt, #focusLearnBar #learnPrompt, #prompt')?.textContent || '').trim()) : null;
        const mode0 = kind === 'gold' ? await p.evaluate(() => state.questionMode) : '', key = r.cur + ':' + mode0;
        r.expectOk = !!r.cur && ch.includes(r.cur) && !seen.has(key) && (kind !== 'discover' || prompt === name);
        if (r.cur) seen.add(key); rows.push(r);
        if (shot) await shot(r, n);
        if (kind === 'discover') { await nextBtn(p, /Bekeken/).click({timeout: 5000}); continue; }
        const mode = await p.evaluate(() => state.questionMode); r.mode = mode;
        if (mode === 'write') {
            const typed = answer === 'goed' ? name : (name === 'Atlantische Oceaan' ? 'Golf van Biskaje' : 'xx'); // fout: de langste melding hoort erbij
            await p.locator('#answer:visible').fill(typed); await p.locator('#check:visible').click({timeout: 5000});
        } else await p.evaluate(a => grade(a === 'goed', a === 'goed' ? state.current : ITEMS.find(i => i.id !== state.current.id && mapFeatureClass(i) === 'point')), answer);
        await p.waitForTimeout(150); await dismiss(p);
        await stable(p); const r2 = await p.evaluate(FREE); Object.assign(r2, {tag, id, kind, step: answer, mode, n_q: n, expectOk: r2.cur === r.cur}); r2.txt = await p.evaluate(TXT); r2.name = name;
        if (kind === 'gold') r2.goldBad = (await p.evaluate(GOLDGEO)).bad;
        rows.push(r2); if (shot) await shot(r2, n);
        if (n < total - 1) { await dismiss(p); await nextBtn(p, NEXT).click({timeout: 5000}); }
    }
}
const lesSummary = (rows, tag, touch = true) => {
    const sel = rows.filter(r => r.tag === tag), bad = sel.filter(r => !r.ok || !r.expectOk || !(r.bar || r.panels.length || !touch) || (r.goldBad && r.goldBad.length));
    return {n: sel.length, bad, vraag: sel.filter(r => r.step === 'vraag').length};
};
// Goudronde: de kop (badge en teller) mag niet onder of over het invoerveld, de vraag, de melding of de knoppen liggen en blijft in het antwoordblad.
const GOLDGEO = () => {
    const head = document.querySelector('#ninoGoldHead:not([hidden])'), sheet = head && (head.closest('#focusAnswerSheet') || head.closest('#quiz') || head.parentElement); // muisindeling: geen balk, het zijpaneel (#quiz) is het blad
    if (!head || !sheet) return {head: false, bad: ['geen goudkop']};
    const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
    const parts = [...head.children].filter(vis), others = ['#prompt', '#message', '#inputWrap:not(.hidden)', '.buttons'].map(q => [...sheet.querySelectorAll(q)]).flat().filter(vis);
    const bad = [], sb = box(sheet), nm = a => a.id || a.className || a.tagName;
    for (const a of parts) {
        const r = box(a), n = nm(a);
        if (r[0] < sb[0] - 1 || r[2] > sb[2] + 1 || r[1] < sb[1] - 1 || r[3] > sb[3] + 1) bad.push(n + ' buiten het blad');
        for (const o of others) if (hit(r, box(o))) bad.push(n + ' over ' + (o.id || o.className));
        if (a.scrollWidth > a.clientWidth + 1) bad.push(n + ' afgekapt');
    }
    // Alle zichtbare delen van het blad onderling (stand na het antwoord): melding, vraag, invoerveld, Controleer en knoppen, badge en teller.
    const all = [...parts, ...others, ...['#answer', '#check', '.buttons .button'].map(q => [...sheet.querySelectorAll(q)]).flat().filter(vis)];
    for (let i = 0; i < all.length; i++) {
        const a = all[i];
        if (a.id === 'message') { const r = box(a); if (r[0] < sb[0] - 1 || r[2] > sb[2] + 1 || r[1] < sb[1] - 1 || r[3] > sb[3] + 1) bad.push(nm(a) + ' buiten het blad'); if (a.scrollHeight > a.clientHeight + 1) bad.push(nm(a) + ' afgekapt (hoogte)'); }
        for (let j = i + 1; j < all.length; j++) { const b = all[j]; if (a.contains(b) || b.contains(a)) continue; if (hit(box(a), box(b))) bad.push(nm(a) + ' over ' + nm(b)); }
    }
    const bh = box(sheet); if (sheet.id === 'focusAnswerSheet' && bh[3] - bh[1] > 132.5) bad.push('balk hoger dan 132 px (' + Math.round(bh[3] - bh[1]) + ')');
    return {head: true, bad, parts: parts.length};
};
const range = a => a.length ? Math.max(...a) - Math.min(...a) : NaN;
if (want('les')) {
    const lesAll = {};
    // FR_LESFMT (indexen) en FR_LESKIND (ontdekken,schrijven,aanwijzen,leren) beperken de run bij het ontwikkelen; zonder env alles.
    const fmts = (process.env.FR_LESFMT || '0,1,2,3,4,5').split(',').map(Number), kinds = (process.env.FR_LESKIND || 'ontdekken,schrijven,aanwijzen,leren,goud,toets').split(',');
    for (const [w, h, touch, label] of LES_FORMATS.filter((_, i) => fmts.includes(i))) {
        const p = await lesOpen(w, h, touch), chapters = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => c.id)), rows = [];
        if (kinds.includes('ontdekken')) for (const id of chapters) await lesRun(p, id, 'discover', null, rows, 'ontdekken');
        if (kinds.includes('schrijven')) for (const id of chapters) await lesRun(p, id, 'write', 'goed', rows, 'schrijven-goed');
        if (kinds.includes('schrijven')) for (const id of chapters) await lesRun(p, id, 'write', 'fout', rows, 'schrijven-fout');
        if (kinds.includes('aanwijzen')) for (const id of chapters) await lesRun(p, id, 'point', 'goed', rows, 'aanwijzen');
        if (kinds.includes('aanwijzen')) for (const id of chapters) await lesRun(p, id, 'point', 'fout', rows, 'aanwijzen-fout'); // BL-084 crit 4: ook na een fout antwoord
        // Gouden proef (alle hoofdstukken, aanwijzen en schrijven door elkaar) en toets (Alles, Beide, 20 vragen): vrij op elke vraag.
        if (kinds.includes('goud')) for (const id of chapters) await lesRun(p, id, 'gold', 'goed', rows, 'goud');
        if (kinds.includes('goud')) for (const id of chapters) await lesRun(p, id, 'gold', 'fout', rows, 'goud-fout');
        if (kinds.includes('toets')) {
            await dismiss(p); await p.evaluate(() => { state.route.active = null; TOPO_V3.go('toets'); }); await p.waitForTimeout(600);
            for (const name of ['Beide', '20']) await p.locator('button', {hasText: new RegExp('^' + name + '$')}).first().click({timeout: 4000}).catch(() => {});
            await p.locator('button.v3Start').first().click({timeout: 5000}); await p.waitForTimeout(800);
            for (let n = 0; n < 20; n++) {
                await stable(p); const r = await p.evaluate(FREE); Object.assign(r, {tag: 'toets', id: 'toets', kind: 'exam', step: 'vraag', n_q: n, mode: await p.evaluate(() => state.questionMode)});
                r.expectOk = !!r.cur && await p.evaluate(() => state.mode === 'exam'); r.txt = await p.evaluate(TXT); rows.push(r);
                if (r.mode === 'write') { const nm = await p.evaluate(c => (ITEMS.find(i => i.id === c) || {}).name, r.cur); await p.locator('#answer:visible').fill(nm); await p.locator('#check:visible').click({timeout: 5000}); }
                else await p.evaluate(() => grade(true, state.current));
                await p.waitForTimeout(150); await dismiss(p);
                if (n < 19) { await stable(p); const r2 = await p.evaluate(FREE); Object.assign(r2, {tag: 'toets', id: 'toets', kind: 'exam', step: 'goed', n_q: n, expectOk: r2.cur === r.cur}); r2.txt = await p.evaluate(TXT); rows.push(r2); await nextBtn(p, NEXT).click({timeout: 5000}); }
            }
        }
        // vrij Leren (Oefenen > Ontdekken): elke plek van een groep
        if (kinds.includes('leren')) for (const id of chapters) {
            await dismiss(p); await p.evaluate(g => { state.route.active = null; TOPO_V3.go('oefenen'); TOPO_V3.shell.practice('learn', g); }, id); await stable(p);
            const ids = await p.evaluate(() => groupItems().map(i => i.id)), seen = new Set();
            for (let n = 0; n < ids.length; n++) {
                await stable(p); const r = await p.evaluate(FREE); Object.assign(r, {tag: 'leren', id, kind: 'learn', step: 'vraag', n_q: n}); r.txt = await p.evaluate(TXT); r.expectOk = ids.includes(r.cur) && !seen.has(r.cur); seen.add(r.cur); rows.push(r);
                await nextBtn(p, /Volgende|Bekeken/).click({timeout: 5000});
            }
        }
        lesAll[label + w] = rows;
        const tot = {ontdekken: 44, 'schrijven-goed': 88, 'schrijven-fout': 88, aanwijzen: 88, 'aanwijzen-fout': 88, leren: 44};
        // Goud meet beide vormen: 88 vragen (44 plekken x aanwijzen en schrijven), 44 van elk; ontbreekt een vorm of een vraag, dan is dit rood.
        if (kinds.includes('goud')) {
            const g = rows.filter(r => r.tag === 'goud' && r.step === 'vraag'), nw = g.filter(r => r.mode === 'write').length, np = g.filter(r => r.mode === 'point').length;
            check(nw === 44 && np === 44, `crit 5: goud ${w}x${h} ${label}: schrijven en aanwijzen allebei gemeten (aanwijzen ${np}, schrijven ${nw}, verwacht 44 en 44)`);
            check(g.length > 0 && g.every(r => r.goldBad && r.goldBad.length === 0), `crit 5: goud ${w}x${h} ${label}: badge en teller overlappen niets en blijven in het blad (${g.filter(r => !r.goldBad || r.goldBad.length).length} vragen fout${g.find(r => !r.goldBad || r.goldBad.length) ? ' bv. ' + JSON.stringify(g.find(r => !r.goldBad || r.goldBad.length).goldBad) : ''})`);
        }
        if (kinds.includes('goud')) {
            // Stand NA het antwoord (goed en fout): melding, invoerveld, badge, teller en knoppen raken elkaar niet.
            for (const tg of ['goud', 'goud-fout']) {
                const na = rows.filter(r => r.tag === tg && r.step !== 'vraag'), nw = na.filter(r => r.mode === 'write').length;
                check(nw === 44 && na.every(r => r.goldBad && r.goldBad.length === 0), `crit 5: ${tg} ${w}x${h} ${label}: na het antwoord raakt de melding niets (${nw} schrijfvragen, ${na.filter(r => !r.goldBad || r.goldBad.length).length} fout${na.find(r => !r.goldBad || r.goldBad.length) ? ' bv. ' + JSON.stringify(na.find(r => !r.goldBad || r.goldBad.length).goldBad) : ''})`);
            }
        }
        for (const k of ['goud', 'toets']) if (kinds.includes(k)) { const s = lesSummary(rows, k, touch), q = s.vraag; check(q >= 12 && s.bad.length === 0, `crit 5: ${k} ${w}x${h} ${label}: ${s.n - s.bad.length}/${s.n} metingen vrij over ${q} vragen (aanwijzen en schrijven door elkaar: ${[...new Set(rows.filter(r => r.tag === k).map(r => r.mode))].join('+')})${s.bad.length ? ' bv. ' + JSON.stringify(s.bad.slice(0, 3).map(r => [r.id, r.cur, r.step, r.why, r.expectOk])) : ''}`); }
        for (const tag of Object.keys(tot).filter(t => kinds.includes(t.split('-')[0]))) {
            const s = lesSummary(rows, tag, touch), crit = tag === 'ontdekken' || tag === 'leren' ? 'crit 3' : tag.startsWith('schrijven') ? 'crit 4' : 'crit 5';
            check(s.n === tot[tag] && s.bad.length === 0, `${crit}: ${tag} ${w}x${h} ${label}: ${s.n - s.bad.length}/${tot[tag]} metingen vrij (gemeten ${s.n}; ${s.vraag} vragen)${s.bad.length ? ' bv. ' + JSON.stringify(s.bad.slice(0, 4).map(r => [r.id, r.cur, r.step, r.why, r.expectOk, r.panels.length]) ) : ''}`);
        }
        // crit 5: balk op één plek, hoogte en schaal
        for (const key of ['ontdekken', 'schrijven', 'aanwijzen', 'leren'].filter(k => kinds.includes(k))) {
            const sel = rows.filter(r => r.tag.startsWith(key) && r.bar);
            if (!touch) { check(true, `crit 5: ${key} ${label}${w}: muisindeling zonder balk (zijpaneel), niet gemeten`); continue; }
            const maxH = {schrijven: 132, aanwijzen: 104, ontdekken: 104, leren: 72}[key]; // BL-084 B: de balk heeft precies deze hoogte (104 / 132 / 72)
            check(sel.length > 0 && range(sel.map(r => r.bar.t)) <= 1 && range(sel.map(r => r.bar.h)) <= 1 && range(sel.map(r => r.bar.l)) <= 1 && Math.abs(sel[0].bar.h - maxH) <= 1, `crit 5: ${key} ${w}x${h}: balk één plaats en hoogte (t ${sel.length ? [Math.min(...sel.map(r => r.bar.t)), Math.max(...sel.map(r => r.bar.t))] : '-'}, h ${sel.length ? [Math.min(...sel.map(r => r.bar.h)), Math.max(...sel.map(r => r.bar.h))] : '-'}, hoogte ${maxH})`);
            const groups = {}; for (const r of sel) (groups[key === 'ontdekken' || key === 'leren' ? r.id : 'alle'] ||= []).push(r.scale);
            const worst = Math.max(0, ...Object.values(groups).map(a => (Math.max(...a) - Math.min(...a)) / Math.min(...a)));
            check(worst <= .005, `crit 5: ${key} ${w}x${h}: kaartschaal gelijk per ${key === 'ontdekken' || key === 'leren' ? 'hoofdstuk' : 'lesvorm'} (max afwijking ${(worst * 100).toFixed(2)}%)`);
        }
        // crit 15: kaartaandeel
        for (const key of ['ontdekken', 'schrijven', 'aanwijzen', 'leren'].filter(k => kinds.includes(k))) {
            const sel = rows.filter(r => r.tag.startsWith(key) && r.step === 'vraag'); if (!sel.length) continue;
            const mean = f => sel.reduce((s, r) => s + f(r), 0) / sel.length, fill = Math.min(...sel.map(r => Math.max(r.fillW, r.fillH)));
            note(`crit 15: ${key} ${w}x${h} ${label}: kaart ${(mean(r => r.mapShare) * 100).toFixed(0)}% van het scherm, vult minstens ${(fill * 100).toFixed(0)}% van de vrije breedte of hoogte`);
            check(fill >= .9, `crit 15: ${key} ${w}x${h} ${label}: kaart vult >= 90% van de vrije breedte of hoogte (${(fill * 100).toFixed(0)}%)`);
        }
        // ---- BL-084 crit 4-7 en UI ----
        {
            const T = `BL-084 ${w}x${h} ${label}`, sh = rows.filter(r => r.txt);
            if (touch && kinds.includes('goud')) { // goud: de balk is 104 px bij aanwijzen en 132 px bij schrijven, op één plaats
                for (const [mode, hh] of [['point', 104], ['write', 132]]) {
                    const g = rows.filter(r => r.tag.startsWith('goud') && r.bar && r.mode === mode);
                    check(g.length > 0 && range(g.map(r => r.bar.t)) <= 1 && range(g.map(r => r.bar.h)) <= 1 && g.every(r => Math.abs(r.bar.h - hh) <= 1), `crit 4: ${T}: goud ${mode === 'point' ? 'aanwijzen' : 'schrijven'}: balk ${hh} px op één plaats (${g.length} metingen, h ${g.length ? [Math.min(...g.map(r => r.bar.h)), Math.max(...g.map(r => r.bar.h))] : '-'}, t ${g.length ? [Math.min(...g.map(r => r.bar.t)), Math.max(...g.map(r => r.bar.t))] : '-'})`);
                }
            }
            if (touch && kinds.includes('goud')) { // regie P2-2: in goud aanwijzen staat Volgende niet tegen de rand van de balk (>= 8 px boven en onder)
                const g = rows.filter(r => r.tag.startsWith('goud') && r.bar && r.mode === 'point' && r.btnGap != null), bad = g.filter(r => r.btnGap < 8);
                check(g.length > 0 && bad.length === 0, `crit 4: ${T}: goud aanwijzen: knoppen >= 8 px van boven- en onderrand van de balk (${g.length - bad.length}/${g.length}, laagste ${g.length ? Math.round(Math.min(...g.map(r => r.btnGap))) : '-'} px)`);
            }
            if (touch && kinds.includes('aanwijzen')) { // de naam van de gevraagde plek blijft na een fout antwoord leesbaar
                const f = rows.filter(r => r.tag === 'aanwijzen-fout' && r.step === 'fout'), bad = f.filter(r => !(r.txt.message && r.txt.message.txt.includes(r.name) && !r.txt.message.cut));
                check(f.length === 44 && bad.length === 0, `crit 4: ${T}: na een fout antwoord staat de naam van de gevraagde plek leesbaar in de melding (${f.length - bad.length}/${f.length}${bad[0] ? ', bv. ' + bad[0].name + ': ' + JSON.stringify(bad[0].txt.message) : ''})`);
            }
            if (kinds.includes('goud')) { // crit 5: de pagina staat na 'Volgende ronde' weer bovenaan
                const pz = rows.filter(r => r.pauseY != null);
                check(pz.length >= 1 && pz.every(r => r.pauseY === 0), `crit 5: ${T}: na elke pauze staat de pagina bovenaan (${pz.length} pauzes, scrollY ${pz.length ? [Math.min(...pz.map(r => r.pauseY)), Math.max(...pz.map(r => r.pauseY))] : '-'})`);
            }
            // crit 6: leerlingtekst groter. leerwoord >= 28, vraag >= 22, melding >= 16 (goud schrijven >= 14)
            const fsBad = [], cnt = {learn: 0, prompt: 0, message: 0};
            for (const r of sh) {
                const goudW = r.tag.startsWith('goud') && r.mode === 'write';
                for (const [k, min] of [['learn', 28], ['prompt', 22], ['message', goudW ? 14 : 16]]) { const e = r.txt[k]; if (!e) continue; cnt[k]++; if (e.fs < min) fsBad.push([r.tag, r.cur, r.step, k, e.fs, e.txt.slice(0, 30)]); }
            }
            const wantK = {learn: kinds.includes('ontdekken') || kinds.includes('leren'), prompt: kinds.includes('schrijven') || kinds.includes('aanwijzen'), message: kinds.includes('schrijven') || kinds.includes('aanwijzen')};
            check(fsBad.length === 0 && Object.entries(cnt).every(([k, n]) => !wantK[k] || n > 0), `crit 6: ${T}: leerwoord >= 28, vraag >= 22, melding >= 16 px (gemeten ${JSON.stringify(cnt)}; te klein: ${fsBad.length}${fsBad[0] ? ' bv. ' + JSON.stringify(fsBad[0]) : ''})`);
            const cutSteps = rows.filter(r => r.stepCut && r.stepCut.length);
            check(cutSteps.length === 0, `regie P2-3: ${T}: stapnamen in de lesbalk zijn niet afgekapt (${cutSteps.length} metingen${cutSteps[0] ? ', bv. ' + JSON.stringify(cutSteps.map(r => [r.tag, r.id, r.n_q, r.step, r.stepCut])) : ''})`);
            const uiBad = sh.filter(r => (r.txt.ui && r.txt.ui.length) || !r.txt.pageW || ['learn', 'prompt', 'message'].some(k => r.txt[k] && (r.txt[k].cut || r.txt[k].fs < 13 || r.txt[k].cr < 4.5)));
            check(uiBad.length === 0, `UI: ${T}: geen afgekapte of overlappende tekst, contrast >= 4,5, niets onder 13 px (${sh.length} schermen, ${uiBad.length} fout${uiBad[0] ? ' bv. ' + JSON.stringify([uiBad[0].tag, uiBad[0].cur, uiBad[0].step, uiBad[0].txt.ui, ['learn', 'prompt', 'message'].map(k => uiBad[0].txt[k] && [uiBad[0].txt[k].fs, uiBad[0].txt[k].cut, +uiBad[0].txt[k].cr.toFixed(1)])]) : ''})`);
            // BL-084 regie P2-1: knoppen bij de kaart (Aanwijzen) liggen niet over het getekende kaartvlak, op elk aanraakformaat
            if (touch && kinds.includes('aanwijzen')) {
                const a = rows.filter(r => r.tag.startsWith('aanwijzen') && r.step === 'vraag'), bad = a.filter(r => r.toolsOver > 0);
                check(a.length > 0 && bad.length === 0, `crit 7: ${T}: Aanwijzen: kaartknoppen liggen niet over de kaart (${a.length - bad.length}/${a.length}${bad[0] ? ', bv. ' + JSON.stringify([bad[0].cur, bad[0].toolsName, bad[0].toolsOver + ' px2']) : ''})`);
            }
            // crit 7: kaartregel K1 (Aanwijzen: kaart >= 35% van het scherm op de aanraakformaten; muis >= 24% als open punt)
            if (kinds.includes('aanwijzen')) {
                const a = rows.filter(r => r.tag.startsWith('aanwijzen') && r.mapShare != null), minShare = Math.min(...a.map(r => r.mapShare)), minFill = Math.min(...a.map(r => Math.max(r.fillW, r.fillH)));
                const need = touch ? .35 : .24;
                if (touch && w >= 1280 && w !== 1440) { note(`crit 7: ${T}: Aanwijzen: kaart ${(minShare * 100).toFixed(1)}% van het scherm (buiten de drie formaten van het contract: alleen gemeld, geen 35%-eis; open punt)`); check(a.length > 0 && minFill >= .9, `crit 7: ${T}: Aanwijzen: kaart vult >= 90% van de vrije breedte of hoogte (laagste ${(minFill * 100).toFixed(0)}%)`); } else
                check(a.length > 0 && minShare >= need - 1e-9 && minFill >= .9, `crit 7: ${T}: Aanwijzen: kaart >= ${(need * 100).toFixed(0)}% van het scherm (laagste ${(minShare * 100).toFixed(1)}%) en >= 90% van de vrije breedte of hoogte (laagste ${(minFill * 100).toFixed(0)}%)${touch ? '' : ' [muis: open punt, geen 35%]'}`);
            }
        }
        check(p.errs.length === 0, `crit 3-5: ${w}x${h} ${label} geen fouten ${JSON.stringify(p.errs.slice(0, 3))}`);
        await p.context().close();
    }
}


// ---- BL-084 crit 2 en 3: Namen schrijven met het schermtoetsenbord open (nagebootst) ----
// De zichtbare hoogte is die van de nagebootste visualViewport: 410 px op 1080x810 en 760 px op 810x1080 (toetsenbord 400 en 320 px, aanname A1),
// elk met offsetTop 0 en 100. Per plek: vraag, na het antwoord (toetsenbord nog open, het veld heeft dan vaak geen focus meer) en gesloten.
const KBGEO = () => {
    const vv = window.visualViewport, scr = {l: vv.offsetLeft, t: vv.offsetTop, r: vv.offsetLeft + vv.width, b: vv.offsetTop + vv.height};
    const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const box = sel => { const e = [...document.querySelectorAll(sel)].find(vis); if (!e) return null; const q = e.getBoundingClientRect(); return {l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height}; };
    const out = {scr: [scr.l, scr.t, scr.r, scr.b], bad: []};
    const sheet = box('#focusAnswerSheet'), area = box('.mapArea'), svg = box('svg#map'), field = box('#focusAnswerSheet #answer'), check = box('#focusAnswerSheet #check');
    const text = box('#focusAnswerSheet #message') || box('#focusAnswerSheet #prompt');
    out.sheet = sheet; out.area = area; out.field = field; out.check = check; out.text = text;
    out.mapH = svg ? svg.h : 0; out.areaH = area ? area.h : 0;
    const inside = (b, n) => { if (b && (b.t < scr.t - 1 || b.b > scr.b + 1 || b.l < scr.l - 1 || b.r > scr.r + 1)) out.bad.push(n + ' buiten het zichtbare vak'); };
    for (const [b, n] of [[sheet, 'balk'], [text, 'vraag of melding'], [field, 'veld'], [check, 'Controleer'], [svg, 'kaart']]) inside(b, n);
    const hit = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
    for (const [a, an, b, bn] of [[text, 'tekst', field, 'veld'], [text, 'tekst', check, 'Controleer'], [field, 'veld', check, 'Controleer'], [area, 'kaart', sheet, 'balk']]) if (hit(a, b)) out.bad.push(an + ' over ' + bn);
    const m = document.querySelector('svg#map').getScreenCTM(); out.scale = m.a;
    out.focus = document.activeElement && document.activeElement.id; out.val = (document.querySelector('#focusAnswerSheet #answer') || {}).value;
    out.kb = document.body.dataset.focusKeyboard; out.frKb = document.body.dataset.frKb;
    { // regie P1-2: de gevraagde stip (alleen een punt) is op het scherm minstens 14 px; landnamen op de kaart zijn weg
        const c = typeof state !== 'undefined' && state.current, el = c && typeof elements !== 'undefined' ? elements[c.id] : null;
        out.dot = el && el.tagName === 'circle' ? el.getBoundingClientRect().width : null;
        out.names = [...document.querySelectorAll('svg#map text')].filter(vis).length;
    }
    return out;
};
const KBH = {1080: 410, 810: 760}, KBMIN = {1080: 240, 810: 400};
async function kbRun(w, h, top, answer, {gold = false, exam = false} = {}) {
    const p = await lesOpen(w, h, true, frPath, true), rows = [], kbh = KBH[w], tagBase = `${w}x${h}@${top}`;
    const chapters = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => c.id));
    const close = async () => { await p.evaluate(() => { window.__vv(null, 0); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }); await stable(p); };
    const open_ = async () => { await p.locator('#answer:visible').focus(); await p.evaluate(([a, b]) => window.__vv(a, b), [kbh, top]); await stable(p); };
    const measure = async (stand, extra) => { const r = await p.evaluate(FREE), g = await p.evaluate(KBGEO); Object.assign(r, {tag: tagBase, answer, stand, geo: g}, extra); rows.push(r); return r; };
    const place = async (seen, ch, key) => { // een schrijfvraag (de huidige) met toetsenbord
        const cur = await p.evaluate(() => state.current && state.current.id), name = await p.evaluate(c => (ITEMS.find(i => i.id === c) || {}).name, cur);
        const exp = !!cur && ch.includes(cur) && !seen.has(cur + key); seen.add(cur + key);
        await stable(p); const dicht = await p.evaluate(() => document.querySelector('svg#map').getScreenCTM().a); const bar0 = await p.evaluate(() => Math.round(document.querySelector('#focusAnswerSheet').getBoundingClientRect().height));
        await open_();
        const typed = answer === 'goed' ? name : (name === 'Atlantische Oceaan' ? 'Golf van Biskaje' : 'xx');
        const a = await measure('vraag', {expectOk: exp, cur0: cur, dicht, bar0, kbOpen: true});
        a.focusOk = a.geo.focus === 'answer';
        await p.locator('#answer:visible').fill(typed);
        a.typedOk = await p.evaluate(t => document.querySelector('#answer').value === t && document.activeElement.id === 'answer', typed);
        await p.locator('#check:visible').click({timeout: 5000}); await p.waitForTimeout(150); await dismiss(p); await stable(p);
        await measure('antwoord', {expectOk: await p.evaluate(c => state.current && state.current.id === c, cur), cur0: cur, kbOpen: true});
        await close();
        const c = await measure('gesloten', {expectOk: await p.evaluate(c => state.current && state.current.id === c, cur), cur0: cur, dicht});
        return c;
    };
    const nextQ = async () => { await dismiss(p); await nextBtn(p, NEXT).click({timeout: 5000}); };
    const pause = async () => { for (let k = 0; k < 3; k++) { const pb = p.getByRole('button', {name: /Volgende ronde/}).first(); if (await pb.count() && await pb.isVisible()) { await pb.click({timeout: 4000}); await p.waitForTimeout(600); } else break; } };
    if (!exam) for (const id of chapters) {
        const ch = await p.evaluate(id => TopoCore.lands.fr.CHAPTERS.find(c => c.id === id).itemIds, id), kind = gold ? 'gold' : 'write';
        if (!await lesBegin(p, id, kind)) { rows.push({tag: tagBase, ok: false, why: ['les startte niet'], stand: 'start', answer, panels: [], geo: {bad: []}}); continue; }
        await stable(p); const seen = new Set(), total = gold ? ch.length * 2 : ch.length;
        for (let n = 0; n < total; n++) {
            await pause(); await stable(p);
            const mode = await p.evaluate(() => state.questionMode);
            if (mode === 'write') await place(seen, ch, ':w');
            else { await p.evaluate(() => grade(true, state.current)); await p.waitForTimeout(150); }
            if (n < total - 1) await nextQ();
        }
    } else {
        await p.evaluate(() => { state.route.active = null; TOPO_V3.go('toets'); }); await p.waitForTimeout(600);
        for (const name of ['Beide', '20']) await p.locator('button', {hasText: new RegExp('^' + name + '$')}).first().click({timeout: 4000}).catch(() => {});
        await p.locator('button.v3Start').first().click({timeout: 5000}); await p.waitForTimeout(800);
        const all = await p.evaluate(() => ITEMS.map(i => i.id)), seen = new Set();
        for (let n = 0; n < 20; n++) {
            await stable(p); const mode = await p.evaluate(() => state.questionMode);
            if (mode === 'write') await place(seen, all, ':t'); else { await p.evaluate(() => grade(true, state.current)); await p.waitForTimeout(150); }
            if (n < 19) await nextQ();
        }
    }
    rows.errs = p.errs; await p.context().close(); return rows;
}
if (want('toetsenbord')) {
    const combos = []; for (const [w, h] of [[1080, 810], [810, 1080]].slice(0, +process.env.FR_SIZES || 2)) for (const top of [0, 100]) combos.push([w, h, top]);
    const jobs = [];
    for (const [w, h, top] of combos) for (const answer of (process.env.FR_KBANSWER || 'goed,fout').split(',')) jobs.push([w, h, top, answer, {}]);
    if (!process.env.FR_KBNOGOLD) for (const [w, h, top] of combos) { jobs.push([w, h, top, 'goed', {gold: true}]); jobs.push([w, h, top, 'goed', {exam: true}]); }
    const results = new Array(jobs.length), PAR = +process.env.FR_KBPAR || 4; let next = 0;
    await Promise.all(Array.from({length: PAR}, async () => { while (next < jobs.length) { const i = next++; const [w, h, top, answer, opt] = jobs[i]; results[i] = await kbRun(w, h, top, answer, opt); } }));
    jobs.forEach(([w, h, top, answer, opt], i) => {
        const rows = results[i], T = `${w}x${h}@${top} ${answer}${opt.gold ? ' goud' : opt.exam ? ' toets' : ''}`, kind = opt.gold ? 'goud' : opt.exam ? 'toets' : 'schrijven';
        const places = rows.filter(r => r.stand === 'vraag'), hidden = rows.filter(r => !r.ok || !r.expectOk || !r.bar || r.why && r.why.length && !r.ok);
        const want_ = kind === 'schrijven' ? 44 : kind === 'goud' ? 44 : 5; // schrijfvragen: 44 plekken; goud: 44 schrijfvragen (de helft van 88); toets: minstens 5
        check((kind === 'toets' ? places.length >= want_ : places.length === want_) && hidden.length === 0, `BL-084 crit 2: ${T}: elke leerplek zichtbaar in vraag, na antwoord en gesloten (${rows.length - hidden.length}/${rows.length} metingen vrij, ${places.length} vragen${hidden[0] ? '; verborgen bv. ' + JSON.stringify([hidden[0].cur, hidden[0].stand, hidden[0].why]) : ''})`);
        const open_ = rows.filter(r => r.kbOpen), geoBad = open_.filter(r => r.geo.bad.length), minMap = Math.min(...open_.map(r => r.geo.areaH));
        const mapMin = KBMIN[w], fieldBad = places.filter(r => !r.geo.field || !r.geo.check || r.geo.field.h < 44 || r.geo.check.h < 44);
        check(open_.length > 0 && geoBad.length === 0 && fieldBad.length === 0, `BL-084 crit 3: ${T}: balk, tekst, veld en Controleer in het zichtbare vak zonder overlap, veld en Controleer >= 44 px (${open_.length} metingen; ${geoBad.length} fout${geoBad[0] ? ' bv. ' + JSON.stringify([geoBad[0].cur, geoBad[0].stand, geoBad[0].geo.bad]) : ''}; ${fieldBad.length} zonder veld of te klein)`);
        check(open_.length > 0 && minMap >= mapMin, `BL-084 crit 3: ${T}: kaart minstens ${mapMin} px hoog (laagste ${Math.round(minMap)} px)`);
        const sc = open_.map(r => r.geo.scale), dev = (Math.max(...sc) - Math.min(...sc)) / Math.min(...sc);
        check(open_.length > 0 && dev <= .005, `BL-084 crit 3: ${T}: kaartschaal gelijk voor alle vragen met toetsenbord open (afwijking ${(dev * 100).toFixed(2)}%)`);
        check(places.length > 0 && places.every(r => r.focusOk && r.typedOk), `BL-084 crit 3: ${T}: focus en getypte tekst blijven behouden na het openen (${places.filter(r => !r.focusOk || !r.typedOk).length} vragen fout)`);
        const closed = rows.filter(r => r.stand === 'gesloten'), cBad = closed.filter(r => Math.abs(r.bar.h - 132) > 1 || Math.abs(r.geo.scale - r.dicht) / r.dicht > .005);
        check(closed.length > 0 && cBad.length === 0, `BL-084 crit 3: ${T}: na sluiten balk 132 px en kaartschaal als vóór openen (${closed.length - cBad.length}/${closed.length}${cBad[0] ? '; bv. ' + JSON.stringify([cBad[0].cur, cBad[0].bar, cBad[0].geo.scale, cBad[0].dicht]) : ''})`);
        const dots = open_.filter(r => r.stand === 'vraag' && r.geo.dot != null), dotBad = dots.filter(r => r.geo.dot < 14), nameBad = open_.filter(r => r.geo.names > 0);
        check(dots.length > 0 && dotBad.length === 0, `BL-084 regie P1-2: ${T}: de gevraagde stip is met toetsenbord open minstens 14 px (${dots.length - dotBad.length}/${dots.length}, laagste ${dots.length ? Math.min(...dots.map(r => r.geo.dot)).toFixed(1) : '-'} px)`);
        check(open_.length > 0 && nameBad.length === 0, `BL-084 regie P1-2: ${T}: met toetsenbord open geen landnamen op de kaart (${nameBad.length} metingen met namen)`);
        check(!rows.errs || rows.errs.length === 0, `BL-084: ${T}: geen paginafouten ${JSON.stringify((rows.errs || []).slice(0, 2))}`);
    });
}


// ---- BL-084 regie P1-1: zoom (Zoom op hoofdstuk of +) en dan het toetsenbord open bij Namen schrijven ----
// Met het toetsenbord open staat heel Frankrijk in beeld, dus de gevraagde plek is zichtbaar; na sluiten is de zoom van vóór het openen terug.
async function kbZoomRun(w, h, how) {
    const p = await lesOpen(w, h, true, frPath, true), kbh = KBH[w], rows = [];
    const chapters = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => c.id));
    const geo = () => p.evaluate(() => {
        const vv = window.visualViewport, svg = document.querySelector('svg#map'), a = svg.closest('.mapArea').getBoundingClientRect(), c = state.current, el = c && elements[c.id];
        if (!el) return null; const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const l = Math.max(a.left, vv.offsetLeft), t = Math.max(a.top, vv.offsetTop), rr = Math.min(a.right, vv.offsetLeft + vv.width), b = Math.min(a.bottom, vv.offsetTop + vv.height);
        return {id: c.id, scale: svg.getScreenCTM().a, inside: cx >= l && cx <= rr && cy >= t && cy <= b};
    });
    for (const id of chapters) {
        if (!await lesBegin(p, id, 'write')) { rows.push({id, ok: false, why: 'les startte niet'}); continue; }
        await stable(p);
        const ids = await p.evaluate(id => TopoCore.lands.fr.CHAPTERS.find(c => c.id === id).itemIds, id), seen = new Set();
        let zoomed = false;
        for (let n = 0; n < ids.length; n++) {
            for (let k = 0; k < 3; k++) { const pb = p.getByRole('button', {name: /Volgende ronde/}).first(); if (await pb.count() && await pb.isVisible()) { await pb.click({timeout: 4000}); await p.waitForTimeout(600); } else break; }
            await stable(p);
            if (!zoomed) { // één tik op de zichtbare knop(pen)
                if (how === 'chapter') await p.getByRole('button', {name: /Zoom op hoofdstuk/}).first().click({timeout: 5000});
                else { const plus = p.locator('.atlasZoom button').nth(1); await plus.click({timeout: 5000}); await plus.click({timeout: 5000}); }
                await stable(p); zoomed = true;
            }
            const cur = await p.evaluate(() => state.current && state.current.id), name = await p.evaluate(c => (ITEMS.find(i => i.id === c) || {}).name, cur);
            const before = await geo(); await p.locator('#answer:visible').focus(); await p.evaluate(([a, b]) => window.__vv(a, b), [kbh, 0]); await stable(p);
            const open = await geo(); await p.locator('#answer:visible').fill(name); await p.locator('#check:visible').click({timeout: 5000}); await p.waitForTimeout(150); await dismiss(p); await stable(p);
            await p.evaluate(() => { window.__vv(null, 0); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }); await stable(p);
            const after = await geo();
            rows.push({id, cur, expectOk: !!cur && ids.includes(cur) && !seen.has(cur), open, restored: !!before && !!after && Math.abs(after.scale - before.scale) / before.scale <= .005});
            seen.add(cur);
            if (n < ids.length - 1) { await dismiss(p); await nextBtn(p, NEXT).click({timeout: 5000}); }
        }
    }
    rows.errs = p.errs; await p.context().close(); return rows;
}
// BL-084 eval r2 P1: de zoom van een les met toetsenbord open bij de laatste Volgende mag niet naar de volgende les lekken.
async function kbLeakRun(w, h, how) {
    const p = await lesOpen(w, h, true, frPath, true), kbh = KBH[w], rows = [];
    const chapters = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => c.id));
    const inView = (cid) => p.evaluate(cid => {
        const a = document.querySelector('svg#map').closest('.mapArea').getBoundingClientRect(), ids = TopoCore.lands.fr.CHAPTERS.find(c => c.id === cid).itemIds;
        const ok = ids.filter(id => { const el = elements[id]; if (!el) return false; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return x >= a.left && x <= a.right && y >= a.top && y <= a.bottom; });
        return {n: ids.length, ok: ok.length};
    }, cid);
    for (let t = 0; t < 4; t++) {
        const A = chapters[t], B = chapters[t + 1];
        if (!await lesBegin(p, A, 'write')) { rows.push({A, B, ok: false, why: 'les startte niet'}); continue; }
        await stable(p);
        const n = await p.evaluate(id => TopoCore.lands.fr.CHAPTERS.find(c => c.id === id).itemIds.length, A);
        let zoomed = false;
        for (let k = 0; k < n; k++) {
            for (let q = 0; q < 3; q++) { const pb = p.getByRole('button', {name: /Volgende ronde/}).first(); if (await pb.count() && await pb.isVisible()) { await pb.click({timeout: 4000}); await p.waitForTimeout(600); } else break; }
            await stable(p);
            if (!zoomed) {
                if (how === 'chapter') await p.getByRole('button', {name: /Zoom op hoofdstuk/}).first().click({timeout: 5000});
                else { const plus = p.locator('.atlasZoom button').nth(1); await plus.click({timeout: 5000}); await plus.click({timeout: 5000}); }
                await stable(p); zoomed = true;
            }
            const name = await p.evaluate(() => state.current.name), last = k === n - 1;
            if (last) { await p.locator('#answer:visible').focus(); await p.evaluate(([a, b]) => window.__vv(a, b), [kbh, 0]); await stable(p); }
            await p.locator('#answer:visible').fill(name); await p.locator('#check:visible').click({timeout: 5000}); await p.waitForTimeout(150); await dismiss(p); await stable(p);
            await nextBtn(p, NEXT).click({timeout: 5000}); await p.waitForTimeout(200);
        }
        await p.evaluate(() => { window.__vv(null, 0); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }); await stable(p);
        for (const kind of ['discover', 'point']) {
            if (!await lesBegin(p, B, kind)) { rows.push({A, B, kind, ok: false, why: 'les startte niet'}); continue; }
            await stable(p); await dismiss(p); await stable(p);
            const v = await inView(B); rows.push({A, B, kind, ok: v.ok === v.n, v});
        }
    }
    rows.errs = p.errs; await p.context().close(); return rows;
}
if (want('kbzoom')) {
    const jobs2 = []; for (const [w, h] of [[1080, 810], [810, 1080]]) for (const how of ['chapter', 'plus']) jobs2.push([w, h, how]);
    const res2 = await Promise.all(jobs2.map(([w, h, how]) => kbLeakRun(w, h, how)));
    jobs2.forEach(([w, h, how], i) => {
        const rows = res2[i], bad = rows.filter(r => !r.ok), T = `${w}x${h} na ${how === 'chapter' ? 'Zoom op hoofdstuk' : '+ (2x)'}`;
        check(rows.length === 8 && bad.length === 0, `BL-084 eval r2 P1: ${T}: toetsenbord open bij de laatste Volgende, dan staan alle leerplekken van de volgende les in beeld (${rows.length - bad.length}/${rows.length} starts${bad[0] ? '; bv. ' + JSON.stringify(bad[0]) : ''})`);
        check(!rows.errs || rows.errs.length === 0, `BL-084 eval r2 P1: ${T}: geen paginafouten ${JSON.stringify((rows.errs || []).slice(0, 2))}`);
    });
}
if (want('kbzoom')) {
    const jobs = []; for (const [w, h] of [[1080, 810], [810, 1080]]) for (const how of ['chapter', 'plus']) jobs.push([w, h, how]);
    const results = await Promise.all(jobs.map(([w, h, how]) => kbZoomRun(w, h, how)));
    jobs.forEach(([w, h, how], i) => {
        const rows = results[i], T = `${w}x${h} na ${how === 'chapter' ? 'Zoom op hoofdstuk' : '+ (2x)'}`, bad = rows.filter(r => !r.expectOk || !r.open || !r.open.inside), back = rows.filter(r => !r.restored);
        check(rows.length === 44 && bad.length === 0, `BL-084 regie P1-1: ${T}: met toetsenbord open is elke gevraagde plek zichtbaar (${rows.length - bad.length}/${rows.length}${bad[0] ? '; bv. ' + JSON.stringify([bad[0].cur, bad[0].open]) : ''})`);
        check(rows.length === 44 && back.length === 0, `BL-084 regie P1-1: ${T}: na sluiten van het toetsenbord is de zoom van vóór het openen terug (${rows.length - back.length}/${rows.length})`);
        check(!rows.errs || rows.errs.length === 0, `BL-084 regie P1-1: ${T}: geen paginafouten ${JSON.stringify((rows.errs || []).slice(0, 2))}`);
    });
}

// ---- BL-083 F3: geen tekst die uit zijn knop loopt op Toets en Oefenen (3 formaten) ----
if (want('knoppen')) {
    for (const [w, h] of SIZES) {
        const p = await open(frPath, w, h, true);
        for (const scherm of ['toets', 'oefenen']) {
            await p.evaluate(sc => { TOPO_V3.go(sc); }, scherm); await p.waitForTimeout(700);
            const r = await p.evaluate(() => { const all = [...document.querySelectorAll('button,a,.v3Chip')].filter(e => e.offsetParent && e.getBoundingClientRect().width > 8); return {n: all.length, uit: all.filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => (e.textContent || '').trim().slice(0, 30) + ' ' + e.scrollWidth + '>' + e.clientWidth), eiland: all.filter(e => /^Eiland en gebergten/.test((e.textContent || '').trim())).length}; });
            check(r.n > 5 && r.uit.length === 0 && (scherm !== 'toets' || r.eiland === 1), `F3: ${scherm} ${w}x${h}: geen tekst buiten zijn knop (${r.n} knoppen; ${r.uit.length ? 'uit de knop: ' + JSON.stringify(r.uit) : 'alle binnen'}; Eiland en gebergten ${r.eiland}x)`);
        }
        await p.context().close();
    }
}

// ---- BL-083: conceptlabel snijdt niets af (crit. 6) ----
// Elk zichtbaar knop- en tekstvak ligt helemaal in beeld of in een vak dat kan scrollen, en niets ligt eroverheen. Het label "Concept"
// staat in de zijbalk (13 px, >= 4,5:1) en er is geen vaste balk onderaan meer.
const CUT = () => {
    const vw = innerWidth, vh = innerHeight, out = {n: 0, cut: [], covered: [], fixed: [], label: null};
    const visible = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width >= 8 && r.height >= 8 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
    const scrolls = e => { for (let a = e.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) { const cs = getComputedStyle(a); if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (a.scrollHeight > a.clientHeight + 1 || a.scrollWidth > a.clientWidth + 1)) return true; } return false; };
    const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24) + '"';
    const dialogOpen = [...document.querySelectorAll('dialog[open]')];
    for (const e of document.body.querySelectorAll('button,a,input,select,summary,h1,h2,h3,h4,p,span,strong,b,label,li,div')) {
        if (!visible(e) || e.closest('svg') || e.closest('[aria-hidden=true]') || e.closest('[hidden]')) continue;
        if (dialogOpen.length && !dialogOpen.some(d => d.contains(e))) continue;
        const own = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()), isBtn = /^(BUTTON|A|INPUT|SELECT|SUMMARY)$/.test(e.tagName);
        if (!own && !isBtn) continue;
        const r = e.getBoundingClientRect(); out.n++;
        const inside = r.left >= -1 && r.top >= -1 && r.right <= vw + 1 && r.bottom <= vh + 1;
        if (!inside && !scrolls(e)) out.cut.push(name(e) + ` [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`);
        // Midden van het zichtbare deel (in beeld én, bij scrollen, binnen de scrollbox) mag niet door iets anders bedekt zijn.
        const cx = Math.min(Math.max(r.left + r.width / 2, 0), vw - 1), cy = Math.min(Math.max(r.top + r.height / 2, 0), vh - 1);
        if (inside) { const t = document.elementFromPoint(cx, cy); if (t && t !== e && !e.contains(t) && !t.contains(e)) out.covered.push(name(e) + ' onder ' + name(t)); }
    }
    for (const e of document.body.querySelectorAll('*')) {
        const cs = getComputedStyle(e); if (!/^(fixed|sticky)$/.test(cs.position) || !visible(e)) continue;
        const r = e.getBoundingClientRect();
        if (r.bottom >= vh - 2 && r.width >= .6 * vw && r.height < 120 && !e.matches('#focusAnswerSheet,#focusLearnBar') && (e.textContent || '').trim()) out.fixed.push(name(e));
    }
    const l = document.querySelector('.v3Concept');
    if (l) {
        const cs = getComputedStyle(l), lum = c => { const q = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; };
        const bg = (() => { for (let a = l; a; a = a.parentElement) { const c = getComputedStyle(a).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > .9)) return c; } return 'rgb(255,255,255)'; })();
        const hi = Math.max(lum(cs.color), lum(bg)) + .05, lo = Math.min(lum(cs.color), lum(bg)) + .05, r = l.getBoundingClientRect();
        out.label = {visible: visible(l) || (r.width > 0 && r.height > 0), size: parseFloat(cs.fontSize), contrast: hi / lo, text: l.textContent.trim(), title: l.title, aria: l.getAttribute('aria-label'), box: [r.left, r.top, r.right, r.bottom].map(Math.round)};
    }
    return out;
};
if (want('concept')) {
    for (const [w, h] of SIZES) {
        const p = await lesOpen(w, h, true), chapters = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => c.id));
        const measure = async (name, setup, arg) => {
            await p.evaluate(setup, arg); await stable(p); await dismiss(p); await p.waitForTimeout(300);
            const r = await p.evaluate(CUT); r.name = name; return r;
        };
        const rows = [];
        const hoofdstuk = n => { TOPO_V3.go('reis'); TOPO_V3.ui.selected = TopoCore.lands.fr.CHAPTERS[n].id; TOPO_V3.ui.page = 'hoofdstuk'; TOPO_V3.render(); };
        rows.push(await measure('reis', () => { TOPO_V3.go('reis'); TOPO_V3.ui.page = 'overzicht'; TOPO_V3.render(); }));
        for (const n of [0, 10]) rows.push(await measure('hoofdstuk' + (n + 1), hoofdstuk, n));
        for (const id of [chapters[0], chapters[9]]) for (const kind of ['discover', 'point', 'write']) {
            await lesBegin(p, id, kind); rows.push(await measure(`les-${id}-${kind}`, () => {}));
            // resultaat: speel de les uit (goed beantwoord), meet het eindscherm
            if (id === chapters[0]) {
                const n = await p.evaluate(id => TopoCore.lands.fr.CHAPTERS.find(c => c.id === id).itemIds.length, id);
                for (let k = 0; k < n + 6; k++) {
                    const done = await p.evaluate(() => !!state.route.active && state.route.active.done); if (done) break;
                    await dismiss(p);
                    if (kind === 'discover') await nextBtn(p, /Bekeken/).click({timeout: 4000}).catch(() => {});
                    else {
                        const mode = await p.evaluate(() => state.questionMode);
                        if (mode === 'write') { const nm = await p.evaluate(() => state.current.name); await p.locator('#answer:visible').fill(nm).catch(() => {}); await p.locator('#check:visible').click({timeout: 4000}).catch(() => {}); } else await p.evaluate(() => grade(true, state.current));
                        await p.waitForTimeout(150); await dismiss(p); await nextBtn(p, NEXT).click({timeout: 4000}).catch(() => {});
                    }
                    await p.waitForTimeout(200);
                }
                await dismiss(p); rows.push(await measure(`resultaat-${kind}`, () => {}));
            }
        }
        for (const t of ['oefenen', 'toets', 'rewards', 'voortgang']) rows.push(await measure(t, t => { TOPO_V3.go(t); }, t));
        await p.evaluate(() => { TOPO_V3.go('oefenen'); TOPO_V3.shell.practice('point', 'city1'); }); await stable(p); rows.push(await measure('oefenen-les', () => {}));
        const bad = rows.filter(r => r.cut.length || r.covered.length), meting = rows.reduce((s, r) => s + r.n, 0);
        check(rows.every(r => r.n > 5) && rows.length >= 16, `crit 6: ${w}x${h} ${rows.length} schermen gemeten, ${meting} tekst- en knopvakken (elk scherm > 5)`);
        for (const r of bad) console.log('   ', r.name, JSON.stringify([...r.cut.slice(0, 3), ...r.covered.slice(0, 3)]));
        check(bad.length === 0, `crit 6: ${w}x${h} 0 afgesneden of bedekte knop- en tekstvakken (${bad.length} schermen met afwijking: ${bad.map(r => r.name).join(', ')})`);
        check(rows.every(r => r.fixed.length === 0), `crit 6: ${w}x${h} 0 vaste balken onderaan (${JSON.stringify(rows.flatMap(r => r.fixed).slice(0, 2))})`);
        const labelRows = rows.filter(r => ['reis', 'hoofdstuk1', 'oefenen', 'rewards', 'voortgang'].includes(r.name));
        const lbl = labelRows.map(r => r.label);
        check(lbl.every(Boolean) && lbl.every(l => l.visible && l.size >= 13 && l.contrast >= 4.5 && l.text === 'Concept' && /^Concept: /.test(l.title) && l.aria === l.title), `crit 6: ${w}x${h} label Concept zichtbaar, >= 13 px, >= 4,5:1, met title en toegankelijke tekst (${JSON.stringify(lbl.map(l => l && [l.size, +l.contrast.toFixed(1)]))})`);
        const lesLabel = rows.filter(r => r.name.startsWith('les-')).map(r => r.label);
        note(`crit 6: ${w}x${h} label in lesschermen: ${lesLabel.filter(Boolean).length}/${lesLabel.length}`);
        await p.context().close();
    }
}


// ---- BL-083: stempels, boek en aankomst zijn kloppend en leesbaar (crit. 8) ----
// 11 verschillende stempels, elk met eigen nummer en titel uit route.json; de tekst ligt binnen de ring; op het scherm is de tekst >= 13 px;
// geen gebroken beeld in de melding "Nieuw stempel", de stempelpagina's, de postkaarten, de omslag, de medaille en de aankomst.
if (want('stempels')) {
    // 1. Elk SVG los getekend: tekstvakken binnen de binnenring, tekst gelijk aan nummer en titel.
    {
        const p = await open(frPath, 1080, 810);
        const r = await p.evaluate(() => {
            const route = TopoCore.lands.fr.CHAPTERS, out = [], decode = uri => new TextDecoder().decode(Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0)));
            for (const [kind, ring] of [['stamp', 168], ['chapter', 214]]) route.forEach((c, n) => {
                const art = NINO_V2_ART[kind + n], host = document.createElement('div');
                host.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:400px;visibility:hidden'; host.innerHTML = decode(art.src); document.body.append(host);
                const svg = host.querySelector('svg'), vb = svg.viewBox.baseVal, cx = vb.width / 2, cy = vb.height / 2, texts = [...svg.querySelectorAll('text')];
                let worst = 0, minFont = 1e9;
                for (const t of texts) { const b = t.getBBox(); minFont = Math.min(minFont, parseFloat(t.getAttribute('font-size'))); for (const [x, y] of [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]) worst = Math.max(worst, Math.hypot(x - cx, y - cy)); }
                out.push({kind, n, texts: texts.map(t => t.textContent), title: c.title, worst, ring, minFont, vb: vb.width, sha: art.sha256, path: art.path});
                host.remove();
            });
            return out;
        });
        const stamps = r.filter(x => x.kind === 'stamp');
        check(new Set(stamps.map(x => x.sha)).size === 11, `crit 8: 11 verschillende stempels (${new Set(stamps.map(x => x.sha)).size})`);
        check(r.every(x => x.texts[0] === String(x.n + 1) && x.texts.slice(1).join(' ') === x.title.replace(/\s+/g, ' ')), `crit 8: elk stempel en elke plaat met eigen nummer en titel uit route.json (${r.filter(x => !(x.texts[0] === String(x.n + 1) && x.texts.slice(1).join(' ') === x.title.replace(/\s+/g, ' '))).map(x => x.kind + x.n + ':' + x.texts.join('|')).join(', ') || 'alle 22'})`);
        const buiten = r.filter(x => x.worst > x.ring);
        check(buiten.length === 0, `crit 8: tekst binnen de ring in alle 22 beelden (buiten: ${buiten.map(x => `${x.kind}${x.n} ${x.worst.toFixed(0)}>${x.ring}`).join(', ') || 'geen'}; grootste straal ${Math.max(...r.map(x => x.worst)).toFixed(0)})`);
        await p.context().close();
    }
    for (const [w, h] of SIZES) {
        const p = await open(frPath, w, h, true);
        const probe = () => p.evaluate(() => {
            const urls = {}; for (const k of Object.keys(NINO_V2_ART)) urls[NINO_V2_ART[k].src] = k;
            const res = [];
            for (const i of document.querySelectorAll('img')) {
                const r = i.getBoundingClientRect(), key = urls[i.src], vis = r.width > 0 && r.height > 0 && getComputedStyle(i).visibility !== 'hidden' && i.offsetParent !== null;
                if (!vis || !key) continue;
                res.push({key, w: r.width, h: r.height, ok: i.complete && i.naturalWidth > 0, vb: /^(stamp|chapter)\d+$/.test(key) ? +(atob(i.src.slice(i.src.indexOf(',') + 1)).match(/viewBox="0 0 (\d+)/) || [])[1] : null, font: /^(stamp|chapter)\d+$/.test(key) ? Math.min(...[...atob(i.src.slice(i.src.indexOf(',') + 1)).matchAll(/font-size="([\d.]+)"/g)].map(m => +m[1])) : null});
            }
            // gebroken beelden op het hele scherm
            const broken = [...document.querySelectorAll('img')].filter(i => i.offsetParent && i.getBoundingClientRect().width > 0 && !(i.complete && i.naturalWidth > 0)).map(i => i.src.slice(0, 40));
            const dom = [...document.querySelectorAll('img')].filter(i => urls[i.src]).map(i => ({key: urls[i.src], ok: i.complete && i.naturalWidth > 0}));
            return {res, broken, dom};
        });
        const seen = {}, brokenAll = [];
        const domSeen = {}; const add = r => { for (const x of r.dom || []) domSeen[x.key] = (domSeen[x.key] !== false) && x.ok; for (const x of r.res) { const k = x.key; if (!seen[k] || x.w > seen[k].w) seen[k] = x; if (!x.ok) brokenAll.push(x.key); } brokenAll.push(...r.broken); };
        // 2. De melding "Nieuw stempel" (een hoofdstuk wordt behaald)
        await p.evaluate(() => { TopoRoute.record(state.route, TopoCore.lands.fr.CHAPTERS[1].id).stage = 3; persist(); });
        await p.locator('.earnedMoment').first().waitFor({state: 'visible', timeout: 6000}).catch(() => {});
        const kaart = await probe(); add(kaart);
        const melding = kaart.res.find(x => x.key === 'stamp1');
        check(!!melding, `crit 8: ${w}x${h} melding "Nieuw stempel" toont het stempel van hoofdstuk 2 (${melding ? Math.round(melding.w) + ' px' : 'niet gevonden'})`);
        if (SHOTS) await p.screenshot({path: `${SHOTS}/BL-083-stempelmelding-${w}x${h}.jpg`, type: 'jpeg', quality: 70});
        await dismiss(p);
        // 3. Alles behaald met goud: stempelpagina's, postkaarten, omslag en medaille in het boek
        await p.evaluate(() => { const now = Date.now(); for (const c of TopoCore.lands.fr.CHAPTERS) { const r = TopoRoute.record(state.route, c.id); r.stage = 3; r.goldAt = now; } state.trips = 6; persist(); });
        for (let k = 0; k < 6; k++) { await p.waitForTimeout(400); await dismiss(p); }
        await p.evaluate(() => { document.querySelectorAll('.earnedMoment').forEach(n => n.remove()); TOPO_V3.go('reis'); }); await p.waitForTimeout(500); add(await probe()); // omslag op de Reis-pagina
        await p.evaluate(() => TopoBook.open(null));
        await p.waitForTimeout(600);
        let pages = 0;
        for (let n = 0; n < 16; n++) {
            add(await probe()); pages++;
            const more = await p.evaluate(() => { const b = [...TopoBook.element.querySelectorAll('button')].find(b => b.textContent.trim() === 'Volgende'); if (!b || b.disabled) return false; b.click(); return true; });
            if (!more) break; await p.waitForTimeout(450);
        }
        await p.evaluate(() => TopoBook.open(null, 'final')); await p.waitForTimeout(600); add(await probe());
        await p.evaluate(() => { try { TopoBook.element.close(); } catch (e) {} });
        // 4. De Vespa-rit: vertrek en aankomst
        await p.evaluate(() => celebrateTrip('Nice', 'Lyon')); for (let k = 0; k < 14; k++) { await p.waitForTimeout(700); add(await probe()); }
        if (SHOTS) await p.screenshot({path: `${SHOTS}/BL-083-aankomst-${w}x${h}.jpg`, type: 'jpeg', quality: 70});
        const keys = Object.keys(seen);
        const stampKeys = Array.from({length: 11}, (_, n) => 'stamp' + n);
        check(stampKeys.every(k => seen[k]), `crit 8: ${w}x${h} alle 11 stempels op het scherm gezien (${stampKeys.filter(k => !seen[k]).join(', ') || 'alle'}); ${pages} boekpagina's`);
        const klein = stampKeys.filter(k => seen[k]).map(k => [k, seen[k].font * seen[k].w / seen[k].vb]).filter(([, px]) => px < 13);
        note(`crit 8: ${w}x${h} stempeltekst op het scherm: min ${Math.min(...stampKeys.filter(k => seen[k]).map(k => seen[k].font * seen[k].w / seen[k].vb)).toFixed(1)} px (melding ${melding ? (melding.font * melding.w / melding.vb).toFixed(1) : '-'} px, getoond ${Math.round(Math.min(...stampKeys.filter(k => seen[k]).map(k => seen[k].w)))} px)`);
        check(klein.length === 0, `crit 8: ${w}x${h} stempeltekst >= 13 px op het scherm (kleiner: ${klein.map(([k, px]) => k + ' ' + px.toFixed(1)).join(', ') || 'geen'})`);
        for (const k of ['cover', 'finalGold', 'sicilia', 'sardegna', 'venezia', 'napoli', 'arrival', 'arrivalScene']) note(`crit 8: ${w}x${h} ${k}: ${seen[k] ? Math.round(seen[k].w) + ' px' : 'niet getoond'}`);
        // Op het scherm gezien: postkaarten en medaille. Omslag (verborgen op de Reis-pagina in deze toestand) en aankomstscène (Vespa-overlay opent niet via celebrateTrip in de meting) alleen als geladen <img> in de DOM: niet op het scherm gemeten (zie rapport).
        check(['sicilia', 'sardegna', 'venezia', 'napoli', 'finalGold'].every(k => seen[k]) && ['cover', 'arrivalScene'].every(k => domSeen[k] === true), `crit 8: ${w}x${h} 4 postkaarten en medaille op het scherm; omslag en aankomstscène geladen in de DOM (niet getoond: ${['sicilia', 'sardegna', 'venezia', 'napoli', 'finalGold'].filter(k => !seen[k]).join(', ') || 'geen'}; niet geladen: ${['cover', 'arrivalScene'].filter(k => domSeen[k] !== true).join(', ') || 'geen'})`);
        check(brokenAll.length === 0, `crit 8: ${w}x${h} geen gebroken beeld (${[...new Set(brokenAll)].join(', ') || 'geen'})`);
        check(p.errs.length === 0, `crit 8: ${w}x${h} geen fouten ${JSON.stringify(p.errs.slice(0, 3))}`);
        await p.context().close();
    }
}

// Naar de hoofdstukpagina van de Reis: terug naar het overzicht, rij aantikken (smal scherm: daarna 'Verder').
const reisHoofdstuk = async (p, title) => {
    await p.evaluate(() => { state.route.active = null; TOPO_V3.go('reis'); }); await p.waitForTimeout(400);
    const back = p.locator('.v3Back').first(); if (await back.count() && await back.isVisible()) { await back.click({timeout: 3000}).catch(() => {}); await p.waitForTimeout(500); }
    await p.locator('button', {hasText: title}).first().click({timeout: 5000}).catch(() => {}); await p.waitForTimeout(500);
    const go = p.locator('.v3BarGo').first(); if (await go.count() && await go.isVisible()) { await go.click({timeout: 3000}).catch(() => {}); }
    await p.waitForTimeout(900);
    return p.evaluate(() => document.querySelector('.v3Reis')?.dataset.reisPage || null);
};
// ---- BL-083 W (crit. 11): rivieren in verhouding ----
// Dikte hangt van het hoofdstuk af (3,2 zonder rivieren, 4,8 met), de gevraagde rivier is 9 en violet, het tikvlak blijft 44.
const RIV = sel => {
    const svg = document.querySelector(sel); if (!svg) return null;
    const lum = c => { const q = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; };
    const land = svg.querySelector('path.italy'), fill = land ? getComputedStyle(land).fill : null;
    const lines = [...svg.querySelectorAll('path.lineTarget')].map(e => { const cs = getComputedStyle(e); return {w: parseFloat(cs.strokeWidth), stroke: cs.stroke, active: e.classList.contains('activeTarget'), op: +cs.opacity}; });
    const hits = [...svg.querySelectorAll('path[data-hit-id]')].map(e => parseFloat(getComputedStyle(e).strokeWidth));
    const asked = (typeof state !== 'undefined' && state.current) ? state.current.id : null;
    const ratio = (c1, c2) => { const a = lum(c1), b = lum(c2); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
    return {mode: svg.dataset.rivieren || null, lines, hits, fill, contrast: fill && lines.filter(l => !l.active).length ? Math.min(...lines.filter(l => !l.active).map(l => ratio(l.stroke, fill))) : null, asked, n: lines.length};
};
if (want('rivieren')) {
    for (const [w, h] of SIZES) {
        const p = await lesOpen(w, h, true);
        const chapters = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => ({id: c.id, title: c.title, ids: c.itemIds, rivers: c.itemIds.some(id => (ITEMS.find(i => i.id === id) || {}).kind === 'river')})));
        const bad = [], seen = [];
        const want_ = (r, exp, tag) => {
            if (!r) { bad.push(tag + ': geen kaart'); return; }
            const non = r.lines.filter(l => !l.active), act = r.lines.filter(l => l.active);
            if (r.n !== 6 || r.hits.length !== 6) bad.push(`${tag}: ${r.n} rivieren, ${r.hits.length} tikvlakken`);
            if (!non.every(l => Math.abs(l.w - exp) <= .1)) bad.push(`${tag}: dikte ${non.map(l => l.w).join('/')} verwacht ${exp}`);
            if (!act.every(l => Math.abs(l.w - 9) <= .1)) bad.push(`${tag}: gevraagd ${act.map(l => l.w).join('/')} verwacht 9`);
            if (!r.hits.every(x => x === 44)) bad.push(`${tag}: tikvlak ${r.hits.join('/')}`);
        };
        let contrastMin = 99;
        // 1. Elk hoofdstuk, Ontdekken (live kaart): dikte volgt het hoofdstuk.
        for (const c of chapters) {
            await lesBegin(p, c.id, 'discover'); await stable(p);
            for (let n = 0; n < Math.min(c.ids.length, 3); n++) {
                const r = await p.evaluate(RIV, 'svg#map'); want_(r, c.rivers ? 4.8 : 3.2, `${c.id} ontdekken #${n + 1}`); seen.push(r && r.mode);
                if (r && r.contrast) contrastMin = Math.min(contrastMin, r.contrast);
                if (c.rivers && r) { const a = r.lines.filter(l => l.active); if (r.asked && c.ids.includes(r.asked) && a.length !== 1) bad.push(`${c.id} #${n + 1}: gevraagde rivier niet 9/violet (${a.length} actief)`); if (a.length === 1 && !/rgb\(118, 85, 235\)/.test(a[0].stroke)) bad.push(`${c.id}: gevraagde rivier niet violet (${a[0].stroke})`); }
                await nextBtn(p, /Bekeken/).click({timeout: 5000}); await stable(p);
            }
        }
        check(bad.length === 0, `crit 11: ${w}x${h} elk hoofdstuk (Ontdekken): 3,2 / 4,8 / 9, tikvlak 44 (${bad.length ? bad.slice(0, 4).join(' | ') : seen.length + ' metingen'})`);
        check(contrastMin >= 3, `crit 11: ${w}x${h} rivierkleur >= 3:1 op het land (${contrastMin.toFixed(2)}:1)`);
        // 2. Gemengd aanwijzen (alle 44): voor elke vraag dezelfde dikte (4,8), de gevraagde 9; alle 6 aan te tikken.
        bad.length = 0;
        await dismiss(p); await p.evaluate(() => { state.route.active = null; TOPO_V3.go('oefenen'); TOPO_V3.shell.practice('point', 'all'); }); await stable(p);
        const ids = new Set(); let tikbaar = 0;
        for (let n = 0; n < 44; n++) {
            await stable(p); const r = await p.evaluate(RIV, 'svg#map'); if (r && r.asked) ids.add(r.asked);
            want_(r, 4.8, `gemengd #${n + 1} (${r && r.asked})`);
            if (n < 43) { await p.evaluate(() => grade(true, state.current)); await p.waitForTimeout(120); await dismiss(p); await nextBtn(p, NEXT).click({timeout: 5000}); }
        }
        check(bad.length === 0 && ids.size === 44, `crit 11: ${w}x${h} gemengd aanwijzen: ${ids.size}/44 vragen, dikte gelijk (${bad.length ? bad.slice(0, 3).join(' | ') : 'ok'})`);
        const klik = await p.evaluate(() => { const svg = document.querySelector('svg#map'), out = []; for (const e of svg.querySelectorAll('path[data-hit-id]')) { const L = e.getTotalLength(), id = e.getAttribute('data-hit-id'); let ok = false, wie = '-'; for (let k = 1; k <= 9 && !ok; k++) { const q = e.getPointAtLength(L * k / 10), c = new DOMPoint(q.x, q.y).matrixTransform(e.getScreenCTM()); const t = document.elementsFromPoint(c.x, c.y).find(x => x.closest('svg#map')); wie = t ? t.tagName + '.' + (t.getAttribute('class') || '') : '-'; ok = !!t && t.getAttribute('data-hit-id') === id; } out.push([id, ok, 0, 0, wie]); } return out; }); // een tikpunt op de rivier waar het bovenste element het eigen tikvlak is (negen steekproeven)
        check(klik.length === 6 && klik.every(x => x[1]), `crit 11: ${w}x${h} alle 6 rivieren aan te tikken (${klik.filter(x => x[1]).length}/6${klik.filter(x => !x[1]).map(x => ' ' + x.slice(0, 5).join(':')).join('')})`);
        // 3. Reis: dikte per gekozen hoofdstuk op de Reis-kaart.
        bad.length = 0;
        for (const [k, c] of chapters.entries()) {
            await reisHoofdstuk(p, c.title);
            const r = await p.evaluate(RIV, 'svg.v3LandmarkMap'); want_(r, c.rivers ? 4.8 : 3.2, `reis ${c.id}`);
        }
        check(bad.length === 0, `crit 11: ${w}x${h} Reis-kaart per hoofdstuk: 3,2 / 4,8 (${bad.length ? bad.slice(0, 3).join(' | ') : '11 hoofdstukken'})`);
        check(p.errs.length === 0, `crit 11: ${w}x${h} geen fouten ${JSON.stringify(p.errs.slice(0, 3))}`);
        await p.context().close();
    }
}

// ---- BL-083 R (crit. 12): Reis is rustig ----
const REISMETING = () => {
    const svg = document.querySelector('svg.v3LandmarkMap'); if (!svg) return null;
    const cs = e => getComputedStyle(e), d = {...svg.dataset};
    const land = svg.querySelector('path.italy'), isle = svg.querySelector('path.v3Isle'), base = svg.querySelector('path.v3IsleBase');
    const coast = e => e ? {stroke: cs(e).stroke, w: parseFloat(cs(e).strokeWidth), so: +cs(e).strokeOpacity, fill: cs(e).fill, hit: e.classList.contains('v3Hit')} : null;
    const vis = e => cs(e).display !== 'none' && cs(e).visibility !== 'hidden';
    const lijnen = [];
    const strokeVisible = e => { const c = cs(e); return vis(e) && c.stroke !== 'none' && parseFloat(c.strokeWidth) > 0 && +c.strokeOpacity > 0.02 && +c.opacity > 0.02 && !(e.closest('g') && e.closest('g').style.display === 'none'); };
    for (const e of svg.querySelectorAll('.contextLand,.country:not(.v3Isle)')) if (strokeVisible(e)) lijnen.push('buurlijn ' + (e.id || e.getAttribute('class')));
    for (const e of svg.querySelectorAll('.v3Neighbours path')) if (strokeVisible(e)) lijnen.push('buurlijn silhouet');
    for (const e of svg.querySelectorAll('path.water')) if (strokeVisible(e)) lijnen.push('zeelijn ' + e.getAttribute('data-id'));
    for (const e of svg.querySelectorAll('path.zone:not(.v3Hit)')) if (strokeVisible(e) || +cs(e).fillOpacity > .02) lijnen.push('streeklijn ' + e.getAttribute('data-id'));
    for (const e of svg.querySelectorAll('.contextRivers')) if (vis(e)) lijnen.push('buitenlandse rivier');
    for (const e of svg.querySelectorAll('[id$="lakeGeometry"],use[href$="lakeGeometry"]')) if (vis(e)) lijnen.push('meer ' + (e.id || 'use'));
    const rivieren = [...svg.querySelectorAll('path.lineTarget')].map(e => ({id: e.getAttribute('data-id'), hit: e.classList.contains('v3Hit'), clip: cs(e).clipPath}));
    return {d, land: coast(land), isle: coast(isle), base: base ? {display: cs(base).display, filter: base.getAttribute('filter')} : null, lijnen, rivieren, pins: svg.querySelectorAll('.v3Pin').length, markers: svg.querySelectorAll('.v3Marker').length, kleurIsle: isle ? cs(isle).fill : null};
};
if (want('reis')) {
    for (const [w, h] of SIZES) {
        const p = await lesOpen(w, h, true);
        const chapters = await p.evaluate(() => TopoCore.lands.fr.CHAPTERS.map(c => ({id: c.id, title: c.title, ids: c.itemIds, city: c.itemIds[0].startsWith('city')})));
        const OM = await p.evaluate(() => TopoCore.lands.fr.manifest && TopoCore.lands.fr.manifest.kaartdata ? TopoCore.lands.fr.manifest.kaartdata.omgeving : null).catch(() => null);
        const bad = [], pages = [];
        const rows = [];
        await p.evaluate(() => { state.route.active = null; TOPO_V3.go('reis'); }); await p.waitForTimeout(600);
        if (await p.locator('.v3Back').first().isVisible().catch(() => false)) { await p.locator('.v3Back').first().click().catch(() => {}); await p.waitForTimeout(600); }
        rows.push(['overzicht', await p.evaluate(REISMETING)]);
        if (SHOTS) await p.screenshot({path: `${SHOTS}/BL-083-reis-${w}x${h}.jpg`, type: 'jpeg', quality: 70});
        for (const c of chapters) { const pg = await reisHoofdstuk(p, c.title); rows.push([c.id, await p.evaluate(REISMETING), pg]); }
        for (const [id, r, pg] of rows) {
            if (!r) { bad.push(id + ': geen Reis-kaart'); continue; }
            if (id !== 'overzicht' && pg !== 'hoofdstuk') bad.push(`${id}: hoofdstukpagina niet bereikt (${pg})`);
            const c = chapters.find(x => x.id === id), om = r.d.omgeving === '1';
            if (!(r.land && r.land.stroke === 'rgb(255, 255, 255)' && Math.abs(r.land.w - 2.5) < .05 && r.land.so > .98)) bad.push(`${id}: kustrand Frankrijk ${JSON.stringify(r.land)}`);
            if (!(r.isle && (r.isle.hit || (r.isle.stroke === 'rgb(255, 255, 255)' && Math.abs(r.isle.w - 2.5) < .05)))) bad.push(`${id}: kustrand Corsica ${JSON.stringify(r.isle)}`);
            if (!(r.base && r.base.display !== 'none' && /url\(#v3m-isleShadow\)/.test(r.base.filter || ''))) bad.push(`${id}: schaduw ontbreekt`);
            if (r.land && r.isle && !r.isle.hit && r.land.fill !== r.isle.fill) bad.push(`${id}: Corsica andere vulling (${r.isle.fill} / ${r.land.fill})`);
            if (!om) {
                if (r.lijnen.length) bad.push(`${id}: ${r.lijnen.length} lijnen buiten Frankrijk (${r.lijnen.slice(0, 2).join(', ')})`);
                const los = r.rivieren.filter(v => !v.hit && v.clip === 'none'); if (los.length) bad.push(`${id}: ${los.length} rivier(en) niet bij Frankrijk afgeknipt`);
                const heel = r.rivieren.filter(v => v.hit && v.clip !== 'none'); if (heel.length) bad.push(`${id}: eigen rivier afgeknipt (${heel.map(v => v.id).join(',')})`);
            }
            if (id === 'rivers' && !(r.rivieren.find(v => v.id === 'water-maas') || {}).hit) bad.push('rivers: Maas niet als eigen rivier heel');
            if (id === 'mountains' && !(r.rivieren.find(v => v.id === 'water-rijn') || {}).hit) bad.push('mountains: Rijn niet als eigen rivier heel');
            if (id !== 'overzicht') { const exp = c.city ? c.ids.length : 0; if (r.pins !== exp) bad.push(`${id}: ${r.pins} pennen, verwacht ${exp}`); }
            if (id === 'overzicht' && r.pins !== 0) bad.push(`overzicht: ${r.pins} pennen`);
            pages.push(id);
        }
        const omg = rows.filter(([, r]) => r && r.d.omgeving === '1').map(([id]) => id);
        check(bad.length === 0, `crit 12: ${w}x${h} Reis en ${rows.length - 1} hoofdstukpagina's: kustrand 2,5 wit, schaduw, Corsica zelfde vulling, 0 lijnen buiten Frankrijk, Maas en Rijn heel, pennen (${bad.length ? bad.slice(0, 5).join(' | ') : pages.length + ' pagina\'s; omgeving: ' + omg.join(', ')})`);
        const OMG = JSON.parse(readFileSync(new URL('../../src/lands/fr/boek.json', import.meta.url), 'utf8')).kaartdata.omgeving;
        check(omg.slice().sort().join() === OMG.slice().sort().join(), `crit 12: ${w}x${h} alleen de hoofdstukken uit kaartdata.omgeving tonen hun omgeving (${omg.join(', ')}; manifest ${OMG.join(', ')})`);
        if (SHOTS) { await reisHoofdstuk(p, chapters[0].title); await p.screenshot({path: `${SHOTS}/BL-083-reis-hoofdstuk1-${w}x${h}.jpg`, type: 'jpeg', quality: 70}); }
        check(p.errs.length === 0, `crit 12: ${w}x${h} geen fouten ${JSON.stringify(p.errs.slice(0, 3))}`);
        await p.context().close();
    }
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
