const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const patients=require('../data/patients.json'),D=require('../data/dialogue.json');
const file=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const output=process.env.CAPTURE_DIR;
if(output)fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.stack));
  page.setDefaultTimeout(4000);
  await page.addInitScript(()=>{Math.random=()=>0;});
  const el=sel=>page.locator(sel);
  const click=a=>el('[data-act="'+a+'"]').first().click();
  const practice=async id=>{
    await page.keyboard.press('F2');await click('list');await click('patient:'+id);await page.keyboard.press('F2');
  };
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('priem-1986.1')));
  const seed=async data=>{
    await page.evaluate(data=>localStorage.setItem('priem-1986.1',JSON.stringify(data)),data);
    await page.reload();await el('.intro').waitFor();
  };
  async function shot(n){
    await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
    if(output)await page.screenshot({path:path.join(output,n+'.jpg'),quality:90,fullPage:true});
  }
  async function finish(){
    if(!await el('#debug').isVisible())await click('author');
    for(let i=0;i<30&&await el('#board').count();i++)await click('step');
    await click('author');
  }
  await page.goto(file);
  await practice(5);await click('card');
  assert.match(await el('[data-act="test:4"]').textContent(),/Гастроскопия.*больнице/);
  await click('test:1');await click('dx:'+patients[4].hypotheses.indexOf(patients[4].diagnosis));await click('operate');
  assert.equal(await el('#top .brand span').textContent(),D.hospital);
  assert.equal(await el('#base image[href="assets/roll.svg"]').count(),0);
  assert.equal(await el('#base ellipse').count(),1);
  await seed({completed:[1,2,3,4,5,6,7,8],seen:['scissors'],mute:true});
  await click('room');
  assert.equal(await el('.gift').count(),7);
  await click('back');
  await practice(8);await click('question:0');await click('evidence');
  assert.match(await el('.recalled').innerText(),/журналом/);
  await click('present:0');
  assert.equal(await el('.trust b').innerText(),'100');
  assert.match(await el('.reply').innerText(),/в мае/);
  await shot('clue');
  await click('present:1');await click('card');
  assert.equal(await el('.seg .active').innerText(),D.pressures.soft);
  await click('test:0');await click('test:1');await click('dx:2');await shot('analysis');await click('operate');
  assert.equal(await el('#instruments.choosing').count(),1);
  assert(!((await el('#scene').textContent()).includes(D.pick)));
  const tray=()=>el('#instruments button').evaluateAll(nodes=>nodes.map(b=>b.dataset.act));
  const order=await tray();
  await shot('independent');
  assert.deepEqual(order,['tool:scissors']);
  await click('help');
  assert.equal(await el('#extra .mini').count(),1);
  await click('author');
  assert.match(await el('#stats').innerText(),/Ошибки 0/);
  for(let i=0;i<3;i++)await click('step');
  assert.deepEqual(await tray(),['tool:scissors','tool:pressure_pad','tool:tourniquet']);
  assert.equal(await el('.incident').count(),1);
  assert.equal(await el('#instruments .expected').getAttribute('data-act'),'tool:pressure_pad');
  assert.equal(await el('.vials').count(),0);
  const drop=patients[7].complications.find(c=>c.type==='drop');
  assert.equal(drop.probability,1);
  assert((await el('.incident').textContent()).includes(drop.cause));
  assert.equal(await el('#task p').textContent(),drop.action);
  await click('step');
  assert.equal(await el('#risk').textContent(),D.events.drop[1]);
  assert.equal(await el('.vials .checked').count(),1);
  await click('step');
  assert.equal(await el('.opStage b').innerText(),'Шаг 5 / 16');
  await finish();await click('paper:2');await click('branch:0');
  await click('gift:8');assert.equal(await el('.memory h3').innerText(),patients[7].keepsake.title);
  await click('close');await click('next');await page.reload();await click('room');
  assert.equal(await el('.gift').count(),8);
  await seed({...await saved(),completed:patients.map(p=>p.id)});
  await click('room');
  assert.equal(await el('.gift').count(),patients.length);await shot('room');
  for(const p of patients){
    await click('gift:'+p.id);
    assert.equal(await el('.memory p').innerText(),p.keepsake.note);
    assert.equal(await el('.staffroom blockquote').textContent(),p.keepsake.line);
    assert((await el('.memory img').evaluate(async img=>{await img.decode();return img.naturalWidth;}))>0);
    if(p.id===3)await shot('newspaper');
    await click('close');
  }
  await page.setViewportSize({width:390,height:844});await shot('narrow');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1280,height:720});
  await click('back');await practice(8);await click('card');
  await click('dx:1');await click('operate');
  assert.equal(await el('#modal[open]').count(),1);await click('recheck');
  assert(await el('[data-act=recheck]').isDisabled());await click('examine');
  await finish();await click('paper:2');await click('branch:1');
  assert.match(await el('.diagnosisNotes').innerText(),/−9.*−9/);
  await click('next');await page.reload();await click('room');
  assert.equal(await el('.gift').count(),patients.length);await click('gift:8');
  assert.equal(await el('.memory h3').innerText(),patients[7].alternate.title);
  await shot('journal');await click('close');
  console.log('PASS migration, legacy journal and fourteen illustrated items, both journal choices, evidence, diagnostic effects and deductions');
  await seed({length:3,guide:false,mute:true,seen:['scissors'],practice:{scissors:2}});
  await click('day');await click('skipIntro');await click('accept');await click('evidence');await click('present:0');await click('card');
  await click('dx:1');await click('operate');await click('examine');
  assert.deepEqual(await tray(),['tool:scissors']);
  assert.equal(await el('#extra .mini').count(),1);
  await click('help');assert.equal(await el('#task h3').innerText(),D.own);
  await click('help');assert.match(await el('#task h3').innerText(),/ножницы/);
  await finish();await click('next');await shot('desk1');
  assert.equal(await el('.hall .gift').count(),1);
  await click('gift:1');await click('close');await click('accept');
  await click('author');await click('step');await click('step');await finish();await click('next');await shot('desk2');
  assert.equal(await el('.summary .gift').count(),2);
  await click('tomorrow');await click('storyNext');
  // Advance eleven appointments by author controls, testing each chapter break.
  await click('author');
  for(let j=0;j<11;j++){
    await click('skip');
    if([2,5,8].includes(j)){await click('tomorrow');await click('storyNext');}
  }
  await click('author');
  await click('accept');await click('storyNext');
  assert.equal(await el('[data-act=delegate]').count(),0);
  assert.match(await el('#foot').textContent(),/Первая помощь/);
  await click('author');await click('step');await click('step');await click('author');
  await click('card');await click('test:1');await click('dx:2');await click('operate');
  await click('author');
  for(let i=0;i<34&&!await el('[data-act=delegate]').count();i++)await click('step');
  await click('author');
  assert.equal(await el('[data-act=delegate]').textContent(),D.handOverNurse);
  await click('delegate');await el('.opStage b').filter({hasText:'Шаг 15 / 16'}).waitFor();
  assert.equal((await saved()).practice.pressure_pad,undefined);
  await finish();await click('paper:2');await click('branch:1');await click('next');
  assert.equal(await el('.summary .gift').count(),0);await click('tomorrow');
  assert.equal(await el('.diary').innerText(),D.campaign.files[2]+' '+D.diary[1]);await shot('finish');
  await click('leave');await click('author');await click('reset');await click('erase');
  assert.deepEqual((await saved()).keepsakes,{});
  assert.equal(await el('[data-act=room]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS hints, delegation, corridor, summary and reset');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
