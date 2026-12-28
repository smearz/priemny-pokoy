'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'../operations.html')).href;
const out=process.env.SCREEN_DIR;
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto(url+'#8-12');
    await page.waitForSelector('#steps [aria-current]',{timeout:8000});
    assert.match(await page.textContent('#steps [aria-current]'),/Первая дуга/);
    const current=()=>page.inputValue('#seek');
    const before=await current();
    await page.waitForTimeout(600);
    assert.equal(before,await current());
    await page.click('#next');assert.equal(+await current(),+before+1);
    await page.click('#prev');assert.equal(await current(),before);
    await page.click('#play');
    await page.waitForFunction(value=>+document.querySelector('#seek').value>+value+6,before);
    await page.click('#board');
    assert.equal(await page.textContent('#play'),'Пуск');
    const check=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForFunction(()=>['cases','steps'].every(id=>{
        const list=document.getElementById(id);
        const area=list.getBoundingClientRect(),item=list.querySelector('[aria-current]').getBoundingClientRect();
        return item.left>=area.left-1&&item.right<=area.right+1&&item.top>=area.top-1&&item.bottom<=area.bottom+1;
      }),null,{timeout:3500});
      if(name==='album')assert.ok(await page.evaluate(()=>document.querySelector('main').getBoundingClientRect().bottom<=innerHeight));
      if(out)await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
      const broken=await page.evaluate(()=>{
        const missing=[...document.querySelectorAll('#board use')].filter(u=>!document.querySelector(u.getAttribute('href')));
        return [missing.length,document.documentElement.scrollWidth>innerWidth,document.querySelector('#error').hidden,localStorage.length];
      });
      assert.deepEqual(broken,[0,false,true,0]);
    };
    await check('album');
    await page.click('#variant');await page.waitForSelector('#steps [aria-current][title*="перегрева"]');
    await page.setViewportSize({width:390,height:844});
    await check('mobile');
    await page.setViewportSize({width:1280,height:720});
    const buttons=page.locator('#cases button');
    assert.equal(await buttons.count(),14);
    await page.click('#variant');await page.waitForSelector('#steps [aria-current][title*="Первая дуга"]');
    let tested=0;
    for(let i=0;i<14;i++){
      await buttons.nth(i).click();
      await page.waitForSelector('#cases button:nth-child('+(i+1)+')[aria-current]');
      tested+=await page.evaluate(()=>{
        const items=document.querySelectorAll('#steps button');
        for(const b of items){
          b.click();
          if(!b.hasAttribute('aria-current')||!document.querySelector('#board use'))throw Error(b.title);
          for(const u of document.querySelectorAll('#board use')){
            if(!document.querySelector(u.getAttribute('href')))throw Error(u.outerHTML);
          }
        }
        return items.length;
      });
      assert.equal(await page.evaluate(()=>[...document.images].every(img=>img.complete&&img.naturalWidth>0)),true);
    }
    await page.goto(url.split('?')[0]+'?still=1#4-3');
    await page.waitForSelector('#steps [aria-current]');
    await page.emulateMedia({reducedMotion:'no-preference'});
    assert.equal(await page.textContent('#play'),'Пуск');
    await page.goto(url+'#14');
    await page.waitForFunction(()=>+document.querySelector('#seek').value>1);
    assert.deepEqual(errors,[]);
    console.log('PASS album, 14 patients, '+tested+' chapters, interruptions, motion settings, controls, storage');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
