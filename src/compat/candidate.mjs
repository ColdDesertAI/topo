// BL-061a/b: de enige geordende lijst van de kandidaatkern; landmodules komen uit het manifest. Verdwijnt/verhuist in stap 5.
import {readFileSync} from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), 'utf8');
export const MANIFEST = 'src/lands/it/manifest.json';

// BL-064: de lijst hangt af van het manifest dat je meegeeft; CANDIDATE_FILES is de standaard (Italië).
export function candidateFiles(manifestPath = MANIFEST, readText = read) {
  return [
    'src/rewards/rewards.js',
    'src/learning/learning.js',
    'src/learning/route.js',
    'src/learning/grading.js',
    'src/storage/storage.js',
    'src/storage/lands.js',
    'src/storage/lands-sync.js',
    ...JSON.parse(readText(manifestPath)).modules,
    'src/compat/v2-globals.js'
  ];
}
export const CANDIDATE_FILES = candidateFiles();

export function candidateEngines(files = CANDIDATE_FILES) {
  return files.map(read).join('\n');
}

// Catalogus-patches voor de kandidaat. `from` wordt uit de V2-bron gesneden (begin- en eindmarkering, inclusief), nooit overgetypt.
const KERN = 'src/v2/scripts/05-app-kern.js';
function cut(start, end, file = KERN) {
  const text = read(file), a = text.indexOf(start);
  if (a < 0 || text.indexOf(start, a + 1) >= 0) throw new Error(`beginmarkering niet uniek: ${start}`);
  const b = text.indexOf(end, a);
  if (b < 0) throw new Error(`eindmarkering ontbreekt: ${end}`);
  return text.slice(a, b + end.length);
}
export const CATALOG_PATCHES = [
  {from: cut('function norm(', ".replace(/\\s+/g,' ')}"), to: 'function norm(s){return TopoCore.v2.norm(s)}'},
  {from: cut('[i.name,...i.aliases]', 'norm(input))'), to: 'TopoCore.v2.matches(i,input)'},
  {from: cut('const GROUPS={', '};'), to: 'const GROUPS=TopoCore.v2.groups();'},
  {from: cut('const NAME_ANCHORS={', '};'), to: 'const NAME_ANCHORS=TopoCore.v2.anchors();'},
  {from: cut('const ROUTE_TITLES=', '}));'), to: 'const ROUTE_TITLES=TopoCore.v2.titles();const ROUTE_CHAPTERS=TopoCore.v2.chapters();'}
];

// BL-063a: opslag-patches S1-S8. `from` is gesneden uit de bron (begin- en eindmarkering, inclusief), nooit overgetypt;
// `to` is een korte aanroep van TopoCore.v2.storage. S1-S6 horen bij de V2-kern, S7 bij het profielscript (beide in de index),
// S8 bij de V3-toetsen (alleen in de V3-HTML en, in kandidaatmodus, als apart ge-evalueerd bestand).
const PROFILE_JS = 'scripts/nino-profile.js', TOETS_JS = 'scripts/v3/toets.js';
export const STORAGE_PATCHES = [
  {file: KERN, from: cut('let previousV3={},previousV2={};', 'catch{}'), to: 'let {v3:previousV3,v2:previousV2}=TopoCore.v2.storage.load({byId,today:localDay()});'},
  {file: KERN, from: cut('function persist(){', "remove('hidden')}}"), to: "function persist(){if(!TopoCore.v2.storage.persist(state))$('#storageNote').classList.remove('hidden')}"},
  {file: KERN, from: cut('function progressSnapshot(){', '}}'), to: 'function progressSnapshot(){return TopoCore.v2.storage.snapshot(state)}'},
  {file: KERN, from: cut('{app:', 'exportProfile()}'), to: 'TopoCore.v2.storage.envelope(new Date().toISOString(),progressSnapshot(),window.TopoProfile.exportProfile())'},
  {file: KERN, from: cut('const raw=data.progress;', 'restoreDaily(raw.daily);'), to: 'const parsed=TopoCore.v2.storage.parseBackup(data,{byId,chapters:ROUTE_CHAPTERS,today:localDay(),validProfile:window.TopoProfile.validate});if(!parsed.ok)throw Error();const restored=parsed.restored;'},
  {file: KERN, from: cut('function restoreDaily(raw){', ':0}}'), to: 'function restoreDaily(raw){return TopoCore.v2.storage.restoreDaily(raw,localDay())}'},
  {file: PROFILE_JS, from: cut('function commitImport(progress,p){', 'announce();\n }', PROFILE_JS), to: "function commitImport(progress,p){\n  if(!validate(p)||typeof progress!=='string')throw Error('Ongeldige reservekopie');\n  TopoCore.v2.storage.commit(progress,p);\n  value=copy(p);announce();\n }"},
  {file: TOETS_JS, from: cut('const validItem=', 'catch{return false;}}', TOETS_JS), to: 'const validResult=r=>TopoCore.v2.storage.exams.valid({schema:1,results:[r]},{byId,chapterIds});\n const valid=d=>TopoCore.v2.storage.exams.valid(d,{byId,chapterIds});\n function load(){return TopoCore.v2.storage.exams.load({byId,chapterIds});}\n function store(results){return TopoCore.v2.storage.exams.save(results);}'}
];

