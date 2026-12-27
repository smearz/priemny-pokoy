'use strict';
// Capture the canonical <img> and the pilot using the same browser pipeline.
// The original file is pinned to 11f991d; no resampling or pixel tolerance.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),{PNG}=require('playwright-core/lib/utilsBundle');
const root=path.resolve(__dirname,'..'),out=path.join(root,'reports/ui/pilot-dachnik');
const file=f=>pathToFileURL(path.join(root,f)).href;
const output=f=>path.join(out,f);
fs.mkdirSync(output('sequence'),{recursive:true});
const source=fs.readFileSync(path.join(root,'assets/person1.svg'),'utf8');
const sha=createHash('sha256').update(source).digest('hex');
assert.equal(sha,'3932abb741990fb7a9d869ec75446936c1fbcf5c644573cd1f0a051d1086310e');
const result={sha,comparisons:[],frames:[],errors:[]};
function compare(a,b){
  const A=PNG.sync.read(a),B=PNG.sync.read(b);
  const {width:w,height:h}=A;
  assert.equal(w,B.width);assert.equal(h,B.height);
  let count=0,x0=w,y0=h,x1=0,y1=0;
  for(let i=0;i<A.data.length;i+=4){
    if(A.data.readUInt32BE(i)===B.data.readUInt32BE(i))continue;
    const x=(i/4)%w,y=Math.floor(i/4/w);
    x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);count++;
  }
  return {width:w,height:h,count,box:count?[x0,y0,x1+1,y1+1]:null};
}
function identical(a,b,mode){
  const delta=compare(a,b);result.comparisons.push({mode,...delta});
  assert.equal(delta.count,0,mode);
}
async function open(browser,name='index.html',suffix='?test=1'){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>result.errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))result.errors.push(r.url())});
  await page.goto(file(name)+suffix);
  await page.evaluate(async()=>{await document.fonts.ready;await dachnik.ready});
  assert.equal(await page.evaluate(()=>clinicSheets.person1),source.trim());
  return page;
}
const tap=(p,k)=>p.locator('[data-act="'+k+'"]').first().click();
const hold=(el,t)=>el.evaluate((img,time)=>{
  for(const a of img.getAnimations()){a.pause();a.currentTime=time}
  const value=getComputedStyle(img).content;
  return Object.keys(dachnik.frames).find(k=>value.includes(dachnik.frames[k]))||'rest';
},t);
const capture=(el,k)=>el.screenshot({path:output(k+'.png')});
async function plates(b){
  const p=await open(b,'pilot-dachnik.html','');
  await p.waitForSelector('#actor.dachnik');
  const actor=p.locator('#actor');
  await hold(actor,3300);
  await p.screenshot({path:output('preview.png'),fullPage:true});
  await p.locator('#stack').click();assert(await p.locator('#overlay').isVisible());
  await p.locator('#stack').click();
  for(const key of ['first','second','word','rest']){
    await p.locator('[data-pose="'+key+'"]').click();
    assert(await actor.evaluate(async(img,key)=>{await img.decode();return img.src===(dachnik.frames[key]||printKit.url('person1'))},key));
  }
  await p.locator('#run').click();await p.locator('#freeze').click();
  assert.equal(await actor.evaluate(i=>i.getAnimations()[0].playState),'paused');
  await p.locator('#freeze').click();
  await p.setViewportSize({width:1152,height:1080});
  await p.evaluate(()=>{
    for(const n of ['original','actor'])document.body.append(document.getElementById(n));
    const s=document.createElement('style');s.textContent='body{margin:0;padding:0;background:var(--paper)}body:before,body>:not(#original,#actor){display:none!important} #original,#actor{position:absolute;inset:0 auto auto 0;object-fit:contain;object-position:bottom;max-width:none}';document.head.append(s);
  });
  for(const size of [512,1024]){
    await p.evaluate(size=>{
      document.documentElement.classList.remove('dachnik-off');
      for(const img of document.images)img.style.width=img.style.height=size+'px';
      document.querySelector('#actor').style.visibility='hidden';
    },size);
    const snap=key=>p.screenshot({path:output(key+'-'+size+'.png'),clip:{x:0,y:0,width:size,height:size}});
    const original=await snap('original');
    await p.evaluate(()=>{
      document.querySelector('#actor').style.visibility='visible';
      document.querySelector('#original').style.visibility='hidden';
    });
    await hold(actor,0);identical(original,await snap('frame-0'),'frame 0');
    await hold(actor,3300);const first=await snap('first');
    await hold(actor,3800);const second=await snap('second');
    await hold(actor,4420);identical(original,await snap('return'),'return');
    await p.evaluate(()=>document.querySelector('#line').click());
    await hold(actor,240);const word=await snap('word');
    const changes=[first,second,word].map(frame=>compare(original,frame));
    assert(changes.every(x=>x.count>0));
    assert(changes.slice(0,2).every(x=>x.box[3]<size*.68));
    assert(changes[2].box[2]-changes[2].box[0]<size*.09);
    result.frames.push({size,changes});
    await p.evaluate(()=>document.documentElement.classList.add('dachnik-off'));
    identical(original,await snap('disabled'),'html.dachnik-off');
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.evaluate(()=>document.documentElement.classList.remove('dachnik-off'));
    identical(original,await snap('reduced'),'reduced motion');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(()=>{document.querySelector('#run').click();document.querySelector('#original').style.visibility='visible'});
  }
  await p.close();
}
async function interview(b){
  const p=await open(b);await p.waitForFunction(()=>window.PP_TEST);
  const start=id=>p.evaluate(id=>PP_TEST.startPatient(id,{seed:1}),id);
  await start(1);
  const face=p.locator('.portrait>img');
  await face.evaluate(img=>img.decode());
  await hold(face,0);
  const base=await capture(face,'actual');
  await p.screenshot({path:output('interview.png')});
  await p.evaluate(()=>document.documentElement.classList.add('dachnik-off'));
  identical(base,await capture(face,'actual-static'),'in game');
  await p.evaluate(()=>document.documentElement.classList.remove('dachnik-off'));
  await tap(p,'question:0');
  await p.waitForTimeout(170);await tap(p,'pause');await p.waitForTimeout(60);
  const clocks=()=>face.evaluate(img=>img.getAnimations().map(a=>[a.playState,a.currentTime]));
  const paused=await clocks();await p.waitForTimeout(410);
  assert(paused.length&&paused.every(a=>a[0]==='paused'));assert.deepEqual(await clocks(),paused);
  await tap(p,'close');await p.waitForTimeout(80);assert((await clocks())[0][1]>paused[0][1]);
  result.pause=true;
  await tap(p,'evidence');
  const names=()=>p.evaluate(()=>document.getAnimations().map(a=>a.animationName));
  assert.deepEqual(await names(),['dachnik-nod']);
  await tap(p,'present:1');assert((await names()).includes('dachnik-word'));
  await tap(p,'prof');assert.deepEqual(await names(),['dachnik-nod']);
  await tap(p,'present:0');assert((await names()).includes('dachnik-word'));
  await tap(p,'card');assert.deepEqual(await names(),[]);
  for(let id=2;id<=14;id++){
    await start(id);
    assert.equal(await p.locator('.portrait .dachnik').count(),0);
    await p.waitForSelector('.portrait .cutout');
    await p.evaluate(()=>PP_TEST.skipTo('operation'));assert.deepEqual(await names(),[]);
  }
  result.otherPatientsWithOwnGestures=13;
  await start(1);
  result.playback=await face.evaluate(img=>new Promise(resolve=>{
    const log=[],t0=performance.now();
    function sample(t){
      const content=getComputedStyle(img).content;
      const pose=Object.keys(dachnik.frames).find(k=>content.includes(dachnik.frames[k]))||'rest';
      if(log.at(-1)?.pose!==pose)log.push({ms:Math.round(t-t0),pose});
      if(t-t0<10400)requestAnimationFrame(sample);else resolve(log);
    }
    requestAnimationFrame(sample);
  }));
  assert.deepEqual(result.playback.filter(f=>f.pose!=='rest').map(f=>f.pose),
    ['word','word','word','word','first','second','first','second']);
  await start(1);
  for(let i=0;i<40;i++){
    const t=i*130;await hold(face,t);
    await capture(face,'sequence/'+String(i).padStart(2,'0'));
  }
  await p.close();
}
(async()=>{
  const b=await chromium.launch();
  try{
    result.browser=b.version();await plates(b);console.log('plates',result.comparisons);
    await interview(b);assert.deepEqual(result.errors,[]);console.log('two loops',result.playback);
  }finally{fs.writeFileSync(output('checks.json'),JSON.stringify(result,null,2)+'\n');await b.close()}
})().catch(err=>{console.error(err,result.errors);process.exitCode=1});
