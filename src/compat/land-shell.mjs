// BL-080: de tweede patchlaag. Zet de V3-shell (nu nog Italiaans) om naar een ander land: kaart, kern, tikherkenning, opslag,
// kader, reliëf, landmarks, teksten en schoolblad. Zelfde discipline als candidate.mjs: `from` komt altijd uit de bron (cut),
// staat precies 1x vóór en 0x na, `to` staat precies 1x na; elke patch heeft een naam. Geen losse zoek-en-vervang over de hele HTML
// (dat raakt ook beelddata). De stap draait alleen als het manifest `build.base` heeft. Verdwijnt in stap 5 (BL-075).
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';

const ROOT = new URL('../../', import.meta.url);
const defaultRead = path => readFileSync(new URL(path, ROOT), 'utf8');
const count = (text, part) => text.split(part).length - 1;
const must = (ok, message) => { if (!ok) throw new Error(message); };
const js = value => JSON.stringify(value);

// Bronbestanden (alle paden relatief aan de repo).
const KERN = 'src/v2/scripts/05-app-kern.js', RIVIEREN = 'src/v2/scripts/07-app-rivieren.js';
const KAART = 'src/v2/markup/02-kaart.svg.html', VOOR = 'src/v2/markup/01-body-voor-kaart.html', NA = 'src/v2/markup/03-body-na-kaart.html';
const TEMPLATE = 'src/v2/index.template.html';
const MAPHIT = 'scripts/map-hit.js', DISCOVERY = 'scripts/discovery-map.js', CAMERA = 'scripts/focus-camera.js', SCHOOLBLAD = 'scripts/schoolblad.js';
const V3 = f => 'scripts/v3/' + f;
const TOETS = V3('toets.js'), POST = V3('post.js'), RIT = V3('rit.js'), UITLEG = V3('uitleg.js'), VOORTGANG = V3('voortgang.js'), BOEK = V3('boek.js');
const SHELLJS = V3('shell.js'), REIS = V3('reis.js'), SCHOOLBLAD3 = V3('schoolblad.js'), LANDMARKS = V3('landmarks.js');
const NINO_V2 = 'scripts/nino-v2.js', FEEDBACK = 'scripts/nino-feedback.js', EXAM = 'scripts/nino-exam-result.js', ART_UI = 'scripts/nino-art-ui.js';
const BUILDER = 'scripts/build-v3-preview.mjs';
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Franse panelen (zie P-reis-paneel). Alleen liggend (niet de staande iPad-indeling); 28 px extra onderaan voor de conceptbalk.
const FR_PANEL_CSS = `/* BL-080 P: Frans paneel onder de kaart */
@media not all and (orientation:portrait) and (min-width:700px) and (max-width:1023px){
 .v3Reis[data-menu="1"][data-view=reis]:is([data-reis-page=overzicht],[data-reis-page=hoofdstuk]) .v3Main>.v3MapStage{--v3-fit-bottom:190px;--v3-fit-right:0px}
 .v3Reis[data-menu="1"][data-view=reis][data-reis-page=overzicht] .v3Main>.v3Panel{grid-column:3/5!important;grid-row:1/-1!important;align-self:end!important;justify-self:stretch!important;display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"kick act" "head act";align-items:end;column-gap:24px;margin:0 28px 56px 28px!important}
 .v3Reis[data-menu="1"][data-view=reis][data-reis-page=overzicht] .v3Panel .v3CardKicker{grid-area:kick;margin:0 0 6px!important}
 .v3Reis[data-menu="1"][data-view=reis][data-reis-page=overzicht] .v3Panel .v3CardHead{grid-area:head;gap:10px}
 .v3Reis[data-menu="1"][data-view=reis][data-reis-page=overzicht] .v3Panel :is(.v3Actions,.v3Locked){grid-area:act;margin:0!important;align-self:center}
 .v3Reis[data-menu="1"][data-view=reis]:is([data-reis-page=overzicht],[data-reis-page=hoofdstuk]) .v3Panel .v3CardTitle{font-size:40px}
 .v3Reis[data-menu="1"][data-view=reis][data-reis-page=hoofdstuk]{grid-template-rows:auto minmax(0,1fr) auto auto}
 .v3Reis[data-menu="1"][data-reis-page=hoofdstuk] .v3Panel .v3CardKicker{grid-column:3/5;grid-row:3;align-self:end;justify-self:start;margin:0 0 6px 28px!important}
 .v3Reis[data-menu="1"][data-reis-page=hoofdstuk] .v3Panel .v3CardHead{grid-column:3/5;grid-row:4;justify-self:start;max-width:calc(100% - 260px);margin:0 0 56px 28px;gap:10px}
 .v3Reis[data-menu="1"][data-reis-page=hoofdstuk] .v3Panel :is(.v3Actions,.v3Locked){grid-column:3/5;grid-row:3/5;justify-self:end;align-self:end;width:auto!important;margin:0 28px 56px 0!important}
 .v3Reis[data-menu="1"][data-reis-page=hoofdstuk] .v3Panel .v3Locked{padding:10px 16px;border-radius:999px;background:rgba(255,255,255,.9);color:#2a2440}
}
.v3Reis[data-menu="1"]:is([data-view=reis],[data-view=voortgang]) .v3Rows .v3Name{font-size:16px}`;

