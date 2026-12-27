const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..'),file=pathToFileURL(path.join(root,'index.html')).href;
const error=[];
const P=require('../data/patients.json');
const vm=require('node:vm');
const context={window:{}};
for(const name of ['dialogue','tools','balance','patients']){
 const src=fs.readFileSync(path.join(root,'data',name+'.js'),'utf8');
 vm.runInNewContext(src,context);
 assert.deepEqual(JSON.parse(JSON.stringify(context.window.GAME_DATA[name])),require('../data/'+name+'.json'));
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(4500);page.on('pageerror',e=>error.push(e.stack));
  const click=a=>page.locator('[data-act="'+a+'"]').first().click();
  const scene=s=>page.locator('main.'+s).waitFor();
  const screenshot=async n=>{await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));if(process.env.CAPTURE_DIR)await page.screenshot({path:path.join(process.env.CAPTURE_DIR,n+'.jpg'),quality:90,fullPage:true});};
  // Mock responses locally, including a deliberately invalid field, a syntax error, and a valid edit.
  await page.route('http://game.test/**',async route=>{
    const f=new URL(route.request().url()).pathname.slice(1);
    if(f==='data/dialogue.json')return route.fulfill({json:{...require('../data/dialogue.json'),start:'Проверка загрузки'}});
    if(f==='data/patients.json')return route.fulfill({json:[{...P[0],tools:['missing']},...P.slice(1)]});
    if(f==='data/balance.json')return route.fulfill({body:'{"weights": [}',contentType:'application/json'});
    return route.fulfill({path:path.join(root,f)});
  });
  await page.goto('http://game.test/index.html');await scene('menu');
  const warnings=await page.locator('#errors').innerText();
  assert.match(warnings,/patients.json.*tools/);assert.match(warnings,/balance.json/);
  assert.match(await page.locator('.intro').innerText(),/Проверка загрузки/);
  console.log('PASS HTTP data, syntax and field errors');
  await page.goto(file);await scene('menu');assert.equal(await page.locator('#errors').innerText(),'');
  await screenshot('small');
  await click('length:5');await click('mute');await click('day');
  await screenshot('hall');
  await click('author');
  for(const id of [1,2,3,4,8]){
    await scene('corridor');
    assert.match(await page.locator('h3').innerText(),new RegExp(P[id-1].name));
    await click('accept');await scene('interview');
    if(id===1)assert.equal(await page.locator('[data-act=card]').count(),0);
    await click('step');await scene('card');await click('step');await scene('operation');
    assert.equal(await page.locator('#board').count(),1);
    assert.equal(await page.locator('#instruments .expected').getAttribute('data-act'),'tool:'+P[id-1].tools[0]);
    await click('zones');
    if(id===1){assert(await page.locator('#zones *').count()>0);await screenshot('author');}
    await click('pressure:hard');assert.equal(await page.locator('[data-act=pause]').count(),0);
    await click('pressure:soft');await click('pause');await click('close');
    if(id===3){await click('skip');continue;}
    for(let i=0;i<30&&await page.locator('#board').count();i++)await click('step');
    await scene('epilogue');
    if(id===8){
      await click('branch:1');await click('leave');
      assert.equal(await page.locator('#modal[open] h2').innerText(),require('../data/dialogue.json').exitDay);
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('priem-1986.1')).days),0);
      await click('close');
    }
    await click('next');
  }
  await scene('summary');await screenshot('summary');
  assert.equal(await page.locator('.summary .row').count(),5);
  await click('home');await page.reload();await scene('menu');
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('priem-1986.1')));
  assert.equal(save.days,1);assert.deepEqual(save.completed,[1,2,4,8]);assert(save.mute);
  assert.equal(save.pressure[8],'soft');
  await click('author');await click('reset');await click('erase');await click('author');
  const reset=await page.evaluate(()=>JSON.parse(localStorage.getItem('priem-1986.1')));
  assert.equal(reset.days,0);assert.deepEqual(reset.completed,[]);assert(!reset.mute);
  console.log('PASS shift, author controls, storage, reset');
  await page.evaluate(()=>localStorage.setItem('priem-1986.1','{bad'));
  await page.reload();await scene('menu');assert.equal(await page.locator('#errors').innerText(),'');
  await page.evaluate(()=>localStorage.setItem('priem-1986.1',JSON.stringify({
    completed:[2],best:{2:{total:99,grade:3}},pressure:{1:'legacy',2:'soft'},days:'legacy',volume:'high'
  })));
  await page.reload();await scene('menu');await click('length:3');
  const repaired=await page.evaluate(()=>JSON.parse(localStorage.getItem('priem-1986.1')));
  assert.deepEqual(repaired.pressure,{2:'soft'});assert.equal(repaired.best[2].total,99);
  assert.equal(repaired.days,0);assert.equal(repaired.volume,require('../data/balance.json').volume);
  await click('lesson');await click('question:0');
  await page.locator('[data-act=evidence]').click({clickCount:3,delay:35});
  assert.equal(await page.locator('.paperChoice:enabled').count(),3);
  assert.equal(await page.locator('.trust b').innerText(),'100');
  assert.equal(await page.locator('.speech blockquote').textContent(),P[0].story);
  await click('present:0');await click('card');
  await click('test:2');await click('dx:1');await click('operate');await screenshot('desk');
  await click('leave');await click('close');await click('leave');await click('home');
  await scene('menu');
  assert.equal(await page.locator('#board,#scene,#instruments,#bpm').count(),0);
  await page.waitForTimeout(1000);assert.deepEqual(error,[]);
  console.log('PASS exit, menu cleanup');
 }finally{await browser.close();}
})().catch(err=>{console.error(err,error);process.exitCode=1;});
