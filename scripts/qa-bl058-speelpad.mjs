// BL-058: speelpad-check. Hoofdstuk 1 foutloos (discover, point, write, gold) -> Voortgang toont 6 plekken beheerst.
// Build first: node scripts/build-v3-preview.mjs. Run: node scripts/qa-bl058-speelpad.mjs. Exit code 1 on any failure.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const HTML=process.env.QA_HTML||'file://'+fileURLToPath(new URL('../output/html/TOPO-V3-Reis-Preview.html',import.meta.url));
const fails=[],fail=m=>fails.push(m);
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1440,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(HTML);await p.waitForTimeout(1300);
const ids=await p.evaluate(()=>{
 state.route=TopoRoute.fresh();
 const ch=ROUTE_CHAPTERS[0];
 for(const kind of ['discover','point','write','gold']){
  if(!TopoRoute.start(state.route,ROUTE_CHAPTERS,ch.id,kind,Date.now()))throw Error('start '+kind);
  for(let g=0;TopoRoute.current(state.route);g++){if(g>80)throw Error('loop '+kind);TopoRoute.answer(state.route,ROUTE_CHAPTERS,true,Date.now());TopoRoute.advance(state.route,ROUTE_CHAPTERS,Date.now());}
 }
 return ch.itemIds;
});
if(ids.length!==6)fail('hoofdstuk 1 heeft '+ids.length+' plekken');
const read=()=>p.evaluate(ids=>{const pp=TOPO_V3.voortgang.passport();const mine=pp.filter(x=>ids.includes(x.item.id));
 const fill=[...document.querySelectorAll('.v3PasBody tbody tr')].filter(r=>ids.includes(ITEMS.find(i=>i.name===r.querySelector('th').textContent.trim())?.id));
 return {labels:mine.map(x=>x.find+'/'+x.name),status:mine.map(x=>x.status),count:document.querySelector('.v3VgCount strong')?.textContent,
  chap:document.querySelector('.v3VgChapters li[data-chapter="'+ROUTE_CHAPTERS[0].id+'"]')?.dataset.status,
  pasCount:[...document.querySelectorAll('.v3PasCount')].map(x=>x.textContent)[0],
  dots:ids.map(id=>[...document.querySelectorAll('.v3VgMap [data-id="'+id+'"]')].filter(n=>n.classList.contains('v3St-beheerst')).length>0),
  legend:document.querySelector('.v3VgLegend .v3St-beheerst span')?.textContent,
  fills:fill.map(r=>[...r.querySelectorAll('[data-fill]')].map(n=>n.dataset.fill).join(','))};},ids);
await p.evaluate(()=>TOPO_V3.go('voortgang'));await p.waitForTimeout(900);
let r=await read();
if(!r.status.length||r.status.some(s=>s!=='beheerst'))fail('status niet beheerst: '+r.labels);
if(r.count!=='6 / 45')fail('teller '+r.count);
if(r.pasCount!=='6 / 6')fail('hoofdstukteller '+r.pasCount);
if(r.dots.length!==6||r.dots.some(d=>!d))fail('kaartstippen niet v3St-beheerst: '+r.dots);
if(!/Beheerst · 6$/.test(r.legend||''))fail('legenda '+r.legend);
if(r.fills.length!==6||r.fills.some(f=>f!=='100,100'))fail('pizza-cellen '+JSON.stringify(r.fills));
// Criterium 3: na 3 dagen is de due verstreken -> Opfrissen/bezig.
await p.evaluate(()=>{for(const id of ROUTE_CHAPTERS[0].itemIds)for(const m of ['point','write']){const s=state.route.items[id].skills[m];s.due=Date.now()-1;}TOPO_V3.go('oefenen');TOPO_V3.go('voortgang');});
await p.waitForTimeout(900);r=await read();
if(r.status.some(s=>s!=='bezig')||r.labels.some(l=>l!=='Opfrissen/Opfrissen'))fail('na due niet Opfrissen/bezig: '+r.labels+' '+r.status);
// Criterium 1: streak 1 = "Op weg", streak 0 = "Herhalen" (Vinden), due in de toekomst.
await p.evaluate(()=>{const [a,b]=ROUTE_CHAPTERS[0].itemIds,f=Date.now()+864e5;Object.assign(state.route.items[a].skills.point,{streak:1,due:f});Object.assign(state.route.items[b].skills.point,{streak:0,due:f});TOPO_V3.go('oefenen');TOPO_V3.go('voortgang');});
await p.waitForTimeout(900);r=await read();
if(r.labels[0].split('/')[0]!=='Op weg')fail('streak 1 geen Op weg: '+r.labels[0]);
if(r.labels[1].split('/')[0]!=='Herhalen')fail('streak 0 geen Herhalen: '+r.labels[1]);
if(errors.length)fail('pageerror: '+errors.join('; '));
await b.close();
if(fails.length){console.error('FAIL\n'+fails.join('\n'));process.exit(1);}
console.log('OK: hoofdstuk 1 foutloos = 6/45 beheerst, kaart, legenda, pizza 100; na due Opfrissen');
