// End-to-end mouse test. Optional environment variables: CHROME_BIN, CASES, WIDTH, HEIGHT, CAPTURE_DIR.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const patients=require('../data/patients.json'),tools=require('../data/tools.json');
const file=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const output=process.env.CAPTURE_DIR;
if(output)fs.mkdirSync(output,{recursive:true});
const errors=[];
async function play(browser,number,dayPage){
 const id=number===9?8:number,p=patients[id-1];
 const page=dayPage||await browser.newPage({viewport:{width:+process.env.WIDTH||1360,height:+process.env.HEIGHT||800}});
 page.setDefaultTimeout(4500);
 page.on('pageerror',e=>errors.push([number,e.stack]));
 page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url());});
 // Expose every scheduled recovery in one run and no recovery on the second finale.
 await page.addInitScript(random=>{Math.random=()=>random},number===9?.999:0);
 const wait=n=>page.waitForTimeout(n);
 const click=a=>page.locator('[data-act="'+a+'"]').first().click();
 async function shot(n){if(output)await page.screenshot({path:path.join(output,number+'-'+n+'.jpg'),fullPage:true,quality:85});}
 let step='';
 try{
  if(dayPage){await click('accept');assert.match(await page.locator('.speech h2').innerText(),new RegExp(p.fullName));}
  else {await page.goto(file);await click('list');await click('patient:'+id);}
  await click('question:0');await click('question:1');await click('prof');await click('evidence');
  const proof=p.evidence.findIndex(v=>v.contradiction);
  if(id===2){await click('present:'+(proof+1)%3);assert.equal(await page.locator('meter').getAttribute('value'),'76');}
  await click('present:'+proof);await click('card');
  await click('test:'+p.tests.findIndex(t=>t.useful));
  await click('dx:'+(id===2?1:p.hypotheses.indexOf(p.diagnosis)));
  if(id===8)assert.equal(await page.locator('.seg .active').first().getAttribute('data-act'),'pressure:soft');
  if(number===8&&!dayPage)await click('pressure:hard');
  await click('operate');
  if(id===2)await click('examine');
  const board=page.locator('#board');await board.waitFor();
  if(number===8&&!dayPage)assert.equal(await page.locator('[data-act=pause]').count(),0);
  else {await click('pause');await click('close');}
  let round=0,shots=0,presses=0,rolls=0;
  while(await board.count()){
    if(++round>35)throw Error('Operation did not end');
    const stage=await page.locator('.opStage b').innerText();
    const tool=await page.locator('#instruments .expected').getAttribute('data-act');
    const name=tool.slice(5);
    const emergency=await page.locator('.incident').count();
    if(name==='syringe'){assert(!emergency);shots++;}
    if(emergency&&(await page.locator('.incident').textContent()).includes('Давление'))assert.equal(name,'pressure_pad');
    if(id===6){
      const late=Number(stage.split(' ')[1])>3;
      assert.equal(await page.locator('#top .date').textContent(),late?p.followUp.when:require('../data/dialogue.json').date);
      if(late)assert.equal(await page.locator('#base image[href="assets/splint.svg"]').count(),0);
    }
    if(id===8&&name==='electrocautery'){
      assert.equal(await page.locator('#base image[href="assets/node.svg"]').getAttribute('width'),'62');
      assert.equal(await page.locator('#task p').textContent(),p.woundCare.gesture);
    }
    if(name==='pressure_pad')presses++;
    if(name==='electrocautery'||name==='applicator')assert(!emergency,'No random heat');
    step=[stage,name,emergency].join(' ');
    console.log(number,step);
    await click(tool);
    const rect=await board.boundingBox();
    const move=([x,y])=>page.mouse.move(rect.x+x*rect.width/760,rect.y+y*rect.height/490);
    async function down(a){await move(a);await page.mouse.down()}
    const up=()=>page.mouse.up();
    async function hold(a,ms){await down(a);await wait(ms);await up();}
    async function trace(pts,ms=0){await down(pts[0]);for(const pt of pts.slice(1)){if(ms)await wait(ms);await move(pt);}await up();}
    const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
    if((id===8||id===1||id===2)&&!emergency)await shot(name);
    if(name==='scissors'){
      if(id===1){
        await down([160,235]);await move([230,235]);await page.keyboard.press('Escape');await up();
        await down([160,235]);await move([230,235]);await page.mouse.click(rect.x+120,rect.y+50,{button:'right'});await up();
        await down([160,235]);await page.mouse.move(0,0);await up();
        await down([160,235]);await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await up();
      }
      await trace([[160,235],[475.8,235]]);
    }else if(name==='scalpel'){
      await trace(seq(21,i=>[213+254.6*i/20,235-Math.sin(Math.PI*i/20)*16]),34);
    }else if(name==='gauze_wipe'){
      await trace([[209,235],[468,235],[209,235],[468,235],[209,235]]);
    }else if(name==='applicator'){
      if(id===2)await trace([[340,235],[500,235]]);
      await trace([[254,196],[426,196],[426,235],[254,235],[254,274],[426,274]]);
    }else if(name==='tweezers'){
      const origin=id===5?[[337,202],[407,245],[272,235]][rolls++]:await page.locator('#scene circle').last().evaluate(el=>[+el.getAttribute('cx'),+el.getAttribute('cy')]);
      const [x,y]=origin;
      await trace([...seq(11,i=>[x+i*8,y]),[603,406]],38);
    }else if(name==='needle_holder'){
      const n=id>=5?4:3;
      for(let j=0;j<n;j++)for(const y of [188,282])await hold([251+j*178/(n-1),y],390);
    }else if(name==='dressing_pad'||name==='splint'){
      const pad=name==='dressing_pad';
      const sized=pad&&(await page.locator('[data-act="adjust:size"]').innerText()).includes('100%');
      if(pad&&dayPage&&id!==1)assert(sized,'The repeat dressing is ready for placement');
      if(pad&&!sized){
        await move([603,406]);await page.mouse.wheel(0,-100);await wait(80);await page.mouse.wheel(0,-100);await wait(80);
        await click('adjust:angle');
      }
      for(let j=0;j<(pad?(sized?0:3):5);j++)await click('tune:-1');
      await trace([[603,406],[340,pad?235:318]]);
    }else if(name==='medical_tape'){
      const n=id===8?4:id>=5?3:2;
      for(const [x,y,v] of [[246,147,223],[434,323,247],[434,147,223],[246,323,247]].slice(0,n))await trace([[x,y],[x,v]]);
    }else if(name==='bandage'||name==='electrocautery'){
      const band=name==='bandage';
      const turns=band?id>=6?3:2:1;
      const pts=seq(turns*42+1,i=>{
        const f=i/(turns*42),a=f*Math.PI*2*turns,r=band?1-.76*f:1;
        return [340+Math.cos(a)*r*(band?195:84),235+Math.sin(a)*r*(band?121:63)];
      });
      if(band)await trace(pts);
      else{await trace(pts.slice(0,22));await wait(890);await trace(pts.slice(21));}
    }else if(name==='syringe'){
      if(id===2){await click('vial:1');await click('vial:0');await hold([217,197],120);}
      await click('vial:'+p.drug);await hold([217,197],1120);
    }else if(name==='tourniquet'){
      await down([603,406]);await move([145,231]);await wait(1530);await up();
    }else if(name==='pressure_pad')await hold([340,235],2210);
    else if(name==='support')await hold([489,222],1630);
    else throw Error(name);
    await page.waitForFunction(([stage,emergency,name])=>{
      const el=document.querySelector('.opStage b');
      return !el||el.innerText!==stage||document.querySelectorAll('.incident').length!==emergency||document.querySelector('#task h3')?.textContent!==name;
    },[stage,emergency,tools[name]?.name||require('../data/dialogue.json').support],{timeout:3200});
  }
  if([3,7,8].includes(id))assert.equal(shots,1);
  if(id===7)assert.equal(presses,2);
  if(id===5)assert.equal(rolls,3);
  if(id===8)await click('branch:'+(number===9?1:0));
  const result=await page.locator('.report h2').innerText();
  const total=+result.split(' ')[0];
  const grade=[50,72,90].filter(v=>total>=v).length;
  assert.equal(await page.locator('.wrapup blockquote').innerText(),(number===9?p.pretty:p.epilogues)[grade]);
  assert(total>=0&&total<=100);
  if(id===2)assert(total<88);
  await shot('end');
  await click('next');
  if(dayPage){console.log('PASS day',number,total);return;}
  await page.reload();await click('list');
  assert((await page.locator('[data-act="patient:'+id+'"]').innerText()).includes('· '+total));
  assert.equal(await page.locator('#board').count(),0);
  console.log('PASS',number,total);
 }catch(e){
  await shot('error');
  errors.push([number,step,e.message,await page.locator('main').innerText()]);
 }finally{if(!dayPage)await page.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  if(process.env.DAY){
    const shift=await browser.newPage({viewport:{width:1440,height:900}});
    shift.setDefaultTimeout(4500);
    await shift.addInitScript(()=>{Math.random=()=>.025;});
    await shift.goto(file);
    await shift.locator('[data-act="length:3"]').click();await shift.locator('[data-act=day]').click();
    for(const n of [1,2,8]){await play(browser,n,shift);if(errors.length)throw Error(JSON.stringify(errors));}
    await shift.locator('main.summary').waitFor();
    assert.equal(await shift.locator('.summary .row').count(),3);
    assert.match(await shift.locator('.summary .note').innerText(),/Сами всё знаете/);
    assert.equal(await shift.locator('.summary .gift').count(),3);
    console.log('PASS full day');
    return;
  }
  const ids=(process.env.CASES||'1,2,3,4,5,6,7,8,9').split(',').map(Number);
  while(ids.length)await Promise.all(ids.splice(0,3).map(n=>play(browser,n)));
  if(errors.length){console.error(errors);process.exitCode=1;}
 }finally{await browser.close();}
})();
