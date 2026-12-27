'use strict';
// In addition to the matrix. Use the actual UI to verify both proof rounds,
// revisit every reserved site, and check that cancelling a stroke is free.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {load,Driver,patients,testUrl}=require('../tools/regression/driver');
const {operate,prepare}=require('../tools/regression/play');
const D=require('../data/dialogue.json');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{
    const page=await load(browser,testUrl);
    const d=new Driver(page), click=v=>d.click(v);
    const text=sel=>page.locator(sel).textContent();
    for(const p of patients.slice(8)){
      await d.start(p.id,0);
      await click('prof'); assert.ok((await text('#idle')).includes(p.professor));
      await click('evidence');
      await click('present:'+p.evidence.findIndex(v=>!v.contradiction&&!v.clue));
      assert.equal((await d.state()).trust,76);
      await click('present:'+p.evidence.findIndex(v=>v.contradiction));
      assert.equal(await text('.speech blockquote'),p.follow.line);
      await click('prof');assert.ok((await text('#idle')).includes(p.follow.professor));
      await click('evidence');
      const proof='present:'+p.follow.evidence.findIndex(v=>v.contradiction);
      await click(proof);assert.equal(await text('.reply'),D.compare);
      await click('ask');await click('question:'+p.follow.question);
      await click('evidence');await click('present:'+p.follow.evidence.findIndex(v=>!v.contradiction));await click(proof);
      assert.equal(await text('.speech blockquote'),p.truth);
      await click('card');await click('prof');assert.ok((await text('#idle')).includes(p.consult));
      assert.deepEqual(page.errors,[]);
    }
    console.log('PASS six second-round proofs, detours and three distinct clues each');
    for(const [id,day,hold,defer] of [[12,0,true,true],[12,0,false,true],[14,0,false,true],[14,0,true,true],[14,1,false,false]]){
      await page.evaluate(day=>localStorage.setItem('priem-1986.1',JSON.stringify({days:day,mute:true})),day);
      await page.reload();await page.waitForFunction(()=>window.PP_TEST);
      await d.start(id,0);await d.admit(id,'P5');
      const pair=patients[id-1].pair;
      // Seek to the starting position with the author controls, then play the
      // complete peak and the closing sequence by mouse.
      await page.keyboard.press('F2');
      for(let j=0;j<12;j++){
        const s=await d.step();if(s.site)break;
        await click('step');
      }
      await page.keyboard.press('F2');
      const s=await d.step(),before=await d.state();
      assert.equal(s.site.priority,'pressure_pad');
      assert.equal(await page.locator('.sites .now').count(),id===12?1:0);
      const other=patients[id-1].tools.slice(pair.at,pair.at+2).find(v=>v!==s.site.priority);
      await click('tool:'+other);
      await prepare(d,await d.step());await d.move((await d.step()).points[0]);await d.down();
      await page.keyboard.press('Escape');await d.up();
      await click('help');await click('pause');await d.wait(1000);await click('close');
      await d.wait(4000);
      assert.equal((await d.state()).complications.loss,before.complications.loss);
      assert.equal((await d.step()).step,s.step);
      if(hold)await click('holdSite');
      if(!defer)await click('tool:'+s.site.priority);
      const result=await operate(d,{profile:defer?'P1':'P5',probe:async(driver,step)=>{
        if(step.event)throw Error('unexpected interruption');
      }});
      assert.ok(result.state.completed,result.issue);
      assert.equal(result.state.complications.loss-before.complications.loss,defer&&!hold?3:0);
      assert.equal(result.state.complications.count-before.complications.count,defer&&!hold?1:0);
      console.log('PASS sites',id,day,hold,defer);
    }
    await page.close();
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
