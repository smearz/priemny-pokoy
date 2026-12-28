'use strict';
// Capture the same SVG that the user sees, after each paint on the real board.
// Never assign game state. Both good and interrupted gestures use mouse events.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {Driver,load,patients,testUrl}=require('../tools/regression/driver');
const {operate}=require('../tools/regression/play');
const out=process.env.CAPTURE_DIR;
if(out)fs.mkdirSync(out,{recursive:true});
const campaign=require('../data/dialogue.json').campaign.days.flatMap(day=>day.ids);
const result={patients:[],poses:new Set(),tools:new Set(),hotspots:0};
function observe(capture){
  const frames=[],errors=[],tools=new Set(),poses=new Set();
  let checked=0;
  // Pins measured on the working drawings, independent of the board code.
  const pins={scissors:[27,6],gauze_wipe:[13,45],tweezers:[13,51],needle_holder:[50,7],
    pressure_pad:[24,41],support:[18,42],syringe:[5,52],applicator:[13,43],
    heat_map:[29,39],scalpel:[6,50],electrocautery:[4,48],dressing_pad:[7,39],
    tourniquet:[5,28],splint:[11,43],medical_tape:[48,46],bandage:[25,45]};
  function record(){
    const board=document.querySelector('#board');
    if(!board)return;
    const s=PP_TEST.getStep();
    const tool=s.event==='heat'?'heat_map':s.tool;
    const use=board.querySelector('#marks use');
    const art=use?.dataset.art||'';
    const html=board.innerHTML;
    if(/NaN|undefined|Infinity/.test(html))errors.push([tool,'invalid geometry']);
    if(s.down&&use&&use.parentElement.getAttribute('visibility')==='visible'){
      const [x,y]=pins[tool];
      const tip=new DOMPoint(x+use.x.baseVal.value,y+use.y.baseVal.value).matrixTransform(use.getScreenCTM());
      const pointer=new DOMPoint().matrixTransform(use.parentElement.getScreenCTM());
      if(Math.hypot(tip.x-pointer.x,tip.y-pointer.y)>.01)errors.push([tool,art,'displaced tip']);
      checked++;
      if(art.startsWith('working/')){
        tools.add(tool);poses.add(art.slice(8));
        if(!document.getElementById(use.getAttribute('href').slice(1)))errors.push([tool,'missing drawing']);
      }
    }
    if(!capture||html===frames.at(-1)?.html)return;
    frames.push({tool,index:s.index,step:s.step,event:s.event,part:s.returning,held:s.down,
      done:s.advancing,pose:art.split('/').at(-1),html});
  }
  const watcher=new MutationObserver(changes=>{
    if(changes.some(c=>c.target.id==='scene'))record();
  });
  watcher.observe(document.querySelector('main'),{childList:true,subtree:true});
  record();
  window.finishCapture=()=>{
    watcher.disconnect();
    return {checked,errors,poses:[...poses],tools:[...tools],frames,defs:capture?document.querySelector('.plates').innerHTML:''};
  };
}

async function run(b,id,heat=false){
  const page=await load(b,testUrl,{seed:1});
  try{
    await page.setViewportSize({width:1280,height:720});
    const driver=new Driver(page);
    // Give the browser a frame on the target before releasing the grip.
    const up=driver.up.bind(driver);
    driver.up=async()=>{await driver.wait(36);await up()};
    await driver.start(id,1);await driver.admit(id,'P5');
    await page.evaluate(observe,Boolean(out));
    let slipped=false;
    const {state,issue}=await operate(driver,{seed:1,cool:!heat,probe:async(d,s)=>{
      // Trigger one genuine brace interruption to check the helper's hand.
      if(heat&&s.tool==='bandage'&&!slipped&&!s.returning){
        slipped=true;
        if(!s.active)await d.click('tool:bandage');
        await d.move(s.points[0]);await d.down();
        for(let i=6;i<=48;i+=6){
          await d.wait(8);await d.move(s.polyline[i]);
          if((await d.step()).event)break;
        }
        await d.up();return 'delegated';
      }
    }});
    assert.equal(issue,undefined);assert(state.completed);
    const {checked,errors,poses,tools,frames,defs}=await page.evaluate(()=>finishCapture());
    assert.deepEqual(errors,[]);assert.deepEqual(page.errors,[]);
    const required=patients[id-1].tools;
    if(!heat)for(const tool of required)assert(tools.includes(tool),'No working pose '+id+' '+tool+' '+poses.join(','));
    if(out)fs.writeFileSync(path.join(out,(heat?'interrupted':id)+'.json'),JSON.stringify({frames,defs}));
    poses.forEach(name=>result.poses.add(name));tools.forEach(name=>result.tools.add(name));
    result.hotspots+=checked;result.patients.push({id,heat,tools,checked,total:state.score.total});
    console.log('OK',id,heat?'interrupted':'normal',state.score.total,checked,frames.length);
  }finally{await page.close()}
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  try{
    const ids=process.argv.slice(2).map(Number);
    for(const id of ids.length?ids:campaign)await run(b,id);
    if(!ids.length||ids.includes(8))await run(b,8,true);
    result.tools=[...result.tools].sort();result.poses=[...result.poses].sort();
    if(!ids.length){assert.equal(result.tools.length,16);assert.equal(result.poses.length,28)}
    console.log('Checked',result.tools.length,'tools,',result.poses.length,'exposures,',result.hotspots,'contact frames');
    if(out)fs.writeFileSync(path.join(out,'coverage.json'),JSON.stringify(result,null,2)+'\n');
  }finally{await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,800));process.exitCode=1});
