'use strict';
// Capture a real press and two stages of that gesture, not a cursor mock.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const {Driver,file}=require('../tools/regression/driver');
const root=path.resolve(process.env.GAME_DIR||'.'),out=path.resolve(process.argv[2]||'reports/ui/after-art');
const formats=(process.argv[3]||'1280x720,1920x1080,1280x720-90,1280x720-125,1920x1080-90,1920x1080-125').split(',');
const cases={scissors:1,gauze_wipe:1,tweezers:1,needle_holder:1,syringe:2,applicator:2,dressing_pad:2,medical_tape:2,pressure_pad:3,scalpel:4,splint:6,bandage:6,electrocautery:6,tourniquet:7};
async function trial(browser,spec){
 const [w,h,z=100]=spec.split(/[x-]/).map(Number),ratio=z/100,folder=path.join(out,spec,'gestures'),errors=[],measure=[];
 fs.mkdirSync(folder,{recursive:true});
 const page=await browser.newPage({viewport:{width:Math.round(w/ratio),height:Math.round(h/ratio)},deviceScaleFactor:ratio}),d=new Driver(page);
 page.errors=errors;page.on('pageerror',e=>errors.push(e.message));
 const press=act=>page.evaluate(act=>document.querySelector('[data-act="'+act+'"]').click(),act);
 let current;
 try{
  await page.clock.install({time:100000});await page.clock.pauseAt(101000);
  await page.goto(file(root)+'?test=1');await page.waitForFunction(()=>window.PP_TEST,null,{timeout:5000});
  await page.evaluate(()=>document.addEventListener('mousemove',e=>window.px=[e.clientX,e.clientY]));
  for(const [tool,id] of Object.entries(cases)){
   current=tool;
   await page.evaluate(({tool,id})=>{
    const tap=k=>document.querySelector('[data-act="'+k+'"]').click();
    PP_TEST.startPatient(id,{seed:1});PP_TEST.skipTo('operation');tap('author');
    for(let i=0;i<36;i++){
      const s=PP_TEST.getStep();if(!s)throw Error('missing '+tool);
      if(s.interlude)tap('close');
      if(s.tool===tool&&!s.event)break;
      tap('step');
    }
    tap('author');tap('tool:'+tool);
   },{tool,id});
   await d.wait(80);
   let s=await d.step();assert.equal(s.tool,tool);
   if(tool==='syringe')await press('vial:'+s.drug);
   for(const [mode,delta,step] of [['size',1-s.size,s.sizeStep],['angle',-s.angle,s.angleStep]]){
    if(!step||!delta)continue;
    await press('adjust:'+mode);
    for(let i=0;i<Math.round(Math.abs(delta)/step);i++)await press('tune:'+Math.sign(delta));
   }
   await d.wait(60);s=await d.step();
   const capture=async i=>{
    await d.wait(20);
    const metric=await page.evaluate(()=>{
     const node=document.querySelector('#marks .tip'),board=document.querySelector('#board');
     if(!node||document.querySelector('#marks').getAttribute('visibility')!=='visible')throw Error('invisible tip '+JSON.stringify(PP_TEST.getState()));
     const {x,y}=new DOMPoint(node.cx.baseVal.value,node.cy.baseVal.value).matrixTransform(node.getScreenCTM());
     const [a,b]=window.px,step=PP_TEST.getStep(),anims=document.getAnimations().filter(v=>v.playState==='running');
     const inside=anims.filter(v=>v.effect.target?.closest('.workArea')).length;
     return {x,y,a,b,error:Math.hypot(x-a,y-b),held:step.down,inside,outside:anims.length-inside,mode:node.closest('svg').dataset.mode,cursor:getComputedStyle(board).cursor};
    });
    measure.push({tool,i,...metric});
    assert(metric.error<.05,JSON.stringify(metric));assert.equal(metric.held,i>0,tool+' '+i);assert.equal(metric.mode,i?'holding':'active');
    assert.equal(metric.cursor,'none');
    const b=await page.locator('#board').boundingBox();
    await page.screenshot({path:path.join(folder,tool+'-'+i+'.png'),clip:b});
   };
   const [x,y]=s.points[0];
   await d.move([x,y]);await capture(0);await d.down();
   for(let i=1;i<=2;i++){
    if(s.polyline.length){
     const n=tool==='scalpel'?4:tool==='scissors'?9:8;
     await d.wait(72);await d.move(s.polyline[n*i]);
    }else if(tool==='gauze_wipe'||tool==='tweezers'){
     await d.wait(95);await d.move([x+i*16,y]);
    }else if(tool==='applicator'){
     await d.wait(86);await d.move(s.points[i]);
    }else if(tool==='medical_tape'){
     await d.wait(94);let q=s.strips[0][1];await d.move([x,y+(q[1]-y)*i*.38]);
    }else if(s.zones.some(v=>v.kind==='pickup')){
     const [a,b]=s.points[1],t=tool==='tourniquet'?1:i*.45;
     await d.move([x+(a-x)*t,y+(b-y)*t]);await d.wait(234);
    }else await d.wait((s.min||s.seconds)*300);
    await capture(i);
   }
   await d.move([1,1]);await d.up();await d.wait(40);
   assert(await page.evaluate(()=>getComputedStyle(document.querySelector('#board')).cursor!=='none'));
  }
  assert.deepEqual(errors,[]);console.log(spec,measure.length,'frames',Math.max(...measure.map(v=>v.error)),'px');
 }catch(e){console.error(spec,current,e,errors);process.exitCode=1;await page.screenshot({path:path.join(folder,'problem.png')})}
 finally{fs.writeFileSync(path.join(folder,'metrics.json'),JSON.stringify(measure,null,1));await page.close()}
}
(async()=>{const browser=await chromium.launch();try{
 await Promise.all([0,1].map(async()=>{while(formats.length)await trial(browser,formats.shift())}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
