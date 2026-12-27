'use strict';
// Play the whole operation in practice. Inputs use board positions from the public test hook.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {Driver,load,testUrl,file}=require('../tools/regression/driver');
const {operate}=require('../tools/regression/play');
const {finalExam}=require('../data/patients.json')[7];
const url=process.env.GAME_DIR?file(process.env.GAME_DIR)+'?test=1':testUrl;

async function examine(browser,mode){
  const page=await load(browser,url,{seed:1}), d=new Driver(page);
  try{
    if(mode==='nurse')await page.setViewportSize({width:1280,height:720});
    await d.start(8,1);await d.admit(8,'P5');
    let offered=false,resumed=false,pivot=false,slipped=false,returned=false;
    const arcs=new Set(),phases=new Set();
    const {state,issue}=await operate(d,{cool:mode!=='overheat',probe:async(_,s)=>{
      phases.add(await page.locator('.opHead .label').textContent());
      if(s.tool==='electrocautery'&&!s.index){
        const i=s.returning==='arc'?1:0;
        assert.equal(s.polyline.length,finalExam.arcs[i]+1);
        arcs.add(i);
        const box=await page.locator('#base image[href="assets/node.svg"]').boundingBox();
        const cx=box.x+box.width/2,cy=box.y+box.height/2;
        for(const [x,y] of s.polyline)assert(Math.hypot(x-cx,y-cy)>box.width/2,'Contour crosses old node');
      }
      if(s.event==='bleeding'&&s.step===11){
        assert(!offered);offered=true;
        const button=page.locator('[data-act=holdEdge]');
        assert(await button.isVisible());
        if(mode==='nurse'||mode==='rescue'){
          await d.click(mode==='nurse'?'holdEdge':'rescue');
          return 'delegated';
        }
      }
      if(offered&&!resumed&&s.tool==='needle_holder'){
        assert.equal(s.index,2);assert.equal(s.points.length,2);resumed=true;
      }
      if(mode==='tug'&&s.tool==='bandage'&&!s.returning){
        if(!slipped){
          if(!s.active)await d.click('tool:bandage');
          await d.move(s.points[0]);await d.down();
          for(let k=6;k<=48;k+=6){
            await d.wait(8);await d.move(s.polyline[k]);
            if((await d.step()).event)break;
          }
          await d.up();assert.equal((await d.step()).event,'move');slipped=true;
          return 'delegated';
        }
        assert(s.index>0&&s.index<140);returned=true;
      }
      if(s.returning==='pivot'){
        assert.equal(s.angle,mode==='nurse'?15:5);pivot=true;
      }
    }});
    assert.equal(issue,undefined);assert(state.completed);
    assert.deepEqual([...arcs],[0,1]);assert.deepEqual([...phases],finalExam.phases);
    assert(offered&&resumed&&pivot);
    assert.equal(state.complications.loss,mode==='rescue'?6:0);
    if(mode==='tug')assert(slipped&&returned);
    if(mode==='nurse')assert.equal(state.score.total,100);
    const notes=await page.locator('.examReview li').allTextContents();
    assert.equal(notes.length,4);
    assert.match(notes[1],mode==='overheat'?/Перегревов — 2/:/без перегрева/);
    assert.match(notes[2],mode==='rescue'?/дежурный/:mode==='nurse'?/взяла я/:/сами прижали/);
    assert.match(notes[3],mode==='tug'?/соскользнула/:/на месте/);
    assert.deepEqual(page.errors,[]);
    console.log('PASS',mode,state.score.total,state.complications.count);
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{for(const mode of ['nurse','rescue','overheat','tug'])await examine(browser,mode);}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
