'use strict';
window.startOperation=function({main,$,session:s,D,B,T,btn,img,listen,sound,store,save,riskText,visitHeader,paused,zones,stats,finish,converse,passage}){
  const fx=window.clinicFX;
  const p=s.p,C=[340,235],tray=[603,406],tableTools=p.tools.slice();
  const exam=p.finalExam,late=B.endOfWeek,notes=D.closingExam;
  const finalWrap=!!exam||p.id===14;
  let snagged=false;
  // Only accepted work on one of the two sites can change the other.
  const pair=p.pair,urgent=pair?.urgent;
  const showPriority=()=>p.id===12||hand||showOrder;
  let showOrder=false,cutTail=null,covered=false,uncovered=false;
  const scouting=()=>returning==='search';
  const parallel=()=>pair&&!event&&!scouting()&&s.step===pair.at;
  const pairIds=pair?p.tools.slice(pair.at,pair.at+2):[];
  const parked=new Map(),triggered=new Set(),rushed=new Set();
  let hand=false,returning='',savedArc=null,turnTail=null;
  const originalIndex=()=>pair&&s.step>=pair.at&&s.step<=pair.at+1?pair.at+pairIds.indexOf(id):s.step;
  const complicationText=()=>event?.cause||D.events[event.type][0];
  const recoveryText=()=>event?.action||eventGuide(event.type);
  function switchSite(next){
    parked.set(id,z);
    tableTools.splice(pair.at,2,next,id);
    init(next);
    if(parked.has(next))z=parked.get(next);
    help=showPriority();active=true;message='';refresh();
  }
  function sitePanel(){
    const keys=pairIds.map((tool,i)=>{
      const state=showPriority()?(i!==urgent?D.later:hand?D.held:D.priority):'Осмотреть';
      return btn('tool:'+tool,'<b>'+pair.labels[i]+'</b>'+state,'site '+(tool===id?'here ':'')+(i===urgent&&!hand&&showPriority()?'now':''));
    });
    return '<div class="sites">'+keys.join('')+'</div>'+
      (hand?'':btn('holdSite',D.holdOne,'plain holdSite','title="'+D.defer+'"'));
  }
  function complicationFor(trigger){
    return p.complications.find(c=>c.trigger===trigger&&!triggered.has(c)&&
      c.after===(trigger==='order'?pair.at+1:originalIndex()+1));
  }
  function onMiss(){
    if(event||!p.beats||scouting())return false;
    const c=complicationFor('miss');
    if(!c)return false;
    complication(c.type,c);return true;
  }
  const random=s.random||clinicRng();
  const effects=new Set(s.tests.map(i=>p.tests[i].effect));
  const rolls=[[317,201],[346,239],[423,256]];
  const upper=rolls[0],lower=rolls[1];
  const nextSearch=()=>!uncovered&&!s.proof&&(
    p.id===9&&s.step===2&&!effects.has('xray')||
    p.id===10&&s.step===1&&!effects.has('cover')||
    p.id===14&&s.step===3||p.id===8&&s.step===7&&!effects.has('xray'));
  const searchTip=()=>p.id===10?'Найдите второе пятно под манжетой. Протрите след у сгиба.':
    p.id===9?'Стекло под мелом. Ещё раз пройдите салфеткой у локтя.':
    p.id===8?'Нужно найти край защёлки. Протрите участок у сгиба.':'Под полотенцем второй след. Откройте его салфеткой.';
  const canDelegate=()=>[4,8].includes(p.id)&&!event&&!advance&&!down&&is('dressing_pad','medical_tape');
  const later=()=>p.followUp&&s.step>=p.followUp.after;
  const nurseTask=()=>is('scissors','pressure_pad','gauze_wipe','dressing_pad','medical_tape','bandage');
  const eventGuide=type=>type==='drop'?D.dropControl:D.events[type][1];
  const guidedArc=()=>p.id===13&&returning!=='arc';
  const heatMap=()=>event?.type==='heat';
  const toolIcon=a=>a==='applicator'&&heatMap()?'heat_map':a;
  const toolLabel=a=>D.toolNames[toolIcon(a)];
  let afterDrop=false;
  const choose=()=>!help&&!event&&!active;
  const learned=()=>s.practice[id]||0;
  // A new campaign starts with a clean tray, even with old best scores.
  function availableTools(){
    const a=trayTools.filter(k=>s.kit.has(k)||(parallel()&&pairIds.includes(k)));
    if(!a.includes(id))a.push(id);
    return a;
  }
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
  const text=(x,y,t,fill,size='md')=>'<text class="imprint print-'+size+'" x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+fill+'">'+t+'</text>';
  const image=(name,x=380,y=245,w=760,h=490)=>'<use data-art="'+name+'" href="'+printKit.symbol(name)+'" x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'"/>';
  const g=(str,transform,id='')=>'<g transform="'+transform+'" id="'+id+'">'+str+'</g>';
  const move=pt=>'translate('+pt.join(' ')+')';
  const dim='var(--ink)',cream='var(--paper)',gold='var(--ochre)',green='var(--accent-green)',red='var(--accent-red)';
  const marker=(pt,label='',r=16,color=gold)=>circles(...pt,r,color,color==='var(--danger)'?cream:dim,4)+(label?text(pt[0],pt[1]+6,label,dim):circles(...pt,4,color==='var(--danger)'?cream:dim));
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
  main.innerHTML='<div class="opHead"><div><span class="label">'+(p.beats?(p.inpatient?D.hospitalStage:D.clinicRoom):D.phases[2])+' / № '+String(p.id).padStart(2,'0')+'</span><h2>'+p.name+'</h2></div><div class="opStage"></div><div id="tip"></div><div class="vital">'+fx.monitor+'<span>'+D.pulse+'<b id="bpm"></b></span></div></div>'+
    '<div class="desk"><nav id="instruments"></nav><div class="field"><div class="workArea"><svg id="board" viewBox="0 0 760 490" xmlns="http://www.w3.org/2000/svg"><g id="base"></g><g id="overlay"><g id="scene"></g><g id="zones"></g><g id="marks"></g></g></svg></div><div id="meter" title="'+D.disclaimer+'"><div id="reading"></div><div class="track"><div id="safe"></div><i id="bar"></i></div></div></div><aside class="orders"><div id="task"></div><div id="options"></div><div id="extra"></div><div class="smallButtons">'+btn('help',D.help,'plain')+btn('cancel',D.cancel,'plain')+'</div></aside></div><div class="opBottom"><div id="toast" role="status"></div><div id="risk"></div><small>'+D.instrumentNote+'</small></div>';
  const board=$('#board'), bar=$('#bar'),read=$('#reading'),safe=$('#safe'),toast=$('#toast');
  board.insertAdjacentHTML('beforebegin','<div class="headrest">'+figures.table(p.id)+'</div>');
  const patientView=main.querySelector('.headrest');
  const stains=p.id===13?[[279,217],[318,246],[373,249]]:[[243,232],[294,218],[339,244],[389,227],[440,243]];
  let blood=stains;
  const coating=(p.id===10?[-2,-1,1,2]:[-2,-1,0,1,2]).flatMap(j=>[-1,0,1].map(i=>[340+j*43,235+i*39]));

  const dimensions={dressing_pad:[244,114],splint:[310,46],tourniquet:[54,142]};
  const loc={dressing_pad:C,splint:[340,318],tourniquet:[145,231],pressure_pad:p.id===8?[238,247]:p.id===12?[242,213]:p.id===14?[483,229]:C,syringe:[217,197],support:[489,222]};
  function curve(n,fn){return seq(n+1,i=>fn(i/n));}
  function init(tool){
    id=tool;
    if(!event)s.kit.add(id);
    blood=scouting()?(p.id===9?[[234,225],[274,234]]:[[391,229],[433,244]]):
      exam&&is('gauze_wipe')&&savedArc?[[358,259],[403,236],[452,249]]:
      p.sector&&is('gauze_wipe')&&savedArc?[[272,226],[317,253],[373,249]]:stains;
    t=toolOf(id);tol=t.tolerance*scale;active=false;down=null;used=s.time;
    if(is('electrocautery')&&p.woundCare)t={...t,...p.woundCare};
    if(heatMap())t={...t,name:D.heatMap,gesture:D.heatMap,hint:D.heatHint,lesson:''};
    help=s.lesson||!learned()||afterDrop||parallel()&&p.id===12||scouting()||
      !!returning&&(p.id===11||p.id===13||returning==='cut');
    if(p.id===9&&is('tweezers')&&!event&&s.chapter===0)help=false;
    if(p.id===13&&s.proof&&is('scalpel','electrocautery'))tol*=1.1;
    if(p.id===5&&is('tweezers')&&rolls.length===1)t={...t,extract:t.extract*1.12};
    if(p.id===4&&is('tweezers')&&s.proof)tol*=1.2;
    if(p.id===6&&effects.has('xray')&&is('electrocautery','scalpel'))tol*=1.1;
    if(p.id===5&&s.proof&&is('scalpel'))tol*=1.1;
    if(exam&&s.firstAid)help=!learned();
    if(is('support')&&effects.has('steady'))t={...t,seconds:t.seconds*.55};
    if(is('pressure_pad')&&(effects.has('press')||effects.has('vessel')))t={...t,seconds:t.seconds*.65};
    if(is('tweezers')&&(effects.has('xray')||effects.has('xrayArea')))t={...t,extract:t.extract*.7};
    if(is('scalpel','tweezers','electrocautery')&&effects.has('vessel'))tol*=1.22;
    if(is('applicator')&&(effects.has('focus')||effects.has('focusScan')||effects.has('cover')))t={...t,dose:t.dose*1.45};
    z={index:0,hot:0,lock:false,size:t.scale||1,angle:t.angle||0,mode:id==='splint'?'angle':'size',
      jet:false,dose:t.dose,spots:[],wipes:blood.map(()=>0),pts:[],progress:0,lastMark:null,bleed:false};
    if(is('applicator'))z.pts=coating;
    if(is('splint')&&(effects.has('axis')||p.id===14&&s.proof)&&!hand)z.angle=0;
    if(is('splint')&&p.id===14&&hand&&effects.has('axis'))z.angle=10;
    if(is('splint')&&returning==='pivot')z.angle=effects.has('axis')||s.proof?5:10;
    if(is('syringe')&&effects.has('ampoule'))z.jet=true;
    if(exam&&is('splint')&&returning==='pivot'&&(s.held||s.seam==='nurse'))z.angle=15;
    if(is('dressing_pad')&&learned()&&!s.lesson){z.size=1;z.angle=0;}
    if(is('needle_holder')){
      const pairs=p.stitches??(p.beats?(p.id===9||p.id===14?2:3):t.pairs+(p.difficulty>=B.extraStitch?1:0));
      z.pts=seq(pairs,i=>[[pairs===1?340:251+178*i/(pairs-1),188],[pairs===1?340:251+178*i/(pairs-1),282]]).flat();
    }
    if(is('medical_tape')){
      const n=clamp(t.strips+(p.difficulty>=B.extraTape&&![5,6,8].includes(p.id)?1:0),2,4);
      z.pts=[[[246,147],[246,223]],[[434,323],[434,247]],[[434,147],[434,223]],[[246,323],[246,247]]].slice(0,n);
    }
    if(is('scissors'))z.pts=curve(64,f=>[160+315*f,C[1]]);
    if(is('scalpel'))z.pts=curve(54,f=>[213+254*f,C[1]-Math.sin(f*Math.PI)*16]);
    if(is('scalpel')&&p.id===4&&!returning){
      cutTail=z.pts.slice(27);z.pts=z.pts.slice(0,28);
    }
    if(is('bandage','electrocautery')){
      z.turns=is('bandage')?p.id===14?1:p.pivot?2:t.turns+(p.difficulty>=B.bandMore?1:0):1;
      z.pts=curve(z.turns*140,f=>{
        const angle=Math.PI*2*z.turns*f;
        const radius=is('bandage')?1-.76*f:1;
        return [340+radius*Math.cos(angle)*(is('bandage')?195:84),235+radius*Math.sin(angle)*(is('bandage')?121:63)];
      });
    }
    if(p.pivot&&is('bandage')&&!event&&!returning){
      turnTail=z.pts.slice(140);z.pts=z.pts.slice(0,141);
    }
    if(p.sector&&is('electrocautery')&&!event&&!returning){
      if(exam){
        // Two separate lobes meet at the latch. A step covers about 3 px on either arc.
        const edge=(side,n)=>curve(n,f=>{
          const a=.27+f*(2*Math.PI-.54),h=Math.sin(a);
          return side===0?[257+88*Math.cos(a),235+80*h]:
            [409-70*Math.cos(a)+Math.min(0,-h)*22,235-78*h];
        });
        z.pts=edge(0,exam.arcs[0]);savedArc=edge(1,exam.arcs[1]);
      }else{
        savedArc=z.pts.slice(93);z.pts=z.pts.slice(0,94);
      }
    }
    if(is('tweezers')){
      z.origin=p.id===4?[365,264]:p.id===8?[411,230]:p.id===9?[271,236]:p.id===12?[411,230]:p.object==='roll'?rolls[0]||C:p.object==='stamp'?[399,249]:C;
      z.pos=z.origin;
    }
  }
  function begin(){
    if(s.step>=tableTools.length){finish();return;}
    if(s.firstAid&&s.step===2){converse();return;}
    if(nextSearch()){
      returning='search';init('gauze_wipe');refresh();return;
    }
    const tool=tableTools[s.step];init(tool);
    if(parked.has(tool)){z=parked.get(tool);parked.delete(tool);}
    message='';
    if(s.step===p.followUp?.after&&!s.introduced){
      s.introduced=true;
      visitHeader();
      passage();
      $('.opHead .label').textContent=p.followUp.label+' / № '+String(p.id).padStart(2,'0');
    }
    refresh();
  }
  function layout(){
    $('#meter').classList.toggle('heat',is('electrocautery'));
    if(exam){
      const phase=s.firstAid||s.step<4?0:s.step<pair.at+2?1:s.step<=pair.at+3?2:3;
      $('.opHead .label').textContent=exam.phases[phase];
    }
    const available=availableTools();
    const nav=$('#instruments');
    nav.className=available.length>=9?'many':'';
    nav.classList.toggle('choosing',choose());
    nav.innerHTML=available.map(a=>{
      const name=a===id?t.name:toolOf(a).name;
      return btn('tool:'+a,img('tools/'+toolIcon(a))+'<span>'+toolLabel(a).replace('Электронож','Электро<wbr>нож')+'</span>',
        a===id?(active?'selected':parallel()?'':'expected')+(!learned()&&!event?' newTool':''):'','title="'+name+'" aria-label="'+name+'"');
    }).join('');
    $('.opStage').innerHTML='<b>'+D.step+' '+(s.step+1)+' / '+tableTools.length+'</b><div>'+tableTools.map((a,i)=>'<i class="'+(s.step===i?'current':i<s.step?'finished':'')+'"></i>').join('')+'</div>';
    if(p.pivot&&is('bandage','splint')&&(returning||is('bandage'))&&!event){
      const stage=returning==='wrap'?2:returning==='pivot'?1:0;
      $('.opStage').insertAdjacentHTML('beforeend','<small class="fold">'+['Первый виток','Поправка оси','Последний виток'].map((v,i)=>i===stage?'<b>'+v+'</b>':i<stage?'✓':'○').join(' · ')+'</small>');
    }
    if(exam&&is('electrocautery','gauze_wipe')&&savedArc&&!event){
      const which=returning==='arc'?2:is('gauze_wipe')?1:0;
      $('.opStage').insertAdjacentHTML('beforeend','<small class="fold">'+['Левый край','Салфетка','Правый край'].map((v,i)=>i===which?'<b>'+v+'</b>':i<which?'✓':'○').join(' · ')+'</small>');
    }
    const upcoming=p.complications.find(c=>c.after===s.step+1&&(!c.trigger||c.trigger==='always'));
    $('#risk').innerHTML=s.risk?(event?D.recoveryGuide:upcoming?'<b>'+D.riskSigns[upcoming.type]+'</b> · '+eventGuide(upcoming.type):'<b>'+D.risk+'</b> · '+riskText()):D.pressure+' · '+D.pressures[s.pressure];
    if(s.examined&&s.step===0&&!event)$('#risk').textContent=D.exam+' · '+p.diagnosis+'. '+riskText();
    if(is('electrocautery'))$('#risk').textContent=D.hotGuide;
    if(afterDrop)$('#risk').textContent=D.events.drop[1];
    if(s.step===p.followUp?.after&&!event)$('#risk').textContent=p.followUp.note;
    if(p.beats&&!event&&!scouting()){
      const latePair=pair&&s.step===pair.at+1;
      const beat=latePair?(tableTools[pair.at]==='pressure_pad'?pair.held:pair.other):p.beats[s.step];
      const label=parallel()?(hand?D.handNote:D.shiftWait):p.id===14&&hand&&is('splint')&&!effects.has('axis')?D.afterHold:returning?({pivot:D.turn,wrap:D.resumeTurn,arc:D.resumeArc})[returning]:beat;
      $('#risk').textContent=label+(s.proof&&s.step===0?' '+p.lead:'');
    }
    if(!event){
      let cue='';
      if(s.firstAid)cue='Сначала освободите руку и прижмите край. Расспросим, когда станет спокойнее.';
      if(p.id===1&&is('needle_holder'))cue='Один стежок. Повязку я наложу сама.';
      if(p.id===2&&is('applicator')&&s.proof)cue='Аграфена Львовна шепчет. «Доктор, Пелагея в коридоре. Ты ей про вмятину-то…»';
      if(p.id===2&&is('dressing_pad'))cue='Подгоните обе стороны. Пока края открыты, повязку можно поправить.';
      if(p.id===3&&s.step===0)cue=s.doubleChecked?'Проверили оба листа вместе. Край намок.':'На обложке ваша пометка. Край уже промок.';
      if(p.id===4&&is('scalpel'))cue=returning?'Продолжите от поперечной метки. Первую половину видно.':'Разрез до двойной метки. Остановитесь и отпустите кнопку.';
      if(p.id===4&&is('tweezers'))cue='Ключ зацепился зубцом. Захватите его за выступающий конец.';
      if(p.id===5&&is('tweezers'))cue=rolls.length===1?'Опора сдвинулась. Последний свёрток тяните медленно, до зелёного кольца.':'Края перекрываются. Придержу складку. Тяните медленно, пока кольцо не позеленеет.';
      if(p.id===6&&is('electrocautery'))cue='Выберите место для паузы сами. Отпустите кнопку до перегрева и вернитесь к метке.';
      if(exam&&is('electrocautery'))cue=returning?'Второй край проходит под старым узлом. Следите за нагревом.':'Две дуги от защёлки. Одним движением край не пройти. Следите за нагревом.';
      if(exam&&is('gauze_wipe')&&savedArc)cue='Левый край готов. Откройте второй, пока остывает нож.';
      if(exam&&s.step===pair.at+1)cue=hand&&is('tweezers')?'Валик держу до самого шва. Потяните за язычок защёлки.':tableTools[pair.at]==='pressure_pad'?pair.held:pair.other;
      if(exam&&is('needle_holder'))cue=s.seam==='nurse'?exam.stay:s.seam?exam.done:hand?'Держу у первого стежка. Вы сводите края.':'Следите за первым стежком. Если проступит кровь, нить оставьте на месте.';
      if(exam&&is('tweezers')&&snagged)cue='Защёлка ещё здесь. Зелёное кольцо покажет, когда можно переносить в лоток.';
      if(p.id===7&&is('tweezers'))cue='Жесть у самого края. Не тяните рывком. Дождитесь зелёного кольца.';
      if(p.id===7&&is('tourniquet'))cue='Сегодня впервые жгут. Поднимите из лотка, держите на метке, отпустите в зелёной полосе.';
      if(p.id===7&&s.step===7&&s.merged)cue='Край уже прижат, второй раз не нужно. Сведите его по меткам.';
      if(returning==='pivot'&&p.id!==11)cue='Первый виток держу. Посмотрите, куда ушёл конец.';
      if(returning==='wrap')cue=D.resumeTurn;
      if(finalWrap&&is('bandage')&&!returning)cue=s.slip?'Кисть на месте. Продолжайте с кружка.':'Рывок сдвинет кисть. Первый виток ведите ровно, следите за натяжением.';
      if(exam&&returning==='pivot'&&(s.held||s.seam==='nurse'))cue='Я держала край до последнего стежка. Ось придётся выставить вам. Первый виток на месте.';
      if(parallel())cue=hand?(exam?'Валик у меня до самого шва. Выберите защёлку.':D.handNote):showPriority()?D.shiftWait:'У одного края проступает свежая кровь. Два участка, один помощник.';
      if(scouting())cue=searchTip();
      if(cue)$('#risk').textContent=cue;
    }
    const goal=choose()&&(s.chapter===1||learned()===1||is('syringe','support'))?t.gesture:D.own;
    $('#task').innerHTML=choose()?'<div class="label">'+D.goal+'</div><h3>'+goal+'</h3><p>'+D.look+'</p>':(event?'<div class="incident"><b>'+D.emergency+'</b><br>'+complicationText()+'</div>':'')+'<div class="label">'+(active?D.chosen:D.select)+'</div><h3>'+t.name+'</h3><p>'+(event?recoveryText():t.gesture)+'</p>';
    const sized=is('dressing_pad')&&learned()&&!s.lesson&&aligned();
    const multi=is('tweezers')&&p.object==='roll';
    const prepared=is('syringe')&&effects.has('ampoule')&&z.jet;
    if(parallel())$('#task').innerHTML='<div class="label">'+D.two+'</div>'+sitePanel()+(active?'<h3>'+t.name+'</h3>':'');
    const prompt=is('electrocautery')&&exam?notes.arcPrompt:scouting()?searchTip():parallel()&&!active?(hand?D.handNote:D.switchNote):p.sector&&is('electrocautery')?(returning?D.resumeArc:D.filmTip):prepared?D.preparedShot:sized?D.sizeReady:t.hint;
    $('#extra').innerHTML=(multi?'<p class="rolls">'+(rolls.length>1?D.chooseRoll+' · ':'')+D.remaining+' '+rolls.length+'</p>':'')+
      (help?'<div class="mini"><b>'+D.tamara+'</b>'+(!p.beats&&!prepared&&(s.lesson||!learned())?t.lesson||'':'')+'<p>'+prompt+'</p></div>':'')+
      (event?.seam?btn('holdEdge',exam.assist,'outline compact'):'')+
      (event?btn('rescue',D.assist,'outline compact','title="'+D.assistTip+'"')+'<small class="rescueNote">'+D.assistTip+'</small>':'')+
      (canDelegate()?btn('delegate',nurseTask()?D.handOverNurse:D.handOver,'outline compact','title="'+(nurseTask()?D.teamworkNurse:D.teamwork)+'"'):'');
    $('[data-act=help]').textContent=help?D.hideHelp:D.help;
    $('.opBottom small').textContent=B.fastMotion[id]&&!event?D.rushHelp:D.instrumentNote;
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
  let pointer=null,ring,pen;
  let movingInk=[],nextInk=0,pulses=[];
  function collectMotion(){
    movingInk=board.querySelectorAll('.seep,.sheen,.swelling,.nodePulse,.rim,.warmEdge');
    pulses=board.querySelectorAll('.beat,.stream');
    nextInk=0;
  }
  // Attribute transforms avoid compositing the whole SVG at a different pixel origin.
  function breathe(){
    if(s.time<nextInk)return;
    nextInk=s.time+.032;
    const wave=reduced.matches?0:(1-Math.cos(s.time*1.22))*.5;
    for(const el of movingInk){
      const name=el.getAttribute('class');
      if(name==='seep')el.setAttribute('transform','scale(1 '+(1+.15*wave)+')');
      else if(name==='swelling'||name==='nodePulse')el.setAttribute('transform','scale('+(1+.035*wave)+')');
      else el.setAttribute('opacity',1-wave*.32);
    }
  }
  const marks=$('#marks'),vital=$('.vital'),scope=vital.querySelector('.trace');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function handState(){
    if(!pen)return;
    const mode=z.lock?'cooldown':is('applicator')&&z.dose<=0?'empty':down?'holding':
      flash&&message&&s.time<messageUntil?'forbidden':'active';
    if(pen.dataset.mode!==mode)pen.dataset.mode=mode;
    if(down&&is('scissors'))pen.style.setProperty('--swing',(.5-.5*Math.cos(z.index*.53)).toFixed(2));
    if(is('electrocautery'))pen.style.setProperty('--warm',clamp(z.hot/B.heatLimit).toFixed(2));
  }
  function showPointer(pt){
    const ratio=760/box.width;
    marks.setAttribute('transform',move(pt)+' scale('+ratio+')');
    if(marks.getAttribute('visibility')!=='visible')marks.setAttribute('visibility','visible');
  }
  function cursor(){
    pointer=null;
    marks.innerHTML=active?'<circle cx="23" cy="-23" r="20" fill="var(--paper)" fill-opacity=".54" stroke="var(--ink)" stroke-width="1"/>'+fx.sprite(toolIcon(id))+
      '<circle id="arc" cx="23" cy="-23" r="20" fill="none" stroke="'+dim+'" stroke-width="3" pathLength="100" stroke-dasharray="0 100"/>':'';
    pen=marks.querySelector('.handTool');
    handState();
    ring=$('#arc');
    $('#marks').setAttribute('visibility','hidden');
    board.classList.toggle('using',active);
  }
  function setMeter(title,f,range=null,color=green,label=''){
    const n=Math.round(clamp(f)*100);
    const val=title+'  '+(label||n+'%');
    if(read.textContent!==val)read.textContent=val;
    const percent=n+'%';
    if(bar.style.width!==percent)bar.style.width=percent;
    if(bar.dataset.color!==color){
      bar.style.background=color===green?'var(--work)':color;
      bar.dataset.color=color;
    }
    const dash=n+' 100';
    if(ring&&ring.getAttribute('stroke-dasharray')!==dash){
      ring.setAttribute('stroke-dasharray',dash);
      pen.style.setProperty('--fraction',String(n/100));
    }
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
    if(is('electrocautery')){
      const f=z.hot/B.heatLimit;
      return setMeter(D.heat,f,[late.turnWarn,B.overheatWarning],f>=B.overheatWarning?'var(--danger)':f>=late.turnWarn?gold:green,
        z.lock?D.cool:f>=late.turnWarn?(down?'Отпустите':'Остывает'):!down&&f>late.restHeat?'Остывает':'');
    }
    if(is('applicator'))return heatMap()?setMeter(D.heatMap,z.spots.length/coating.length):setMeter(D.gel,z.dose/t.dose);
    if(is('gauze_wipe'))return setMeter(D.clean,z.wipes.reduce((a,b)=>a+b,0)/blood.length);
    if(is('tweezers'))return setMeter(D.pull,dist(z.pos,z.origin)/t.extract,null,green,z.free?D.tweezersHelp:'');
    if(isGauge()){
      if(t.seconds)return setMeter(id==='support'?D.supportMeter:D.pressureMeter,held()/t.seconds);
      const h=held(),ok=h>=t.min&&h<=t.max;
      const name={syringe:D.dose,needle_holder:D.tension,tourniquet:D.tight}[id];
      return setMeter(name,h/t.limit,[t.min/t.limit,t.max/t.limit],h>t.max?'var(--danger)':gold,ok?D.ready:'');
    }
    if(finalWrap&&is('bandage')&&!returning&&down&&down.length>10){
      const f=down.length/Math.max(.016,now()-down.began)/late.wrapSpeed;
      return setMeter('Натяжение',f,null,f>=1?'var(--danger)':f>=late.turnWarn?gold:green,f>=late.turnWarn?'Плавнее':'');
    }
    if(is('bandage'))return setMeter(D.band,z.index/(z.pts.length-1),null,green,(z.index/140).toFixed(1)+' / '+((z.pts.length-1)/140));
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
    patientView.firstElementChild.classList.toggle('openedCoat',has('scissors'));
    figures.react(patientView,event?'pain':'neutral',event?.type==='drop'||s.pulse>B.riskPulse);
    patientView.classList.toggle('flinch',event?.type==='move');
    board.dataset.stage=id;
    let body='<g id="background">'+image('drape')+'</g><g id="body">'+image(p.id===10?'arm':p.body)+'</g><g id="wound-and-organ">';
    if(p.id===10&&!has('dressing_pad')){
      for(const [x,y] of [[275,236],[404,234]]){
        if(x>340&&(!uncovered&&!s.proof&&!effects.has('cover')))continue;
        body+='<ellipse cx="'+x+'" cy="'+y+'" rx="46" ry="57" fill="var(--accent-red)" stroke="var(--ink)" stroke-width="4"/>';
        body+=circles(x-6,y-23,20,'var(--skin)')+circles(x+16,y+18,18,'var(--skin)')+circles(x-15,y+20,10,'var(--skin)')+fx.shine(x-9,y-25);
      }
    }
    const cut=(!p.pivot&&p.body!=='stomach'&&!p.followUp&&!p.sector)||!!p.woundCare||has('scalpel');
    body+=fx.tissue({p,has,id,later:later(),event:event?.type,cut});
    if(cut && p.body!=='burn'&&!has('dressing_pad'))body+='<g id="incision">'+image('wound')+'</g>';
    if(has('tourniquet')&&!has('dressing_pad'))body+=image('tourniquet',145,231,54,208);
    if((has('needle_holder')||event?.seam)&&!has('dressing_pad'))body+=fixed.join('');
    if(exam&&is('needle_holder')&&(hand||s.seam==='nurse'))body+=circles(218,248,20,green,dim)+text(218,253,'Т',cream);
    if(has('dressing_pad'))body+=image('dressing_pad',...C,...dimensions.dressing_pad);
    if(has('medical_tape'))body+=performed.join('');
    if(has('splint')&&!later()&&returning!=='pivot')body+=image('splint',...loc.splint,...dimensions.splint);
    if(tableTools.includes('scissors')&&!has('scissors'))body+=image('sleeve');
    if(p.woundCare){
      if(has('scalpel')&&!has('dressing_pad'))body+=image('node',516,193,62,60);
    }else if(is('electrocautery')||savedArc&&is('gauze_wipe'))body+=image('node',...C,146,124);
    else if(tableTools.includes('electrocautery')&&!has('electrocautery')&&has('scalpel'))body+=image('node',449,204,62,60);
    if(s.slip&&interrupted?.id==='bandage')body+=path(interrupted.z.pts.slice(0,interrupted.z.index+1),cream,22);
    if(returning==='pivot'||returning==='wrap')body+=path(turnTail.done,cream,22);
    if(p.sector&&savedArc?.done&&(returning==='arc'||is('gauze_wipe')))body+=path(savedArc.done,green,8);
    if(exam&&is('electrocautery')&&!returning)body+=path(savedArc,dim,4,'5 10');
    if(exam&&is('gauze_wipe')&&savedArc?.done)body+=path(savedArc,cream,4,'7 10');
    if(!scouting()&&has('gauze_wipe')&&p.object==='glass'&&!has('tweezers')&&!is('tweezers'))body+=image('glass',...(p.id===9?[271,236]:C),55,55);
    if(is('tweezers')&&p.object==='stamp')body+=path([[287,154],[323,176],[336,225],[345,266]],'var(--ink)',22)+path([[287,154],[323,176],[336,225],[345,266]],'var(--skin)',11);
    if(effects.has('vessel')&&is('scalpel','tweezers','electrocautery')){
      body+=path([[202,263],[287,270],[352,302],[433,280],[479,299]],dim,10)+
        path([[202,263],[287,270],[352,302],[433,280],[479,299]],'var(--work)',6,'11 5');
    }
    if(p.object==='roll'&&cut&&!is('tweezers')&&!has('dressing_pad'))body+=rolls.map(pt=>image('roll',...pt,58,58)).join('');
    if(is('scalpel','gauze_wipe','applicator')&&effects.has('xray')&&!has('tweezers')){
      const points=p.object==='roll'?rolls:[p.id===12||exam?[411,230]:p.id===9?[271,236]:C];
      for(const pt of points)body+=image(p.object,...pt,51,51)+circles(...pt,32,'none',green,3);
    }
    if(!cut&&effects.has('xrayArea'))body+='<ellipse cx="340" cy="235" rx="128" ry="78" fill="var(--fade)" stroke="'+green+'" stroke-width="3" stroke-dasharray="10 8"/>';
    if(is('applicator')&&effects.has('cover'))body+=path([[340,172],[340,298]],dim,4,'5 7');
    if(is('applicator')&&(effects.has('focus')||effects.has('focusScan')))body+=circles(...C,75,'var(--mark)',red,4);
    if(is('tweezers')&&p.object==='roll'&&effects.has('focusScan'))body+=circles(337,202,48,'var(--mark)',red,4);
    if(s.proof&&p.id===9&&is('tweezers'))body+=path([[226,183],[226,265],[290,265]],green,5);
    if(p.id===10&&s.proof&&is('applicator'))body+=path([[464,188],[402,204],[271,231]],green,4,'5 7');
    if(returning==='cut')body+=path(curve(27,i=>[213+127*i,C[1]-Math.sin(i*Math.PI/2)*16]),red,10);
    if(parallel()){
      const a=loc.pressure_pad,b=p.id===12||p.id===8?[411,230]:[262,225];
      const pt=pairIds[urgent]==='pressure_pad'?a:b;
      if(!is('pressure_pad'))body+=circles(...a,34,red)+circles(...a,15,cream);
      else if(p.id===12||p.id===8)body+=image(p.object,...b,82,82);
      else body+=path([[251,188],[251,282],[429,282],[429,188]],cream,5,'5 7');
      if(!showPriority())body+=circles(pt[0]+23,pt[1]-18,13,'var(--accent-red)')+circles(pt[0]+28,pt[1]+24,9,'var(--accent-red)')+
        '<circle class="beat" cx="'+pt[0]+'" cy="'+pt[1]+'" r="41" fill="none" stroke="'+cream+'" stroke-width="4"/>';
      else body+=path([[pt[0],142],[pt[0],pt[1]-41]],dim,4)+rect(pt[0]-95,101,190,41,hand?green:gold,dim)+text(pt[0],129,hand?D.held:D.priority,hand?cream:dim);
    }else if(pair&&s.step===pair.at+1&&tableTools[pair.at]==='pressure_pad'){
      body+=circles(...loc.pressure_pad,31,cream,dim)+circles(...loc.pressure_pad,20,green,dim);
    }
    if(is('tweezers','tourniquet','dressing_pad','splint')){
      body+=rect(454,336,298,145,'var(--work)',dim)+rect(465,347,276,123,'var(--wash)','var(--accent-green)');
      if(is('tweezers'))body+=text(603,413,D.tray,dim,'lg');
    }
    if(!p.woundCare&&(is('electrocautery')||savedArc&&is('gauze_wipe')))body+=fx.lump(...C);
    $('#base').innerHTML=body+'</g>';
    closeEdges();
  }
  function closeEdges(){
    const wound=$('#incision');
    if(wound&&fixed.length){
      const pairs=p.stitches??(p.beats?(p.id===9||p.id===14?2:3):T.needle_holder.pairs+(p.difficulty>=B.extraStitch?1:0));
      const scale=1-.86*clamp(Math.floor(fixed.length/2)/pairs);
      wound.style.setProperty('--ridge','1');
      wound.setAttribute('transform','translate(0 235) scale(1 '+scale+') translate(0 -235)');
    }
  }
  function targets(){
    let a='',bounds='',tip='';
    const zone=pt=>circles(...pt,tol,'var(--zone)','var(--ochre)',2);
    const tube=pts=>path(pts,'var(--zone)',tol*2);
    if(is('scissors','scalpel','bandage','electrocautery')){
      const pts=z.pts;
      const last=pts[pts.length-1];
      if((p.id===4&&is('scalpel')&&!returning)||(p.sector&&is('electrocautery')&&returning!=='arc')||(p.pivot&&is('bandage')&&!returning))
        a+=circles(...last,24,'none',gold,5)+circles(...last,30,'none',dim,3);
      if(is('bandage'))a+=path(pts.slice(0,z.index+1),cream,25)+path(pts.slice(0,z.index+1),'var(--paper-shade)',2);
      else{
        const done=pts.slice(0,z.index+1);
        if(is('scalpel','scissors'))a+=path(done,is('scalpel')?'var(--mark)':dim,14);
        a+=path(done,is('scalpel')?red:green,11);
        if(is('scalpel','scissors'))a+=path(done,is('scalpel')?dim:cream,2);
      }
      const rest=pts.slice(z.index);
      a+=path(rest,dim,8)+path(rest,cream,4,'11 9')+rect(last[0]-10,last[1]-10,20,20,cream,dim);
      if(is('electrocautery','bandage')&&rest.length>9){
        const [u,v]=rest[7],prev=rest[6];
        a+=g('<path d="M-11 -9L10 0L-11 9Z" fill="'+gold+'" stroke="'+dim+'" stroke-width="2"/>',move([u,v])+' rotate('+Math.atan2(v-prev[1],u-prev[0])*180/Math.PI+')');
      }
      a+=marker(pts[z.index],is('scissors')?'✂':'',17,z.lock?'var(--danger)':gold);
      bounds=tube(pts);
      tip=z.lock?D.cool:z.index?D.partial:D.guideStart;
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
        if(r>0)a+='<g opacity="'+Math.min(1,r/15)+'">'+circles(u,v,r,red,cream,Math.min(2,r*.18))+circles(u-r*.25,v-r*.22,r*.27,'var(--skin)')+circles(u+r*.6,v+r*.86,r*.36,red)+
          (j%2===0?'<g transform="translate('+u+' '+v+') scale('+r/34+')">'+fx.pool(17,21)+'</g>':'')+'</g>';
        bounds+=zone([u,v]);
      });
      tip=t.gesture;
    }
    if(is('applicator')){
      if(heatMap())a+=rect(190,138,300,194,cream,dim);
      a+='<ellipse cx="340" cy="235" rx="'+t.radiusX+'" ry="'+t.radiusY+'" fill="var(--zone)" stroke="'+dim+'" stroke-width="5"/>';
      coating.forEach((pt,j)=>{
        a+=z.spots.includes(j)?circles(...pt,22,'var(--wash)')+circles(...pt,6,green)+(heatMap()?'':fx.gel(...pt)):marker(pt,'',9);
        bounds+=zone(pt);
      });
      tip=heatMap()?D.heatMap:z.dose<=0?D.depleted:p.id===5?D.focus:D.gel;
    }
    if(is('needle_holder')){
      closeEdges();
      a+=fixed.join('');
      if(down&&z.lastMark&&z.index%2)a+=path([z.lastMark,[(z.lastMark[0]+down.pos[0])/2+10,(z.lastMark[1]+down.pos[1])/2],down.pos],dim,3);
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
      const center=p.id===4?[z.pos[0]-25,z.pos[1]-29]:z.pos;
      // Only the ink lags. The capture ring and wire coordinates remain exact.
      a+=down?'<g class="picked" style="translate:'+center[0]+'px '+center[1]+'px">'+image(p.object,0,0,size,size)+'</g>':image(p.object,...center,size,size);
      if(p.object==='roll'&&rolls.includes(upper)&&z.origin!==upper&&!down)a+=image('roll',...upper,62,62);
      const exposed=p.id!==9||s.proof||effects.has('xray')||help||!!down;
      if(exposed){
        const radius=p.id===4?16:29;
        a+=circles(...z.pos,radius,'none',z.free?cream:dim,7)+'<g class="grip'+(z.free?' free':'')+'">'+circles(...z.pos,radius,'none',z.free?green:gold,4)+'</g>';
      }
      if(p.id===4)a+=marker(z.pos,'',9);
      if(p.id===5&&s.proof&&rolls.includes(upper)&&!down)a+=path([[277,146],[313,168]],green,5);
      bounds+=zone(z.origin)+circles(...z.origin,t.extract,'none',green,2);
      tip=z.free?D.tweezersHelp:D.objectNames[p.object]+' · '+D.slowPull;
    }
    if(is('tourniquet','dressing_pad','splint')){
      const dest=loc[id],[w,h]=dimensions[id];
      const good=down && dist(down.pos,dest)<=tol && (is('tourniquet')||aligned());
      a+=rect(dest[0]-w/2,dest[1]-h/2,w,h,'var(--fade)',good?cream:dim)+rect(dest[0]-w/2,dest[1]-h/2,w,h,'none',good?green:cream,'10 5')+marker(dest)+g(image(id,0,0,w,h),transform(),'piece');
      if(p.id===2&&is('dressing_pad')&&active){
        // Compare corners in the local coordinates of the rotated pad.
        const center=down?.pos||dest;
        for(const x of [-1,1])for(const y of [-1,1]){
          const pt=[dest[0]+x*(w/2-6),dest[1]+y*(h/2-6)];
          const [u,v]=pieceVector([pt[0]-center[0],pt[1]-center[1]],true);
          const open=Math.abs(u)>w/2||Math.abs(v)>h/2;
          a+=circles(...pt,7,open?gold:green,dim,3);
        }
        $('#risk').textContent=!aligned()?'Жёлтые углы останутся открыты. Подгоните размер и поворот.':
          good?'Оба края закрыты. Теперь отпускайте.':down?'Сведите крестик с центром контура.':'Углы совпали. Перенесите повязку за крестик.';
      }
      if(good)a+=circles(...dest,17,green,dim);
      bounds=zone(dest);tip=is('tourniquet')?D.tight:aligned()?D.drag:D.adjust;
    }
    if(is('syringe','support','pressure_pad')){
      const pt=loc[id];
      if(is('pressure_pad'))a+=circles(...pt,38,red)+circles(pt[0]+22,pt[1]-17,19,'var(--accent-red)')+fx.jet(pt[0]+17,pt[1]-11);
      a+=spot(pt);
      if(down)a+=circles(...pt,31,'none',green,6);
      if(is('pressure_pad')&&!down)a+='<circle class="beat" cx="'+pt[0]+'" cy="'+pt[1]+'" r="36" fill="none" stroke="'+cream+'" stroke-width="4"/>';
      bounds=zone(pt);tip=is('syringe')?(z.jet?D.inject:D.drug):D.hold;
    }
    if(!active)tip=parallel()?D.chooseSite:D.pick+' · '+toolLabel(id);
    if(advance)tip=D.done;
    const lineTip=!choose()&&(help||!active||event||advance)?tip:'';
    if($('#tip').textContent!==lineTip)$('#tip').textContent=lineTip;
    if(advance&&is('dressing_pad','tourniquet','splint')){
      a='<g class="laid">'+image(id,...loc[id],...dimensions[id])+'</g>';
    }
    const scene=$('#scene');
    fx.paint(scene,a);
    collectMotion();
    const mask=zones()?bounds:'';
    fx.paint($('#zones'),mask);
    dirty=false;
  }
  function refresh(){layout();base();targets();feedback();updateToast();}
  function notify(msg,severe=false){
    message=msg;messageUntil=s.time+B.noticeTime;flash=severe;updateToast();
  }
  function updateToast(){
    const visible=(message&&s.time<messageUntil)?message:'';
    if(toast.textContent!==visible)toast.textContent=visible;
    const tone=flash||message===D.wrong?'bad':[D.done,D.relief,D.recovered].includes(message)?'good':'notice';
    if(toast.className!==tone)toast.className=tone;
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
  function fail(msg,cost){penalize(msg,cost);cancel();onMiss();}
  function complication(type,rule){
    if(event)return;
    cancel();interrupted={id,z,active,help};
    if(rule)triggered.add(rule);
    event={...rule,type,start:s.time};s.incidents++;
    if(rule?.trigger==='order'){s.orderLoss=B.lateLoss;s.compLoss+=s.orderLoss;event.missed=true;}
    if(type==='drop')s.pulse=Math.min(B.pulseLimit,s.pulse+B.complicationPulse);
    init(D.events[type][2]);help=true;
    notify(interrupted?.z.lock?D.heatHarm:interrupted?.z.bleed?D.jerk:complicationText(),true);refresh();stats();
  }
  // Count an exceptionally fast stroke once per instrument. Time spent reading,
  // paused, or holding an unfinished gesture cannot incur this deduction.
  function motion(){
    if(!down||event||down.scored||down.length<65||!B.fastMotion[id]||rushed.has(id))return;
    if(down.length/Math.max(.016,now()-down.began)<=B.fastMotion[id])return;
    rushed.add(id);down.scored=true;
    s.rush=Math.min(B.weights[4],(s.rush||0)+B.rushCost);
    s.lastError=toolLabel(id)+' — '+D.rushed;
    notify(D.rushed);
  }
  function success(assisted=false){
    if(advance)return;
    if(!assisted)motion();
    const rushedNow=down?.scored;
    down=null;
    if(is('tweezers')&&p.object==='roll'&&rolls.includes(z.origin)){
      rolls.splice(rolls.indexOf(z.origin),1);
      if(rolls.length===1){rolls[0][0]=376;rolls[0][1]=272;}
    }
    if(!assisted){
      if(!help&&!event&&learned())s.independent++;
      s.practice[id]=Math.min(2,learned()+1);
      if(!save.practice[id]||save.practice[id]<2){
        if(!save.seen.includes(id))save.seen.push(id);
        save.practice[id]=(save.practice[id]||0)+1;store();
      }
    }
    if(event){
      if(event.seam)s.seam=event.nurse?'nurse':assisted?'relief':'self';
      if(assisted&&!event.nurse)s.rescued=true;
      s.handled++;
      if(assisted&&!event.missed&&!event.nurse)s.compLoss+=B.complicationLoss;
      else if(!assisted&&!event.missed&&s.time-event.start>B.lateSeconds)s.compLoss+=B.lateLoss;
    }
    s.pulse=Math.max(B.firstPulse,s.pulse-B.settle);
    figures.react(patientView,'relieved');
    sound('done');advance=s.time+B.delay/1000;notify(event?(assisted?D.relief:D.recovered):rushedNow?D.rushed:D.done);dirty=true;
    pointer=null;pen=ring=null;board.classList.remove('using');marks.replaceChildren();stats();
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
      s.merged=true;
    }
    if(scouting()){uncovered=true;returning='';begin();return;}
    if(p.id===4&&is('scalpel')&&!returning){
      returning='cut';init('scalpel');z.pts=cutTail;refresh();return;
    }
    if(p.pivot&&is('bandage')&&!returning){
      turnTail.done=z.pts;returning='pivot';init('splint');refresh();return;
    }
    if(returning==='pivot'){
      returning='wrap';init('bandage');z.pts=turnTail;refresh();return;
    }
    if(p.sector&&is('electrocautery')&&!returning)savedArc.done=z.pts;
    if(savedArc?.done&&is('gauze_wipe')&&!returning&&tableTools[s.step-1]==='electrocautery'){
      returning='arc';init('electrocautery');z.pts=savedArc;refresh();return;
    }
    returning='';
    if(parallel())s.priority=id===pairIds[urgent];
    const deferred=parallel()&&id!==pairIds[urgent]&&!hand?complicationFor('order'):null;
    const scheduled=complicationFor('always');
    if(s.delegated&&is('dressing_pad')&&tableTools[s.step+1]==='medical_tape'){
      s.step+=2;begin();return;
    }
    s.step++;
    const risk=deferred||scheduled||p.complications.find(c=>!c.trigger&&c.after===s.step&&random()<c.probability);
    if(risk && s.step<tableTools.length){
      complication(risk.type,risk);interrupted=null;return;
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
    if(key==='holdEdge'&&event?.seam&&!down){
      event.nurse=true;success(true);notify('Держу. Третья метка ваша.');return;
    }
    if(key==='rescue'&&event){success(true);return;}
    if(key==='holdSite'&&parallel()&&!hand){hand=s.held=true;refresh();notify(D.defer);return;}
    if(key==='delegate'&&canDelegate()){s.delegated=true;success(true);return;}
    if(key==='tool'){
      if(!availableTools().includes(v))return;
      cancel();
      if(parallel()&&pairIds.includes(v)&&v!==id){switchSite(v);return;}
      if(v!==id){active=false;help=true;notify(D.wrong);}
      else{active=true;message='';sound(t.sound);}
      layout();feedback();dirty=true;
    }
    if(key==='help'){help=!help;if(parallel())showOrder=help;layout();feedback();dirty=true;}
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
      if(chosen===lower&&rolls.includes(upper)&&!covered){
        covered=true;
        complication('smear',{cause:'Нижний край зажат. Соседний свёрток закрыл обзор.',action:'Салфеткой откройте складку. Я придержу верхний свёрток.'});return;
      }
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
    const before=z.index;
    z.index=best>=end-10 && dist(pt,z.pts[end])<=tol*B.finishRadius?end:best;
    if(is('electrocautery')){
      // Same travel and idle heating on all three cases. Never lose the last safe mark.
      z.hot+=(z.index-before)*late.arcHeat;
      if(z.hot>=B.heatLimit||guidedArc()&&z.hot>B.overheatWarning*B.heatLimit){
        z.index=Math.min(z.index,end-1);tick(0,performance.now()/1000);return;
      }
    }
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
    if(finalWrap&&is('bandage')&&!returning&&!s.slip&&down.length>=late.wrapLead&&
       down.length/Math.max(.016,time-down.began)>late.wrapSpeed){
      s.slip=true;penalize(notes.brace.cause);complication('move',notes.brace);return;
    }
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
        down.bad=true;
        const assistedRoll=p.id===5&&rolls.length>1;
        z.bleed=!assistedRoll;
        penalize(assistedRoll?'Свёрток качнулся. Я придержу складку.':D.jerk,assistedRoll?late.rollDrag:1);
        if(p.beats&&onMiss())return;
        if(!snagged&&!event){
          const disruption=exam?notes.latch:p.id===7?notes.shard:p.id===5&&!assistedRoll?notes.roll:null;
          if(disruption){
            snagged=true; s.snag=true;
            complication(p.id===5?'smear':'bleeding',disruption);return;
          }
          if(!p.beats&&![1,5,7,8].includes(p.id)&&!(p.id===6&&effects.has('xray'))&&random()<B.bleedChance){
            if(p.id===6)snagged=true;
            complication('bleeding');return;
          }
        }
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
      motion();
      performed.push(path([a,b],'var(--paper-shade)',25)+path([a,b],cream,21));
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
          fixed.push((z.index%2?path([z.lastMark,pt],dim,5)+fx.stitch(...pt):'')+circles(...pt,5,dim));
          z.lastMark=pt;
          z.index++;
          if(exam&&z.index===2&&!s.seam){
            if(hand){s.seam='nurse';notify(exam.stay);layout();}
            else{complication('bleeding',{...exam.seam,seam:true});return;}
          }
          if(z.index===z.pts.length)success();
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
    if(event&&!down&&s.time-used>=B.reliefSeconds){success(true);return;}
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
        if(guidedArc()&&z.hot>=B.overheatWarning*B.heatLimit){
          cancel();z.lock=true;
          notify('Я отключила ток. Отпустите кнопку, дайте остыть. Метка осталась.',true);return;
        }
        if(z.hot>=B.heatLimit){
          s.burns=(s.burns||0)+1;
          z.hot=B.heatLimit;z.lock=true;cancel();penalize(D.heatHarm);
          if(!event)complication('heat');
        }else if(z.hot>B.overheatWarning*B.heatLimit)notify(D.earlyHeat,true);
      }else{
        z.hot=Math.max(0,z.hot-dt*t.cooling);
        if(z.lock&&z.hot<=t.restart){z.lock=false;dirty=true;notify(D.cooled);}
      }
    }
    if(!help&&!down&&s.time-used>B.hintSeconds){help=true;if(parallel())showOrder=true;layout();feedback();dirty=true;}
  }
  function draw(now){
    if(closed)return;
    const dt=clamp((now-previous)/1000,0,.2);previous=now;
    if(!paused()){
      s.time+=dt;
      if(parallel()&&!down)s.thinking=(s.thinking||0)+dt;
      s.pulse=Math.min(B.pulseLimit,s.pulse+B.pressure[s.pressure][0]*dt*(p.unstable?B.unstableFactor:1));
      if(s.time-beep>=B.monitorSeconds*B.firstPulse/s.pulse){beep=s.time;sound('monitor');}
      const drop=event?.type==='drop';
      const phase=(s.time-beep)*s.pulse/(B.monitorSeconds*B.firstPulse);
      const beat=reduced.matches?'1':(.6+.4*Math.pow(Math.cos(Math.PI*phase),6)).toFixed(2);
      if(scope.style.opacity!==beat){
        scope.style.opacity=beat;
        for(const pulse of pulses)pulse.style.opacity=beat;
      }
      if(Math.round(s.pulse)!==monitor||drop!==monitorDrop){
        monitorDrop=drop;
        if(!advance)figures.react(patientView,event?'pain':'neutral',drop||s.pulse>B.riskPulse);
        monitor=Math.round(s.pulse);$('#bpm').textContent=monitor;
        $('.vital').classList.toggle('high',monitor>B.riskPulse||drop);
        $('.vital').title=drop?D.vitalDrop:monitor>B.riskPulse&&monitor<B.pulseLimit?D.pressureAlert:monitor+' '+D.rate;
      }
      tick(dt,now/1000);
      if(closed)return;
      if(s.time-statAt>.5){statAt=s.time;stats();}
      if(pointer&&box){showPointer(pointer);pointer=null;}
      handState();
      if(dirty)targets();
      breathe();
      if(down||is('electrocautery')||advance||feedbackNeeded){feedback();feedbackNeeded=false;}
      updateToast();
    }
    if(!paused())frame=requestAnimationFrame(draw);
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
    if(active&&!advance&&!paused())showPointer(point(e));
    gestureStart(point(e),now());feedbackNeeded=true;handState();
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
    if(e.button===0&&down){gestureEnd(point(e),now());feedbackNeeded=true;handState();}
    if(e.target!==board){pointer=null;marks.setAttribute('visibility','hidden');}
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
  const api={cancel,refresh,action,
    freeze(){cancelAnimationFrame(frame);},
    resume(){if(!closed){cancelAnimationFrame(frame);previous=performance.now();frame=requestAnimationFrame(draw);}},
    skip(){if(!advance)success(true);advanceStep();},
    destroy(){closed=true;cancelAnimationFrame(frame);down=null;},
    stats:()=>D.tolerance+' ±'+tol.toFixed(1)+(t.min?' · '+t.min+'–'+t.max+' '+D.seconds:'')+' · '+D.progress+' '+z.index};
  if(new URLSearchParams(location.search).get('test')==='1'){
    api.inspect=()=>({site:parallel()?{priority:pairIds[urgent],held:hand}:null,returning,board,id,t,tol,z,down:!!down,active,advance,event,scale,
      blood,coating,loc,dimensions,tray,rolls,C});
  }
  return api;
};
