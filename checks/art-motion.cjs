'use strict';
// A real browser clock, with no simulation of frame intervals or game timers.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{file}=require('../tools/regression/driver');
const folder=path.resolve('reports/ui/after-art'),url=file(process.cwd())+'?test=1';
const result={},errors=[];
fs.mkdirSync(folder,{recursive:true});
async function open(browser,faults=false){
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 if(faults){
  await page.route(/\.(ttf|woff2?)$/,r=>r.abort());
  await page.addInitScript(()=>{
   let sheets;
   Object.defineProperty(window,'clinicSheets',{configurable:true,get(){return sheets},set(value){
    delete value.person1;delete value['tools/scissors'];delete value.sleeve;sheets=value;
   }});
  });
 }
 await page.goto(url);await page.waitForFunction(()=>window.PP_TEST,null,{timeout:6000});return page;
}
const tap=(p,k)=>p.evaluate(k=>document.querySelector('[data-act="'+k+'"]').click(),k);
const operate=(p,id)=>p.evaluate(id=>{PP_TEST.startPatient(id,{seed:1,pressure:'soft'});PP_TEST.skipTo('operation')},id);
const save=(p,key)=>p.screenshot({path:path.join(folder,key+'.png')});
const wait=(p,n)=>p.waitForTimeout(n);
async function run(browser){
 const p=await open(browser);
 result.browser=browser.version();
 result.interviews=await p.evaluate(()=>{
  const act=k=>document.querySelector('[data-act="'+k+'"]').click();
  const face=()=>document.querySelector('.interviewFace').getAttribute('class').match(/mood-(\w+)/)[1];
  return Array.from({length:14},(_,n)=>{
   PP_TEST.startPatient(n+1,{seed:1});
   const running=document.getAnimations().filter(a=>a.playState==='running');
   const parts=new Set(running.map(a=>a.effect.target));
   const moods=[face()];
   if(n<3){
    for(const k of ['question:0','question:1','evidence']){act(k);moods.push(face())}
    const clues=GAME_DATA.patients[n].evidence;
    act('present:'+clues.findIndex(x=>!x.contradiction));moods.push(face());
    act('present:'+clues.findIndex(x=>x.contradiction));moods.push(face());
   }
   return {id:n+1,parts:parts.size,moods};
  });
 });
 console.log('interviews',result.interviews.slice(0,3),'max elements',Math.max(...result.interviews.map(r=>r.parts)));
 for(const row of result.interviews.slice(0,3))assert.deepEqual(row.moods,['talking','personal','pain','neutral','nervous','relieved']);
 await wait(p,1500);
 assert(!(await p.evaluate(()=>document.getAnimations().some(a=>a.animationName==='word'&&a.playState==='running'))));
 await operate(p,3);await tap(p,'tool:pressure_pad');await wait(p,450);
 const get=()=>p.evaluate(()=>PP_TEST.getStep());
 const [x,y]=(await get()).points[0];
 await p.mouse.move(x,y);await p.mouse.down();
 result.frames=await p.evaluate(()=>new Promise(resolve=>{
  const work=document.querySelector('.workArea'),stamps=[],nodes=[],running=a=>a.playState==='running';
  const observer=new MutationObserver(records=>records.forEach(r=>nodes.push(...Array.from(r.addedNodes).filter(node=>node.nodeType===1).map(node=>node.nodeName))));
  observer.observe(work,{childList:true,subtree:true});
  const all=document.getAnimations().filter(running);
  const elements=new Set(all.map(a=>a.effect.target));
  for(const node of document.querySelectorAll('.vital .trace,#board :is(.beat,.stream,.seep,.sheen,.swelling,.nodePulse,.rim,.warmEdge),#marks #arc,#marks .squeeze,#meter [style*="width"]'))elements.add(node);
  const describe=node=>node.id||node.dataset.part||node.getAttribute('class')||node.nodeName;
  const inside=[...elements].filter(v=>work.contains(v)).map(describe);
  const outside=[...elements].filter(v=>!work.contains(v)).map(describe);
  const filters=Array.from(work.querySelectorAll('*')).filter(e=>getComputedStyle(e).filter!=='none').map(describe);
  const sample=stamp=>{
   stamps.push(stamp);
   if(stamps.length<81&&stamp-stamps[0]<1680)return requestAnimationFrame(sample);
   observer.disconnect();
   const intervals=stamps.slice(1).map((v,i)=>v-stamps[i]).sort((a,b)=>a-b);
   resolve({count:intervals.length,fps:1000*intervals.length/(stamp-stamps[0]),median:intervals[Math.floor(intervals.length*.5)],p95:intervals[Math.floor(intervals.length*.95)],held:PP_TEST.getStep().down,inside,outside,filters,nodes});
  };
  requestAnimationFrame(sample);
 }));
 console.log(result.frames);
 assert(result.frames.held);assert.equal(result.frames.nodes.length,0);
 assert(result.frames.inside.length<=12&&result.frames.outside.length<=6);
 await save(p,'pressure');await p.evaluate(()=>dispatchEvent(new Event('blur')));
 assert(await p.evaluate(()=>getComputedStyle(document.querySelector('#board')).cursor!=='none'));
 await p.mouse.up();await tap(p,'pause');await wait(p,420);
 const read=()=>p.evaluate(()=>({state:PP_TEST.getState(),animations:document.getAnimations().filter(a=>a.effect.target.closest('#shell')&&a.playState==='running').map(a=>a.animationName)}));
 const paused=await read(),picture=await p.screenshot();await wait(p,560);const second=await read();
 result.pause={sameImage:picture.equals(await p.screenshot()),sameTime:paused.state.time===second.state.time,animations:second.animations};
 console.log('pause',result.pause);assert(paused.state.paused);assert.deepEqual(paused,second);assert(result.pause.sameImage);assert.deepEqual(second.animations,[]);
 await save(p,'pause');
 await tap(p,'close');await wait(p,120);assert((await read()).state.time>second.state.time);
 await operate(p,3);await tap(p,'author');
 for(let i=0;i<8&&!(await get()).event;i++)await tap(p,'step');
 await tap(p,'author');await wait(p,100);
 const react=()=>p.evaluate(()=>[PP_TEST.getStep()?.event,document.querySelector('.onTable')?.getAttribute('class'),document.querySelector('.vital')?.className]);
 result.event=await react();console.log(result.event);await save(p,'incident');
 assert(result.event[1].includes('pain'));
 await tap(p,'rescue');result.relief=await react();console.log(result.relief);await save(p,'relief');
 assert(result.relief[1].includes('relieved'));
 await operate(p,1);assert.equal(await p.locator('.openedCoat').count(),0);
 await tap(p,'author');await tap(p,'step');assert.equal(await p.locator('.openedCoat').count(),1);await tap(p,'author');
 await save(p,'sleeve');
 await p.emulateMedia({reducedMotion:'reduce'});await operate(p,3);await tap(p,'tool:pressure_pad');await wait(p,350);
 await p.mouse.move(x+1,y);await p.mouse.down();await wait(p,170);
 const quiet=()=>p.evaluate(()=>({animated:document.getAnimations().filter(a=>a.playState==='running').map(a=>a.animationName||a.transitionProperty),trace:document.querySelector('.trace').style.opacity,parts:[...document.querySelectorAll('#board :is(.beat,.stream,.seep,.sheen,.swelling,.nodePulse,.rim,.warmEdge)')].map(e=>[e.style.opacity,e.getAttribute('opacity'),e.getAttribute('transform')])}));
 result.reduced=await quiet();await wait(p,220);
 console.log('quiet',result.reduced);assert.deepEqual(await quiet(),result.reduced);assert.deepEqual(result.reduced.animated,[]);assert.equal(result.reduced.trace,'1');assert((await get()).down);await p.mouse.up();
 await p.emulateMedia({reducedMotion:'no-preference'});
 result.replays=await p.evaluate(async()=>{
  const counts=[];
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  // Visit every patient once, then test identical replays with one other patient in between.
  for(let id=1;id<=14;id++){
   PP_TEST.startPatient(id,{seed:1});PP_TEST.skipTo('operation');
   if(document.querySelector('.onTable').dataset.person!==String(id))throw Error('wrong patient '+id);
  }
  for(let i=0;i<11;i++){
   for(const id of [1,3]){
    PP_TEST.startPatient(id,{seed:1});PP_TEST.skipTo('operation');await frame();
    if(document.querySelectorAll('.onTable').length!==1||document.querySelector('.onTable').dataset.person!==String(id))throw Error('wrong patient '+id);
   }
   const count=()=>[document.querySelectorAll('*').length,document.getAnimations().filter(a=>a.playState==='running').length];
   const op=count();PP_TEST.skipTo('menu');await frame();
   if(document.querySelector('.onTable,#marks'))throw Error('table survived exit');
   counts.push({op,menu:count()});
  }
  return counts;
 });
 console.log('replays',result.replays);
 for(const row of result.replays)assert.deepEqual(row,result.replays[0]);
 assert(result.interviews.every(row=>row.parts<=6));await p.close();
 const fallback=await open(browser,true);
 await fallback.evaluate(()=>PP_TEST.startPatient(1,{seed:1}));await wait(fallback,300);await save(fallback,'missing-face');
 assert((await fallback.locator('.portrait').textContent()).includes('РИСУНОК НЕ ГОТОВ'));
 await operate(fallback,1);await wait(fallback,320);await save(fallback,'missing-assets');
 result.fallback=await fallback.evaluate(()=>({fonts:[...document.fonts].filter(f=>f.status==='error').length,tip:PP_TEST.getStep().tool,visible:document.querySelector('[data-act="tool:scissors"]').getBoundingClientRect().height>0,images:[...document.images].every(i=>i.naturalWidth>0)}));
 console.log('fallback',result.fallback);
 assert(result.fallback.fonts>0&&result.fallback.images&&result.fallback.visible);await fallback.close();
 assert.deepEqual(errors,[]);
}
(async()=>{const browser=await chromium.launch();try{await run(browser)}finally{
 fs.writeFileSync(path.join(folder,'motion.json'),JSON.stringify({...result,errors},null,2));await browser.close();
}})().catch(e=>{console.error(e,errors);process.exitCode=1});
