'use strict';
// Run separately from the scoring matrix. Actual mouse moves and an unmocked frame clock.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.env.UI_OUT||'reports/ui');
const file=(dir,name)=>pathToFileURL(path.resolve(dir,name)).href;
const data={};
const save=()=>fs.writeFileSync(path.join(out,'bench.json'),JSON.stringify(data,null,2)+'\n');
const rect=selector=>{
  const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();
  return [x,y,width,height];
};
async function visit(browser,dir,width,height){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  page.setDefaultTimeout(20000);
  page.on('pageerror',err=>{throw err});
  await page.goto(file(dir,'index.html')+'?test=1');
  await page.waitForFunction(()=>window.PP_TEST&&document.querySelector('.intro'));
  await page.evaluate(()=>document.fonts.ready);
  return page;
}
async function inspect(browser,dir,width,height){
  const page=await visit(browser,dir,width,height),rows=[];
  for(const id of await page.evaluate(()=>PP_TEST.listPatients().map(p=>p.id))){
    const initial=await page.evaluate(id=>{
      PP_TEST.startPatient(id,{seed:1});PP_TEST.skipTo('operation');
      const s=PP_TEST.getStep();
      return [s.tool,s.points,s.tolerances];
    },id);
    await page.waitForFunction(()=>document.querySelector('#bpm')?.textContent.length);
    const board=await page.evaluate(rect,'#board');
    const {tool,points,tolerances}=await page.evaluate(()=>PP_TEST.getStep());
    if(dir===root){
      assert(await page.evaluate(()=>['background','body','wound-and-organ','overlay'].every(id=>document.querySelectorAll('#board #'+id).length===1)));
      assert(await page.evaluate(()=>PP_TEST.getStep().points.every(([x,y])=>document.elementFromPoint(x,y)===document.querySelector('#board'))));
    }
    await page.evaluate(()=>PP_TEST.skipTo('interview'));
    const trust=await page.evaluate(rect,'.trust');
    rows.push({id,initial,board,tool,points,tolerances,trust});
  }
  await page.close();
  return rows;
}
async function bench(browser,dir){
  const page=await visit(browser,dir,1280,720);
  await page.evaluate(()=>{PP_TEST.startPatient(1,{seed:0});PP_TEST.skipTo('operation')});
  await page.locator('[data-act="tool:scissors"]').click();
  await page.mouse.move(512,301);
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(img=>img.decode()));
    const frame=()=>new Promise(requestAnimationFrame);
    for(let i=0;i<8;i++)await frame();
    window.intervals=[];
    let prev=await frame();
    const record=t=>{window.intervals.push(t-prev);prev=t;if(window.intervals.length<90)requestAnimationFrame(record)};
    requestAnimationFrame(record);
  });
  for(let i=0;i<36;i++){await page.mouse.move(462+i*8,320+Math.sin(i/8)*35);await page.waitForTimeout(10)}
  await page.waitForFunction(()=>intervals.length===90);
  const stats=await page.evaluate(()=>{
    let a=intervals.slice().sort((x,y)=>x-y);
    return {frames:a.length,medianMs:+a[45].toFixed(2),p95Ms:+a[85].toFixed(2),over33ms:a.filter(x=>x>33.4).length,
      long:a.filter(x=>x>50).length,activeFilters:[...document.querySelectorAll('#board,#board *')].filter(e=>getComputedStyle(e).filter!=='none').length,
      texture:getComputedStyle(document.body,'::after').backgroundImage!=='none'||getComputedStyle(document.body,'::before').display!=='none'&&getComputedStyle(document.body,'::before').backgroundImage!=='none'};
  });
  await page.close();return stats;
}
async function styleguide(browser){
  const page=await browser.newPage({viewport:{width:1280,height:840},reducedMotion:'reduce'});
  await page.goto(file(root,'styleguide.html'));
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
  assert.equal(await page.locator('#stamps .stamp').count(),4);
  assert.equal(await page.locator('#states tr').count(),4);
  const tokens=await page.locator('#tokens .row').count();assert(tokens>45);
  const css=b=>b.evaluate(e=>{let s=getComputedStyle(e);return [s.color,s.backgroundColor,s.outlineStyle,s.transitionDuration]});
  const result={tokens,states:[]};
  for(let kind of ['primary','outline','plain','danger']){
    const b=page.locator('#states button.'+kind).first(),base=await css(b);
    await b.hover();const over=await css(b);assert.notDeepEqual(base,over);
    await page.mouse.down();const down=await css(b);await page.mouse.up();
    assert.notEqual(down[1],base[1]);
    await page.keyboard.press('Tab');await b.focus();const focus=await css(b);
    assert.equal(focus[2],'solid');assert.equal(focus[3],'0s');
    result.states.push({kind,base,over,down,focus});
  }
  await page.locator('#open').click();assert(await page.locator('dialog').isVisible());
  await page.locator('dialog button').first().click();assert(!(await page.locator('dialog').isVisible()));
  await page.screenshot({path:path.join(out,'styleguide.jpg'),quality:90,fullPage:true});
  await page.close();return result;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{
    data.guide=await styleguide(browser);save();
    for(const [w,h] of [[1280,720],[1440,960],[1920,1080]]){
      const rows=await inspect(browser,root,w,h);
      assert.equal(new Set(rows.map(r=>JSON.stringify(r.trust))).size,1);
      assert.equal(new Set(rows.map(r=>JSON.stringify(r.board))).size,1);
      data[w+'x'+h]=rows;save();
      if(process.env.BASE_DIR){
        const prev=await inspect(browser,process.env.BASE_DIR,w,h);
        const compare=arr=>arr.map(({trust,...r})=>r);
        assert.deepEqual(compare(rows),compare(prev));
      }
    }
    data.sameGeometry=!!process.env.BASE_DIR;
    if(process.env.BASE_DIR)data.before=await bench(browser,process.env.BASE_DIR);
    data.after=await bench(browser,root);save();
    assert.equal(data.after.activeFilters,0);assert.equal(data.after.texture,false);
    console.log('PASS',data.guide.tokens,'tokens, 14 patients at three sizes',data.before,data.after);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