// BL-073a: scherm-patches L1-L3 (V3-les) en D1-D9 (het verborgen V2-dock). `from` is altijd gesneden (cut); een patch die alleen iets weggooit,
// leidt `to` af uit `from` (het stuk precies 1x eruit) en laat een uniek commentaar achter. Alles verdwijnt in stap 5 met de V2-assemblage.
// BL-073b: SCREEN_PATCHES K (V2-kern), H (markup, H1-H2), U/N/F/P (Nino- en Focus-scripts), L4-L5 (afrondscherm uit het lesresultaat) en C (dode dock-CSS); D6 is nu alleen een commentaar.
const LES_JS = 'scripts/v3/les.js', RIVIEREN = 'src/v2/scripts/07-app-rivieren.js', SCHOOLBLAD_JS = 'scripts/schoolblad.js';
const KAART_BODY = 'src/v2/markup/01-body-voor-kaart.html';
// `from` = cut(...); `piece` = het stuk dat eruit moet (precies 1x in `from`); `tag` = de naam in het commentaar (comment(tag) is uniek in de land-HTML).
function drop(file, from, piece, tag, comment) {
  if (from.split(piece).length !== 2) throw new Error(`${tag}: stuk niet precies 1x in from`);
  return {file, from, to: from.replace(piece, () => comment)};
}
const js = tag => `/* BL-073a ${tag} */`;
const SCREEN_DROPS = [
  // D2-D5: de vier aanroepen op het dock in mode, renderRouteHome, renderRouteTask en renderRouteResult. Context maakt `from` uniek.
  () => { const from = cut("$('#routeMapDock').classList.add('hidden');$('#routeExtra')", "$('#routeExtra')"); return drop(KERN, from, "$('#routeMapDock').classList.add('hidden');", 'D2', js('D2')); },
  () => { const from = cut("$('#routeMapDock').classList.add('hidden');$('#routeHome')", "$('#routeHome')"); return drop(KERN, from, "$('#routeMapDock').classList.add('hidden');", 'D3', js('D3')); },
  () => { const from = cut("$('#routeMapDock').classList.remove('hidden');$('.layout').classList.remove('routeHomeLayout');$('.layout').classList.add('routeLessonLayout');\n $('#routeExtra')", "$('#routeExtra')"); return drop(KERN, from, "$('#routeMapDock').classList.remove('hidden');", 'D4', js('D4')); },
  () => { const from = cut("$('#routeMapDock').classList.remove('hidden');$('.layout').classList.remove('routeHomeLayout');$('.layout').classList.add('routeLessonLayout');\n $('#inputWrap')", "$('#inputWrap')"); return drop(KERN, from, "$('#routeMapDock').classList.remove('hidden');", 'D5', js('D5')); }
];
// BL-073b: de lesbalk (#routeLessonBar), #type en de lege updateRouteDock weg; teller, goudkop en schermlezerstatus uit state.lessonStatus.
const NA_KAART = 'src/v2/markup/03-body-na-kaart.html', NINO_ART = 'scripts/nino-art-ui.js', NINO_V2 = 'scripts/nino-v2.js', NINO_V2_CSS = 'scripts/nino-v2.css';
const FOCUS_JS = 'scripts/focus-mode.js', MOMENTS_JS = 'scripts/nino-moments.js', CSS_STAB = 'src/v2/styles/02-stabilisatie.css', CSS_BELONING = 'src/v2/styles/03-lesbeloning.css';
const CSS_DISCOVERY = 'scripts/discovery-map.css', CSS_FOCUS = 'scripts/focus-mode.css', CSS_SCHOOLBLAD = 'scripts/schoolblad.css';
const note = (tag, open = '/* ', close = ' */') => `${open}BL-073b ${tag}${close}`;
// Eén stuk uit een gesneden `from` weg (precies 1x erin), met een uniek commentaar ervoor in de plaats.
const dropIn = (file, start, end, piece, tag, comment = note(tag)) => drop(file, cut(start, end, file), piece, 'BL-073b ' + tag, comment);
// Het hele gesneden stuk weg.
const wipe = (file, start, end, tag, comment = note(tag)) => ({file, from: cut(start, end, file), to: comment});
// De tellerregel van renderRouteTask (zonder `$('#routeLessonCount').textContent=` en zonder slot-puntkomma): dezelfde uitdrukking, nu naar state.lessonStatus.
const COUNT_HEAD = "$('#routeLessonCount').textContent=";
const COUNT_EXPR = cut(COUNT_HEAD + "s.kind==='discover'", ';').slice(COUNT_HEAD.length, -1);
// L4: markFinish(m) leest het lesresultaat (state.route.active, m.r, roundPaused), nooit de tekst van het scherm. Alinea's worden op plaats gevonden.
const MARK_FINISH = `function markFinish(m){
  const f=$('#finishScreen');if(!f)return;
  const s=m.s,r=m.r,passed=!!s.result?.passed,paused=m.paused,next=ROUTE_CHAPTERS[m.index+1];
  const stamp=f.querySelector('.earnedMoment'),lead=(stamp||f.querySelector('#finishTitle'))?.nextElementSibling,details=f.querySelector(':scope>.finishDetails');
  const end=s.index,start=Math.floor(Math.max(0,end-1)/6)*6,missing=Math.max(0,end-(s.answers||[]).length),known=start>=missing,round=known?(s.answers||[]).slice(start-missing,end-missing):[];
  const quietLead=!paused&&s.kind!=='discover'&&s.kind!=='gold'&&!(s.result?.newlyCompleted&&next)&&!(s.kind==='review'&&passed&&s.wrong===0);
  const paragraphs=[...f.querySelectorAll(':scope>p')],last=paragraphs.at(-1);
  for(const p of paragraphs){const quiet=p===lead?quietLead:p===details?(!known||!round.some(a=>!a.ok)):p===last&&p!==lead&&p!==details;if(quiet)p.dataset.v3Aside='';else delete p.dataset.v3Aside;}
  const buttons=[...f.querySelectorAll(':scope>button')];
  for(const b of buttons)b.classList.toggle('v3Second',!!stamp||!b.classList.contains('primary'));
  // After a finished chapter both V2 buttons call renderRouteHome: show one.
  const [go,home]=buttons;if(go&&home){if(!paused&&passed&&(s.kind==='smart'||r.stage>=3))home.dataset.v3Aside='';else delete home.dataset.v3Aside;}
 }`;
