'use strict';
// A real mouse run on a stopped Playwright clock. Pass the original directory
// to compare the same pointer events, scores, tolerances and first exposures.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),{PNG}=require('playwright-core/lib/utilsBundle');
const {load,Driver,testUrl}=require('../tools/regression/driver');
const root=path.resolve(__dirname,'..'),out=path.join(root,'reports/ui/pilot-dachnik-operation');
const original=process.argv[2]&&pathToFileURL(path.resolve(process.argv[2],'index.html')).href+'?test=1';
const capture=process.env.CAPTURE_DIR;
fs.mkdirSync(out,{recursive:true});
if(capture)fs.mkdirSync(capture,{recursive:true});
const result={frames:[],rest:[],hotspots:0,states:0,other:[],errors:[]};
const viewport={width:1280,height:720};
async function open(b,url=testUrl){
  const p=await load(b,url,{seed:1});
  await p.setViewportSize(viewport);
  await p.evaluate(()=>document.fonts.ready);
  p.on('pageerror',e=>result.errors.push(e.message));
  return p;
}
async function start(d){
  await d.each(p=>p.evaluate(()=>PP_TEST.startPatient(1,{seed:1})));
  await d.admit(1,'P5');await d.wait(100);
}
async function compare(p,q,mode){
  await Promise.all([p,q].map(t=>t.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))));
  const [a,b]=await Promise.all([p,q].map(async t=>PNG.sync.read(await t.screenshot())));
  assert.equal(a.width,b.width);assert.equal(a.height,b.height);
  let pixels=0;
  for(let i=0;i<a.data.length;i+=4)if(a.data.readUInt32LE(i)!==b.data.readUInt32LE(i))pixels++;
  result.rest.push({mode,pixels});assert.equal(pixels,0,mode);
}
async function play(b){
  const p=await open(b),q=original&&await open(b,original);
  const d=new Driver(p,q);
  await start(d);
  const box=await p.locator('#board').boundingBox();
  const xy=(x,y)=>[box.x+x*box.width/760,box.y+y*box.height/490];
  const clip={x:Math.round(box.x),y:Math.round(box.y),width:Math.round(box.width),height:Math.round(box.height)};
  const shot=async(name,ms=125)=>{
    const state=await d.state(),step=await d.step();
    if(q){
      assert.deepEqual(state,await q.evaluate(()=>PP_TEST.getState()),name+' score');
      assert.deepEqual(step,await q.evaluate(()=>PP_TEST.getStep()),name+' targets');
      result.states++;
    }
    const idx=String(result.frames.length).padStart(3,'0');
    if(step.down){
      const error=await p.evaluate(()=>{
        const g=document.querySelector('#marks'),i=g.querySelector('use');
        if(!i||g.getAttribute('visibility')!=='visible')return Infinity;
        const pin={scissors:[27,6],gauze_wipe:[13,45],tweezers:[13,51],needle_holder:[50,7]}[PP_TEST.getStep().tool];
        const point=new DOMPoint(+i.getAttribute('x')+pin[0],+i.getAttribute('y')+pin[1]).matrixTransform(i.getScreenCTM());
        const target=new DOMPoint(0,0).matrixTransform(g.getScreenCTM());
        return Math.hypot(point.x-target.x,point.y-target.y);
      });
      assert(error<.01,'Cursor '+name+' '+error);result.hotspots++;
    }
    if(name||capture){
      await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      const png=await p.screenshot({clip});
      if(name)fs.writeFileSync(path.join(out,name+'.png'),png);
      if(capture){
        fs.writeFileSync(path.join(capture,'board-'+idx+'.png'),png);
        await p.screenshot({path:path.join(capture,'screen-'+idx+'.png')});
        if(q)await q.screenshot({path:path.join(capture,'before-'+idx+'.png'),clip});
      }
    }
    result.frames.push({idx,ms,name,tool:step.tool});
  };
  const at=async(x,y,ms=125)=>{await d.wait(ms-18);await d.move(xy(x,y));await d.wait(18)};
  const press=async()=>{await d.down();await d.wait(35)};
  const release=async()=>{await d.up();await d.wait(35)};
  async function begin(tool){
    assert.equal((await d.step()).tool,tool);
    if(q){
      await compare(p,q,tool+' rest');
      for(const size of [512,1024]){
        const render=async t=>{
          await t.setViewportSize({width:1540,height:1024});
          await t.evaluate(size=>{
            const b=document.querySelector('#board');
            b.style.cssText='position:fixed;inset:0 auto auto 0;z-index:99;width:'+size+'px';
          },size);
          const clip={x:0,y:0,width:size,height:Math.round(490*size/760)};
          const frame=await t.screenshot({clip});
          await t.evaluate(()=>document.querySelector('#board').removeAttribute('style'));
          await t.setViewportSize(viewport);
          return PNG.sync.read(frame).data;
        };
        const [raw,reference]=await Promise.all([render(p),render(q)]);
        assert(raw.equals(reference),tool+' '+size);result.rest.push({mode:tool+' '+size,pixels:0});
      }
    }
    await shot(tool+'-rest',375);await d.click('tool:'+tool);await d.wait(90);
    await at(...({scissors:[160,235],gauze_wipe:[243,232],tweezers:[340,235],needle_holder:[340,188]})[tool]);
    if(q)await compare(p,q,tool+' hover');
    await shot(tool+'-hover',375);
  }
  async function finish(name,ms=625){
    assert((await d.step()).advancing,name);await shot(name,ms);await d.wait(740);
  }
  await begin('scissors');await press();await shot('snip',250);
  for(let i=1;i<=20;i++){
    await at(160+315*i/20,235);
    if((await d.step()).advancing)break;
    await shot(i===3?'open-blades':i===13?'split':'');
  }
  await release();await finish('sleeve-open');
  await begin('gauze_wipe');
  await d.wait(2920);
  for(let i=0;i<2;i++){
    assert(await p.locator('#scene .s-paper').count(),'highlight '+i);
    await shot('glint-'+i,175);await d.wait(180);
  }
  await d.wait(175);assert.equal(await p.locator('#scene .s-paper').count(),0);
  await press();await shot('cloth');
  let n=0;
  outer:for(const [x,y] of [[243,232],[294,218],[339,244],[389,227],[440,243]]){
    for(const dx of [-24,1,25,2,-23]){
      await at(x+dx,y);
      if((await d.step()).advancing)break outer;
      await shot(({0:'dab',2:'wipe',8:'half-clean'})[n++]||'');
    }
  }
  await release();await finish('clean');
  await begin('tweezers');await press();await shot('grip',375);
  for(let i=1;i<=15;i++){
    await at(340+263*i/15,235+171*(i/15)**2);
    await shot(i===4?'lift':i===9?'carry':'');
  }
  await release();await finish('tray');
  assert.equal(await p.locator('#scene .grip').count(),0);
  await begin('needle_holder');await press();await shot('catch',225);
  await d.wait(260);await shot('pull',325);await d.wait(270);await release();await shot('loop',550);
  for(const y of [212,235,260,282]){await at(340,y);await shot('')}
  await press();await shot('slack',225);await d.wait(270);await shot('tight',425);
  await d.wait(350);await release();await finish('seam',1800);
  result.final=await d.finish();
  assert.equal(result.final.score.total,100);assert.equal(result.final.errors,0);
  if(q)assert.deepEqual(await new Driver(q).finish(),result.final);
  await d.each(t=>t.close());
}
async function checkCancel(b){
  const p=await open(b),d=new Driver(p);
  await start(d);
  const step=await d.step();
  await d.click('tool:scissors');await d.move(step.points[0]);await d.down();await d.wait(100);
  await d.move(step.polyline[26]);await d.wait(60);
  assert(await p.locator('#sleeve-slit').count());
  await d.up();await d.wait(80);assert.equal((await d.step()).index,0);
  assert.equal(await p.locator('#sleeve-slit').count(),0);
  await d.move(step.points[0]);await d.down();await d.wait(100);await p.keyboard.press('Escape');
  await d.up();await d.wait(80);assert.equal((await d.step()).down,false);
  await d.click('pause');assert((await d.state()).paused);
  const time=(await d.state()).time;await d.wait(2000);assert.equal(time,(await d.state()).time);
  await d.click('close');await d.wait(85);
  assert.equal(await p.locator('#board').evaluate(i=>i.style.cursor),'');
  await p.close();result.pauseAndCancel=true;
}
async function isolation(b){
  const p=await open(b),q=await open(b,original||testUrl+'&still=1'),d=new Driver(p,q);
  await start(d);
  for(const mode of ['still','reduced']){
    if(mode==='still')await p.evaluate(()=>document.documentElement.classList.add('dachnik-off'));
    else{
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.evaluate(()=>document.documentElement.classList.remove('dachnik-off'));
    }
    await d.wait(100);await d.click('tool:scissors');
    const s=await d.step();await d.move(s.points[0]);await d.down();await d.wait(150);
    await d.move(s.polyline[26]);await d.wait(100);
    await compare(p,q,mode);
    await d.up();await d.wait(200);
  }
  await p.emulateMedia({reducedMotion:'no-preference'});
  for(let id=2;id<=14;id++){
    await d.each(t=>t.evaluate(id=>{PP_TEST.startPatient(id,{seed:1});PP_TEST.skipTo('operation')},id));
    await d.wait(120);
    const s=await d.step();await d.click('tool:'+s.tool);await d.move(s.points[0]);await d.wait(120);
    assert.equal(await p.locator('#board [data-art^="dachnik-op/"]').count(),0);
    await compare(p,q,'patient '+id);
    result.other.push(id);
  }
  await d.each(t=>t.close());
}
(async()=>{
  const b=await chromium.launch();
  try{
    result.browser=b.version();await play(b);await checkCancel(b);await isolation(b);
    assert.deepEqual(result.errors,[]);console.log('OK',result.states,result.hotspots,result.rest.length,result.final.score.total);
  }finally{fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(result,null,2)+'\n');await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,720),result.errors);process.exitCode=1});
