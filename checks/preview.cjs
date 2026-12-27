const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
 const page=await browser.newPage({viewport:{width:+process.env.WIDTH||1360,height:+process.env.HEIGHT||800}});
 page.on('pageerror',err=>console.error(err));page.setDefaultTimeout(3000);
 await page.goto(pathToFileURL(require('path').resolve(__dirname,'../index.html')).href);
 async function shot(n){await page.waitForTimeout(150);await page.screenshot({path:require('node:path').join(require('node:os').tmpdir(),'rr'+n+'.jpg'),quality:90,fullPage:true})}
 async function click(a){await page.locator('[data-act="'+a+'"]').click()}
 await shot('home');await click('list');await shot('list');await click('patient:1');await shot('interview');await click('evidence');await click('present:0');await click('card');await shot('card');
 await click('test:1');await click('dx:1');await click('operate');await shot('op')
 }finally{await browser.close()}
})();
