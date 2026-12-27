'use strict';
window.startOperation=function({main,$,session:s,D,B,T,btn,img,listen,sound,store,save,riskText,visitHeader,paused,zones,stats,finish}){
  const p=s.p,C=[340,235],tray=[603,406],tableTools=p.tools;
  const effects=new Set(s.tests.map(i=>p.tests[i].effect));
  const rolls=[[272,235],[407,245],[337,202]];
  const canDelegate=()=>s.finale&&!event&&!save.practice[id]&&!active;
  const later=()=>p.followUp&&s.step>=p.followUp.after;
  const nurseTask=()=>is('scissors','pressure_pad','gauze_wipe','dressing_pad','medical_tape','bandage');
  const eventGuide=type=>type==='drop'?D.dropControl:D.events[type][1];
  const heatMap=()=>event?.type==='heat';
  const toolIcon=a=>a==='applicator'&&heatMap()?'heat_map':a;
  const toolLabel=a=>D.toolNames[toolIcon(a)];
  let afterDrop=false;
  const choose=()=>!help&&!event&&!active;
  const learned=()=>save.practice[id]||0;
  // A fixed tray keeps ordinary instruments in place when support is needed.
  const trayTools=Object.keys(T).filter(a=>tableTools.includes(a));
  const scale=B.stepDifficulty[p.difficulty-1]||1;
  const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
  const dist=([x,y],[a,b])=>Math.hypot(x-a,y-b);
  const at=([x,y],[a,b],t)=>[x+(a-x)*t,y+(b-y)*t];
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const circles=(x,y,r,fill,stroke='none',w=3)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const rect=(x,y,w,h,fill,stroke='none',dash='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="4" stroke-dasharray="'+dash+'"/>';
  const path=(pts,color,width,dash='')=>pts.length<2?'':'<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'" stroke-linecap="round" stroke-linejoin="round"/>';
  const text=(x,y,t,fill='var(--light)',size=20)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+fill+'" font-weight="bold" font-size="'+size+'">'+t+'</text>';
  const image=(name,x=380,y=245,w=760,h=490)=>'<image href="assets/'+name+'.svg" x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'"/>';
  const g=(str,transform,id='')=>'<g transform="'+transform+'" id="'+id+'">'+str+'</g>';
  const move=pt=>'translate('+pt.join(' ')+')';
  const dim='var(--ink)',cream='var(--light)',gold='#ffcf47',green='#4bf4ba',red='#aa211c';
  const marker=(pt,label='',r=16,color=gold)=>circles(...pt,r,color,dim,4)+(label?text(pt[0],pt[1]+6,label,dim,18):circles(...pt,4,dim));
  const spot=pt=>circles(...pt,B.guideRadius+7,'none',cream,3)+marker(pt);
  const line=(a,b,n='')=>path([a,b],dim,8)+path([a,b],cream,4,'11 9')+rect(b[0]-11,b[1]-11,22,22,cream,dim)+marker(a,n);
  const toolOf=id=>id==='support'?{name:D.support,gesture:D.support,hint:D.supportHint,seconds:B.supportSeconds,tolerance:B.supportTolerance,sound:'rub',penalty:1}:T[id];
  const result=()=>tableTools.slice(0,s.step);
  const has=id=>result().includes(id);
  const is=(...tools)=>tools.includes(id);
  const isGauge=()=>is('tourniquet','needle_holder','syringe','pressure_pad','support');
  const held=()=>down?.start!=null?Math.max(0,performance.now()/1000-down.start):0;
  let id,t,tol,z,down=null,active=false,event=null,interrupted=null,help=false;
  let message='',messageUntil=0,advance=null,frame,closed=false,previous=performance.now(),used=0,beep=0,monitor=-1,statAt=0,flash=0;
  let performed=[],fixed=[],dirty=false,monitorDrop=false;
  main.innerHTML='<div class="opHead"><div><span class="label">'+D.phases[2]+' / № '+String(p.id).padStart(2,'0')+'</span><h2>'+p.name+'</h2></div><div class="opStage"></div><div class="vital"><svg viewBox="0 0 124 40"><path d="M0 22H22L28 18L36 24L41 22H49L55 33L61 4L66 34L73 22H85L94 16L100 22H124"/></svg><span>'+D.pulse+'<b id="bpm"></b></span></div></div>'+
    '<div class="desk"><nav id="instruments"></nav><div class="field"><div class="workArea"><svg id="board" viewBox="0 0 760 490" xmlns="http://www.w3.org/2000/svg"><g id="base"></g><g id="scene"></g><g id="zones"></g><g id="marks"></g></svg><div id="toast" role="status"></div></div><div id="meter" title="'+D.disclaimer+'"><div id="reading"></div><div class="track"><div id="safe"></div><i id="bar"></i></div></div></div><aside class="orders"><div id="task"></div><div id="options"></div><div id="extra"></div><div class="smallButtons">'+btn('help',D.help,'plain')+btn('cancel',D.cancel,'plain')+'</div></aside></div><div class="opBottom"><div id="risk"></div><small>'+D.instrumentNote+'</small></div>';
  const board=$('#board'), bar=$('#bar'),read=$('#reading'),safe=$('#safe'),toast=$('#toast');
  const blood=[[243,232],[294,218],[339,244],[389,227],[440,243]];
  const coating=seq(3,i=>seq(5,j=>[C[0]+(j-2)*43,C[1]+(i-1)*39])).flat();
  const dimensions={dressing_pad:[244,114],splint:[310,46],tourniquet:[54,142]};
  const loc={dressing_pad:C,splint:[340,318],tourniquet:[145,231],pressure_pad:C,syringe:[217,197],support:[489,222]};
  function curve(n,fn){return seq(n+1,i=>fn(i/n));}
  function init(tool){
    id=tool;t=toolOf(id);tol=t.tolerance*scale;active=false;down=null;used=s.time;
    if(is('electrocautery')&&p.woundCare)t={...t,...p.woundCare};
    if(heatMap())t={...t,name:D.heatMap,gesture:D.heatMap,hint:D.heatHint,lesson:''};
    help=s.lesson||!learned()||afterDrop;
    if(is('support')&&effects.has('steady'))t={...t,seconds:t.seconds*.55};
    if(is('pressure_pad')&&(effects.has('press')||effects.has('vessel')))t={...t,seconds:t.seconds*.65};
    if(is('tweezers')&&(effects.has('xray')||effects.has('xrayArea')))t={...t,extract:t.extract*.7};
    if(is('scalpel','tweezers','electrocautery')&&effects.has('vessel'))tol*=1.22;
    if(is('applicator')&&(effects.has('focus')||effects.has('focusScan')))t={...t,dose:t.dose*1.45};
    z={index:0,hot:0,lock:false,size:t.scale||1,angle:t.angle||0,mode:id==='splint'?'angle':'size',
      jet:false,dose:t.dose,spots:[],wipes:blood.map(()=>0),pts:[],progress:0,lastMark:null,bleed:false};
    if(is('applicator'))z.pts=coating;
    if(is('syringe')&&effects.has('ampoule'))z.jet=true;
    if(is('dressing_pad')&&learned()&&!s.lesson){z.size=1;z.angle=0;}
    if(is('needle_holder')){
      const pairs=t.pairs+(p.difficulty>=B.extraStitch?1:0);
      z.pts=seq(pairs,i=>[[251+178*i/(pairs-1),188],[251+178*i/(pairs-1),282]]).flat();
    }
    if(is('medical_tape')){
      const n=clamp(t.strips+(p.difficulty>=B.extraTape?1:0)+(p.id===8?1:0),2,4);
      z.pts=[[[246,147],[246,223]],[[434,323],[434,247]],[[434,147],[434,223]],[[246,323],[246,247]]].slice(0,n);
    }
    if(is('scissors'))z.pts=curve(64,f=>[160+315*f,C[1]]);
    if(is('scalpel'))z.pts=curve(54,f=>[213+254*f,C[1]-Math.sin(f*Math.PI)*16]);
    if(is('bandage','electrocautery')){
      z.turns=is('bandage')?t.turns+(p.difficulty>=B.bandMore?1:0):1;
      z.pts=curve(z.turns*140,f=>{
        const angle=Math.PI*2*z.turns*f;
        const radius=is('bandage')?1-.76*f:1;
        return [340+radius*Math.cos(angle)*(is('bandage')?195:84),235+radius*Math.sin(angle)*(is('bandage')?121:63)];
      });
    }
    if(is('tweezers')){
      z.origin=p.object==='roll'?rolls[0]||C:p.object==='stamp'?[399,249]:C;
      z.pos=z.origin;
    }
  }
  function begin(){
    if(s.step>=tableTools.length){finish();return;}
    init(tableTools[s.step]);message='';
    if(s.step===p.followUp?.after){
      visitHeader();
      $('.opHead .label').textContent=p.followUp.label+' / № '+String(p.id).padStart(2,'0');
    }
    refresh();
  }
  function layout(){
    const available=s.lesson?[...new Set(tableTools.slice(0,s.step+1))]:trayTools.slice();
    if(!available.includes(id))available.push(id);
    const nav=$('#instruments');
    nav.className=trayTools.length>=9?'many':'';
    nav.classList.toggle('choosing',choose());
    nav.innerHTML=available.map(a=>{
      const name=a===id?t.name:toolOf(a).name;
      return btn('tool:'+a,img('tools/'+toolIcon(a))+'<span>'+toolLabel(a)+'</span>',
        a===id?(active?'selected':'expected'):'','title="'+name+'" aria-label="'+name+'"');
    }).join('');
    $('.opStage').innerHTML='<b>'+D.step+' '+(s.step+1)+' / '+tableTools.length+'</b><div>'+tableTools.map((a,i)=>'<i class="'+(s.step===i?'current':i<s.step?'finished':'')+'"></i>').join('')+'</div>';
    const upcoming=p.complications.find(c=>c.after===s.step+1);
    $('#risk').innerHTML=s.risk?(event?D.recoveryGuide:upcoming?'<b>'+D.riskSigns[upcoming.type]+'</b> · '+eventGuide(upcoming.type):'<b>'+D.risk+'</b> · '+riskText()):D.pressure+' · '+D.pressures[s.pressure];
    if(s.examined&&s.step===0&&!event)$('#risk').textContent=D.exam+' · '+p.diagnosis+'. '+riskText();
    if(is('electrocautery'))$('#risk').textContent=D.hotGuide;
    if(afterDrop)$('#risk').textContent=D.events.drop[1];
    if(s.step===p.followUp?.after&&!event)$('#risk').textContent=p.followUp.note;
    const goal=choose()&&(learned()===1||is('syringe','support'))?t.gesture:D.own;
    $('#task').innerHTML=choose()?'<div class="label">'+D.goal+'</div><h3>'+goal+'</h3><p>'+D.look+'</p>':(event?'<div class="incident"><b>'+D.emergency+'</b><br>'+D.events[event.type][0]+'</div>':'')+'<div class="label">'+(active?D.chosen:D.select)+'</div><h3>'+t.name+'</h3><p>'+(event?eventGuide(event.type):t.gesture)+'</p>';
    const sized=is('dressing_pad')&&learned()&&!s.lesson&&aligned();
    const multi=is('tweezers')&&p.object==='roll';
    const prepared=is('syringe')&&effects.has('ampoule')&&z.jet;
    const prompt=prepared?D.preparedShot:sized?D.sizeReady:t.hint;
    $('#extra').innerHTML=(multi?'<p class="rolls">'+(rolls.length>1?D.chooseRoll+' · ':'')+D.remaining+' '+rolls.length+'</p>':'')+
      (help?'<div class="mini"><b>'+D.tamara+'</b>'+(!prepared&&(s.lesson||!learned())?t.lesson||'':'')+'<p>'+prompt+'</p></div>':'')+
      (canDelegate()?btn('delegate',nurseTask()?D.handOverNurse:D.handOver,'outline compact','title="'+(nurseTask()?D.teamworkNurse:D.teamwork)+'"'):'');
    $('[data-act=help]').textContent=help?D.hideHelp:D.help;
    options();cursor();
  }
  function options(){
    let content='';
    if(choose()){ $('#options').innerHTML='';return; }
    if(is('dressing_pad','splint')){
      content='<div class="label">'+D.wheel+'</div><div class="seg">'+(is('splint')?'':btn('adjust:size',D.scale+' '+Math.round(z.size*100)+'%',z.mode==='size'?'active':''))+btn('adjust:angle',D.turnShort+' '+z.angle+'°',z.mode==='angle'?'active':'')+'</div><div class="tune">'+btn('tune:-1','−','outline compact')+btn('tune:1','+','outline compact')+'<b>'+(aligned()?D.angleOk:D.aim+' '+(is('splint')?'0°':'100% · 0°'))+'</b></div>';
    }
    if(is('syringe')){
      content='<div class="rx">'+D.prescription+' — <b>'+D.drugs[p.drug]+'</b></div><div class="vials">'+D.drugs.map((drug,i)=>btn('vial:'+i,'<i></i>'+drug,z.jet&&i===p.drug?'checked':'')).join('')+'</div>';
    }
    if(is('applicator')&&z.dose<=0)content=btn('refill',D.refill,'primary');
    $('#options').innerHTML=content;
  }
  let pointer=null;
  function cursor(){
    pointer=null;
    $('#marks').innerHTML=active?circles(28,-29,21,cream,dim,2)+image('tools/'+toolIcon(id),28,-29,32,32):'';
    $('#marks').setAttribute('visibility','hidden');
    board.classList.toggle('using',active);
  }
  function setMeter(title,f,range=null,color=green,label=''){
    const n=Math.round(clamp(f)*100);
    const val=title+'  '+(label||n+'%');
    if(read.textContent!==val)read.textContent=val;
    const percent=n+'%';
    if(bar.style.width!==percent){bar.style.width=percent;bar.style.background=color;}
    else if(bar.dataset.color!==color)bar.style.background=color;
    bar.dataset.color=color;
    const tag=range?range.join(','):'';
    if(safe.dataset.range!==tag){
      safe.dataset.range=tag;safe.hidden=!range;
      if(range){safe.style.left=range[0]*100+'%';safe.style.width=(range[1]-range[0])*100+'%';}
    }
  }
  function feedback(){
    if(advance){setMeter(D.done,1);return;}
    if(choose())return setMeter(D.goal,0);
    if(is('scalpel'))return setMeter(D.depth,z.depth||0,B.doseLabels,gold);
    if(is('electrocautery'))return setMeter(D.heat,z.hot/B.heatLimit,null,z.hot>75?'#ff634e':gold,z.lock?D.cool:'');
    if(is('applicator'))return heatMap()?setMeter(D.heatMap,z.spots.length/coating.length):setMeter(D.gel,z.dose/t.dose);
    if(is('gauze_wipe'))return setMeter(D.clean,z.wipes.reduce((a,b)=>a+b,0)/blood.length);
    if(is('tweezers'))return setMeter(D.pull,dist(z.pos,z.origin)/t.extract,null,green,z.free?D.tweezersHelp:'');
    if(isGauge()){
      if(t.seconds)return setMeter(id==='support'?D.supportMeter:D.pressureMeter,held()/t.seconds);
      const h=held(),ok=h>=t.min&&h<=t.max;
      const name={syringe:D.dose,needle_holder:D.tension,tourniquet:D.tight}[id];
      return setMeter(name,h/t.limit,[t.min/t.limit,t.max/t.limit],h>t.max?'#ff6246':gold,ok?D.ready:'');
    }
    if(is('bandage'))return setMeter(D.band,z.index/(z.pts.length-1),null,green,(z.index/140).toFixed(1)+' / '+z.turns);
    if(is('dressing_pad','splint'))return setMeter(D.adjust,aligned()?1:.3,null,green,aligned()?D.drag:D.wheel);
    if(is('medical_tape'))return setMeter(D.tape,z.index/z.pts.length,null,green,z.index+' / '+z.pts.length);
    setMeter(D.progress,z.index/Math.max(1,z.pts.length-1));
  }
  function aligned(){return Math.abs(z.angle)<=t.angleError && (!t.scale||Math.abs(z.size-1)<t.scaleError);}
  function transform(){
    const pt=down?.pos||tray;
    return move(pt)+' rotate('+z.angle+') scale('+z.size+')';
  }
  // Invert the SVG rotate/scale for pickup, then keep the same local point under the mouse.
  function pieceVector([x,y],inverse=false){
    const angle=z.angle*Math.PI/180*(inverse?-1:1);
    const scale=inverse?1/z.size:z.size;
    const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
    return [x*c-y*s,x*s+y*c];
  }
  function placePiece(){
    const offset=pieceVector(down.grab);
    down.pos=down.last.map((v,i)=>v-offset[i]);
  }
  function base(){
    let body=image('drape')+image(p.body);
    const cut=(p.body!=='stomach'&&!p.followUp)||has('scalpel');
    if(cut && p.body!=='burn'&&!has('dressing_pad'))body+=image('wound');
    if(has('tourniquet')&&!has('dressing_pad'))body+=image('tourniquet',145,231,54,208);
    if(has('needle_holder')&&!has('dressing_pad'))body+=fixed.join('');
    if(has('dressing_pad'))body+=image('dressing_pad',...C,...dimensions.dressing_pad);
    if(has('medical_tape'))body+=performed.join('');
    if(has('splint')&&!later())body+=image('splint',...loc.splint,...dimensions.splint);
    if(tableTools.includes('scissors')&&!has('scissors'))body+=image('sleeve');
    if(p.woundCare){
      if(has('scalpel')&&!has('dressing_pad'))body+=image('node',483,193,62,60);
    }else if(is('electrocautery'))body+=image('node',...C,146,124);
    else if(tableTools.includes('electrocautery')&&!has('electrocautery')&&has('scalpel'))body+=image('node',449,204,62,60);
    if(has('gauze_wipe')&&p.object==='glass'&&!has('tweezers')&&!is('tweezers'))body+=image('glass',...C,55,55);
    if(is('tweezers')&&p.object==='stamp')body+=path([[287,154],[323,176],[336,225],[345,266]],'#933526',22)+path([[287,154],[323,176],[336,225],[345,266]],'#d37654',11);
    if(effects.has('vessel')&&is('scalpel','tweezers','electrocautery')){
      body+=path([[202,263],[287,270],[352,302],[433,280],[479,299]],dim,10)+
        path([[202,263],[287,270],[352,302],[433,280],[479,299]],'#70c9de',6,'11 5');
    }
    if(p.object==='roll'&&cut&&!is('tweezers')&&!has('dressing_pad'))body+=rolls.map(pt=>image('roll',...pt,58,58)).join('');
    if(is('scalpel','gauze_wipe','applicator')&&effects.has('xray')&&!has('tweezers')){
      body+=image(p.object,...C,51,51)+circles(...C,32,'none',green,3);
    }
    if(!cut&&effects.has('xrayArea'))body+='<ellipse cx="340" cy="235" rx="128" ry="78" fill="#172c2922" stroke="'+green+'" stroke-width="3" stroke-dasharray="10 8"/>';
    if(is('applicator')&&(effects.has('focus')||effects.has('focusScan')))body+=circles(...C,75,'#df44215e',red,4);
    if(is('tweezers')&&p.object==='roll'&&effects.has('focusScan'))body+=circles(337,202,48,'#df44215e',red,4);
    if(is('tweezers','tourniquet','dressing_pad','splint')){
      body+=rect(454,336,298,145,'#b3ccc2',dim)+rect(465,347,276,123,'#d7e5d7','#668776');
      if(is('tweezers'))body+=text(603,413,D.tray,dim,25);
    }
    $('#base').innerHTML=body;
  }
  function targets(){
    let a='',bounds='',tip='',x=C[0],y=65;
    const zone=pt=>circles(...pt,tol,'#fffa8044','#dfff69',2);
    const tube=pts=>path(pts,'#cbff6655',tol*2);
    if(is('scissors','scalpel','bandage','electrocautery')){
      const pts=z.pts;
      const last=pts[pts.length-1];
      if(is('bandage'))a+=path(pts.slice(0,z.index+1),cream,25)+path(pts.slice(0,z.index+1),'#ae9472',2);
      else a+=path(pts.slice(0,z.index+1),is('scalpel')?red:green,11);
      const rest=pts.slice(z.index);
      a+=path(rest,dim,8)+path(rest,cream,4,'11 9')+rect(last[0]-10,last[1]-10,20,20,cream,dim);
      if(is('electrocautery','bandage')&&rest.length>9){
        const [u,v]=rest[7],prev=rest[6];
        a+=g('<path d="M-11 -9L10 0L-11 9Z" fill="'+gold+'" stroke="'+dim+'" stroke-width="2"/>',move([u,v])+' rotate('+Math.atan2(v-prev[1],u-prev[0])*180/Math.PI+')');
      }
      a+=marker(pts[z.index],is('scissors')?'✂':'',17,z.lock?'#fa5937':gold);
      bounds=tube(pts);
      tip=z.lock?D.cool:z.index?D.partial:D.guideStart;x=clamp(pts[z.index][0],150,580);
    }
    if(is('medical_tape')){
      a+=performed.join('');
      for(const [j,pair] of z.pts.entries())if(j>=z.index)a+=line(...pair,j+1);
      if(down)a+=path([z.pts[down.strip][0],down.pos],cream,18);
      bounds=z.pts.map(tube).join('');tip=D.tape+' · '+(z.index+1);
    }
    if(is('gauze_wipe')){
      blood.forEach(([u,v],j)=>{
        const r=(1-z.wipes[j])*34;
        if(r>0)a+=circles(u,v,r,red)+circles(u+r*.25,v-r*.22,r*.34,'#d44b3b')+circles(u+r*.6,v+r*.86,r*.36,red);
        bounds+=zone([u,v]);
      });
      tip=t.gesture;
    }
    if(is('applicator')){
      if(heatMap())a+=rect(190,138,300,194,cream,dim);
      a+='<ellipse cx="340" cy="235" rx="'+t.radiusX+'" ry="'+t.radiusY+'" fill="#ffca4c33" stroke="'+dim+'" stroke-width="5"/>';
      coating.forEach((pt,j)=>{
        a+=z.spots.includes(j)?circles(...pt,22,'#1a956bbb')+circles(...pt,6,green):marker(pt,'',9);
        bounds+=zone(pt);
      });
      tip=heatMap()?D.heatMap:z.dose<=0?D.depleted:p.id===5?D.focus:D.gel;
    }
    if(is('needle_holder')){
      a+=fixed.join('');
      z.pts.forEach((pt,j)=>{
        if(j>=z.index)a+=marker(pt,j+1,17,j===z.index?gold:cream);
        bounds+=zone(pt);
      });
      tip=D.tension+' · '+(z.index+1)+' / '+z.pts.length;
    }
    if(is('tweezers')){
      if(z.bleed)a+=circles(...z.origin,30,red);
      if(p.object==='roll')for(const pt of rolls)if(pt!==z.origin){
        a+=image('roll',...pt,62,62)+circles(...pt,29,'none',gold,5);bounds+=zone(pt);
      }
      if(effects.has('xray'))a+=circles(...z.origin,t.extract,'none',green,2);
      const size=p.object==='roll'?62:80;
      a+=image(p.object,...z.pos,size,size)+circles(...z.pos,29,'none',z.free?green:gold,5);
      bounds+=zone(z.origin)+circles(...z.origin,t.extract,'none',green,2);
      tip=z.free?D.tweezersHelp:D.objectNames[p.object]+' · '+D.slowPull;
    }
    if(is('tourniquet','dressing_pad','splint')){
      const dest=loc[id],[w,h]=dimensions[id];
      const good=down && dist(down.pos,dest)<=tol && (is('tourniquet')||aligned());
      a+=rect(dest[0]-w/2,dest[1]-h/2,w,h,'#142d2844',good?green:cream,'10 5')+marker(dest)+g(image(id,0,0,w,h),transform(),'piece');
      if(good)a+=circles(...dest,17,green,dim);
      bounds=zone(dest);tip=is('tourniquet')?D.tight:aligned()?D.drag:D.adjust;
    }
    if(is('syringe','support','pressure_pad')){
      const pt=loc[id];
      if(is('pressure_pad'))a+=circles(...pt,38,red)+circles(pt[0]+22,pt[1]-17,19,'#cd251a');
      a+=spot(pt);
      if(down)a+=circles(...pt,31,'none',green,6);
      if(is('pressure_pad')&&!down)a+='<circle class="beat" cx="'+pt[0]+'" cy="'+pt[1]+'" r="36" fill="none" stroke="'+cream+'" stroke-width="4"/>';
      bounds=zone(pt);tip=is('syringe')?(z.jet?D.inject:D.drug):D.hold;x=pt[0];
    }
    if(!active)tip=D.pick+' · '+toolLabel(id);
    if(advance)tip=D.done;
    const w=clamp(tip.length*11+45,122,610);x=clamp(x,w/2+12,748-w/2);
    if(!choose()&&(help||!active||event||advance))a+=rect(x-w/2,y-35,w,46,dim)+text(x,y-5,tip,cream);
    $('#scene').innerHTML=a;
    $('#zones').innerHTML=zones()?bounds:'';
    dirty=false;
  }
  function refresh(){layout();base();targets();feedback();updateToast();}
  function notify(msg,severe=false){
    message=msg;messageUntil=s.time+B.noticeTime;flash=severe;updateToast();
  }
  function updateToast(){
    const visible=(message&&s.time<messageUntil)?message:'';
    if(toast.textContent!==visible)toast.textContent=visible;
    toast.className=flash?'bad':'';
  }
  function penalize(msg,factor=1){
    if(!help){help=true;layout();dirty=true;}
    const cost=B.precisionLoss*t.penalty*factor*(s.pressure==='hard'?B.highPulsePenalty:1)*(s.pressure==='soft'&&is('scalpel')?B.slowPressure:1);
    s.errors++;
    s.lastError=toolLabel(id)+' — '+msg;
    s.precision=Math.max(0,s.precision-cost);
    if(event&&!event.missed){s.compLoss+=B.complicationLoss;event.missed=true;}
    if(s.pressure!=='none')s.pulse=Math.min(B.pulseLimit,s.pulse+B.baseVitalLoss);
    notify(msg,true);stats();
  }
  function cancel(){
    pointer=null;$('#marks').setAttribute('visibility','hidden');
    if(!advance){
      down=null;
      if(is('tweezers')){z.pos=z.origin;z.free=false;}
      if(is('scissors','scalpel')){z.index=0;z.depth=0;}
      if(is('syringe'))z.jet=effects.has('ampoule');
      z.progress=0;dirty=true;
      options();feedback();
    }
  }
  function fail(msg,cost){penalize(msg,cost);cancel();}
  function complication(type){
    if(event)return;
    cancel();interrupted={id,z,active,help};
    event={type,start:s.time};s.incidents++;
    if(type==='drop')s.pulse=Math.min(B.pulseLimit,s.pulse+B.complicationPulse);
    init(D.events[type][2]);help=true;
    notify(interrupted?.z.lock?D.heatHarm:interrupted?.z.bleed?D.jerk:D.events[type][0],true);refresh();stats();
  }
  function success(assisted=false){
    if(advance)return;
    down=null;
    if(is('tweezers')&&p.object==='roll'&&rolls.includes(z.origin))rolls.splice(rolls.indexOf(z.origin),1);
    if(!assisted){
      if(!help&&!event&&learned())s.independent++;
      if(learned()<2){
        if(!save.seen.includes(id))save.seen.push(id);
        save.practice[id]=learned()+1;store();
      }
    }
    if(event){
      s.handled++;
      if(s.time-event.start>B.lateSeconds)s.compLoss+=B.lateLoss;
    }
    s.pulse=Math.max(B.firstPulse,s.pulse-B.settle);
    sound('done');advance=s.time+B.delay/1000;notify(event?D.recovered:D.done);dirty=true;
    pointer=null;board.classList.remove('using');$('#marks').replaceChildren();stats();
  }
  function advanceStep(){
    advance=null;message='';down=null;
    afterDrop=event?.type==='drop'&&tableTools[s.step]==='syringe';
    if(event){
      event=null;
      if(interrupted){
        const back=interrupted;interrupted=null;init(back.id);z=back.z;z.bleed=false;active=back.active;help=back.help;
        refresh();return;
      }
      // Pressure during an incident can also fulfil a scheduled compression.
      if(id!==tableTools[s.step]){begin();return;}
    }
    s.step++;
    const risk=p.complications.find(c=>c.after===s.step&&Math.random()<c.probability);
    if(risk && s.step<tableTools.length){
      complication(risk.type);interrupted=null;return;
    }
    begin();
  }
  function tune(direction){
    if(!is('dressing_pad','splint')||!active||advance)return;
    if(z.mode==='size')z.size=clamp(+(z.size+t.scaleStep*direction).toFixed(2),B.adjustMin,B.adjustMax);
    else z.angle=clamp(z.angle+direction*t.angleStep,-90,90);
    if(down)placePiece();
    dirty=true;options();feedback();
  }
  function action(key,v){
    if(paused()||advance)return;
    used=s.time;
    if(key==='delegate'&&canDelegate()){success(true);return;}
    if(key==='tool'){
      cancel();
      if(v!==id){active=false;help=true;notify(D.wrong);}
      else{active=true;message='';sound(t.sound);}
      layout();feedback();dirty=true;
    }
    if(key==='help'){help=!help;layout();feedback();dirty=true;}
    if(key==='cancel'){cancel();active=false;message='';layout();feedback();dirty=true;}
    if(['vial','refill','adjust','tune'].includes(key)&&!active){notify(D.select);return;}
    if(key==='vial'&&is('syringe')){
      if(+v===p.drug){z.jet=true;notify(D.inject);sound(t.sound);}
      else{z.jet=false;penalize(D.wrongDrug);}
      options();dirty=true;
    }
    if(key==='refill'&&is('applicator')){z.dose=t.dose;options();feedback();dirty=true;message='';}
    if(key==='adjust'&&is('dressing_pad','splint')){z.mode=v;options();}
    if(key==='tune')tune(+v);
  }
  function gestureStart(pt,time){
    if(advance||paused())return;
    if(!active){notify(D.select);return;}
    if(z.lock){notify(D.cool);return;}
    used=s.time;message='';
    down={pos:pt,last:pt,when:time,start:time,began:time,length:0,bad:false};
    if(is('scissors','scalpel','electrocautery','bandage','needle_holder')){
      const error=dist(pt,z.pts[z.index]);
      if(error>tol)return fail(is('needle_holder')?D.order:is('scissors')&&error>t.width?D.skin:D.startPoint);
      if(is('needle_holder')){
        const prev=z.lastMark;
        if(error>tol*B.markTolerance || prev&&Math.abs(dist(prev,pt)-dist(z.pts[z.index-1],z.pts[z.index]))>t.spacing)penalize(D.wrongTension,B.threadPenalty);
      }
    }
    if(is('gauze_wipe')&&blood.every(v=>dist(v,pt)>tol+B.guideRadius))return fail(D.spot,B.threadPenalty);
    if(is('applicator')){
      if(z.dose<=0){cancel();notify(D.depleted);return;}
      if(!insideGel(pt))return fail(D.outside);
    }
    if(is('tweezers')&&p.object==='roll'){
      const chosen=rolls.find(r=>dist(pt,r)<=tol);
      if(chosen)z.pos=z.origin=chosen;
    }
    if(is('tweezers')&&dist(pt,z.origin)>tol)return fail(D.spot);
    if(is('pressure_pad','support','syringe')){
      if(is('syringe')&&!z.jet){cancel();notify(D.drug);return;}
      if(dist(pt,loc[id])>tol)return fail(D.spot);
    }
    if(is('medical_tape')){
      const j=z.pts.findIndex(([a],i)=>i>=z.index&&dist(pt,a)<=tol);
      if(j<0)return fail(D.startPoint);
      down.strip=j;
    }
    if(is('tourniquet','dressing_pad','splint')){
      const [w,h]=dimensions[id];
      down.grab=pieceVector([pt[0]-tray[0],pt[1]-tray[1]],true);
      if(Math.abs(down.grab[0])>w/2||Math.abs(down.grab[1])>h/2)return fail(D.tray);
      down.start=null;
      down.pos=tray;
    }
    sound(t.sound);dirty=true;
  }
  function insideGel(pt){
    return Math.hypot((pt[0]-340)/t.radiusX,(pt[1]-235)/t.radiusY)<=1;
  }
  function paint(pt,delta,start){
    if(!insideGel(pt)){fail(D.outside);return;}
    if(!heatMap())z.dose=Math.max(0,z.dose-delta);
    if(z.dose<=0){fail(D.depleted);return;}
    coating.forEach((v,j)=>{
      if(!z.spots.includes(j)&&(dist(pt,v)<=tol||start&&dist(start,v)<=tol))z.spots.push(j);
    });
    if(z.spots.length===coating.length)success();
  }
  function trace(pt){
    let best=z.index,err=dist(pt,z.pts[best]);
    for(let i=best+1;i<=Math.min(z.index+10,z.pts.length-1);i++){
      const d=dist(pt,z.pts[i]);if(d<err){best=i;err=d;}
    }
    if(err>tol){
      if(is('scissors')&&Math.abs(pt[1]-C[1])>t.width)return fail(D.skin);
      return fail(is('bandage')?D.uneven:D.line);
    }
    if(err>tol*B.markTolerance&&!down.bad){penalize(is('bandage')?D.bandHarm:D.line,B.threadPenalty);down.bad=true;}
    const end=z.pts.length-1;
    z.index=best>=end-10 && dist(pt,z.pts[end])<=tol*B.finishRadius?end:best;
    if(z.index===end){
      if(is('scalpel')&&!down.speedBad){
        const v=down.length/Math.max(.001,performance.now()/1000-down.began);
        if(v<t.slow||v>t.fast)penalize(v<t.slow?D.slow:D.fast,B.speedLoss);
      }
      success();
    }
  }
  function gestureMove(pt,time){
    if(!down||paused()||advance)return;
    const prev=down.last,delta=dist(pt,prev),dt=Math.max(.008,time-down.when);
    if(delta<.15)return;
    const speed=delta/dt;
    down.length+=delta;down.when=time;down.last=pt;down.pos=pt;
    used=s.time;dirty=true;
    if(is('tourniquet','dressing_pad','splint')){
      placePiece();
      if(is('tourniquet')){
        if(dist(down.pos,loc[id])<=tol){down.start??=time;}
        else if(down.start!=null){if(held()>t.max)return fail(D.tightHarm);down.start=null;}
      }
      return;
    }
    if(is('tweezers')){
      z.pos=pt;
      if(!z.free && speed>t.jerk*scale && delta>B.jerkIgnore && !down.bad){
        down.bad=true;z.bleed=true;penalize(D.jerk);
        if(!event&&Math.random()<B.bleedChance){complication('bleeding');return;}
      }
      if(dist(pt,z.origin)>=t.extract)z.free=true;return;
    }
    if(isGauge()){
      if(dist(pt,is('needle_holder')?z.pts[z.index]:loc[id])>tol)return fail(D.spot);
      return;
    }
    if(is('medical_tape')){
      const [a,b]=z.pts[down.strip];
      if(Math.abs(a[0]-pt[0])>tol || pt[1]<Math.min(a[1],b[1])-tol||pt[1]>Math.max(a[1],b[1])+tol)return fail(D.line);
      return;
    }
    if(is('scalpel')){
      down.speed=down.speed?down.speed*.68+speed*.32:speed;
      z.depth=clamp(.75-(down.speed-t.slow)/(t.fast-t.slow)*.47);
      if(!down.speedBad&&down.length>tol&&(down.speed<t.slow||down.speed>t.fast)){
        down.speedBad=true;penalize(down.speed<t.slow?D.slow:D.fast,B.speedLoss);
      }
    }
    const n=Math.ceil(delta/4);
    for(let i=1;down&&i<=n;i++){
      const q=at(prev,pt,i/n);
      if(is('applicator'))paint(q,delta/n,i===1?prev:null);
      else if(is('gauze_wipe')){
        blood.forEach((v,j)=>{if(dist(q,v)<tol)z.wipes[j]=clamp(z.wipes[j]+delta/n/t.rub);});
        if(z.wipes.every(a=>a>=1))success();
      }else trace(q);
    }
  }
  function gestureEnd(pt,time){
    if(!down||paused())return;
    gestureMove(pt,time);
    if(!down)return;
    const h=held();used=s.time;dirty=true;
    if(is('medical_tape')){
      const j=down.strip,[a,b]=z.pts[j];
      if(dist(b,pt)>tol)return fail(D.line);
      performed.push(path([a,b],'#ba9575',25)+path([a,b],cream,21));
      [z.pts[j],z.pts[z.index]]=[z.pts[z.index],z.pts[j]];
      if(++z.index===z.pts.length)success();
    }else if(is('tweezers')){
      if(z.free&&Math.abs(pt[0]-tray[0])<=145&&Math.abs(pt[1]-tray[1])<=70)success();
      else return fail(D.drop);
    }else if(is('dressing_pad','splint')){
      if(dist(down.pos,loc[id])<=tol&&aligned())success();
      else return fail(D.align);
    }else if(isGauge()){
      if(t.seconds){
        if(h>=t.seconds)success();else return fail(D.early);
      }else{
        if(h<t.min||h>t.max)return fail(h<t.min?D.early:is('tourniquet')?D.tightHarm:D.late);
        if(is('needle_holder')){
          fixed.push((z.index%2?path([z.lastMark,pt],dim,5):'')+circles(...pt,5,dim));
          z.lastMark=pt;
          if(++z.index===z.pts.length)success();
        }else success();
      }
    }else if(is('scalpel','scissors'))return fail(D.line);
    down=null;
  }
  function tick(dt,now){
    if(advance){
      if(s.time>=advance)advanceStep();
      return;
    }
    if(down&&isGauge()&&down.start!=null){
      if(t.seconds&&held()>=t.seconds)success();
      else if(t.limit&&held()>t.limit)fail(is('tourniquet')?D.tightHarm:D.late);
    }
    if(is('scalpel')&&down&&now-down.when>t.hitch&&!down.speedBad){
      down.speedBad=true;z.depth=1;penalize(D.slow,B.speedLoss);
    }
    if(is('electrocautery')){
      if(down){
        z.hot+=dt*(now-down.when>B.heatIdleSeconds?t.idleHeat:t.heat);
        if(z.hot>=B.heatLimit){
          z.hot=B.heatLimit;z.lock=true;cancel();penalize(D.heatHarm);
          if(!event)complication('heat');
        }else if(z.hot>B.overheatWarning*B.heatLimit)notify(D.earlyHeat,true);
      }else{
        z.hot=Math.max(0,z.hot-dt*t.cooling);
        if(z.lock&&z.hot<=t.restart){z.lock=false;dirty=true;notify(D.cooled);}
      }
    }
    if(!help&&!down&&s.time-used>B.hintSeconds){help=true;layout();feedback();dirty=true;}
  }
  function draw(now){
    if(closed)return;
    const dt=clamp((now-previous)/1000,0,.2);previous=now;
    if(!paused()){
      s.time+=dt;
      s.pulse=Math.min(B.pulseLimit,s.pulse+B.pressure[s.pressure][0]*dt*(p.unstable?B.unstableFactor:1));
      if(s.time-beep>=B.monitorSeconds*B.firstPulse/s.pulse){beep=s.time;sound('monitor');}
      const drop=event?.type==='drop';
      if(Math.round(s.pulse)!==monitor||drop!==monitorDrop){
        monitorDrop=drop;
        monitor=Math.round(s.pulse);$('#bpm').textContent=monitor;
        $('.vital').classList.toggle('high',monitor>B.riskPulse||drop);
        $('.vital').title=drop?D.vitalDrop:monitor>B.riskPulse&&monitor<B.pulseLimit?D.pressureAlert:monitor+' '+D.rate;
      }
      tick(dt,now/1000);
      if(closed)return;
      if(s.time-statAt>.5){statAt=s.time;stats();}
      if(pointer){
        const cursor=$('#marks');
        cursor.setAttribute('transform',move(pointer));
        cursor.setAttribute('visibility','visible');pointer=null;
      }
      if(dirty)targets();
      if(down||is('electrocautery')||advance||feedbackNeeded){feedback();feedbackNeeded=false;}
      updateToast();
    }
    frame=requestAnimationFrame(draw);
  }
  let box,feedbackNeeded=true;
  function point(e){return [(e.clientX-box.left)*760/box.width,(e.clientY-box.top)*490/box.height];}
  function now(){return performance.now()/1000;}
  listen(board,'mouseenter',()=>{box=board.getBoundingClientRect();});
  listen(window,'scroll',()=>{box=board.getBoundingClientRect();},{passive:true});
  listen(board,'mousedown',e=>{
    e.preventDefault();
    if(e.button!==0){cancel();return;}
    box=board.getBoundingClientRect();
    gestureStart(point(e),now());feedbackNeeded=true;
  });
  listen(window,'mousemove',e=>{
    if(active && !advance && !paused() && e.target===board){
      box??=board.getBoundingClientRect();pointer=point(e);
    }
    if(!down)return;
    if(!(e.buttons&1)){cancel();return;}
    gestureMove(point(e),now());feedbackNeeded=true;
  });
  listen(window,'mouseup',e=>{
    if(e.button===0&&down){gestureEnd(point(e),now());feedbackNeeded=true;}
  });
  listen(board,'mouseleave',()=>{
    pointer=null;$('#marks').setAttribute('visibility','hidden');
    if(down)cancel();
  });
  listen(window,'blur',cancel);
  listen(window,'resize',()=>{box=null;cancel();});
  listen(document,'visibilitychange',cancel);
  listen(document,'mouseleave',cancel);
  listen(window,'contextmenu',e=>{e.preventDefault();cancel();});
  listen(board,'wheel',e=>{
    if(!is('dressing_pad','splint'))return;
    e.preventDefault();tune(-Math.sign(e.deltaY));
  },{passive:false});
  begin();frame=requestAnimationFrame(draw);
  return {cancel,refresh,action,skip(){if(!advance)success(true);advanceStep();},
    destroy(){closed=true;cancelAnimationFrame(frame);down=null;},
    stats:()=>D.tolerance+' ±'+tol.toFixed(1)+(t.min?' · '+t.min+'–'+t.max+' '+D.seconds:'')+' · '+D.progress+' '+z.index};
};
