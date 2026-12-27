'use strict';
// Capture the same starting states via the public hooks and the author's zone overlay.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(process.env.GAME_DIR||'.'),output=path.resolve('reports/ui',process.argv[2]||'after-art');
const url=pathToFileURL(root+'/index.html').href+'?test=1';
const formats=(process.argv[3]||'1280x720,1920x1080,1280x720-90,1280x720-125,1920x1080-90,1920x1080-125').split(',');
async function shoot(browser,spec){
 const [w,h,z=100]=spec.split(/[x-]/).map(Number),ratio=z/100,folder=path.join(output,spec),errors=[],rows=[],boards=[];
 fs.mkdirSync(folder,{recursive:true});
 const page=await browser.newPage({viewport:{width:Math.round(w/ratio),height:Math.round(h/ratio)},deviceScaleFactor:ratio});
 const shot=async(name,clip)=>{await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
  if(name.startsWith('story'))await page.waitForTimeout(500);
  await page.screenshot({path:path.join(folder,name+'.png'),type:'png',clip,fullPage:!clip,timeout:14000})};
 const act=async(...keys)=>page.evaluate(keys=>{for(const key of keys)document.querySelector('[data-act="'+key+'"]').click()},keys);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 try {
 await page.clock.install({time:100000});await page.clock.pauseAt(101000);
 await page.addInitScript(()=>{Math.random=()=>.31});
 await page.goto(url);await page.waitForFunction(()=>window.PP_TEST&&document.querySelector('.intro'),null,{timeout:5000});
 await shot('menu');await act('day');
 for(let i=0;i<7;i++){if([3,4,6].includes(i))await shot('story-'+i);await act('storyNext')}
 await shot('corridor');
 for(let id=1;id<=14;id++){
  const n=String(id).padStart(2,'0');
  await page.evaluate(id=>PP_TEST.startPatient(id,{seed:1}),id);await shot(n+'-interview');
  await page.evaluate(()=>PP_TEST.skipTo('operation'));await page.clock.fastForward(64);await shot(n+'-table');
  boards.push(await page.evaluate(()=>({rect:document.querySelector('#board').getBoundingClientRect().toJSON(),step:PP_TEST.getStep()})));
  if(spec!=='1280x720'||process.env.PREVIEW)continue;
  await act('author','zones');
  for(let i=0;i<40;i++){
   const step=await page.evaluate(()=>PP_TEST.getStep());if(!step)break;
   if(step.interlude)await act('close');
   await page.clock.fastForward(64);
   const name=n+'-'+String(i).padStart(2,'0')+'-'+step.tool;
   const details=await page.evaluate(()=>{
    const board=document.querySelector('#board'),b=board.getBoundingClientRect(),zones=document.querySelector('#zones');
    return {b:b.toJSON(),mask:zones.innerHTML,stage:PP_TEST.getStep()}
   });
   assert(details.mask,name);rows.push({name,...details});
   const {x,y,width,height}=details.b,clip={x:Math.floor(x),y:Math.floor(y),width:Math.ceil(width+1),height:Math.ceil(height+1)};
   await shot(name+'-zones',clip);await act('zones');await shot(name,clip);await act('zones','step');
  }
  await act('author');
 }
 assert.deepEqual(errors,[]);console.log(spec,'boards',boards.length,'steps',rows.length);
 }catch(e){console.error(spec,e,errors);process.exitCode=1;await page.screenshot({path:path.join(folder,'error.png')})}
 finally{fs.writeFileSync(path.join(folder,'geometry.json'),JSON.stringify({boards,rows,errors}));await page.close()}
}
(async()=>{const browser=await chromium.launch();try{
 await Promise.all([0,1].map(async()=>{while(formats.length)await shoot(browser,formats.shift())}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
