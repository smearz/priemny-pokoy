'use strict';
// A week from the menu, including checkpoint recovery. --mouse actually performs
// the whole first run with the regression driver; otherwise F2 advances gestures.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {load,Driver,patients:P,testUrl}=require('../tools/regression/driver');
const {operate}=require('../tools/regression/play');
const D=require('../data/dialogue.json'),C=D.campaign;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{
    for(const branch of [0,1]){
      const page=await load(browser,testUrl,{seed:branch}),driver=new Driver(page);
      const mouse=branch===0&&process.argv.includes('--mouse');
      const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('priem-1986.1')).week);
      const click=async key=>{
        if(mouse)return driver.click(key);
        await page.evaluate(key=>{
          const el=document.querySelector('[data-act="'+key+'"]');
          if(!el||el.disabled)throw Error(key+' unavailable at '+document.querySelector('main').className);
          el.click();
        },key);
      };
      const reload=async()=>{
        await page.reload();await page.waitForFunction(()=>window.PP_TEST);await click('day');
      };
      const text=sel=>page.locator(sel).first().textContent();
      const on=async sel=>assert.ok(await page.locator(sel).count(),sel+' missing');
      const doc=await page.locator('.intro').textContent();
      assert.ok(doc.includes(D.start));assert.equal(await page.locator('[data-act^="length:"]').count(),0);
      await click('list');assert.equal(await page.locator('.entry:enabled').count(),1);await click('back');
      await click('day');
      if(branch)await click('skipIntro');
      else for(const [i,row] of C.prologueFrames.entries()){
        assert.equal(await text('.spread h2'),row[1]);
        if(i===2){await reload();assert.equal(await text('.spread h2'),row[1]);}
        await click('storyNext');
      }
      const history=[];
      for(const [n,day] of C.days.entries()){
        assert.equal(await text(n?'.spread h2':'.scene h2'),day.title);
        assert.equal(await text('.date'),day.date);
        if(n)await click('storyNext');
        for(const [i,id] of day.ids.entries()){
          const p=P[id-1];
          if(id!==8)assert.equal(await text('.scene h3'),p.name);
          assert.equal(await text('.date'),day.date);
          if(!branch&&[1,11].includes(id)){
            await click('errand:'+(id===1?'copy':'sign'));await reload();await on('.copyNote');
          }
          if(i){
            const prev=history.at(-1),tag=P[prev.id-1].callback_tags[0];
            const [who,line]=D.scenes.find(([,,m])=>m.tag===tag&&m.result===(prev.total>=72?'good':'care'));
            assert.ok((await text('.scene')).includes(prev.proof?line:P[prev.id-1].unknown));
            if(prev.proof&&who==='inspector'&&n<4)await on('.wire');
          }
          if(id===7&&!branch)for(const job of Object.values(D.orders))assert.ok((await text('.scene')).includes(job.echo));

          if(id===10){
            await click('accept');await click('leave');await click('home');await click('list');await click('patient:2');
            await click('leave');await click('home');await reload();
            if(id!==8)assert.equal(await text('.scene h3'),p.name);
          }
          await click('accept');
          if(id===8){
            assert.match(await text('.spread'),/шкаф/i);
            await reload();assert.equal((await saved()).phase,'crisis');await click('storyNext');
          }
          if(mouse){
            const admit=()=>driver.admit(id,'P5');
            if(id!==8)await admit();
            if(id===8){
              const finish=driver.finish.bind(driver);
              driver.finish=async()=>{await on('[data-act="paper:0"]');await click('paper:0');return finish();};
            }
            const result=await operate(driver,{onInterview:admit,cool:true});
            assert.ok(result.state?.completed,result.issue);
          }else{
            if(id===8){
              await click('author');await click('step');await click('step');await click('author');
              assert.equal((await driver.state()).screen,'interview');
            }
            if(!branch||id===1){
              await click('evidence');await click('present:'+p.evidence.findIndex(v=>v.contradiction));
              if(p.follow){
                await click('question:'+p.follow.question);await click('evidence');
                await click('present:'+p.follow.evidence.findIndex(v=>v.contradiction));
              }
              assert.equal(await text('.speech blockquote'),p.truth);
            }
            await click('card');await click('test:'+p.tests.findIndex(t=>t.useful));
            await click('dx:'+p.hypotheses.indexOf(p.diagnosis));await click('operate');if(id===3)await click('verifySheet');await click('author');
            for(let k=0;k<42&&await page.locator('#board').count();k++){
              if((await driver.step()).interlude)await click('close');
              await click('step');
            }
            await click('author');
            if(id===8){
              assert.equal(await page.locator('[data-act^="paper:"]').count(),branch?1:3);
              await click('paper:'+(branch?2:0));
              await click('branch:'+branch);
            }
          }
          const w=await saved();history.push(w.records.at(-1));
          assert.deepEqual(w.records,history);
          assert.equal(history.at(-1).id,id);
          if(id===2||id===6||id===8)await reload();else await click('next');
        }
        assert.equal(await page.locator('.summary .gift').count(),day.ids.length - Number(n===4));
        if(n===1){await reload();assert.equal((await saved()).phase,'summary');}
        console.log('PASS',branch,day.week,day.ids.join(' → '),mouse?'mouse':'story');
        await click('tomorrow');
      }
      assert.equal(await text('.spread h2'),C.endTitle[branch]);
      assert.equal(await text('.diary'),[C.files[branch?2:0],...(!branch?[D.paperTrail[branch],D.signedTrail[branch]]:[]),D.diary[branch]].join(' '));
      await click('storyNext');await reload();assert.ok((await text('.spread')).includes(C.lastWord));
      assert.ok(await page.locator('main [data-act="storyNext"]').isDisabled());
      await click('tape:'+(branch?1:14));await reload();
      assert.equal((await saved()).tape,branch?1:14);
      await click('storyNext');assert.ok((await text('.spread')).includes(C.recordings[branch?'bowl':'bell']));
      assert.ok((await text('.spread')).includes(C.lastAction[branch]));
      await click('storyNext');assert.ok((await text('.spread')).includes(C.last));await click('storyNext');
      assert.equal((await saved()).phase,'done');
      assert.equal(history.length,14);
      await click('day');assert.equal(await text('.spread h2'),C.endTitle[branch]);
      await click('leave');await click('restart');await click('restartYes');
      assert.equal((await saved()).records.length,0);
      await click('leave');await click('list');assert.equal(await page.locator('.entry:enabled').count(),1);await click('back');await click('room');assert.equal(await page.locator('.gift').count(),14);
      assert.deepEqual(page.errors,[]);
      console.log('PASS ending, reload, restart, journal',branch);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