// BL-075a: Reis en Oefenen starten en hervatten een les via window.TopoReis (nino-v2.js), niet via klikken op verborgen V2-knoppen; de verborgen
// routekaarten, #routeReview, #smartStart, .smartNote en #chapterScene verdwijnen. 25 patches (K 7, H 2, U 1, N 4, R 5, S 6), achter de bestaande.
// `from` is altijd gesneden (cut); `to` is nooit leeg en bevat een uniek commentaar `BL-075a <naam>`. Alles verdwijnt in stap 5 met de V2-assemblage.
const REIS_JS = 'scripts/v3/reis.js', SHELL_JS = 'scripts/v3/shell.js';
const n75 = (tag, open = '/* ', close = ' */') => `${open}BL-075a ${tag}${close}`;
const wipe75 = (file, start, end, tag, open, close) => ({file, from: cut(start, end, file), to: n75(tag, open, close)});
// Een stuk vervangen door code met (achteraan) het commentaar van de patch.
const swap75 = (file, start, end, to, tag) => ({file, from: cut(start, end, file), to: to + n75(tag)});
// De ene ingang van Reis en Oefenen: kennismakingsaanbod, geparkeerde les terugzetten, actie, nazorg (de twee oude luisteraars op #journeyScreen).
const TOPO_REIS = `/* BL-075a N1 */
 // One entrance for the V3 screens Reis and Oefenen: no pressing of hidden V2 buttons. Order: offer the skipped introduction once,
 // resume a suspended route lesson as is (verder only), do the action, then the aftercare of the old second listener.
 const settle=()=>{
  const opened=!isHome();if(views.reis&&(opened||state.route.active!==views.reis.active))views.reis=null;
  if(state.mode==='route')return;
  const v=views.oefenen;
  if(v&&!opened&&state.current===v.current&&state.route===v.route)return;
  views.oefenen=null;mode('route');if(opened)renderRouteTask();update();
 };
 const comeBack=()=>{const v=views.reis;if(valid(v)&&state.route.active===v.active&&(v.layout.includes('finishLayout')||(v.active&&!v.active.done))){views.reis=null;restore(v);return true;}return false;};
 const begin=(act,resume)=>{
  const run=()=>{act();settle();};
  if(intro()==='skipped'&&!routeProgress()){setIntro('offered');return offerIntro(run);}
  if(resume&&comeBack())return;
  run();
 };
 const startLesson=(chapterId,kind)=>begin(()=>startRouteLesson(chapterId,kind),false);
 root.TopoReis={
  les:startLesson,
  slim:()=>startLesson('smart','smart'),
  verder:()=>begin(()=>{
   const active=state.route.active,nextChapter=ROUTE_CHAPTERS.find(c=>TopoRoute.record(state.route,c.id).stage<3);
   if(active&&!active.done)renderRouteTask();else if(nextChapter)startRouteLesson(nextChapter.id,TopoRoute.STAGES[TopoRoute.record(state.route,nextChapter.id).stage]);else startRouteLesson('smart','smart');
  },true),
  naarReis:()=>reis.onclick(),
  naarOefenen:()=>practice.onclick()
 };
 // The old second listener also ran for every other button in the journey screen that does not stop the click (Reis tiles, chapter picture zoom): same aftercare.
 // #routeContinue is excluded: its onclick already calls TopoReis.verder(), which does the aftercare itself.
 journey.addEventListener('click',e=>{if(!e.target.closest('button:not(:disabled)')||e.target.closest('#routeContinue'))return;settle();});`;
