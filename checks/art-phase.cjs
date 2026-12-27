'use strict';
// A separate exposure series. Set just the legacy pulse ring to three fixed opacities.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{file}=require('../tools/regression/driver');
const out=path.resolve('reports/ui/after-art/phase');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [key,root] of Object.entries({before:process.argv[2]||'.fx/baseline',after:'.'})){
   const page=await browser.newPage({viewport:{width:1280,height:720}});
   await page.clock.install({time:100000});await page.clock.pauseAt(101000);
   await page.goto(file(path.resolve(root))+'?test=1');await page.waitForFunction(()=>window.PP_TEST,null,{timeout:5000});
   await page.evaluate(async()=>{
    await document.fonts.ready;PP_TEST.startPatient(8,{seed:1});PP_TEST.skipTo('operation');
    const act=k=>document.querySelector('[data-act="'+k+'"]').click();
    act('author');for(let i=0;i<10;i++)act('step');
   });
   await page.clock.fastForward(64);
   const step=await page.evaluate(()=>PP_TEST.getStep());
   assert.equal(step.tool,'pressure_pad');assert.equal(await page.locator('#board .beat').count(),2);
   const b=await page.locator('#board').boundingBox();
   const clip={x:Math.floor(b.x),y:Math.floor(b.y),width:Math.ceil(b.width+1),height:Math.ceil(b.height+1)};
   fs.writeFileSync(path.join(out,key+'.json'),JSON.stringify({b,step}));
   for(const opacity of [0.6,0.8,1]){
    await page.addStyleTag({content:'#board .beat{animation:none!important;opacity:'+opacity+'!important}'});
    await page.screenshot({path:path.join(out,key+'-'+opacity+'.png'),clip});
   }
   await page.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
