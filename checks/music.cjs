const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const local = pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async () => {
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.stack));
    page.on('response',resp=>{if(resp.status()>=400)errors.push([resp.url(),resp.status()]);});
    page.setDefaultTimeout(10000);
    await page.addInitScript(()=>{
      window.contexts=0;
      const Base=window.AudioContext;
      window.AudioContext=class extends Base {
        constructor(...args){super(...args);window.contexts++;}
      };
    });
    const target=process.env.GAME_URL||local;
    await page.goto(target);
    const click=a=>page.locator('[data-act="'+a+'"]').first().click();
    const music=page.locator('[data-act=music]');
    await music.waitFor();
    assert.equal(await page.evaluate(()=>window.contexts),0);
    assert.equal(await page.locator('#errors').innerText(),'');
    await page.evaluate(async()=>Promise.all(Array.from(document.images,img=>img.decode())));
    if(process.env.MENU_CAPTURE)await page.screenshot({path:process.env.MENU_CAPTURE,quality:91,fullPage:true});
    // Render more than a full cycle in accelerated time, using the game's own scheduler.
    const result=await page.evaluate(async preview=>{
      const settings=window.GAME_DATA.balance.music;
      const sr=22050;
      const duration=48*3*60/settings.tempo+3;
      const render=async screen=>{
        const offline=new OfflineAudioContext(1,Math.ceil(sr*duration),sr);
        let now=0,tick;
        const clock=new Proxy(offline,{get(obj,key){
          if(key==='currentTime')return now;
          const v=obj[key];return typeof v==='function'?v.bind(obj):v;
        }});
        const orig=window.setInterval;
        try{
          window.setInterval=fn=>{tick=fn;return 0;};
          const music=createClinicMusic(clock,offline.destination,settings);
          music.set(true,screen,false);
          for(now=.14;now<duration;now+=.14)tick();
        }finally{window.setInterval=orig;}
        const pcm=(await offline.startRendering()).getChannelData(0);
        let peak=0,power=0,min=1;
        for(let i=0;i<pcm.length;i++){
          peak=Math.max(peak,Math.abs(pcm[i]));
          power+=pcm[i]**2;
        }
        for(let i=0;i+sr<pcm.length;i+=sr){
          let p=0;for(let j=i;j<i+sr;j++)p+=pcm[j]**2;
          min=Math.min(min,Math.sqrt(p/sr));
        }
        return {peak,rms:Math.sqrt(power/pcm.length),min,clip:preview&&screen==='menu'?Array.from(pcm.slice(0,10*sr),n=>Math.round(n*32767)):[]};
      };
      return {duration,sr,menu:await render('menu'),operation:await render('operation')};
    },!!process.env.AUDIO_PREVIEW);
    if(process.env.AUDIO_PREVIEW){
      const samples=result.menu.clip,buf=Buffer.alloc(44+2*samples.length);
      buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);
      buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);
      buf.writeUInt32LE(result.sr,24);buf.writeUInt32LE(2*result.sr,28);
      buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(buf.length-44,40);
      samples.forEach((v,i)=>buf.writeInt16LE(v,44+i*2));fs.writeFileSync(process.env.AUDIO_PREVIEW,buf);
    }
    delete result.menu.clip;
    console.log(result);
    assert(result.menu.peak<.93&&result.menu.min>.001);
    assert(result.operation.rms<result.menu.rms*.65&&result.operation.min>.0005);
    await page.evaluate(()=>{
      const create=window.createClinicMusic;
      window.createClinicMusic=(...args)=>{
        const controller=create(...args);
        return {set(...options){window.mixOptions=options;controller.set(...options);}};
      };
    });
    const checkMix=async (...expected)=>assert.deepEqual(await page.evaluate(()=>window.mixOptions),expected);
    await click('list');await checkMix(true,'menu',false);
    await click('music');await checkMix(false,'menu',false);
    await click('patient:1');await checkMix(false,'interview',false);
    await click('music');await checkMix(true,'interview',false);
    await click('pause');await checkMix(true,'interview',true);
    await click('close');await checkMix(true,'interview',false);
    await click('evidence');await click('present:0');await click('card');
    await click('test:1');await click('dx:1');await click('operate');await checkMix(true,'operation',false);
    await click('mute');await checkMix(false,'operation',false);
    await click('mute');await checkMix(true,'operation',false);
    await click('music');await checkMix(false,'operation',false);
    assert.equal(await page.evaluate(()=>window.contexts),1);
    await page.reload();await music.waitFor();
    assert.equal(await music.getAttribute('aria-pressed'),'false');
    assert.deepEqual(errors,[]);
    console.log('PASS soundtrack, ducking, mute, persistence and page assets');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
