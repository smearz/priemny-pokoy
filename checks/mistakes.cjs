const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  const page=await browser.newPage({viewport:{width:1360,height:800}});
  const errors=[];page.on('pageerror',err=>errors.push(err.stack));page.setDefaultTimeout(3500);
  await page.addInitScript(()=>{Math.random=()=>.51;});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  const click=a=>page.locator('[data-act="'+a+'"]').first().click();
  const wait=ms=>page.waitForTimeout(ms);
  const choose=async name=>{
   for(let j=0;j<28;j++){
    if(await page.locator('.sites').count()){await click('step');continue;}
    const current=await page.locator('#instruments .expected, #instruments .selected').getAttribute('data-act');
    if(current==='tool:'+name&&(name==='syringe'||!await page.locator('.incident').count()))return click(current);
    await click('step');
   }
   throw Error(name);
  };
  const rect=async()=>await page.locator('#board').boundingBox();
  let b;
  const move=(x,y)=>page.mouse.move(b.x+x*b.width/760,b.y+y*b.height/490);
  const down=async(x,y)=>{await move(x,y);await page.mouse.down();};
  const up=()=>page.mouse.up();
  const mistakes=async()=>Number((await page.locator('#stats').innerText()).match(/Ошибки (\d+)/)[1]);
  const start=async id=>{
   await page.keyboard.press('F2');await click('list');await click('patient:'+id);
   await click('step');await click('step');
  };
  const bad=async (tool,gesture)=>{
   await choose(tool);b=await rect();
   const n=await mistakes();
   await gesture();await up();await wait(150);
   assert((await mistakes())>n,tool+' penalty');
   console.log('PASS',tool);
  };
  await start(8);
  await bad('scissors',async()=>{await down(160,235);await move(190,340);});
  await bad('pressure_pad',()=>down(340,235));
  await bad('tourniquet',async()=>{await down(603,406);await move(145,231);await wait(3070);});
  await bad('syringe',()=>click('vial:0'));
  await bad('gauze_wipe',()=>down(86,110));
  b=await rect();await down(244,235);await move(298,235);await up();await wait(100);
  assert.match(await page.locator('#reading').innerText(),/[1-9]\d?%/);
  console.log('PASS partial wipe retained');
  await choose('applicator');b=await rect();
  for(const y of [196,235,274])for(const x of [254,297,340,383,426]){await down(x,y);await up();}
  await wait(100);
  assert.equal(await page.locator('#scene circle[r="22"]').count(),0);
  assert.match(await page.locator('#reading').innerText(),/100%/);
  await down(254,196);await move(292,196);await up();await wait(100);
  assert.equal(await page.locator('#scene circle[r="22"]').count(),2);
  assert.doesNotMatch(await page.locator('#reading').innerText(),/100%/);
  await down(254,235);
  for(let i=0;i<5;i++)await move(i%2?254:426,235);
  await up();await click('refill');
  assert.match(await page.locator('#reading').innerText(),/100%/);
  await bad('applicator',async()=>{await down(340,235);await move(520,235);});
  await bad('scalpel',async()=>{await down(213,235);await wait(680);});
  await bad('tweezers',async()=>{await down(411,230);await move(591,235);});
  await page.locator('.incident').waitFor();
  await click('tool:pressure_pad');b=await rect();await down(238,247);await wait(2330);await up();await wait(950);
  assert.equal(await page.locator('#instruments .selected').getAttribute('data-act'),'tool:tweezers');
  await click('step');
  await bad('electrocautery',async()=>{await down(342,256);await move(330,279);await wait(1590);});
  await page.locator('.incident').waitFor();
  assert.equal(await page.locator('#task p').textContent(),require('../data/dialogue.json').events.heat[1]);
  assert.equal(await page.locator('#instruments .expected span').textContent(),'Схема');
  await click('tool:applicator');b=await rect();
  await down(254,196);for(const [x,y] of [[426,196],[426,235],[254,235],[254,274],[426,274]])await move(x,y);
  await up();await wait(2400);
  assert.equal(await page.locator('#instruments .selected').getAttribute('data-act'),'tool:electrocautery');
  assert.match(await page.locator('#reading').innerText(),/ 0%/);
  const x=+await page.locator('#scene circle[r="17"]').first().getAttribute('cx');
  assert(x<342&&x>315,'Contour position restored');
  await click('step');
  await bad('needle_holder',()=>down(429,282));
  await bad('dressing_pad',async()=>{await down(603,406);await move(340,235);});
  await bad('medical_tape',async()=>{await down(246,147);await move(316,177);});
  await bad('splint',async()=>{await down(603,406);await move(340,318);});
  const prior=await mistakes();
  for(const x of [-130,130]){
    const angle=25*Math.PI/180;
    await down(603+x*Math.cos(angle),406+x*Math.sin(angle));
    await page.keyboard.press('Escape');await up();
    assert.equal(await mistakes(),prior);
  }
  await down(473,406);await up();
  assert.equal(await mistakes(),prior+1);
  await bad('bandage',async()=>{await down(535,235);await move(390,235);});
  await click('step');
  for(let i=0;i<4&&await page.locator('#board').count();i++)await click('step');
  await click('paper:2');await click('branch:0');
  await page.locator('.report').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS recovery, low score, finale');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
