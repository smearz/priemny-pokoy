'use strict';
// Visual fixtures only. Sequential gameplay and scoring use the unmodified matrix.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const root=path.resolve(process.env.GAME_DIR||'.'),P=require(root+'/data/patients.json'),C=require(root+'/data/dialogue.json').campaign;
const order=C.days.flatMap(d=>d.ids),route=process.argv[2]||'after',variant=process.argv[3]||'',only=new RegExp(process.env.ONLY||'.');
const dest=path.resolve(process.env.UI_OUT||'reports/ui',route);
const frames=variant?variant.split(','):['1280x720','1366x768','1920x1080','2560x1440'].flatMap(x=>[x,x+'-90',x+'-125']);
async function take(browser,spec){
 const [w,h,z=100]=spec.split(/[x-]/).map(Number),zoom=z/100,folder=path.join(dest,spec);
 fs.mkdirSync(folder,{recursive:true});
 // Browser zoom changes both CSS viewport and the physical pixels per CSS pixel.
 const page=await browser.newPage({viewport:{width:Math.round(w/zoom),height:Math.round(h/zoom)},deviceScaleFactor:zoom,
  reducedMotion:process.env.REDUCE?'reduce':'no-preference'});
 const errors=[],requests=[],record=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 page.setDefaultTimeout(25000);
 if(process.env.NOFONTS)await page.route('**/*.ttf',r=>r.abort());
 await page.clock.install({time:new Date(2026,1,1)});await page.clock.pauseAt(new Date(2026,1,1,0,0,2));
 await page.addInitScript(()=>{Math.random=()=>.31});
 const url=pathToFileURL(root+'/index.html').href+'?test=1';
 const enter=async state=>{
   if(state)await page.evaluate(s=>localStorage.setItem('priem-1986.1',JSON.stringify(s)),state);
   await page.goto(url);await page.waitForFunction(()=>window.PP_TEST&&document.querySelector('.intro'));
 };
 const click=async(...codes)=>page.evaluate(codes=>{for(const a of codes){
   const b=document.querySelector('[data-act="'+a+'"]');if(!b||b.disabled)throw Error(a+' missing in '+document.querySelector('main').className);
   b.click();
 }},codes);
 const snap=async name=>{
   if(!only.test(name))return;
   await page.clock.fastForward(64);
   const report=await page.evaluate(async name=>{
     window.scrollTo(0,0);
     await Promise.all([...document.images].map(i=>i.decode()));
     await document.fonts.ready;
     const $=s=>document.querySelector(s),box=e=>{if(!e)return;let {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height].map(t=>+t.toFixed(3))};
     const rect=s=>box($(s)),body=document.documentElement;
     const root=$('#modal[open]')||document;
     // Canvas normalizes CSS Color 4 (including oklab during transitions) to sRGB.
     const pairs=new Map(),swatches=new Map(),canvas=document.createElement('canvas');
     canvas.width=canvas.height=1;
     const ctx=canvas.getContext('2d',{willReadFrequently:true});
     function rgb(value){
       if(!swatches.has(value)){
         ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);
         const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
         swatches.set(value,[r,g,b,a/255]);
       }
       return swatches.get(value);
     }
     function color(e){
       const fg=rgb(getComputedStyle(e).color).slice(0,3);
       let layer=[0,0,0],rest=1;
       for(let p=e;p&&rest>.001;p=p.parentElement){
         const [r,g,b,a=1]=rgb(getComputedStyle(p).backgroundColor);
         layer=layer.map((v,i)=>v+[r,g,b][i]*rest*a);rest*=1-a;
       }
       if(rest>.001)return;
       const lum=c=>c.slice(0,3).map(v=>v/255).reduce((a,v,i)=>a+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),.05);
       const a=lum(fg),b=lum(layer),ratio=Math.max(a/b,b/a),key=fg.join(',')+'/'+layer.map(Math.round).join(',');
       if(!pairs.has(key))pairs.set(key,{pair:key,ratio:+ratio.toFixed(3),example:e.id||e.className||e.tagName});
     }
     let overlaps=[],sizes=new Set,faces=new Set,small=[],clips=[],covered=[],hits=[],fx=new Set;
     for(const e of root.querySelectorAll('body *:not(svg *)')){
       if(!e.getClientRects().length||e.closest('[hidden]')||e.matches('svg,script,style,h1 span,.sr-only'))continue;
       const s=getComputedStyle(e),b=box(e);
       if([...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())){sizes.add(s.fontSize);faces.add(s.fontFamily);if(s.visibility==='visible')color(e)}
       if(s.animationName!=='none'&&parseFloat(s.animationDuration)>0)fx.add(s.animationName);
       if(e.matches('button,summary,input,.guide')){
         const id=e.dataset.act||e.id||e.tagName;
         if((b[2]<39.95||b[3]<39.95)&&!e.matches('.guide input'))small.push([id,b[2],b[3]]);
         if(!e.disabled&&b[1]+b[3]/2<innerHeight&&!e.contains(document.elementFromPoint(b[0]+b[2]/2,b[1]+b[3]/2)))covered.push(id);
         hits.push([id,b]);
       }
       if(e.clientWidth>1&&(e.scrollWidth-e.clientWidth>2&&!['auto','scroll'].includes(s.overflowX)||e.scrollHeight-e.clientHeight>2&&s.overflowY==='hidden'))clips.push([e.id||e.className||e.tagName,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
     }
     let obscured=[],target=window.PP_TEST.getStep(),board=rect('#board');
     if(board&&$('#modal[open]')){
       const [x,y,w,h]=box($('#modal'));
       if(Math.min(x+w,board[0]+board[2])-Math.max(x,board[0])>1&&Math.min(y+h,board[1]+board[3])-Math.max(y,board[1])>1)obscured.push('modal');
     }
     if(board&&!$('#modal[open]')){
       for(const el of document.querySelectorAll('#toast,#tip,#extra,.orders,#options,#task,.opBottom,#debug,#top,#foot,#instruments')){
         if(!el.getClientRects().length)continue;
         const [x,y,w,h]=box(el);
         if(w&&h&&Math.min(x+w,board[0]+board[2])-Math.max(x,board[0])>1&&Math.min(y+h,board[1]+board[3])-Math.max(y,board[1])>1)obscured.push(el.id||el.className);
       }
       if(target)for(const [x,y] of target.points){
         if(y>innerHeight||document.elementFromPoint(x,y)!==$('#board'))obscured.push('target');
       }
     }
     const collides=(left,right)=>{
       const a=rect(left),b=rect(right);
       if(!a||!b)return;
       if([0,1].every(i=>Math.min(a[i]+a[i+2],b[i]+b[i+2])-Math.max(a[i],b[i])>1))overlaps.push(left+' / '+right);
     };
     collides('.opHead h2','#board');collides('.opHead #tip','#board');
     collides('#top','#main');collides('#main','#foot');collides('.trust','.speech');
     collides('.speech','.portrait');collides('.scene section','.hall');collides('.orders','#board');
     collides('.opStage','#tip');collides('#instruments','#board');
     collides('.opStage','.vital');collides('.opHead .label','#top');
     const missing=[...document.fonts].filter(f=>f.status==='error').map(f=>f.family);
     return {name,overlaps,missing,contrast:[...pairs.values()],view:[innerWidth,innerHeight],width:body.scrollWidth,height:body.scrollHeight,sizes:[...sizes],faces:[...faces],small,clips,covered,obscured,board,
       toolbar:rect('#instruments'),trust:rect('.trust'),head:rect('#top'),actions:hits,animation:[...fx],screen:$('main').className};
   },name);
   record.push(report);
   if(!process.env.MEASURE)await page.screenshot({path:path.join(folder,name+'.jpg'),type:'jpeg',quality:88,animations:'disabled',fullPage:name!=='hold',timeout:18000});
 };
 const seed=(day,count,phase='visit',frame=0)=>{
   const completed=order.slice(0,count);
   return {mute:true,music:false,guide:true,completed,lastVisit:completed.at(-1),keepsakes:{8:0},
    week:{version:1,day,phase,frame,records:completed.map((id,i)=>({id,total:[94,73,53,43][i%4],proof:true,independent:4,branch:id===8?0:-1,...(id===8?{paper:0,seam:'self'}:{}),...(id===3?{sheet:0}:{})})),orders:day>2?['copy','sign']:day?['copy']:[]},
    best:Object.fromEntries(completed.map((id,i)=>[id,{total:[94,73,53,43][i%4]}]))};
 };
 const choose=async(id,good=true)=>{
   const p=P[id-1],ix=p.hypotheses.indexOf(p.diagnosis),tx=p.tests.findIndex(t=>t.useful&&t.cost<=p.vouchers);
   await click('test:'+tx,'dx:'+(good?ix:(ix+1)%3));
 };
 const step=()=>page.evaluate(()=>PP_TEST.getStep());
 const seek=async(selector,max=42)=>page.evaluate(({selector,max})=>{
   const act=a=>document.querySelector('[data-act="'+a+'"]').click();
   act('author');
   for(let i=0;i<max;i++){
     const s=PP_TEST.getStep();
     if(!s||Object.entries(selector).every(([k,v])=>s[k]===v)){act('author');return}
     if(document.querySelector('#modal[open]'))throw Error('interlude');
     act('step');
   }
   throw Error('seek failed '+JSON.stringify(selector));
 },{selector,max});
 const start=async id=>page.evaluate(id=>PP_TEST.startPatient(id,{seed:1}),id);
 const needs=names=>names.split(' ').some(n=>only.test(n));
 try{
 await enter();
 if(needs('home roster prologue prologue-0 prologue-1 prologue-2 prologue-3 prologue-4 prologue-5 prologue-6 corridor interview evidence presented truth reply card card-done tutorial tutorial-active author pause exit epilogue keepsake')){
  await snap('home');await click('list');await snap('roster');await click('back','day');
  for(let i=0;i<C.prologueFrames.length;i++){await snap('prologue-'+i);await click('storyNext')}
  await snap('corridor');await click('accept');await snap('interview');await click('question:0');await snap('reply');
  await click('evidence');await snap('evidence');await click('present:1');await snap('presented');
  await click('present:0');await snap('truth');await click('card');await snap('card');await choose(1);await snap('card-done');
  await click('operate');await snap('tutorial');await click('tool:scissors');await snap('tutorial-active');
  await click('author');await snap('author');await click('author','pause');await snap('pause');await click('leave');await snap('exit');await click('close');
  await seek({step:99});await snap('epilogue');await click('gift:1');await snap('keepsake');await click('close');
 }
 if(needs('resume replay restart transition-1 transition-2 transition-3 transition-4 corridor-week summary')){
  await enter(seed(3,8,'dawn'));await snap('resume');await click('restart');await snap('restart');await click('close','list');await snap('replay');
  for(let j=1;j<=4;j++){await enter(seed(j,j*3-1,'dawn'));await click('day');await snap('transition-'+j)}
  await click('storyNext');await snap('corridor-week');
  await enter(seed(2,8,'summary'));await click('day');await snap('summary');
 }
 if(needs('consult compare sheet second-round professor voucher recheck return-visit')){
  await start(9);await snap('consult');await click('evidence','present:'+P[8].evidence.findIndex(v=>v.contradiction));await snap('second-round');
  await click('question:'+P[8].follow.question,'evidence');await snap('compare');await click('prof');await snap('professor');
  await enter(seed(1,4));await click('day','accept','card');await snap('sheet');
  await start(6);await click('card');await choose(6,false);await snap('voucher');await click('operate');await snap('recheck');await click('examine');
  await click('author');await page.evaluate(()=>{for(let i=0;i<15&&!document.querySelector('dialog[open]');i++)document.querySelector('[data-act=step]').click()});
  await click('author');await snap('return-visit');await click('close');
 }
 if(needs('alarm corridor-final aid inspector final-card operation incident syringe sites cautery stitch hold seam splint act act-choice final-grade evening ending-0 ending-1 ending-2 ending-3 complete staffroom memory')){
  await enter(seed(4,13));await click('day');await snap('corridor-final');await click('accept');await snap('alarm');await click('storyNext');await snap('aid');
  await seek({step:99});await snap('inspector');await click('evidence','present:'+P[7].evidence.findIndex(v=>v.contradiction),'card');await choose(8);await snap('final-card');
  await click('operate');await snap('operation');await seek({event:'drop'});await snap('incident');await seek({tool:'syringe'});await snap('syringe');
  await seek({step:7});await snap('sites');await seek({tool:'electrocautery'});await click('tool:electrocautery');await snap('cautery');
  await seek({tool:'needle_holder'});await snap('stitch');
  if(needs('seam hold')){
    await click('tool:needle_holder');await page.clock.fastForward(64);
    for(let i=0;i<2;i++){
      const s=await step();
      await page.mouse.move(...s.points[0]);await page.mouse.down();
      assert((await step()).down,'stitch did not start '+i);
      const ms=Math.round(1000*(s.min*.75+s.max*.25));
      if(!i){await page.clock.fastForward(110);await snap('hold');await page.clock.fastForward(ms-174)}
      else await page.clock.fastForward(ms);
      assert((await step()).down,'stitch released '+i);
      await page.mouse.up();
    }
    assert.equal((await step()).event,'bleeding');await snap('seam');
  }
  await seek({tool:'splint'});await snap('splint');await seek({step:99});
  await snap('act');await click('paper:0');await snap('act-choice');await click('branch:0');await snap('final-grade');await click('next');await snap('evening');await click('tomorrow');
  for(let j=0;j<4;j++){await snap('ending-'+j);if(j===1)await click('tape:1');await click('storyNext')}
  await snap('complete');await click('room');await snap('staffroom');await click('gift:8');await snap('memory');
 }
 if(needs('wrong mistake reset')){
  await start(9);await click('card');await choose(9);await click('operate');await click('tool:scissors');
  const s=await step(),b=await page.locator('#board').boundingBox();
  await page.mouse.click(b.x+b.width*.05,b.y+30);await snap('mistake');
  await click('author','reset');await snap('reset');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log(spec,record.length,'frames');
 }catch(e){console.error(spec,e.message,errors);process.exitCode=1;await page.screenshot({path:path.join(folder,'failure.jpg'),fullPage:true})}
 finally{fs.writeFileSync(path.join(folder,'layout.json'),JSON.stringify({spec,record,errors,requests},null,1));await page.close();}
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{await Promise.all(Array.from({length:Math.min(frames.length,+(process.env.JOBS||2))},async()=>{while(frames.length)await take(browser,frames.shift())}))}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

