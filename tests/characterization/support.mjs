import assert from 'node:assert/strict';
import {readFileSync,appendFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {JSDOM,VirtualConsole} from 'jsdom';
import {runInNewContext} from 'node:vm';
import {project} from '../../scripts/geography/lakes.mjs';
import {applyCandidate,applyCandidateFile} from '../../src/compat/candidate.mjs';

process.env.TZ='UTC';
export const ROOT=new URL('../../',import.meta.url);
export const read=path=>readFileSync(new URL(path,ROOT),'utf8');
export const sha=value=>createHash('sha256').update(value).digest('hex');
// BL-007: V2.0.2 reference was 3aced3c3...; index.html has since changed in 0841032 (BL-037.10) and 7ce0d24 (BL-058), see ops/reports/BL-007.md.
export const INDEX_SHA='f7fdaf24e356d9f4a298c8b5fcc803daf5312c28007ee161b8f4759aeffe53c6';
export const NOW=Date.UTC(2026,10,10,12);
export const PROFILE={schema:1,name:'Ada',coverColor:'riviera',favoritePizza:'margherita'};
const builder=read('scripts/build-v3-preview.mjs');
export const V3_FILES=[...builder.matchAll(/read\('(scripts\/v3\/[^']+\.js)'\)/g)].map(m=>m[1]);
assert.equal(V3_FILES.length,15,'release builder script order is the adapter contract');
const raw=read('index.html');
// Only embedded image bytes are substituted. Canonical data, scripts, controls,
// globals and their side effects are real. This is NOT a pixel/browser QA harness.
const imageless=raw.replace(/data:image\/[a-zA-Z+.-]+;base64,[A-Za-z0-9+/=]+/g,'data:image/png;base64,AA==');
// BL-061a: TOPO_ENGINE=candidate vervangt in het geheugen inline script 1 en 2 (de bevroren engines)
// door de kandidaatkern. Zonder variabele (of 'reference') blijft alles zoals voorheen.
export const ENGINE=process.env.TOPO_ENGINE||'reference';
assert.ok(['reference','candidate','artifact'].includes(ENGINE),'TOPO_ENGINE must be reference, candidate or artifact');
// BL-064: de vervanging zelf (withEngines) woont nu in src/compat/candidate.mjs als applyCandidate.
// BL-064: TOPO_ENGINE=artifact met TOPO_ARTIFACT=<pad> laadt bij boot({v3:true}) een kant-en-klare V3-HTML (de release of
// de gebouwde landpagina) in plaats van index.html + V3_FILES. De V3-scripts zitten dan al in het bestand en draaien
// inline tijdens het parsen. Net als bij `imageless` worden alleen de payloads van data:image/ én data:font/ door een
// stub vervangen (het lettertype is megabytes groot); scripts, data en gedrag blijven echt. (Sinds BL-066 laadt boot({v3:false})
// het V2-deel van het artefact, zie hieronder.) Ontbreekt TOPO_ARTIFACT of is het bestand onleesbaar: harde fout,
// nooit een terugval op de referentie.
// BL-066: boot({v3:false}) laadt in artefactmodus het V2-deel van het artefact: het artefact min de twee V3-invoegingen van
// scripts/build-v3-preview.mjs (de kop `head` na <meta charset> en de staart vlak voor de laatste </body>). De markeringen worden
// uit de builder gesneden (nooit overgetypt) en moeten elk precies 1x in het artefact staan; geen terugval op candidateHtml.
// Elke boot schrijft een regel naar TOPO_ARTIFACT_LOG (verplicht); tests/artifact/coverage.mjs controleert het log.
export const stubArtifact=text=>text.replace(/data:(image|font)\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+/g,(m,kind)=>kind==='font'?'data:font/woff2;base64,AA==':'data:image/png;base64,AA==');
const cutMarker=(re,what)=>{const m=builder.match(re);assert.ok(m,`builder marker not found: ${what}`);return m[1].replace(/\\n/g,'\n');};
export const V3_CUT={
 headStart:cutMarker(/const head='(\\n<style>html\.v3Boot)/,'head start'),
 headEnd:cutMarker(/'(\/\* END TOPO V3 \*\/<\/style>)'/,'head end'),
 tailStart:cutMarker(/'(<script>\\n\/\/ BEGIN TOPO V3\\n)'/,'tail start'),
 tailEnd:cutMarker(/(\/\/ END TOPO V3\\n<\/script>\\n)'/,'tail end')
};
export function cutV2(html){
 const once=(part)=>{const i=html.indexOf(part);assert.ok(i>=0&&html.indexOf(part,i+1)<0,`cut marker must occur exactly once: ${JSON.stringify(part)}`);return i;};
 const h0=once(V3_CUT.headStart),h1=once(V3_CUT.headEnd)+V3_CUT.headEnd.length,t0=once(V3_CUT.tailStart),t1=once(V3_CUT.tailEnd)+V3_CUT.tailEnd.length;
 assert.ok(h0<h1&&h1<t0&&t0<t1,'cut markers out of order');
 return html.slice(0,h0)+html.slice(h1,t0)+html.slice(t1);
}
const ARTIFACT=ENGINE==='artifact';
if(ARTIFACT)assert.ok(process.env.TOPO_ARTIFACT_LOG,'TOPO_ENGINE=artifact requires TOPO_ARTIFACT_LOG=<path> (coverage log per boot)');
const artifactRead=()=>{
 const path=process.env.TOPO_ARTIFACT;
 assert.ok(path,'TOPO_ENGINE=artifact requires TOPO_ARTIFACT=<path>');
 try{return readFileSync(new URL(path,ROOT));}catch(e){throw new Error(`TOPO_ARTIFACT unreadable: ${path} (${e.message})`);}
};
const artifactBytes=ARTIFACT?artifactRead():null;
const artifactSha=ARTIFACT?sha(artifactBytes):null;
const artifactV3=ARTIFACT?stubArtifact(artifactBytes.toString('utf8')):null;
const artifactV2=ARTIFACT?cutV2(artifactV3):null;
// htmlSha256 = sha256 van de UTF-8-tekst die aan JSDOM wordt gegeven (na de payload-stubs, bij v3:false na de knip).
const htmlShaCache=new Map();
const logBoot=(t,v3,w,html)=>{
 if(!htmlShaCache.has(html))htmlShaCache.set(html,sha(html));
 // t is null in a before() hook (route-rewards): the boot is then shared by every top-level test() of that file.
 const file=t?.filePath??new Error().stack.match(/file:\/\/(\/[^\s):]+\.test\.mjs)/)?.[1];
 assert.ok(file,'cannot determine test file for TOPO_ARTIFACT_LOG');
 const base=file.split('/').pop();
 const names=t?[t.fullName??t.name]:[...readFileSync(file,'utf8').matchAll(/^test\('((?:[^'\\]|\\.)*)'/gm)].map(m=>m[1].replace(/\\(.)/g,'$1'));
 assert.ok(names.length>0,'no test names for TOPO_ARTIFACT_LOG');
 const lines=names.map(test=>JSON.stringify({file:base,test,v3,kind:v3?'artifact-v3':'artifact-v2',sha256:artifactSha,htmlSha256:htmlShaCache.get(html),core:typeof w.TopoCore,v3api:typeof w.TOPO_V3}));
 appendFileSync(new URL(process.env.TOPO_ARTIFACT_LOG,ROOT),lines.join('\n')+'\n');
};
const candidateHtml=ENGINE==='reference'?imageless:applyCandidate(imageless);
const v3Html=ENGINE==='artifact'?artifactV3:candidateHtml;
// Execute the release builder's real metadata preparation without writing a preview.
// Only image payloads are replaced; no grading, rewards or storage logic is mocked.
assert.ok(builder.indexOf('const sceneManifest=')>=0&&builder.indexOf('// Relief z8')>builder.indexOf('const sceneManifest='),'release metadata preparation boundaries');
// BL-007: the builder's metadata also needs CHAPTER_ITEMS (computed from index.html just before `const states=`),
// `root`/`readFileSync` for the BG thumbnails/Vespa art (binary reads return a stub; JSON reads stay real) and `project`.
assert.ok(builder.indexOf('const CHAPTER_ITEMS=')>=0&&builder.indexOf('const states=')>builder.indexOf('const CHAPTER_ITEMS='),'release builder CHAPTER_ITEMS boundaries');
const artData=runInNewContext(builder.slice(builder.indexOf('const CHAPTER_ITEMS='),builder.indexOf('const states='))+builder.slice(builder.indexOf('const sceneManifest='),builder.indexOf('// Relief z8'))+';({scenes,v3art})',{
 read,html:raw,root:ROOT,URL,readFileSync:(url,enc)=>/\.(webp|png|jpe?g)$/.test(String(url))?Buffer.from([0]):readFileSync(url,enc),
 uri:()=> 'data:image/png;base64,AA==',project,
 canonicalItems:JSON.parse(raw.match(/const ITEMS=(\[.*?\]);/s)[1])
});
export const plain=value=>JSON.parse(JSON.stringify(value));
export function seeded(seed=0x70f0){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}

export async function boot(t,{v3=true,storage={},now=NOW,seed=0x70f0}={}){
 const errors=[],downloads=[],clipboard=[],frames=new Map();
 let time=now,frameId=0,reloads=0,allowReload=false,timerId=0;
 const timers=new Map();
 const runTimers=(target=time)=>{
  for(let n=0;n<1000000;n++){
   const next=[...timers].filter(([,v])=>v.at<=target).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];
   if(!next){time=target;return;}
   const [id,timer]=next;timers.delete(id);time=timer.at;
   if(timer.interval)timers.set(id,{...timer,at:timer.at+timer.interval});
   timer.call();
  }
  throw Error('Unbounded timer loop (>1e6 steps) in characterization adapter');
 };
 const vc=new VirtualConsole();
 vc.on('jsdomError',e=>{if(allowReload&&/navigation/i.test(e.message)){reloads++;return;}errors.push(e.message);});
 vc.on('error',(...args)=>errors.push(args.map(String).join(' ')));
 const loadedHtml=v3?v3Html:ARTIFACT?artifactV2:candidateHtml;
 const dom=new JSDOM(loadedHtml,{url:'https://characterization.topo.test/',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  w.TOPO_V3_ART=JSON.parse(JSON.stringify(artData.v3art));w.TOPO_V3_SCENES=JSON.parse(JSON.stringify(artData.scenes));
  const D=w.Date;
  w.Date=class extends D{constructor(...args){super(...(args.length?args:[time]));}static now(){return time;}};
  const schedule=(fn,delay,args,interval=0)=>{const id=++timerId;timers.set(id,{at:time+Math.max(0,Number(delay)||0),interval,call:()=>typeof fn==='function'?fn(...args):w.eval(String(fn))});return id;};
  w.setTimeout=(fn,delay=0,...args)=>schedule(fn,delay,args);
  w.clearTimeout=id=>timers.delete(id);
  w.setInterval=(fn,delay=0,...args)=>schedule(fn,delay,args,Math.max(1,Number(delay)||1));
  w.clearInterval=id=>timers.delete(id);
  Object.defineProperty(w.performance,'now',{value:()=>time-now});
  const random=seeded(seed);w.Math.random=random;
  Object.defineProperty(w.crypto,'getRandomValues',{value:a=>{for(let n=0;n<a.length;n++)a[n]=Math.floor(random()*4294967296);return a;}});
  w.requestAnimationFrame=fn=>{frames.set(++frameId,fn);return frameId;};w.cancelAnimationFrame=id=>frames.delete(id);
  w.requestIdleCallback=()=>0;w.cancelIdleCallback=()=>{};
  w.matchMedia=query=>({matches:query.includes('prefers-reduced-motion'),media:query,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.confirm=()=>true;w.print=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){if(this.open){this.open=false;this.dispatchEvent(new w.Event('close'));}};
  const B=w.Blob;w.Blob=class extends B{constructor(parts,options){super(parts,options);this.testText=parts.join('');}};
  w.URL.createObjectURL=blob=>{downloads.push(blob.testText);return 'blob:characterization';};w.URL.revokeObjectURL=()=>{};
  w.HTMLAnchorElement.prototype.click=function(){if(!this.download)this.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));};
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async value=>clipboard.push(value)}});
  for(const [key,value] of Object.entries({'topo-nino-profile-v1':JSON.stringify(PROFILE),'topo-nino-intro-v1':'done',...storage})){
   if(value!==null)w.localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value));
  }
 }});
 const w=dom.window,d=w.document,ev=source=>w.eval(source);
 if(d.readyState==='loading')await new Promise(resolve=>d.addEventListener('DOMContentLoaded',resolve,{once:true}));
 if(ARTIFACT)logBoot(t,v3,w,loadedHtml);
 if(v3&&ENGINE!=='artifact')for(const file of V3_FILES)w.eval((ENGINE==='candidate'?applyCandidateFile(file,read(file)):read(file))+`\n//# sourceURL=${file}`);
 const flush=async()=>{for(let n=0;n<4;n++){await Promise.resolve();runTimers();const batch=[...frames.values()];frames.clear();for(const fn of batch)fn(time);}await Promise.resolve();};
 const a={w,d,ev,errors,downloads,clipboard,flush,
  q:selector=>d.querySelector(selector),
  json:source=>JSON.parse(ev(`JSON.stringify(${source})`)),
  clock:{now:()=>time,advance:ms=>{assert.ok(ms>=0);runTimers(time+ms);}},
  storage:()=>Object.fromEntries(Object.keys(w.localStorage).sort().map(k=>[k,w.localStorage.getItem(k)])),
  expectReload:()=>{allowReload=true;},reloads:()=>reloads,
  snapshot:()=>JSON.parse(ev('JSON.stringify({mode:state.mode,current:state.current?.id,questionMode:state.questionMode,answered:state.answered,prompt:$("#prompt").textContent,progress:progressSnapshot(),input:{value:$("#answer").value,start:$("#answer").selectionStart,end:$("#answer").selectionEnd,direction:$("#answer").selectionDirection}})')),
  importBackup:async data=>{const text=JSON.stringify(data);await d.getElementById('backupFile').onchange({target:{files:[{size:Buffer.byteLength(text),text:async()=>text}],value:'backup.json'}});await flush();},
  exportBackup:()=>{d.getElementById('exportProgress').click();return JSON.parse(downloads.at(-1));},
  close:()=>{frames.clear();timers.clear();w.close();}
 };
 t?.after(()=>{a.close();assert.deepEqual(errors,[],'unexpected DOM/runtime errors');});
 await flush();assert.deepEqual(errors,[],'boot errors');return a;
}

