'use strict';
// Track unique animated elements, including the SVG parts driven by the operation's clock.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {load,Driver,patients,testUrl}=require('../tools/regression/driver');
const {operate}=require('../tools/regression/play');
const out=process.env.MEASURE_DIR||'reports/ui/after-art',rows=[];
fs.mkdirSync(out,{recursive:true});
async function check(browser,id){
 const page=await load(browser,testUrl),d=new Driver(page);
 try{
  await page.evaluate(()=>{
   const stats=window.inkBudget={inside:[],outside:[],samples:0};
   const describe=e=>e.id||e.dataset.part||e.getAttribute('class')||e.nodeName;
   function sample(){
    const area=document.querySelector('.workArea');
    if(area){
     stats.samples++;
     const set=new Set(document.getAnimations().filter(a=>a.playState==='running').map(a=>a.effect.target));
     for(const el of document.querySelectorAll('.vital .trace,#board :is(.beat,.stream,.seep,.sheen,.swelling,.nodePulse,.rim,.warmEdge)'))set.add(el);
     if(document.querySelector('#marks[visibility=visible]')){
      for(const node of document.querySelectorAll('#arc,#marks,#bar,#marks [data-mode=holding] :is(.haze,.stain,.squeeze,.plunger,.liquid,.spindle,.tighten,.snipA,.snipB)'))set.add(node);
     }
     const inside=[...set].filter(e=>area.contains(e)).map(describe);
     const outside=[...set].filter(e=>!area.contains(e)).map(describe);
     if(stats.inside.length<inside.length)stats.inside=inside;
     if(stats.outside.length<outside.length)stats.outside=outside;
    }
    requestAnimationFrame(sample);
   }
   requestAnimationFrame(sample);
  });
  await d.start(id,1);await d.admit(id,'P5');
  const {state,issue}=await operate(d,{profile:'P5',seed:1,cool:true});
  assert(state.completed,issue);assert.deepEqual(page.errors,[]);
  const row=await page.evaluate(()=>window.inkBudget);rows.push({id,...row});
  console.log(id,row.samples,row.inside.length,row.outside.length);
 }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch();
 try{
  const ids=process.argv.length>2?process.argv.slice(2).map(Number):patients.map(p=>p.id);
  await Promise.all([0,1].map(async()=>{while(ids.length)await check(browser,ids.shift())}));
  assert(rows.every(r=>r.samples>0&&r.inside.length<=12&&r.outside.length<=6));
 }finally{
  fs.writeFileSync(out+'/budget.json',JSON.stringify(rows.sort((a,b)=>a.id-b.id),null,2));await browser.close();
 }
})().catch(err=>{console.error(err);process.exitCode=1});
