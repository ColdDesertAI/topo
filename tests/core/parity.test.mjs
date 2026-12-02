// BL-061a: functionele pariteit tussen de bevroren referentie-engines en de kandidaatkern.
// Beide worden in een eigen vm-context geladen, met vaste klok en seed (0x70f0, zelfde LCG als support.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {CANDIDATE_FILES,candidateEngines} from '../../src/compat/candidate.mjs';

const ROOT=new URL('../../',import.meta.url);
const read=path=>readFileSync(new URL(path,ROOT),'utf8');
const FIXED_NOW=Date.UTC(2026,10,10,12);
const DAY=86400000;
function seeded(seed=0x70f0){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const plain=value=>JSON.parse(JSON.stringify(value===undefined?null:value));

// Loads the given sources in a fresh context. Clock and random are fixed inside the context too,
// so defaults (also for an explicit undefined) are comparable.
function load(sources,labels=[]){
 const ctx=createContext({});
 runInContext(`Date.now=()=>${FIXED_NOW};`,ctx);
 const rng=seeded();ctx.__rng=rng;
 runInContext('Math.random=()=>__rng();',ctx);
 sources.forEach((source,n)=>runInContext(source,ctx,{filename:labels[n]||`source${n}`}));
 const clock=t=>runInContext(`Date.now=()=>${t};`,ctx);
 return {ctx,clock,L:runInContext('TopoLearning',ctx),R:runInContext('TopoRoute',ctx),reset(seed){ctx.__rng=seeded(seed);}};
}
const reference=()=>load(['scripts/learning-engine.js','scripts/route-engine.js'].map(read),['learning-engine.js','route-engine.js']);
const candidate=()=>load([candidateEngines()],['candidate']);

const baseline=JSON.parse(read('tests/characterization/baseline.json'));
const chapters=()=>baseline.chapter_ids.map((id,c)=>({id,itemIds:Array.from({length:baseline.chapter_sizes[c]},(_,n)=>`${id}-i${n}`)}));
const items=n=>Array.from({length:n},(_,i)=>({id:`x${i}`,name:`naam ${i}`}));

function both(fn){
 const a=fn(reference(),seeded(),'ref'),b=fn(candidate(),seeded(),'cand');
 assert.deepEqual(plain(b),plain(a));
 return a;
}

test('sleutels, constanten en signaturen zijn identiek',()=>{
 const shape=({L,R})=>plain({
  L:{keys:Object.keys(L),consts:[L.SLICES_PER_PIZZA,L.PIZZAS_PER_TRIP,L.STOPS],fns:Object.entries(L).filter(([,v])=>typeof v==='function').map(([k,v])=>[k,v.length])},
  R:{keys:Object.keys(R),consts:[R.DAY,R.STAGES],fns:Object.entries(R).filter(([,v])=>typeof v==='function').map(([k,v])=>[k,v.length])}
 });
 const a=shape(reference()),b=shape(candidate());
 assert.deepEqual(b,a);
 assert.equal(a.L.keys.length,10);assert.equal(a.R.keys.length,16);
 assert.deepEqual(a.L.consts[2],['Rome','Florence','Bologna','Venetië','Milaan','Genua','Napels']);
});

test('draw 500x met fouten en wisselende groepen',()=>{
 const out=both(({L},random)=>{
  const pool=items(12),small=items(1),log=[];
  const s=L.session(pool,random),mistakes=['x1','x4','x7','niet-aanwezig'];
  for(let n=0;n<500;n++){
   const group=n%97===60?small:n%53===0?pool.slice(0,5):pool;
   const card=L.draw(s,group,n%3?mistakes:[],random);
   log.push(card&&card.id);if(n%11===0)mistakes.push(`x${n%12}`);
  }
  log.push(L.draw(L.session([],random),[],[],random),L.shuffle(['a','b','c','d','e'],random),L.matchesCode(' a ','a'),L.matchesCode('A','a'),L.matchesCode(3,'3'));
  return {log,s};
 });
 assert.equal(out.log.length>500,true);
});

test('defaults voor klok en random gelden ook bij expliciet undefined',()=>{
 const run=eng=>{
  const {L,R}=eng,c=chapters();
  const data=R.fresh();R.restore({schema:2,chapters:{city1:{stage:3}},items:{},active:null},c,undefined);
  const restored=R.restore({schema:2,chapters:{city1:{stage:3}},items:{},active:null},c);
  const d=R.fresh();
  R.start(d,c,'city1','discover',undefined,undefined);R.answer(d,c,true,undefined,undefined);R.advance(d,c,undefined);
  R.start(d,c,'city1','point');R.answer(d,c,false);R.track(d,'city1-i0','point',true,undefined);
  return plain({restored,d,smart:R.smartDeck(d,c,undefined),due:R.due(d,c,undefined),data,
   sh:L.shuffle(['a','b','c','d'],undefined),se:L.session(items(4),undefined),dr:L.draw(L.session(items(4)),items(4),undefined,undefined)});
 };
 assert.deepEqual(run(candidate()),run(reference()));
});

test('migrate op acht of meer invoeren',()=>{
 const inputs=[
  [{schema:3,good:12,pizzas:5,slices:9,trips:1,mistakes:['a','a',3,'b']},undefined],
  [{schema:3},{good:5}],[undefined,undefined],[null,null],[undefined,{}],
  [undefined,{good:20,pizzas:7,pizzaSteps:3,mistakes:['q','q','r',9]}],
  [undefined,{good:-4,pizzas:1.5,pizzaSteps:'3',mistakes:'x'}],
  [{schema:2,good:3},{good:4,pizzas:6,pizzaSteps:9}],
  [{schema:3,good:Number.MAX_SAFE_INTEGER+1,pizzas:'8',slices:-1,trips:3.2,mistakes:{}},null],
  ['corrupt',['corrupt']],[{schema:'3'},{pizzas:3,pizzaSteps:4}]
 ];
 assert.ok(inputs.length>=8);
 both(({L})=>inputs.map(([a,b])=>L.migrate(a,b)));
});

test('award 100x vanaf 0 en vanaf een volle teller, journey 1..15',()=>{
 both(({L})=>{
  const out=[];
  for(const start of [{good:0,pizzas:0,slices:0,trips:0},{good:99,pizzas:2,slices:7,trips:0},{good:7,pizzas:5,slices:7,trips:1},{good:0,pizzas:8,slices:6,trips:2}]){
   const p={...start};
   for(let n=0;n<100;n++)out.push(L.award(p),{...p});
  }
  for(let n=1;n<=15;n++)out.push(L.journey(n));
  return out;
 });
});

// Spelt een les uit: deterministische antwoordregel, elke 7e vraag fout (niet bij discover).
function play(R,data,c,chapterId,kind,now,random,state){
 assert.equal(R.start(data,c,chapterId,kind,now,random),true,`${chapterId}:${kind} start`);
 const log=[];
 let guard=0;
 while(data.active&&!data.active.done&&guard++<400){
  const task=R.current(data);
  const ok=data.active.kind==='discover'?true:data.active.kind==='gold'?!(state.failGold&&guard===1):(++state.n%7)!==0;
  log.push([task.id,task.mode,ok,R.answer(data,c,ok,now,random)]);
  R.advance(data,c,now);
 }
 return {log,result:data.active&&data.active.result};
}

test('volledige route over 11 hoofdstukken',()=>{
 const out=both(({R},random)=>{
  const c=chapters(),data=R.fresh(),state={n:0},out=[];let now=FIXED_NOW;
  for(const ch of c){
   assert.equal(R.start(data,c,ch.id,'point',now,random),false,'locked or stage too high');
   const next=c[c.findIndex(x=>x.id===ch.id)+1];
   for(const kind of ['discover','point','write']){
    let result;
    for(let tries=0;tries<20&&!(result&&result.result.passed);tries++){result=play(R,data,c,ch.id,kind,now,random,state);now+=60000;out.push(result);}
    assert.ok(result.result.passed,'stage passes within 20 tries');
    out.push(plain(data.chapters[ch.id]));
   }
   out.push(R.start(data,c,next?next.id:ch.id,'gold',now,random));
   if(next){assert.equal(R.start(data,c,next.id,'discover',now,random),true);R.advance(data,c,now);}
   let gold;state.failGold=true;for(let tries=0;tries<20&&!(gold&&gold.result.passed);tries++){gold=play(R,data,c,ch.id,'gold',now,random,state);now+=60000;out.push(gold);state.failGold=false;}
   assert.ok(gold.result.passed,'gold within 20 tries');
   out.push(play(R,data,c,ch.id,'point',now,random,state),play(R,data,c,ch.id,'review',now,random,state));
   out.push(R.record(data,ch.id),R.unlocked(data,c,ch.id),next?R.unlocked(data,c,next.id):null);
   now+=DAY;
  }
  for(const t of [FIXED_NOW,now,now+3*DAY,now+30*DAY])out.push(R.due(data,c,t).map(x=>x.id),R.smartDeck(data,c,t));
  out.push(play(R,data,c,'smart','smart',now,random,state),R.resolveChapter(c,'smart'),R.resolveChapter(c,'city2'),R.resolveChapter(c,'nope'));
  out.push(R.skill(data,'city1-i0','point'),R.track(data,'city1-i0','write',false,now),plain(data));
  return out;
 });
 assert.ok(out.length>100);
});

test('validBackup en restore op geldige, legacy-1 en corrupte routes, op 3 tijdstippen',()=>{
 const c=chapters();
 const progressed=R=>{const random=seeded(),data=R.fresh(),state={n:0};let now=FIXED_NOW;
  for(const ch of c.slice(0,3))for(const kind of ['discover','point','write']){let r;for(let tries=0;tries<20&&!(r&&r.result.passed);tries++){r=play(R,data,c,ch.id,kind,now,random,state);now+=1000;}}
  R.start(data,c,'city3','gold',now,random);R.answer(data,c,true,now,random);return data;};
 const raws=R=>{
  const good=plain(progressed(R)),legacy={schema:1,chapters:{city1:{stage:4,completedAt:5,goldAt:0,nextReviewAt:0,reviews:0}},items:{},active:null},
   bare={schema:2,chapters:{city1:{stage:3},city2:{stage:3,completedAt:77},city3:{stage:1}},items:{'city1-i0':{correct:2,skills:{point:{streak:3,due:9},bogus:{}}},zzz:{}},rewardTokens:['city1:point:city1-i0:point','weg'],active:null};
  const badActive=plain(good);badActive.active.queue=[];
  const badChapter=plain(good);badChapter.chapters.unknown={stage:0,completedAt:0,goldAt:0,nextReviewAt:0,reviews:0};
  const badItems=plain(good);badItems.items['city1-i0'].correct=-1;
  return [good,legacy,bare,badActive,badChapter,badItems,null,undefined,{},{schema:3},'x',{schema:2,chapters:[],items:{},active:null},{schema:2,chapters:{},items:{},active:{chapterId:'city1',kind:'gold'}}];
 };
 both(({R,clock},random,label)=>{
  const out=[];
  for(const raw of raws(R)){
   out.push(R.validBackup(raw,c));
   // the reference reads the clock itself; the candidate gets it explicitly (and via its default)
   for(const now of [FIXED_NOW,FIXED_NOW+5*DAY,0]){clock(now);out.push(label==='ref'?R.restore(raw,c):R.restore(raw,c,now),R.restore(raw,c));}
  }
  return out;
 });
});

test('elk prefix van CANDIDATE_FILES laadt in een verse context (geen latere global bij het laden)',()=>{
 assert.deepEqual(new Set(CANDIDATE_FILES).size,CANDIDATE_FILES.length);
 assert.equal(candidateEngines(),CANDIDATE_FILES.map(read).join('\n'));
 for(let k=1;k<=CANDIDATE_FILES.length;k++){
  const ctx=createContext({});
  assert.doesNotThrow(()=>CANDIDATE_FILES.slice(0,k).forEach(file=>runInContext(read(file),ctx,{filename:file})),`prefix 1..${k}`);
 }
 // Omgekeerde volgorde moet juist falen: de test bewijst dat de volgorde ertoe doet.
 assert.throws(()=>{const ctx=createContext({});[...CANDIDATE_FILES].reverse().forEach(file=>runInContext(read(file),ctx));});
});