export function answer(a,{ok=true,skip=false,given='verkeerde naam'}={}){
 if(skip){a.q('#reveal').click();return;}
 if(a.ev('state.questionMode')==='point')a.ev(ok?'chooseMapPlace(state.current)':'chooseMapPlace(ITEMS.find(i=>i.id!==state.current.id))');
 else{a.q('#answer').value=ok?a.ev('state.current.name'):given;a.q('#check').click();}
}
export async function startExam(a,{chapters=['islands'],form='both',length=0}={}){
 a.w.TOPO_V3.go('toets');
 let all=a.q('section[aria-labelledby="v3ToetsHoofdstukken"] [data-group="all"]');
 if(all.getAttribute('aria-pressed')!=='true')all.click();
 a.q('section[aria-labelledby="v3ToetsHoofdstukken"] [data-group="all"]').click();
 for(const id of chapters)a.q(`section[aria-labelledby="v3ToetsHoofdstukken"] [data-group="${id}"]`).click();
 a.q(`section[aria-labelledby="v3ToetsVorm"] [data-value="${form}"]`).click();
 a.q(`section[aria-labelledby="v3ToetsLengte"] [data-value="${length}"]`).click();
 a.q('.v3View-toets .v3Start').click();await a.flush();
 assert.equal(a.ev('state.mode'),'exam');
}
export async function finishExam(a,decide=()=>({ok:true})){
 const total=a.ev('state.examTotal');
 for(let n=0;n<total;n++){
  answer(a,decide(n,a.ev('state.questionMode')));a.q('#next').click();
 }
 await a.flush();return plain(a.w.TOPO_V3.toets.last);
}