const REIS_PILL = `const pill=(label,run,glyph)=>{const b=btn('',e=>{e.stopPropagation();run();},'v3Btn primary');if(glyph)b.append(icon(glyph));b.append(make('span',null,label));return b;};
  if(isActive){actions.append(pill('Ga verder · '+KIND[m.active.kind],()=>TopoReis.verder()));}
  else if(!c.done){
   const s=TopoRoute.STAGES[c.r.stage];
   const viaContinue=!m.active&&c===m.next;
   actions.append(pill(STAGE[s],()=>viaContinue?TopoReis.verder():TopoReis.les(c.id,s)));
  }else{
   const due=m.due.some(d=>d.id===c.id);
   if(!c.gold)actions.append(pill('Verdien goud',()=>TopoReis.les(c.id,'gold'),'v3medal'));
   else actions.append(due?pill('Opfrissen',()=>TopoReis.les(c.id,'review'),'v3again'):pill('Goud nog eens',()=>TopoReis.les(c.id,'gold'),'v3medal'));
  }`;
const REIS_PATCHES = [
  // K1-K7: V2-kern. De verborgen kaarten en knoppen worden niet meer bijgewerkt of gemaakt; #routeContinue roept TopoReis.verder() aan.
  wipe75(KERN, "$('#routeReview').classList.toggle(", "startRouteLesson(due[0].id,'review');", 'K1'),
  swap75(KERN, "$('#routeContinue').onclick=()=>{", "else startRouteLesson('smart','smart')};", "$('#routeContinue').onclick=()=>TopoReis.verder();", 'K2'),
  wipe75(KERN, "$('#smartStart').classList.toggle(", "(!active||active.done));", 'K3'),
  wipe75(KERN, "TopoArt.update(ninoSlots.chapter,", "focusChapter.id)});", 'K4'),
  wipe75(KERN, "const cards=$('#routeCards');cards.replaceChildren();", "' · herhalen en goud',finished);", 'K5'),
  swap75(KERN, "$('#routeCards').after(daily);", "$('#routeCards').after(daily);", "$('#routeContinue').parentNode.after(daily);", 'K6'),
  wipe75(KERN, "const smartButton=routeButton(", "smartButton.after(smartNote);", 'K7'),
  // H1-H2: de markup van #routeReview en #routeCards.
  wipe75(KAART_BODY, '<button id="routeReview"', '</button>', 'H1', '<!-- ', ' -->'),
  wipe75(KAART_BODY, '<div id="routeCards">', '</div>', 'H2', '<!-- ', ' -->'),
  // U1: de kaartillustratie (#chapterScene).
  wipe75(NINO_ART, "slots.chapter=TopoArt.create(document,{},'scene');", "$('#routeCards').before(slots.chapter);", 'U1'),
  // N1-N4: nino-v2.js: één ingang in plaats van de twee luisteraars; het aanbod krijgt een functie; kaarten ordenen en waarnemer weg.
  {file: NINO_V2, from: cut("journey.addEventListener('click',e=>{\n  const b=e.target.closest('button:not(:disabled)');if(!b||bypass)return;", "if(opened)renderRouteTask();update();\n });", NINO_V2), to: TOPO_REIS},
  swap75(NINO_V2, "const go=()=>{bypass=true;", "finally{bypass=false;}};", 'const go=()=>target();', 'N2'),
  wipe75(NINO_V2, "const cards=document.querySelector('#routeCards');", "card.prepend(image('chapter'+i,'chapterPicture'));});", 'N3'),
  wipe75(NINO_V2, "new MutationObserver(update).observe(document.querySelector('#routeCards'),{childList:true});", "{childList:true});", 'N4'),
  // R1-R5: reis.js: geen v2Card meer; elke knop start de les via TopoReis.
  wipe75(REIS_JS, "const v2Card=id=>$('#routeCards", '"]\');', 'R1'),
  swap75(REIS_JS, "press(()=>v2Card(c.id)?.querySelectorAll('.routeStep')[n]),'v3StepRow'", "press(()=>v2Card(c.id)?.querySelectorAll('.routeStep')[n]),'v3StepRow'", "e=>{e.stopPropagation();TopoReis.les(c.id,s);},'v3StepRow'", 'R2'),
  swap75(REIS_JS, "const pill=(label,find,glyph)=>", "'v3medal'));\n  }", REIS_PILL, 'R3'),
  swap75(REIS_JS, "press(()=>v2Card(c.id)?.querySelectorAll('.routeStep')[n]));b.append(", "[n]));b.append(", "e=>{e.stopPropagation();TopoReis.les(c.id,s);}/* BL-075a R4 */);b.append(", 'R4'),
  swap75(REIS_JS, "press,v2Card,v2Nav,", "press,v2Card,v2Nav,", 'press,/* BL-075a R5 */v2Nav,', 'R5'),
  // S1-S6: shell.js: de navigatie en Start rechtstreeks op TopoReis.
  swap75(SHELL_JS, "V.v2Nav('Reis')?.click();", "V.v2Nav('Reis')?.click();", 'TopoReis.naarReis();', 'S1'),
  swap75(SHELL_JS, "if(suspended==='oefenen'&&FREE.includes(state.mode)){suspended=null;return V.v2Nav('Oefenen')?.click();}", "return V.v2Nav('Oefenen')?.click();}", "if(suspended==='oefenen'&&FREE.includes(state.mode)){suspended=null;return TopoReis.naarOefenen();}", 'S2'),
  swap75(SHELL_JS, "if(suspended==='smart'&&state.route?.active?.kind==='smart'&&!state.route.active.done){suspended=null;return $('#routeContinue')?.click();}", "return $('#routeContinue')?.click();}", "if(suspended==='smart'&&state.route?.active?.kind==='smart'&&!state.route.active.done){suspended=null;return TopoReis.verder();}", 'S3'),
  swap75(SHELL_JS, "if(suspended==='toets'&&state.mode==='exam'&&!state.examEnded){suspended=null;return V.v2Nav('Oefenen')?.click();}", "return V.v2Nav('Oefenen')?.click();}", "if(suspended==='toets'&&state.mode==='exam'&&!state.examEnded){suspended=null;return TopoReis.naarOefenen();}", 'S4'),
  swap75(SHELL_JS, "if(pick.form==='smart'){show('reis');return $('#smartStart')?.click();}", "legacyTab(pick.form)?.click();", "if(pick.form==='smart'){show('reis');return TopoReis.slim();}\n  ui.view='reis';\n  TopoReis.naarOefenen();\n  mode(pick.form);", 'S5'),
  wipe75(SHELL_JS, "const legacyTab=m=>", "+'\"]');", 'S6')
];
export const SCREEN_PATCHES = [
  // L1-L3: de lesstappen starten de les rechtstreeks op de motor (startRouteLesson, dezelfde functie als de routekaart), niet via een klik op de verborgen routekaart.
  (() => { const from = cut("press(()=>v2Card(m.c.id)?.querySelectorAll('.routeStep')[n])", "[n])", LES_JS); return {file: LES_JS, from, to: 'e=>{e.stopPropagation();startRouteLesson(m.c.id,stage)}'}; })(),
  (() => { const from = cut("press(()=>v2Card(m.c.id)?.querySelector('.goldButton'))", ".goldButton'))", LES_JS); return {file: LES_JS, from, to: "e=>{e.stopPropagation();startRouteLesson(m.c.id,'gold')}"}; })(),
  (() => { const from = cut('const {make,btn,press,icon,v2Card,v2Nav,STAGE}', 'STAGE}', LES_JS); return drop(LES_JS, from, 'v2Card,', 'L3', ''); })(),
  // D1: het dock zelf uit de markup (en met hem het tweede antwoordveld).
  (() => { const from = cut('<div id="routeMapDock"', 'Volgende →</button></div>', KAART_BODY); return {file: KAART_BODY, from, to: '<!-- BL-073a D1 -->'}; })(),
  ...SCREEN_DROPS.map(make => make()),
  // D6: updateRouteDock doet niets meer (de drie aanroepen blijven tot de assemblage verdwijnt).
  (() => { const from = cut('function updateRouteDock(){', "$('#routeDockNext').textContent=$('#next').textContent;\n}"); return {file: KERN, from, to: js('D6')}; })(),
  // D7: de drie handlers op het dock.
  (() => { const from = cut("$('#routeDockNext').onclick=routeNext;", "$('#routeDockCheck').onclick()}};"); return {file: KERN, from, to: js('D7')}; })(),
  // D8: het aria-live-attribuut op het dock; D9: de Schoolblad-knop in het dock.
  (() => { const from = cut("$('#routeDockFeedback').setAttribute(", "'polite');", RIVIEREN); return {file: RIVIEREN, from, to: js('D8')}; })(),
  (() => { const from = cut("opener(document.getElementById('routeMapDock'))", "'schoolbladDockButton');", SCHOOLBLAD_JS); return {file: SCHOOLBLAD_JS, from, to: js('D9')}; })(),
  // BL-073b K1-K15: V2-kern. K1-K3 en K9: de balk niet meer tonen of verbergen; K4 en K10: de tellertekst gaat naar state.lessonStatus.
  dropIn(KERN, "$('#routeHome').classList.toggle('hidden',m!=='route');$('#routeLessonBar')", "$('#routeLessonBar').classList.add('hidden');", "$('#routeLessonBar').classList.add('hidden');", 'K1'),
  dropIn(KERN, "$('#quiz').classList.add('hidden');$('#routeLessonBar')", "$('#routeLessonBar').classList.add('hidden');", "$('#routeLessonBar').classList.add('hidden');", 'K2'),
  dropIn(KERN, "state.answered=s.answered;\n $('#routeHome').classList.add('hidden');$('#journeyScreen').classList.add('hidden');$('#quiz').classList.remove('hidden');$('#routeLessonBar')", "$('#routeLessonBar').classList.remove('hidden');", "$('#routeLessonBar').classList.remove('hidden');", 'K3'),
  (() => {
    const from = cut("$('#routeLessonTitle').textContent=ROUTE_TITLES[s.chapterId]+' · '+ROUTE_STAGE_NAMES[s.kind];\n const intro=", "$('#type').textContent=ROUTE_STAGE_NAMES[s.kind];");
    return {file: KERN, from, to: `const remaining=s.queue.length-s.index;state.lessonStatus=(${COUNT_EXPR})+' · ronde '+(Math.floor(s.index/6)+1);${note('K4')}`};
  })(),
  wipe(KERN, "updateLessonArt(TopoArt.roleFor({phase:'task'", "updateRouteDock();", 'K5'),
  wipe(KERN, "updateLessonArt(TopoArt.roleFor({phase:'answer'", "$('#routeLessonIntro').classList.add('hidden');", 'K6'),
  dropIn(KERN, "'Volgende →';sync();updateRouteDock();", "updateRouteDock();", 'updateRouteDock();', 'K7'),
  dropIn(KERN, "$('#routeLessonTitle').textContent=ROUTE_TITLES[s.chapterId]+' · '+ROUTE_STAGE_NAMES[s.kind];\n state.current=null;", "state.current=null;", "$('#routeLessonTitle').textContent=ROUTE_TITLES[s.chapterId]+' · '+ROUTE_STAGE_NAMES[s.kind];\n ", 'K8'),
  dropIn(KERN, "clearActive();hideLens();\n $('#routeHome').classList.add('hidden');$('#journeyScreen').classList.add('hidden');$('#quiz').classList.remove('hidden');$('#routeLessonBar')", "$('#routeLessonBar').classList.remove('hidden');", "$('#routeLessonBar').classList.remove('hidden');", 'K9'),
  {file: KERN, from: cut("$('#routeLessonProgress').style.width='100%';", "$('#routeLessonCount').textContent='Les afgerond';"), to: `state.lessonStatus='Les afgerond';${note('K10')}`},
  dropIn(KERN, "sync();updateRouteDock();renderJourneyFinish(false);", "renderJourneyFinish(false);", 'updateRouteDock();', 'K11'),
  wipe(KERN, "$('#routeBack').onclick=renderRouteHome;", "$('#routeBack').onclick=renderRouteHome;", 'K12'),
  wipe(KERN, "const lessonReward=document.createElement('div');", "$('#routeLessonBar').append(lessonReward);", 'K13'),
  wipe(KERN, "$('#type').textContent='Toets afgerond';", "$('#type').textContent='Toets afgerond';", 'K14'),
  wipe(KERN, "$('#type').textContent=state.mode==='exam'", "'Naam herkennen';", 'K15'),
  // BL-073b H1-H2: de lesbalk en #type uit de markup. (H3, de kaarttitel `.mapTools>strong`, vervalt: hij bepaalt kort de kaarthoogte, pixelgelijkheid gaat voor; opruimen in stap 5.)
  wipe(NA_KAART, '<div id="routeLessonBar"', '<i id="routeLessonProgress"></i></div></div>', 'H1', note('H1', '<!-- ', ' -->')),
  wipe(NA_KAART, '<div class="eyebrow" id="type">', '</div>', 'H2', note('H2', '<!-- ', ' -->')),
  // BL-073b U1-U3: de illustratieplek van de lesbalk.
  wipe(NINO_ART, "slots.lesson=TopoArt.create(document,{},'lesson');", "$('.ninoLesson').prepend(slots.lesson);", 'U1'),
  wipe(NINO_ART, 'function updateLessonArt(role){', "!ninoSlots.lesson.hidden);\n}", 'U2'),
  wipe(NINO_ART, "$('.ninoLesson').classList.remove('illustrated');", "$('.ninoLesson').classList.remove('illustrated');", 'U3'),
  // BL-073b N1-N3: de goudteller is een eigen element; de goudtekst gaat ook naar state.lessonStatus.
  {file: NINO_V2, from: cut("count=document.getElementById('routeLessonCount'),home=count?.parentNode,after=count?.nextSibling;", 'after=count?.nextSibling;', NINO_V2), to: `count=document.createElement('span');count.id='ninoGoldCount';count.className='micro';count.setAttribute('aria-live','polite');${note('N1')}`},
  {file: NINO_V2, from: cut("count.textContent='Vraag '+Math.min(s.index+1,s.originalTotal)", 'home.insertBefore(count,after);', NINO_V2), to: `count.textContent=state.lessonStatus='Vraag '+Math.min(s.index+1,s.originalTotal)+' van '+s.originalTotal+' · Alles goed = goud';}${note('N2')}`},
  {file: NINO_V2_CSS, from: cut('.ninoGoldHead #routeLessonCount{', '#routeLessonCount{', NINO_V2_CSS), to: '.ninoGoldHead #ninoGoldCount{'},
  // BL-073b F1: de schermlezerstatus van Focus Mode komt uit state.lessonStatus; P1: de pizzameter staat na #freeCoach.
  {file: FOCUS_JS, from: cut("$id('routeLessonCount').textContent", ".textContent", FOCUS_JS), to: "(state.lessonStatus||'')"},
  {file: MOMENTS_JS, from: cut("bar=document.querySelector('#routeLessonBar')", "'#routeLessonBar')", MOMENTS_JS), to: "bar=document.querySelector('#freeCoach')"},
  // BL-073b L4-L5: het afrondscherm uit het lesresultaat (state), niet uit de tekst op het scherm.
  {file: LES_JS, from: cut('function markFinish(){', "else delete home.dataset.v3Aside;}\n }", LES_JS), to: MARK_FINISH},
  {file: LES_JS, from: cut("if(m.type!=='exam'&&m.type!=='free')markFinish();", 'markFinish();', LES_JS), to: "if(m.type!=='exam'&&m.type!=='free')markFinish(m);"},
  // BL-073b C1-C9: dode dock-CSS (de regels met :not(#routeLessonBar) blijven staan).
  wipe(CSS_STAB, '.routeMapDock{display:none;background:#fffdf6', '.routeMapDock input:disabled{opacity:.8}', 'C1'),
  dropIn(CSS_STAB, '@media(max-width:950px){.routeLessonLayout .routeMapDock{display:block}.routeLessonLayout .panel', '.routeLessonLayout .panel', '.routeLessonLayout .routeMapDock{display:block}', 'C2'),
  dropIn(CSS_STAB, '@media print{.routeMapDock,.romeLens', '.romeLens', '.routeMapDock,', 'C3'),
  wipe(CSS_BELONING, '.routeDockInput input{font-size:16px}', '.routeDockFeedback.bad{color:#a04724}', 'C4'),
  wipe(CSS_DISCOVERY, '.routeMapDock>.atlasOptions{margin-top:7px', 'bottom:49px}', 'C5'),
  dropIn(CSS_DISCOVERY, '{display:block!important}.routeLessonLayout .routeMapDock{display:none}.routeLessonLayout .mapTools{display:flex}', '.routeLessonLayout .mapTools{display:flex}', '.routeLessonLayout .routeMapDock{display:none}', 'C6'),
  wipe(CSS_DISCOVERY, '.routeMapDock>.atlasOptions{display:inline-block}', '.routeMapDock>.atlasOptions{display:inline-block}', 'C7'),
  dropIn(CSS_FOCUS, 'body[data-focus-mode="true"] #routeMapDock,', 'body[data-focus-mode="true"] #routeMapDock,', 'body[data-focus-mode="true"] #routeMapDock,', 'C8'),
  wipe(CSS_SCHOOLBLAD, '.schoolbladDockButton{margin-top:10px}', '.schoolbladDockButton{margin-top:10px}', 'C9'),
  ...REIS_PATCHES
];
// Herkenning (gesneden uit de bron) van een tekst die een V3-bestand bevat; patches op zo'n bestand gelden alleen als de tekst het bevat.
const FILE_MARKS = {
  [TOETS_JS]: cut('const KEY=', ';', TOETS_JS),
  [LES_JS]: cut('function setupV3Les()', '{', LES_JS),
  [REIS_JS]: cut('function setupV3Reis()', '{', REIS_JS),
  [SHELL_JS]: cut('function setupV3Shell()', '{', SHELL_JS)
};

