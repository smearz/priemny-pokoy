'use strict';
// A focused checkpoint and recovery test. F2 is used only to move between the
// decisions under test, never to supply a tool or to complete a saved week.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {Driver,load,testUrl,patients}=require('../tools/regression/driver');
const {operate}=require('../tools/regression/play');
const {campaign:C}=require('../data/dialogue.json');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  const url=process.env.GAME_DIR?pathToFileURL(path.resolve(process.env.GAME_DIR,'index.html')).href+'?test=1':testUrl;
  const page=await load(browser,url,{seed:0}), d=new Driver(page);
  const click=k=>d.click(k);
  const tray=()=>page.locator('#instruments button').evaluateAll(bs=>bs.map(b=>b.dataset.act.slice(5)));
  const f2=()=>page.keyboard.press('F2');
  const author=async yes=>{if(await page.locator('#debug').isVisible()!==yes)await f2();};
  const reload=async()=>{await page.reload();await page.waitForFunction(()=>window.PP_TEST);};
  const kit=async(open,issued)=>{
    await click('list');
    const ids=await page.locator('.entry:enabled').evaluateAll(bs=>bs.map(b=>Number(b.dataset.act.split(':')[1])));
    assert.deepEqual(ids,open);
    assert.ok((await page.locator('.kitNote').textContent()).endsWith(issued+' / 14'));
    await click('back');
  };
  await kit([1],0);await click('day');await click('skipIntro');await click('readIntro');
  await click('skipIntro');await click('accept');await d.admit(1,'P5');
  assert.deepEqual(await tray(),['scissors']);
  const sequence=[];
  await operate(d,{probe:async(_,s)=>{sequence[s.step]=await tray();}});
  assert.deepEqual(sequence,patients[0].tools.map((k,i)=>patients[0].tools.slice(0,i+1)));
  await reload();await kit([1],4);await click('day');await click('accept');await d.admit(9,'P5');
  assert.deepEqual(await tray(),patients[0].tools);
  await operate(d);await reload();await kit([1,9],4);await click('day');await click('tomorrow');await click('storyNext');
  await click('accept');await d.admit(2,'P5');
  assert.deepEqual(await tray(),['syringe']);
  let seen=false;
  await operate(d,{probe:async(_,s)=>{
    if(s.tool!=='dressing_pad'||seen)return;
    seen=true;await click('tool:dressing_pad');await d.wait(80);
    assert.match(await page.locator('#risk').textContent(),/Жёлтые углы/);
    if(process.env.CAPTURE_DIR)await page.screenshot({path:path.join(process.env.CAPTURE_DIR,'fit.jpg'),fullPage:true});
  }});
  assert.ok(seen);
  await reload();await kit([1,9,2],8);
  await click('restart');await click('restartYes');await click('leave');await kit([1],0);
  await click('day');await click('skipIntro');await click('accept');await d.admit(1,'P5');
  assert.deepEqual(await tray(),['scissors']);
  console.log('PASS delivery by action, replay gates, resume, fit, reset');
  async function seek(id,predicate){
    await d.start(id,0);await d.admit(id,'P5');await author(true);
    for(let i=0;i<32;i++){
      const s=await d.step();if(predicate(s)){if(!s.interlude)await author(false);return d.step();}
      await click('step');
    }
    throw Error('step not found '+id);
  }
  await seek(6,s=>s.interlude);
  const t=(await d.state()).time;await d.wait(10000);
  assert.equal((await d.state()).time,t);await click('close');await author(false);
  await d.wait(200);assert.ok((await d.state()).time>t);
  console.log('PASS pause during Belov interlude');
  const overheat=async s=>{
    if(!s.active)await click('tool:electrocautery');
    await d.wait(110);await d.move((await d.step()).points[0]);await d.down();assert((await d.step()).down);await d.wait(1450);await d.up();
    return d.step();
  };
  const arc=await seek(13,s=>s.tool==='electrocautery'&&!s.returning);
  const safety=await overheat(arc);
  assert(safety.locked&&!safety.event,JSON.stringify([safety.tool,safety.heat,safety.event,safety.locked]));assert.equal((await d.state()).errors,0);
  await d.wait(2000);await f2();await click('step');await click('step');await f2();
  const next=await d.step();assert.equal(next.returning,'arc');
  assert.equal((await overheat(next)).event,'heat');
  assert.equal((await d.state()).errors,1);
  console.log('PASS protected first sector and independent return');
  await d.start(8,0);await click('card');await click('test:1');
  await click('dx:'+patients[7].hypotheses.indexOf(patients[7].diagnosis));await click('operate');await f2();
  for(let j=0;j<40&&await d.step();j++)await click('step');
  await f2();await page.locator('.mayFile summary').click();assert.ok(await page.locator('.mayFile[open]').count());
  await click('paper:2');await click('branch:0');
  assert.ok((await d.state()).completed);
  assert.deepEqual(page.errors,[]);
  console.log('PASS optional May file, witness and signature');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