export function landPatches({manifest, base, readText = defaultRead}) {
  const m = JSON.parse(readText(manifest)), b = JSON.parse(readText(base));
  must(m.build && m.build.base === base, `build.base van ${manifest} is niet ${base}`);
  const id = m.id, W = m.projection.width, H = m.projection.height;
  // Land-gegevens zoals de validator ze laadt: data, dan modules, in één verse context.
  const ctx = createContext({});
  for (const d of [...m.data.map(d => d.path), ...m.modules]) runInContext(readText(d), ctx, {filename: d});
  const land = runInContext(`TopoCore.lands[${js(id)}]`, ctx), T = land.TEKST;
  must(T && T.kaartdata, `${id}: TEKST.kaartdata ontbreekt`);
  const cut = (start, end, file) => {
    const text = readText(file), a = text.indexOf(start);
    if (a < 0 || text.indexOf(start, a + 1) >= 0) throw new Error(`beginmarkering niet uniek in ${file}: ${start}`);
    const e = text.indexOf(end, a);
    if (e < 0) throw new Error(`eindmarkering ontbreekt in ${file}: ${end}`);
    return text.slice(a, e + end.length);
  };
  const patches = [];
  const add = (name, file, from, to) => { patches.push({name, file, from, to}); };
  // Een stuk dat alleen in de gebouwde HTML bestaat (data-URI's): `locate(html)` snijdt het tussen vaste markeringen uit de bron van de bouwer.
  const dynamic = (name, locate, toFn) => { patches.push({name, file: '(gebouwde HTML)', dynamic: {locate, toFn}}); };
  const region = (html, start, end, {builder, keepEnd} = {}) => {
    if (builder) for (const mark of builder) must(readText(BUILDER).includes(mark), `bron van de bouwer mist de markering ${mark}`);
    const a = html.indexOf(start);
    must(a >= 0 && html.indexOf(start, a + 1) < 0, `beginmarkering niet uniek in de HTML: ${start}`);
    const e = html.indexOf(end, a);
    must(e >= 0, `eindmarkering ontbreekt in de HTML: ${end}`);
    return html.slice(a, keepEnd ? e : e + end.length);
  };
  // Het hele gesneden stuk vervangen.
  const wipe = (name, file, start, end, to) => add(name, file, cut(start, end, file), to);
  // Stukken in een gesneden `from` vervangen; elk stuk komt precies 1x in `from` voor.
  const edit = (name, file, start, end, reps) => {
    const from = cut(start, end, file);
    let to = from;
    for (const [piece, repl] of reps) {
      must(count(to, piece) === 1, `${name}: stuk niet precies 1x in from: ${piece}`);
      to = to.replace(piece, () => repl);
    }
    add(name, file, from, to);
  };
  // Eén stuk in de bron, precies 1x (cut met begin = eind).
  const sub = (name, file, piece, repl) => edit(name, file, piece, piece, [[piece, repl]]);

  // ── D: data ────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const d of b.data) {
    const own = m.data.find(x => x.global === d.global);
    must(own, `${manifest}: data ${d.global} ontbreekt`);
    add(`D-${d.global}`, d.path, readText(d.path), readText(own.path));
  }
  // De meren en de kaartkop (viewBox, aria-label, zee), en de Italiaanse voorbeeldkaart weg.
  {
    const from = cut('<!-- BEGIN GENERATED LAKES -->', '<!-- END GENERATED LAKES -->', KAART);
    const open = from.slice(0, from.indexOf('\n  <path data-lake'));
    add('D-meren', KAART, from, open + '</g></defs>\n<!-- END GENERATED LAKES -->');
  }
  wipe('D-voorbeeldkaart', KAART, '<g id="previewMap" aria-hidden="true">', '</g>', '<g id="previewMap" aria-hidden="true"></g>');
  wipe('D-kaartkop', KAART, '<svg id="map"', 'height="1235"/>', `<svg id="map" viewBox="0 0 ${W} ${H}" role="img" aria-label=${js(T.kaart)}><rect class="sea" width="${W}" height="${H}"/>`);
  // D-labels en de lagen staan bij K.

  // ── K: kern ────────────────────────────────────────────────────────────────────────────────────────────────────
  const A = 'TopoCore.lands.' + id;
  edit('K-zee', KERN, "for(const i of zones.filter(i=>i.kind==='water'))addShape(", "'water');", [
    ["for(const i of zones.filter(i=>i.kind==='water'))", `const TEKST=${A}.TEKST,KAART=TEKST.kaartdata,PUNTEN=new Set(KAART.punten),LANDLAAG=new Set(KAART.landlaag),EILANDEN=new Set(KAART.eilanden);\nfor(const i of zones.filter(i=>i.kind==='water'))`],
    ["i.id==='water-A'?'water parent':'water'", "i.id==='water-atlantische-oceaan'?'water parent':'water'"]]);
  wipe('K-omgevingsland', KERN, 'for(const [code,d] of Object.entries(CONTEXT_LAND))', "$('#landLayer'))}",
    "el('path',{d:CONTEXT_LAND.land,class:'land contextLand','data-country':'omgeving'},$('#landLayer'));");
  wipe('K-landlaag', KERN, "for(const i of zones.filter(i=>['area-i','area-j','area-k','area-l','area-m'].includes(i.id)))addShape(", "'country');",
    "for(const i of zones.filter(i=>LANDLAAG.has(i.id)))PUNTEN.has(i.id)?el('path',{d:i.shape,class:'country'},$('#landLayer')):addShape(i,$('#landLayer'),'country');");
  wipe('K-eilanden', KERN, "for(const i of zones.filter(i=>['area-a','area-b'].includes(i.id)))addShape(", "'country');",
    "for(const i of zones.filter(i=>EILANDEN.has(i.id)))addShape(i,$('#landLayer'),'country');");
  wipe('K-gebieden', KERN, "for(const i of zones.filter(i=>!['area-a','area-b','area-i'", "'zone');",
    "for(const i of zones.filter(i=>i.kind==='area'&&!LANDLAAG.has(i.id)&&!EILANDEN.has(i.id)&&!PUNTEN.has(i.id)))addShape(i,$('#areaLayer'),'zone');");
  edit('K-meren-rivieren', KERN, "el('use',{href:'#lakeGeometry'", "$('#areaLayer'));", [
    ["'aria-hidden':'true','pointer-events':'none'}", "'pointer-events':'none','aria-hidden':'true'}"],
    ["$('#areaLayer'));", "$('#areaLayer'));$('#lakeGeometry').append(el('path',{d:CONTEXT_LAND.lakes,'data-lake':'omgeving'},document.createDocumentFragment()));el('path',{d:CONTEXT_LAND.rivers,class:'contextRivers',fill:'none',stroke:'#669eaf','stroke-width':1.3,'stroke-linejoin':'round','pointer-events':'none','aria-hidden':'true'},$('#areaLayer'));"]]);
  wipe('K-kaartlabels', KERN, "const labels=[['I T A L I Ë'", 'n.textContent=t}',
    `const labels=CONTEXT_LAND.labels.map(l=>[l.t,Math.min(${W}-62,Math.max(62,l.x)),Math.min(${H}-14,Math.max(20,l.y)),'contextLabel']);for(const [t,x,y,c] of labels){const n=el('text',{x,y,class:c,'text-anchor':'middle'},$('#labels'));n.textContent=t}`);
  wipe('K-punten', KERN, "for(const i of zones.filter(i=>['area-e','area-f','area-n','area-o'].includes(i.id))){", 'attach(mark,i);}}',
    "for(const i of zones.filter(i=>PUNTEN.has(i.id))){const mark=el('circle',{cx:i.px,cy:i.py,r:4.5,class:'feature microstate','data-id':i.id,'aria-label':i.name,tabindex:0,role:'button'},$('#pointLayer'));elements[i.id]=mark;attach(mark,i);}");
  edit('K-steden', KERN, "for(const i of ITEMS.filter(i=>i.kind==='city')){const c=el('circle',{cx:i.px,cy:i.py,r:i.id==='city-9'?6.3:6.5,", "r:i.id==='city-9'?6.3:6.5,", [["i.id==='city-9'?6.3:6.5", '6.5']]);
  wipe('K-lens', KERN, "const sanMarino=byId['area-n'];", "$('.mapArea').append(lens);", '/* BL-080 K-lens: geen ministaatlens */');
  edit('K-markering', KERN, "if(i.id==='area-n'||i.id==='area-o'){", "if(i.id==='area-n'||i.id==='area-o'){", [["i.id==='area-n'||i.id==='area-o'", 'PUNTEN.has(i.id)']]);
  edit('K-markering-ring', KERN, "r:i.id==='area-o'?2.7:4.5,fill:'#f49250'", "r:i.id==='area-o'?2.7:4.5,fill:'#f49250'", [["i.id==='area-o'?2.7:4.5", '4.5']]);
  wipe('K-geen-lens', KERN, "const isRomeArea=i=>", 'grade(i.id===state.current.id,i)};',
    'const isRomeArea=()=>false;function showLens(){}function hideLens(){}/* BL-080 K-geen-lens */');
  wipe('K-groepen', KERN, 'function groupForItem(i){', ' return (GROUPS[key]||[]).includes(i.id)\n})}',
    "function groupForItem(i){return ROUTE_CHAPTERS.find(c=>c.itemIds.includes(i.id))?.id}\nfunction groupItems(){const key=$('#groupSelect').value;return ITEMS.filter(i=>{\n if(key==='all')return true;\n if(key==='mistakes')return state.mistakes.includes(i.id);\n return !!ROUTE_CHAPTERS.find(c=>c.id===key)?.itemIds.includes(i.id)\n})}");
  sub('K-iconen', KERN, "const ROUTE_ICONS={city1:'city',city2:'city',city3:'city',city4:'city',islands:'island',mountains:'mountains',volcanoes:'volcanoes',regions:'regions',countries:'countries',seas:'seas',rivers:'rivers'};", 'const ROUTE_ICONS=KAART.iconen;');

  // ── H: tikken ──────────────────────────────────────────────────────────────────────────────────────────────────
  sub('H-punten', MAPHIT, "const mapPointIds=new Set(['area-e','area-f','area-n','area-o']);", 'const mapPointIds=PUNTEN;');
  wipe('H-romeschets', MAPHIT, '// BEGIN APPROVED ROME SVG', "leader.setAttribute('vector-effect','non-scaling-stroke');\n}", '/* BL-080 H-romeschets */');
  edit('H-paneel', MAPHIT, "const rome=sorted.length===2&&sorted.some(i=>i.id==='city-9')&&sorted.some(i=>i.id==='area-o');", "let context=sorted.some(i=>i.id==='area-e')?110:sorted.some(i=>i.id==='area-f')?230:260;", [
    ["const rome=sorted.length===2&&sorted.some(i=>i.id==='city-9')&&sorted.some(i=>i.id==='area-o');", 'const rome=false;'],
    ["let context=sorted.some(i=>i.id==='area-e')?110:sorted.some(i=>i.id==='area-f')?230:260;", 'let context=260;']]);
  edit('H-symbool', MAPHIT, "const kind=['area-e','area-f'].includes(item.id)?'volcano'", "'#c8a650':'#fffefa'", [
    ["['area-e','area-f'].includes(item.id)?'volcano':['area-n','area-o'].includes(item.id)?'microstate':'city'", "mapPointIds.has(item.id)?'microstate':'city'"],
    ["kind==='volcano'?'#705342':kind==='microstate'?", "kind==='microstate'?"]]);
  wipe('H-vulkaan', MAPHIT, "if(kind==='volcano'){", "}else if(kind==='microstate')", "/* BL-080 H-vulkaan */if(kind==='microstate')");
  wipe('H-romeinzet', MAPHIT, 'function mapPickerRomeInset(', "n.textContent==='undefined')n.remove()});\n}", '/* BL-080 H-romeinzet */');
  sub('H-romescene', MAPHIT, ' if(panel.rome)return mapPickerApprovedRomeScene(panel,size,numbers);', ' /* BL-080 H-romescene */');
  sub('H-inzet', MAPHIT, "const needsInset=!panel.rome&&panel.items.some(i=>i.id==='area-o');", 'const needsInset=false;');
  sub('H-zichtbaar', MAPHIT, "const visibleMarks=panel.marks.filter(m=>!needsInset||!['city-9','area-o'].includes(m.id));", 'const visibleMarks=panel.marks;');
  sub('H-inzetaanroep', MAPHIT, ' if(needsInset)mapPickerRomeInset(svg,panel,size,numbers);', ' /* BL-080 H-inzetaanroep */');
  wipe('H-lens', MAPHIT, "// Discover's explanatory lens uses", "button.textContent=(button.dataset.choice==='city-9'?'1 · ':'2 · ')+button.textContent;", '/* BL-080 H-lens */');
  sub('H-legenda', MAPHIT, "'○ stad · ▲ vulkaan · ◆ kleine staat. Symbolen, geen grenzen; vergrotingen zijn schematisch.'", "'○ stad · ◆ kleine staat. Symbolen, geen grenzen; vergrotingen zijn schematisch.'");
  wipe('H-vaticaan', MAPHIT, " if(state.mode==='learn'&&hits.some(i=>i.id==='city-9')", "stadsplek.';", ' /* BL-080 H-vaticaan */');
  wipe('H-locatie', MAPHIT, "const symbolic=(panel.rome||", "'klein vlak binnen de stadscirkel'):", 'const location=');

  // ── S: opslag ──────────────────────────────────────────────────────────────────────────────────────────────────
  sub('S-toetsen-sleutel', TOETS, "const KEY='topo-v3-toetsen-v1'", `const KEY=${A}.STORAGE.exams`);
  sub('S-toetsen-export', TOETS, "d?.app==='topo-italie'", `d?.app===${A}.STORAGE.backup.app`);
  sub('S-toetsen-reset-voor', TOETS, "const before=localStorage.getItem('topo-italie-v3');", `const before=localStorage.getItem(${A}.STORAGE.progress);`);
  sub('S-toetsen-reset-na', TOETS, "if(localStorage.getItem('topo-italie-v3')!==before)", `if(localStorage.getItem(${A}.STORAGE.progress)!==before)`);
  sub('S-post-gezien', POST, "const KEY='topoV3PostSeen'", `const KEY=${js('topoV3PostSeen-' + id)}`);
  const items = runInContext('ITEMS', ctx), cityOf = name => { const i = items.find(x => x.kind === 'city' && x.name === name); must(i, `${id}: geen stad ${name}`); return i.id; };
  const post = Object.fromEntries(T.postkaarten.map(p => [p.sleutel, p]));
  for (const k of ['sicilia', 'sardegna', 'venezia', 'napoli']) must(post[k], `${id}: postkaart ${k} ontbreekt in TEKST`);
  sub('S-rit-plaatsen', RIT, "PLACE={venezia:'Venetië',napoli:'Napels'}", `PLACE={venezia:${js(post.venezia.plaats)},napoli:${js(post.napoli.plaats)}}`);
  sub('S-rit-steden', RIT, "{venezia:'city-11',napoli:'city-6'}", `{venezia:${js(cityOf(post.venezia.plaats))},napoli:${js(cityOf(post.napoli.plaats))}}`);

  // ── F: kader (890 × 1235 → projectie van het manifest), in JS en CSS, per vindplaats ───────────────────────────
  const frameFiles = [REIS, DISCOVERY, CAMERA, 'scripts/discovery-map.css', 'scripts/focus-camera.css', V3('les.css'), V3('glas.css'), V3('les-ijk.css'), V3('afwerking.css'), 'src/v2/styles/03-lesbeloning.css'];
  // Stukken die elders helemaal vervangen worden (R-terrein) tellen hier niet mee.
  const skips = {[DISCOVERY]: [["const terrain=make('g',{'data-atlas-decor':'terrain'", "document.getElementById('landLayer'));"]]};
  for (const file of frameFiles) frameWindows(readText(file), {skip: (skips[file] || []).map(([a, z]) => { const t = readText(file), i = t.indexOf(a); return [i, t.indexOf(z, i) + z.length]; })}).forEach((w, n) => {
    const to = w.replace(/(?<![\d.])(890|1235)(?![\d.])/g, (_, v) => v === '890' ? String(W) : String(H));
    add(`F-${file.split('/').pop()}-${n + 1}`, file, w, to);
  });
  edit('F-omgeving', REIS, 'MARGIN=.14,OMGEVING=[', ']', [["OMGEVING=['countries','seas']", `OMGEVING=${js(T.kaartdata.omgeving)}`]]);

  // ── R: reliëf uit ──────────────────────────────────────────────────────────────────────────────────────────────
  wipe('R-terrein', DISCOVERY, "const terrain=make('g',{'data-atlas-decor':'terrain'", "document.getElementById('landLayer'));", '/* BL-080 R-terrein */');
  sub('R-reis-stijl', REIS, 'relief:true,view:', 'relief:false,view:');
  wipe('R-reis-schakelaar', REIS, " function renderSwitch(){", " sw.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.relief===String(ui.relief))));\n }", ' function renderSwitch(){/* BL-080 R-reis-schakelaar */}');
  sub('R-oefenen', SHELLJS, "oefMap.dataset.relief='on'", "oefMap.dataset.relief='off'");
  sub('R-toets-opzet', TOETS, "setupMap.dataset.relief='on'", "setupMap.dataset.relief='off'");
  sub('R-toets-uitslag', TOETS, "mapSvg.dataset.relief='on'", "mapSvg.dataset.relief='off'");
  sub('R-voortgang', VOORTGANG, "svg.dataset.relief='on'", "svg.dataset.relief='off'/* BL-080 R-voortgang */");
  sub('R-bronregel', DISCOVERY, "credit.textContent='Reliëf: Mapzen Terrain Tiles. SRTM en GMTED2010: U.S. Geological Survey. ETOPO1: NOAA. Bronhoogtes herprojecteerd naar hetzelfde kaartkader; geen nieuwe grenzen of leerplekken.'", `credit.textContent=${js(T.bronregel)}`);
  // De lagen en het terreinbeeld zelf (data-URI's) staan niet in een bron: ze worden tussen vaste markeringen uit de bron van de bouwer gesneden.
  dynamic('R-lagen', html => region(html, 'window.TOPO_V3_RELIEF=', ';window.TOPO_V3_ART=', {builder: ["window.TOPO_V3_RELIEF='", "';window.TOPO_V3_ART='"], keepEnd: true}), () => 'window.TOPO_V3_RELIEF=null');
  {
    const a = cut('window.TOPO_ATLAS_DATA={"terrain":"', '"terrain":"', TEMPLATE), z = cut('","sha256"', '};', TEMPLATE);
    dynamic('R-terreinbeeld', html => region(html, a, z, {}), () => `window.TOPO_ATLAS_DATA={"terrain":null,"width":${W},"height":${H}};`);
  }

  // ── L: landmarks uit ───────────────────────────────────────────────────────────────────────────────────────────
  dynamic('L-beeldkaart', html => region(html, 'window.TOPO_V3_ART=', ';\n</script>\n<style>/* BEGIN TOPO V3 */', {builder: ["window.TOPO_V3_ART='", "'\\n</script>\\n<style>/* BEGIN TOPO V3 */'"], keepEnd: true}), from => {
    const json = from.slice('window.TOPO_V3_ART='.length), art = JSON.parse(json);
    must(JSON.stringify(art) === json, 'TOPO_V3_ART is niet canoniek JSON');
    for (const k of ['landmarks', 'lifestyle', 'chapterIcons']) must(art[k], `TOPO_V3_ART.${k} ontbreekt`);
    art.landmarks.items = []; art.landmarks.basisSet = []; art.lifestyle.items = []; art.lifestyle.chapters = {}; art.chapterIcons.chapters = {};
    return 'window.TOPO_V3_ART=' + JSON.stringify(art);
  });

  // ── T: teksten ─────────────────────────────────────────────────────────────────────────────────────────────────
  const NAAM = T.naam, UP = NAAM.toUpperCase();
  sub('T-titel', TEMPLATE, '<title>NINO · La Grande Avventura · Topografie Italië</title>', `<title>${esc(T.titel)}</title>`);
  sub('T-merk', VOOR, 'TOPO / ITALIË', `TOPO / ${esc(UP)}`);
  sub('T-stempel', VOOR, 'ITALIË · 11 HALTES', `${esc(UP)} · ${m.counts.chapters} HALTES`);
  sub('T-reiskop', VOOR, 'Met Nino<br>door Italië', `Met Nino<br>door ${esc(NAAM)}`);
  sub('T-vespa-reist', VOOR, 'De Vespa reist door Italië', `De Vespa reist door ${esc(NAAM)}`);
  sub('T-kaartkop', VOOR, '<strong>De kaart van Italië</strong>', `<strong>${esc(T.kaartTitel)}</strong>`);
  {
    const from = cut('<select id="groupSelect">', '</select>', NA), chapters = land.CHAPTERS;
    const options = chapters.map(h => `<option value="${h.id}">${esc(h.title)}</option>`).join('') + `<option value="all">Alles door elkaar · ${m.counts.items} namen</option><option value="mistakes">Mijn lastige namen</option>`;
    add('T-groepskeuze', NA, from, `<select id="groupSelect">\n${options}</select>`);
  }
  wipe('T-over-de-kaart', NA, '<details id="mapAbout" class="mapCaption"><summary>Over de kaart</summary><p>', '</p></details>', `<details id="mapAbout" class="mapCaption"><summary>Over de kaart</summary><p>${esc(T.kaartOver)}</p></details>`);
  sub('T-kaart-aria', DISCOVERY, "'Interactieve kaart van Italië. Vergroot met de kaartknoppen; verschuif met aanraken of pijltjestoetsen.'", js(`${T.kaart}. Vergroot met de kaartknoppen; verschuif met aanraken of pijltjestoetsen.`));
  sub('T-sfeer', DISCOVERY, "'<small>Sfeerillustratie · Italië</small>'", js('<small>Sfeerillustratie</small>'));
  sub('T-kaartstijl', DISCOVERY, '<strong>Jouw kaart van Italië</strong>', `<strong>${esc('Jouw ' + T.kaartTitel.charAt(0).toLowerCase() + T.kaartTitel.slice(1))}</strong>`);
  sub('T-heel', CAMERA, "button('Heel Italië'", `button(${js(T.helekaart)}`);
  sub('T-reisillustratie', ART_UI, "'Reisillustratie · Italië'", js('Reisillustratie'));
  edit('T-nino-begroeting', FEEDBACK, "'ENTRY.FIRST':", "Zin in Italië?',", [["'Ciao! Ik ben Nino. Zin in Italië?'", js(T.begroeting)]]);
  wipe('T-nino-ontdekken', FEEDBACK, "'DISCOVER.ISLANDS':", "'DISCOVER.MICROSTATE':'Vaticaanstad ligt helemaal binnen Rome.',",
    Object.entries(T.ontdekken).filter(([, v]) => v).map(([k, v]) => `'DISCOVER.${k.toUpperCase()}':${js(v)},`).join('\n  ') || '/* BL-080 T-nino-ontdekken */');
  sub('T-toets-groep', EXAM, "|| 'Italië'", `|| ${js(NAAM)}`);
  sub('T-toets-delen', EXAM, "shareText = 'Ik heb de NINO-toets Topografie Italië gemaakt.", `shareText = '${T.toets.delen}`);
  sub('T-toets-deel', TOETS, "const shareText=r=>'Ik heb de NINO-toets Topografie Italië gemaakt.", `const shareText=r=>'${T.toets.delen}`);
  sub('T-toets-blad', TOETS, "'Toets Topografie Italië'", js(T.toets.titel) + '/* BL-080 T-toets-blad */');
  sub('T-voortgang-kaart', VOORTGANG, "make('figcaption','v3VgKaartTitle','Italië')", `make('figcaption','v3VgKaartTitle',${js(NAAM)})`);
  sub('T-boek-post', BOEK, "n.textContent==='Post uit Italië'", `n.textContent===${js(T.postTitel)}`);
  edit('T-uitleg-reis', UITLEG, "['De reis',[", ']],', [['Je reist in 11 hoofdstukken door Italië.', T.uitleg.reis]]);
  edit('T-uitleg-intro', UITLEG, "const intro=el('p','v3UitlegIntro',", "meer, op de kaart en met namen.');", [["'TOPO is een reis door Italië. Je leert steden, bergen, rivieren en meer, op de kaart en met namen.'", js(T.uitleg.intro)]]);
  wipe('T-uitleg-schoolblad', UITLEG, "  ['Schoolblad en schoolkaart',[", "of Reliëf (met bergen).']],\n", '  /* BL-080 T-uitleg-schoolblad */\n');
  sub('T-achtergrond-reis', REIS, "[['bg01','Toscane'],['bg02','Gardameer'],['bg03','Middellandse Zee'],['bg04','Sicilië']]", js(['bg01', 'bg02', 'bg03', 'bg04'].map(k => [k, T.achtergronden[k]])));
  sub('T-achtergrond-shell', SHELLJS, "[['bg03','Middellandse Zee'],['bg01','Toscane'],['bg02','Gardameer'],['bg04','Sicilië'],['auto','Wisselen']]", js([...['bg03', 'bg01', 'bg02', 'bg04'].map(k => [k, T.achtergronden[k]]), ['auto', 'Wisselen']]));
  // Reisboekje (nino-v2.js): kaft, begroeting, rit, postkaarten.
  wipe('T-boek-berichten', NINO_V2, 'const POSTCARD_MESSAGES={', "Groetjes, Nino'\n };", `const POSTCARD_MESSAGES=${js(Object.fromEntries(T.postkaarten.map(p => [p.sleutel, p.bericht])))};`);
  sub('T-boek-kaft-pagina', NINO_V2, "page('Il mio viaggio in Italia',section=>{", `page(${js(T.boekKaft)},section=>{`);
  sub('T-boek-kaft-kop', NINO_V2, "make('h3','bookScript','Il mio viaggio in Italia')", `make('h3','bookScript',${js(T.boekKaft)})`);
  sub('T-boek-begroeting-pagina', NINO_V2, "page(p?.name?'Ciao, '+p.name+'!':'Dit is jouw reis',section=>{", `page(p?.name?${js(T.boekBegroeting + ', ')}+p.name+'!':'Dit is jouw reis',section=>{`);
  sub('T-boek-begroeting-kop', NINO_V2, "make('h3','bookScript',p?.name?'Ciao, '+p.name+'!':'Dit is jouw reis')", `make('h3','bookScript',p?.name?${js(T.boekBegroeting + ', ')}+p.name+'!':'Dit is jouw reis')`);
  sub('T-boek-rit-pagina', NINO_V2, "page('Met de Vespa door Italië',section=>{", `page(${js(T.ritPagina)},section=>{`);
  sub('T-boek-eerste-rit', NINO_V2, "'Je eerste rit gaat van Rome naar Florence. Drie verdiende pizza’s brengen je daar.'", js(T.eersteRit) + '/* BL-080 T-boek-eerste-rit */');
  sub('T-pizza', 'scripts/nino-profile.js', 'is een echte Italiaanse klassieker!', 'is een echte klassieker!');
  edit('T-boek-kaarten', NINO_V2, "if(record(ROUTE_CHAPTERS.find(c=>c.id==='islands')).stage===3)cards.push(", "'Napels, je zesde Vespa-rit']);", [
    ["['sicilia','Sicilia, souvenir van je eilandenles'],['sardegna','Sardegna, souvenir van je eilandenles']", `[${js(post.sicilia.sleutel)},${js(post.sicilia.label)}],[${js(post.sardegna.sleutel)},${js(post.sardegna.label)}]`],
    ["['venezia','Venetië, je derde Vespa-rit']", `[${js(post.venezia.sleutel)},${js(post.venezia.label)}]`],
    ["['napoli','Napels, je zesde Vespa-rit']", `[${js(post.napoli.sleutel)},${js(post.napoli.label)}]`]]);
  edit('T-boek-geen-post', NINO_V2, "if(!cards.length)page('Post uit Italië'", "bijbehorende Vespa-rit.')));", [["page('Post uit Italië'", `page(${js(T.postTitel)}`], ["make('h3','bookScript','Post uit Italië')", `make('h3','bookScript',${js(T.postTitel)})`]]);
  sub('T-boek-post-kop', NINO_V2, "section.append(make('h3','bookScript','Post uit Italië'));const card=", `section.append(make('h3','bookScript',${js(T.postTitel)}));const card=`);
  edit('T-boek-goud', NINO_V2, "if(ROUTE_CHAPTERS.every(c=>record(c).goldAt>0))page('Esploratore d’oro'", "make('h3','bookScript','Esploratore d’oro')", [["page('Esploratore d’oro'", `page(${js(T.boekGoud)}`], ["make('h3','bookScript','Esploratore d’oro')", `make('h3','bookScript',${js(T.boekGoud)})`]]);
  // Postkaarten en melding (post.js).
  wipe('T-post-kaarten', POST, "const CARDS=[['sicilia'", "['napoli','Napels, je zesde Vespa-rit']];", `const CARDS=${js(['sicilia', 'sardegna', 'venezia', 'napoli'].map(k => [k, post[k].label]))};`);

  // ── B: schoolblad (het blad is dat van Italië; terug in BL-081) ────────────────────────────────────────────────
  wipe('B-knoppen', SCHOOLBLAD3, "// Key S: not while typing", 'V.render();update();', '/* BL-080 B-knoppen */V.render();');
  // ── P: panelen (BL-080 herstel, regie 26-12): een liggende kaart (1000 × 796) krijgt geen paneel eroverheen ──────────────────
  // Reis: titel, stappen en knop staan onder de kaart in plaats van ernaast; de kaart past in de ruimte erboven (--v3-fit-bottom
  // vast uit de CSS, --v3-fit-right weg). Aanwijzen: de compacte balk van BL-046 (alleen < 1280 px bij Italië) geldt op elke breedte,
  // dus de kaart eindigt boven de balk. Staand (iPad, 700-1023 px) blijft zoals het is. Alleen Frankrijk: Italië krijgt deze patches niet.
  sub('P-reis-reserve', REIS, 'const reserve=()=>{const over=', "const reserve=()=>{if(!PORTRAIT.matches){stage.style.removeProperty('--v3-fit-right');stage.style.removeProperty('--v3-fit-bottom');return;}const over=");
  const MENU1 = V3('menu1.css');
  const MEDIA = '@media (max-width:1279.98px){\n body.v3Les[data-v3-menu="1"][data-focus-shell=true][data-focus-task=point]{--aw-h:104px}';
  sub('P-aanwijzen-balk', MENU1, MEDIA, MEDIA.replace('(max-width:1279.98px)', '(min-width:0px)'));
  const tail = cut(' body.v3Les[data-v3-menu="1"][data-focus-shell=true][data-focus-task=point] #focusAnswerSheet .buttons .button{width:100%;min-height:48px}', '\n}', MENU1);
  add('P-reis-paneel', MENU1, tail, tail.replace('min-height:48px}', 'min-height:48px;}') + '\n' + FR_PANEL_CSS);
  return patches;
}

