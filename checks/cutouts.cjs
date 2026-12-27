'use strict';
// Capture the actual CSS exposures using the browser's clock, including the
// static fallback. Original and animated images always share the same box.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{PNG}=require('playwright-core/lib/utilsBundle');
const root=path.resolve(__dirname,'..'),out=path.join(root,'reports/ui/ensemble');
const output=name=>path.join(out,name);
const url=name=>'http://clinic.test/'+name;
fs.mkdirSync(out,{recursive:true});
const result={images:[],patients:[],errors:[]};
async function page(browser,address='index.html?test=1'){
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>result.errors.push(e.message));
  p.on('console',m=>{if(['warning','error'].includes(m.type()))result.errors.push(m.text().slice(0,200))});
  await p.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin===url('').slice(0,-1))return route.fulfill({path:path.join(root,u.pathname)});
    result.errors.push(u.href);return route.abort();
  });
  await p.goto(url(address));
  await p.evaluate(()=>document.fonts.ready);
  return p;
}
function diff(a,b){
  const A=PNG.sync.read(a),B=PNG.sync.read(b);
  assert.equal(A.width,B.width);assert.equal(A.height,B.height);
  let count=0,x0=A.width,y0=A.height,x1=0,y1=0;
  for(let i=0;i<A.data.length;i+=4){
    if(A.data.readUInt32BE(i)===B.data.readUInt32BE(i))continue;
    const x=(i/4)%A.width,y=Math.floor(i/4/A.width);
    count++;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
  }
  return {count,box:count?[x0,y0,x1+1,y1+1]:null};
}
async function plates(b){
  const p=await page(b);
  await p.setViewportSize({width:1152,height:1080});
  await p.addStyleTag({content:'body{background:var(--paper)}body:before,body>:not(#testStand){display:none!important}#testStand{position:absolute;inset:0 auto auto 0;object-fit:contain;object-position:bottom;max-width:none}'});
  const keys=await p.evaluate(()=>cutouts.keys);
  assert.equal(new Set(keys).size,20);
  for(const key of keys){
    const src=fs.readFileSync(path.join(root,'assets',key+'.svg'),'utf8').trim();
    assert.equal(await p.evaluate(k=>clinicSheets[k],key),src);
    const id=key.replace('/','-');
    const poses=await p.evaluate(async k=>{
      const sheet=cutouts.load(k);
      if(!await sheet.ready)throw Error('Decode failed '+k);
      const paths=xml=>Array.from(new DOMParser().parseFromString(xml,'image/svg+xml').querySelectorAll('path'),e=>e.getAttribute('d')).sort();
      const base=paths(clinicSheets[k]);
      for(const pose of Object.keys(sheet.frames)){
        const frame=paths(clinicSheets[k==='person1'?'dachnik-'+pose:'cutout/'+k+'/'+pose]);
        for(const d of base){
          const i=frame.indexOf(d);
          if(i<0)throw Error('Missing path '+k);
          frame.splice(i,1);
        }
        if(frame.length!==(pose==='word'?1:0))throw Error('Extra drawing '+k);
      }
      return Object.keys(sheet.frames);
    },key);
    for(const size of [512,1024]){
      const row={key,size,changes:{},static:{}};
      result.images.push(row);
      const snap=name=>p.screenshot({path:output(`${id}-${name}-${size}.png`),clip:{x:0,y:0,width:size,height:size}});
      await p.evaluate(async({key,size})=>{
        document.querySelector('#testStand')?.remove();
        const img=new Image(size,size);img.id='testStand';img.dataset.art=key;
        img.src=printKit.url(key);document.body.appendChild(img);await img.decode();
      },{key,size});
      const original=await snap('original');
      async function same(name){
        const {count}=diff(original,await snap(name));
        row.static[name]=count;
        assert.equal(count,0,[key,size,name].join(' '));
      }
      const hold=pose=>p.locator('#testStand').evaluate(async(img,pose)=>{
        const key=img.dataset.art,sheet=cutouts.load(key);
        if(pose==='rest'||pose==='word'){
          cutouts.mount(img,pose==='word');
          await sheet.ready;
        }
        const clocks=img.getAnimations();
        if(clocks.length!==(pose==='word'?2:1))throw Error('Animation count '+key);
        for(const a of clocks){a.pause();a.currentTime=0}
        const idle=clocks[0],cycle=idle.effect.getTiming().duration;
        if(pose==='return')idle.currentTime=cycle-1;
        else if(pose==='word')clocks[1].currentTime=220;
        else if(pose!=='rest'){
          for(let t=0;t<100;t++){
            idle.currentTime=cycle*(t+.5)/100;
            if(getComputedStyle(img).content.includes(sheet.frames[pose]))break;
          }
        }
        const content=getComputedStyle(img).content;
        if(sheet.frames[pose]&&!content.includes(sheet.frames[pose]))throw Error(key+' '+pose+' missing');
      },pose);
      await hold('rest');await same('rest');
      let last;
      for(const pose of ['first','second']){
        await hold(pose);const shot=await snap(pose);
        const delta=row.changes[pose]=diff(original,shot);
        assert(delta.count>0,key+' '+pose);
        if(last)assert(diff(last,shot).count>0,key+' duplicate');
        last=shot;
      }
      await hold('return');await same('return');
      if(poses.includes('word')){
        await hold('word');
        const delta=row.changes.word=diff(original,await snap('word'));
        assert(delta.count>0&&delta.box[2]-delta.box[0]<size*.1,key+' word');
      }else await hold('first');
      await p.evaluate(()=>document.documentElement.classList.add('dachnik-off'));
      await same('disabled');
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.evaluate(()=>document.documentElement.classList.remove('dachnik-off'));
      await same('reduced');
      await p.emulateMedia({reducedMotion:'no-preference'});
    }
    console.log('OK',key);
  }
  await p.close();
}
async function game(b){
  const p=await page(b);
  const tap=act=>p.locator('[data-act="'+act+'"]').first().click();
  const names=()=>p.evaluate(()=>document.getAnimations().map(a=>a.animationName));
  const check=async(sel,key,talk)=>{
    const actor=p.locator(sel+'[data-art="'+key+'"]');
    await actor.waitFor();
    await actor.evaluate(img=>cutouts.load(img.dataset.art).ready);
    assert.equal(await actor.evaluate(i=>i.getAnimations().length),talk?2:1,key);
    assert.equal(await actor.evaluate(i=>i.classList.contains('answering')),talk,key);
  };
  await check('.heroArt img','intern',false);
  await tap('day');
  for(const key of [null,null,'person9','person9','person10',null,'week/tape']){
    if(key)await check('main img',key,key!=='week/tape');
    else assert.deepEqual(await names(),[]);
    await tap('storyNext');
  }
  await p.waitForSelector('.speaker.cutout.answering');
  await tap('errand:copy');
  await p.waitForSelector('.speaker.cutout:not(.answering)');
  for(let i=1;i<=14;i++){
    const key=(i>8?'visit':'person')+i;
    await p.evaluate(id=>PP_TEST.startPatient(id,{seed:1}),i);
    await check('.portrait>img',key,true);
    await p.locator('[data-act^="question:"]').first().click();
    await check('.portrait>img',key,true);
    if(i===2){
      await tap('pause');
      const clocks=()=>p.locator('.portrait>img').evaluate(img=>img.getAnimations().map(a=>[a.playState,a.currentTime]));
      await p.waitForTimeout(70);const paused=await clocks();await p.waitForTimeout(320);
      assert.equal(paused.length,2);assert(paused.every(a=>a[0]==='paused'));assert.deepEqual(await clocks(),paused);
      await tap('close');await p.waitForTimeout(80);assert((await clocks())[0][1]>paused[0][1]);
    }
    await tap('evidence');await check('.portrait>img',key,false);
    await tap('prof');assert.equal((await names()).length,1);
    const patient=require('../data/patients.json')[i-1];
    if(patient.follow){
      const contradiction=section=>'present:'+section.evidence.findIndex(e=>e.contradiction);
      await tap(contradiction(patient));await check('.portrait>img',key,true);
      await tap('evidence');await tap(contradiction(patient.follow));await check('.portrait>img',key,false);
      await tap('ask');await check('.portrait>img',key,false);
      await tap('question:'+patient.follow.question);await check('.portrait>img',key,true);
      await tap('evidence');await tap(contradiction(patient.follow));await check('.portrait>img',key,true);
    }
    await p.evaluate(()=>PP_TEST.skipTo('operation'));assert.deepEqual(await names(),[]);
    result.patients.push(i);
  }
  await p.goto(url('index.html')+'?test=1&still=1');
  await p.waitForSelector('.heroArt .cutout');assert.deepEqual(await names(),[]);
  await p.evaluate(()=>PP_TEST.startPatient(2,{seed:1}));
  await p.waitForSelector('.portrait .cutout');assert.deepEqual(await names(),[]);
  await p.close();
}
async function gallery(b){
  const p=await page(b,'gallery.html');
  const buttons=p.locator('#roll button');
  assert.equal(await buttons.count(),18);
  const loaded=()=>p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
  const frame=p.locator('#actor');
  async function checkFace(){
    const key=await frame.getAttribute('data-art');
    const poses=await frame.evaluate(async img=>{
      const sheet=cutouts.load(img.dataset.art);await sheet.ready;
      if(img.src!==document.querySelector('#original').src)throw Error('Different drawing');
      return Object.keys(sheet.frames);
    });
    assert.equal(await frame.evaluate(i=>i.getAnimations().length),poses.includes('word')?2:1,key);
    for(const pose of poses.concat('rest')){
      await p.locator('[data-pose="'+pose+'"]').click();
      assert(await frame.evaluate(async(img,k)=>{
        await img.decode();
        return !img.getAnimations().length&&img.src===(cutouts.load(img.dataset.art).frames[k]||printKit.url(img.dataset.art));
      },pose));
    }
    await p.locator('#play').click();await p.locator('#freeze').click();
    assert.equal(await frame.evaluate(i=>i.getAnimations()[0].playState),'paused');
    await p.locator('#freeze').click();
    assert.equal(await frame.evaluate(i=>i.getAnimations()[0].playState),'running');
    if(poses.includes('word')){
      await p.locator('#speak').click();assert.equal(await frame.evaluate(i=>i.getAnimations().length),2);
    }
    return key;
  }
  await loaded();
  await p.screenshot({path:output('preview.png'),fullPage:true});
  const seen=[];
  for(let i=0;i<18;i++){
    await buttons.nth(i).click();
    seen.push(await checkFace());
    if(await p.locator('#other').isVisible()){
      await p.locator('#other').click();seen.push(await checkFace());
      await p.locator('#other').click();assert.equal(await frame.getAttribute('data-art'),seen.at(-2));
    }
  }
  assert.deepEqual(seen.sort(),await p.evaluate(()=>cutouts.keys.slice().sort()));
  result.gallery=seen;
  await p.setViewportSize({width:390,height:844});
  await buttons.nth(6).click();await loaded();
  await p.screenshot({path:output('mobile.png'),fullPage:true});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.locator('#motion').waitFor();
  assert.equal(await frame.evaluate(i=>i.getAnimations().length),0);
  await p.locator('[data-pose="first"]').click();
  assert(await frame.evaluate(i=>i.src===cutouts.load(i.dataset.art).frames.first));
  await p.close();
}
(async()=>{
  const b=await chromium.launch();
  try{
    result.browser=b.version();
    await gallery(b);await game(b);await plates(b);
    assert.deepEqual(result.errors,[]);
    console.log('Passed',result.images.length,'plates and',result.patients.length,'interviews');
  }finally{fs.writeFileSync(output('checks.json'),JSON.stringify(result,null,2)+'\n');await b.close()}
})().catch(err=>{console.error(err.message.slice(0,400),err.stack?.split('\n').slice(-4),result.errors);process.exitCode=1});
