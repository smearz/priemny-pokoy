'use strict';
// A separate visit uses F2 only to reach the unopened chart. All gestures use the mouse.
// DAY=1 takes the story route, without a shortcut to the patient list.
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {Driver,load,testUrl,patients,balance}=require('../tools/regression/driver');
const {operate}=require('../tools/regression/play');
const output=process.env.CAPTURE_DIR;
if(output)fs.mkdirSync(output,{recursive:true});
async function play(browser,number){
 const id=Math.abs(number),p=patients[id-1],page=await load(browser,testUrl),d=new Driver(page);
 const click=a=>d.click(a);
 const shot=async n=>{if(output)await page.screenshot({path:path.join(output,number+'-'+n+'.jpg'),fullPage:true,quality:85});};
 const successes=[],returns=new Set();
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('priem-1986.1')));
 try{
  if(process.env.WIDTH||process.env.HEIGHT)await page.setViewportSize({width:+process.env.WIDTH||1360,height:+process.env.HEIGHT||800});
  page.on('request',req=>{if(/^https?:/.test(req.url()))page.errors.push(req.url());});
  await page.evaluate(random=>{Math.random=()=>random},number===-8?.999:0);
  await click('list');
  assert.equal(await page.locator('.entry:enabled').count(),1);
  await page.keyboard.press('F2');await click('patient:'+id);await page.keyboard.press('F2');
  await click('question:'+(p.follow?.question===0?1:0));await click('prof');
  await click('evidence');
  const proof=p.evidence.findIndex(v=>v.contradiction);
  if(id===2){
    await click('present:'+(proof+1)%3);assert.equal((await d.state()).trust,76);
  }
  await click('present:'+proof);
  if(p.follow){
    await click('question:'+p.follow.question);await click('evidence');
    await click('present:'+p.follow.evidence.findIndex(v=>v.contradiction));
  }
  assert.equal(await page.locator('.speech blockquote').textContent(),p.truth);
  await click('card');await click('test:'+p.tests.findIndex(t=>t.useful));
  const dx=p.hypotheses.indexOf(p.diagnosis);
  await click('dx:'+(id===2?(dx+1)%3:dx));
  if(id===8)assert.equal((await d.state()).pressure,'soft');
  if(number===8)await click('pressure:hard');
  await click('operate');if(id===2)await click('examine');
  if(number===8)assert.equal(await page.locator('[data-act=pause]').count(),0);
  else {await click('pause');await click('close');}
  const finish=d.finish.bind(d);
  if(id===8)d.finish=async()=>{
    await click('paper:2');await click('branch:'+Number(number===-8));return finish();
  };
  let bottom=false;
  await shot('op');
  const {state,issue}=await operate(d,{cool:true,onSuccess:tool=>successes.push(tool),probe:async(driver,s)=>{
    if(s.returning)returns.add(s.returning);
    if(s.event==='drop')assert.equal(s.tool,'pressure_pad');
    if(s.tool==='syringe')assert(!s.event);
    if(id===6&&s.step>=p.followUp.after){
      assert.equal(await page.locator('#top .date').textContent(),p.followUp.when);
      assert.equal(await page.locator('#base image[href="assets/splint.svg"]').count(),0);
    }
    if(id===8&&s.tool==='electrocautery'){
      assert.equal(await page.locator('#base image[href="assets/node.svg"]').getAttribute('width'),'62');
    }
    if(id===5&&s.tool==='tweezers'&&!bottom){
      bottom=true;assert.equal(s.points.length,3);
      await click('tool:tweezers');await d.move(s.points[1]);await d.down();await d.up();
      assert.equal((await d.step()).event,'smear');
      return 'delegated'; // Resume on the unexpected wipe rather than pull again.
    }
  }});
  assert.equal(issue,undefined);assert.ok(state.completed);
  if(p.tools.includes('syringe'))assert.equal(successes.filter(t=>t==='syringe').length,1);
  // One initial press, the drop, then bleeding merged with the planned press.
  if(id===7)assert.equal(successes.filter(t=>t==='pressure_pad').length,3);
  if(id===5)assert.equal(successes.filter(t=>t==='tweezers').length,3);
  if(p.pivot)assert(returns.has('pivot')&&returns.has('wrap'));
  if(p.sector)assert(returns.has('arc'));if(id===4)assert(returns.has('cut'));
  const total=state.score.total,grade=balance.grades.filter(v=>total>=v).length;
  assert.equal(await page.locator('.wrapup blockquote').innerText(),(number===-8?p.pretty:p.epilogues)[grade]);
  assert(total>=0&&total<=100);if(id===2)assert(total<90);
  await shot('end');
  await click('next');await page.reload();await page.locator('.intro').waitFor();
  assert.equal((await read()).best[id].total,total);
  await click('list');assert.equal(await page.locator('.entry:enabled').count(),1);
  assert.equal(await page.locator('#board').count(),0);assert.deepEqual(page.errors,[]);
  console.log('PASS',number,total);
 }catch(e){await shot('error');console.error('FAIL',number,e);process.exitCode=1;}
 finally{await page.close();}
}
(async()=>{
 if(process.env.DAY){
  require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'narrative.cjs'),'--mouse'],{stdio:'inherit'});
  return;
 }
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  const ids=(process.env.CASES||'1,2,3,4,5,6,7,8,-8,9,10,11,12,13,14').split(',').map(Number);
  while(ids.length)await Promise.all(ids.splice(0,Number(process.env.JOBS)||3).map(n=>play(browser,n)));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
