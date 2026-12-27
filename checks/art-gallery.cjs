'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.env.GAME_DIR||'.'),out=path.resolve(process.argv[2]||'reports/ui/after-art');
const formats=(process.argv[3]||'1280x720,1920x1080,1280x720-90,1280x720-125,1920x1080-90,1920x1080-125').split(',');
async function gallery(browser,spec){
 const [w,h,z=100]=spec.split(/[x-]/).map(Number),ratio=z/100,folder=path.join(out,spec),errors=[];
 fs.mkdirSync(folder,{recursive:true});
 const page=await browser.newPage({viewport:{width:Math.round(w/ratio),height:Math.round(h/ratio)},deviceScaleFactor:ratio});
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 const shot=async(key,selector)=>{let options={type:'jpeg',quality:92,path:path.join(folder,key+'.jpg')};
  if(selector)await page.locator(selector).screenshot(options);else await page.screenshot({...options,fullPage:true})};
 const press=id=>page.locator('#'+id).click();
 try{
  await page.goto(pathToFileURL(root+'/gallery.html').href);
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(e=>e.decode()))});
  assert.deepEqual(errors,[]);
  assert.equal(await page.locator('#faces .sample').count(),18*7);
  assert.equal(await page.locator('#injuries .plate').count(),17);
  assert.equal(await page.locator('#tools .toolSamples').count(),14);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const stats=await page.evaluate(()=>({height:document.body.scrollHeight,width:document.body.scrollWidth,animations:document.getAnimations().map(a=>a.animationName||a.transitionProperty)}));
  const live=()=>page.evaluate(()=>new Set(document.getAnimations().filter(a=>a.playState==='running').map(a=>a.effect.target)).size);
  assert(await live()<=6);await press('stop');assert.equal(await live(),0);await shot('gallery');
  await press('play');assert(await live()>0);
  await press('quiet');assert.equal(await live(),0);await press('quiet');
  await press('stop');
  await page.addStyleTag({content:'.album nav{position:static}'});
  if(spec==='1280x720'){
   await press('flat');await shot('silhouettes','#shapes');await press('flat');
   await press('gray');await shot('grayscale','#injuries');await press('gray');
   await press('zone');await shot('tips','#tools');await press('zone');
   await page.evaluate(()=>{
    document.querySelectorAll('#faces .sample:not(:first-child)').forEach(e=>e.remove());
    const face=document.querySelector('#faces');face.style.cssText='display:grid;grid-template-columns:repeat(6,1fr)';
    face.querySelectorAll('.rowName,span').forEach(e=>e.remove());
    face.querySelectorAll('.samples').forEach(e=>e.style.display='block');
    const ink=document.querySelector('#injuries');
    ink.querySelectorAll('h2,p,h3,span').forEach(e=>e.remove());
    ink.style.cssText='display:grid;grid-template-columns:repeat(2,1fr)';
    const tray=document.querySelector('#tools');
    tray.querySelectorAll('.sample:not(:first-child):not(:nth-child(7)),h2,p,h3').forEach(e=>e.remove());
    tray.style.cssText='display:grid;grid-template-columns:repeat(7,1fr)';
    tray.querySelectorAll('.samples').forEach(e=>e.style.setProperty('--columns','2'));
   });
   await shot('cast','#faces');await shot('tools','#tools');await shot('tissue','#injuries');
   await press('gray');await shot('mono','#injuries');
  }
  assert.deepEqual(errors,[]);console.log(spec,stats);
 }finally{await page.close()}
}
(async()=>{const browser=await chromium.launch();try{for(const spec of formats)await gallery(browser,spec)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