export function applyLandShell(html, {manifest, base, readText = defaultRead, record}) {
  let out = html;
  const patches = landPatches({manifest, base, readText});
  patches.forEach((patch, n) => {
    const p = patch.dynamic ? (() => { const from = patch.dynamic.locate(out); return {...patch, from, to: patch.dynamic.toFn(from)}; })() : patch;
    out = applyOne(out, p, n + 1);
    if (record) record.push({name: p.name, from: p.from, to: p.to});
  });
  return out;
}

// Vindplaatsen van 890 en 1235 buiten commentaar, als korte vensters die in het bronbestand uniek zijn (overlappende vensters worden samengevoegd).
export function frameWindows(text, {margin = 30, skip = []} = {}) {
  const inComment = index => {
    if (text.lastIndexOf('/*', index) > text.lastIndexOf('*/', index)) return true;
    const line = text.slice(text.lastIndexOf('\n', index) + 1, index);
    return /(^|[^:])\/\//.test(line); // 'http://' in een string telt niet als regelcommentaar
  };
  let wins = [...text.matchAll(/(?<![\d.])(890|1235)(?![\d.])/g)].filter(m => !inComment(m.index) && !skip.some(([a, z]) => m.index >= a && m.index < z)).map(m => [Math.max(0, m.index - margin), Math.min(text.length, m.index + m[0].length + margin)]);
  for (let round = 0; round < 400; round++) {
    wins.sort((x, y) => x[0] - y[0]);
    const merged = [];
    for (const w of wins) { const last = merged.at(-1); if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]); else merged.push([...w]); }
    wins = merged;
    let grew = false;
    for (const w of wins) if (count(text, text.slice(w[0], w[1])) !== 1) { w[0] = Math.max(0, w[0] - 10); w[1] = Math.min(text.length, w[1] + 10); grew = true; }
    if (!grew) break;
  }
  return wins.map(([a, b]) => text.slice(a, b));
}

function applyOne(text, {name, from, to}, n) {
  const label = `landshell ${n} (${name})`;
  must(count(text, from) === 1, `${label}: from must occur exactly once before`);
  const out = text.replace(from, () => to);
  must(count(out, from) === 0, `${label}: from must be gone after`);
  must(count(out, to) === 1, `${label}: to must occur exactly once after`);
  return out;
}