// Alle patchlijsten in toepassingsvolgorde (latere patches komen hier bij).
export const ALL_PATCHES = [...CATALOG_PATCHES, ...STORAGE_PATCHES, ...SCREEN_PATCHES];

// BL-064: de bevroren referentie-engines (inline script 1 en 2 van de V2-bron en dus van de V3-release-HTML).
export const REFERENCE_ENGINE_FILES = ['scripts/learning-engine.js', 'scripts/route-engine.js'];

const count = (text, part) => text.split(part).length - 1;
const must = (ok, message) => { if (!ok) throw new Error(message); };

// Zuiver: HTML-tekst in, HTML-tekst uit. Vervangt de twee referentie-engines door de kandidaatkern en past ALL_PATCHES toe.
// (Verplaatst uit tests/characterization/support.mjs, `withEngines`; dezelfde vervangingen en tellingen.)
// `readText` (optioneel) laat tests het manifest en de modules injecteren; standaard leest hij van schijf.
export function applyCandidate(source, {manifest = MANIFEST, readText = read} = {}) {
  const references = REFERENCE_ENGINE_FILES.map(readText);
  const candidate = candidateFiles(manifest, readText).map(readText).join('\n');
  let out = source;
  references.forEach((reference, n) => {
    must(count(out, reference) === 1, `reference engine ${n + 1} must occur exactly once before replacement`);
    out = out.replace(reference, () => n === 0 ? candidate : '/* BL-061a: engine 2 is part of the candidate in script 1 */\n');
  });
  for (const [n, reference] of references.entries()) must(count(out, reference) === 0, `reference engine ${n + 1} must be gone in candidate mode`);
  must(count(out, candidate) === 1, 'candidate engines must occur exactly once');
  must(count(out, 'root.TopoLearning =') === 1, 'candidate defines TopoLearning once');
  must(count(out, 'root.TopoRoute =') === 1, 'candidate defines TopoRoute once');
  // BL-061b/BL-063a: alle patches; `from` is uit de bron gesneden. Patches op een V3-bestand (S8, L1-L3) alleen op tekst die dat bestand bevat.
  ALL_PATCHES.forEach((patch, n) => { if (!FILE_MARKS[patch.file] || out.includes(FILE_MARKS[patch.file])) out = applyPatch(out, patch, n + 1); });
  return out;
}

function applyPatch(text, {from, to}, n) {
  const label = n <= CATALOG_PATCHES.length ? 'catalog patch' : n <= CATALOG_PATCHES.length + STORAGE_PATCHES.length ? 'storage patch' : 'screen patch';
  must(count(text, from) === 1, `${label} ${n}: from must occur exactly once before`);
  const out = text.replace(from, () => to);
  must(count(out, from) === 0, `${label} ${n}: from must be gone after`);
  must(count(out, to) === 1, `${label} ${n}: to must occur exactly once after`);
  return out;
}

// BL-063a: voor de apart ge-evalueerde V3-bestanden in kandidaatmodus (de harnas-eval van V3_FILES).
// Past alleen de patches toe die bij dit bestand horen; elk ander bestand blijft ongewijzigd.
export function applyCandidateFile(path, text) {
  let out = text;
  // BL-075a: een tekst zonder de herkenning van reis.js of shell.js (zoals de dummytekst in tests/core/storage-parity.test.mjs) blijft ongewijzigd.
  ALL_PATCHES.forEach((patch, n) => { if (patch.file === path && (![REIS_JS, SHELL_JS].includes(path) || out.includes(FILE_MARKS[path]))) out = applyPatch(out, patch, n + 1); });
  return out;
}
