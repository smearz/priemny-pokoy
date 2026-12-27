'use strict';
(async function () {
const $ = s => document.querySelector(s), main = $('#main'), modal = $('#modal');
function warn(text) {
  const b=document.createElement('button');
  b.innerText=text+'  ×'; b.onclick=()=>b.remove(); $('#errors').append(b);
}
const data={}, backups=window.GAME_DATA||{}, failures=[];
const names=['dialogue','balance','tools','patients'];
const fetched=await Promise.all(names.map(async name=>{
  try {
    const response=await fetch('data/'+name+'.json',{cache:'no-store'});
    if(!response.ok) throw Error(response.status);
    return {value:await response.json()};
  } catch(e) {return {error:e};}
}));
for(const [i,key] of names.entries()){
  const {value,error}=fetched[i];
  try {
    if(error) throw error;
    validate(key,value,backups[key],data); data[key]=value;
  }catch(e){
    try {
      check(backups[key],key);
      validate(key,backups[key],backups[key],data);
      data[key]=backups[key];
      if(!error||location.protocol!=='file:'||error instanceof SyntaxError) {
        let field=e.message;
        if(e instanceof SyntaxError)field=(e.message.match(/position (\d+)/)?.[1]||'')+' · '+(data.dialogue?.jsonError||'синтаксис JSON');
        else if(error)field=key;
        failures.push([key,field]);
      }
    }catch(bad){warn('Ошибка в data/'+key+'.js, поле '+bad.message+'. Проверьте копию данных и обновите страницу.');return;}
  }
}
const {dialogue:D,patients:P,balance:B,tools:T}=data;
for(const [key,f] of failures) warn(D.fileError+' data/'+key+'.json, '+D.field+' '+f+'. '+D.fallback);
const C=D.campaign;
const storageKey='priem-1986.1', clean=()=>({best:{},completed:[],volume:B.volume,mute:false,music:true,pressure:{},seen:[],practice:{},keepsakes:{},week:null,days:0,guide:true});
let save=clean(), warned=false;
function storageFail(){if(!warned)warn(D.savedFail);warned=true;}
function loadSave(){
  let raw,prev;
  try{raw=localStorage.getItem(storageKey);}catch{storageFail();return;}
  try{prev=JSON.parse(raw);}catch{return;}
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  if(!record(prev))return;
  for(const key of ['mute','music','guide'])if(typeof prev[key]==='boolean')save[key]=prev[key];
  if(Number.isFinite(prev.volume)&&prev.volume>=0&&prev.volume<=100)save.volume=prev.volume;
  save.week=clinicShift.restore(C,B.grades,prev.week);
  if(Number.isSafeInteger(prev.days)&&prev.days>=0)save.days=prev.days;
  if(Array.isArray(prev.seen))save.seen=[...new Set(prev.seen.filter(id=>typeof id==='string'&&(id==='support'||Object.hasOwn(T,id))))];
  for(const id of save.seen)save.practice[id]=prev.practice?.[id]===2?2:1;
  if(Array.isArray(prev.completed))save.completed=[...new Set(prev.completed.filter(id=>Number.isInteger(id)&&P[id-1]?.id===id))];
  if(save.completed.includes(prev.lastVisit))save.lastVisit=prev.lastVisit;
  for(const {id} of P){
    // Older saves kept completed visits, but never recorded the inspector's choice.
    if(save.completed.includes(id)){
      if(!P[id-1].alternate)save.keepsakes[id]=0;
      else if([0,1].includes(prev.keepsakes?.[id]))save.keepsakes[id]=prev.keepsakes[id];
    }
    const mode=record(prev.pressure)&&prev.pressure[id];
    if(['none','soft','hard'].includes(mode))save.pressure[id]=mode;
    const best=record(prev.best)&&prev.best[id];
    if(!record(best)||!Number.isInteger(best.total)||best.total<0||best.total>100)continue;
    const {total,parts}=best;
    save.best[id]={total,grade:B.grades.filter(n=>total>=n).length};
    if(Array.isArray(parts)&&parts.length===B.weights.length&&
       parts.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=B.weights[i])&&
       parts.reduce((a,b)=>a+b,0)===total)save.best[id].parts=parts;
  }
}
loadSave();
function store(){try{localStorage.setItem(storageKey,JSON.stringify(save));}catch{storageFail();}}
let ctx,out,music;
function mix(){
  music?.set(save.music&&!save.mute&&save.volume>0&&!document.hidden,state,paused);
}
document.addEventListener('visibilitychange',mix);
window.addEventListener('pagehide',()=>music?.set(false,state,false));
window.addEventListener('pageshow',mix);
const samples={}; // Assign a decoded AudioBuffer by sound id here to override synthesis.
function volume(){if(out) out.gain.setTargetAtTime(save.mute?0:save.volume/100,ctx.currentTime,.018);mix();}
function audioStart(){
  if(ctx){
    if(ctx.state==='suspended')ctx.resume();
    return;
  }
  if(!window.AudioContext)return;
  ctx=new AudioContext();out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);music=window.createClinicMusic(ctx,out,B.music);volume();
  for(const hz of [65,97.6]){
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.value=hz;gain.gain.value=.014;osc.connect(gain);gain.connect(out);osc.start();
  }
}
function sound(id='click'){
  if(!out||save.mute)return;
  if(samples[id]){const source=ctx.createBufferSource();source.buffer=samples[id];source.connect(out);source.start();return;}
  const [hz,length,level]=({monitor:[580,.115,.095],done:[435,.18,.18],snip:[360,.056,.21],clink:[820,.09,.13],rub:[136,.09,.14],electric:[245,.13,.11]})[id]||[300,.065,.16];
  const a=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
  a.frequency.value=hz;if(id!=='monitor')a.frequency.exponentialRampToValueAtTime(hz*.65,t+length);
  g.gain.value=0;g.gain.linearRampToValueAtTime(level,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+length);
  a.connect(g);g.connect(out);a.start();a.stop(t+length+.01);
}
document.addEventListener('click',()=>{audioStart();sound();},true);
const paths={music:'M9 17V6L20 3V14M9 10L20 7M9 17C9 13 2 15 2 19S9 21 9 17M20 14C20 10 13 12 13 16S20 18 20 14',sound:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 4Q27 12 19 20',mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',list:'M3 5H5M3 12H5M3 19H5M9 5H22M9 12H22M9 19H22',next:'M2 12H21M13 4L21 12L13 20',back:'M22 12H3M11 4L3 12L11 20',pause:'M8 4V20M16 4V20',book:'M3 4H11L12 6L14 4H21V19H14L12 21L10 19H3ZM12 6V21',pen:'M4 16L16 4L20 8L8 20L3 21ZM13 7L17 11',cassette:'M2 5H22V19H2ZM6 19L8 15H16L18 19M7 9H17V11H7Z',clock:'M12 6V12L16 14M12 2A10 10 0 1 0 12.01 2'};
const icon=id=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[id]+'"/></svg>';
const btn=(a,t,c='',extra='')=>'<button data-act="'+a+'" class="'+c+'" '+extra+'>'+t+'</button>';
const primary=(a,t)=>btn(a,t+icon('next'),'primary');
const img=(name,c='')=>'<img draggable="false" class="'+c+'" data-art="'+name+'" src="'+printKit.url(name)+'" alt="">';
const portrait=p=>img((p.id>8?'visit':'person')+p.id);
const num=n=>String(n).padStart(2,'0');
let state='',life,session,run,paused=false,debug=false,zones=false,op,idleTimer,lastActive;
const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal:life.signal});
// Bind short prepositions without changing dialogue strings or textContent.
function typeset(root){
  const pair=/(?:^|(?<=\s))(?:(?:в|к|с|у|о|от|об|по|ко|во|со|на|до|за|из|без|под|для|над) )+[«А-ЯЁа-яё0-9][^\s]*/giu;
  for(const block of root.querySelectorAll('blockquote,.narration,.exchange,.diary,.results p,.reply,.note>div,.recalled,.today,.passage,.copyNote,.report p,.paperChoice')){
    const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT),nodes=[];
    while(walker.nextNode())if(!walker.currentNode.parentElement.closest('.bound'))nodes.push(walker.currentNode);
    for(const node of nodes){
      const parts=[],src=node.data;
      let end=0;
      for(const m of src.matchAll(pair)){
        const span=document.createElement('span');span.className='bound';span.textContent=m[0];
        parts.push(src.slice(end,m.index),span);end=m.index+m[0].length;
      }
      if(end)node.replaceWith(...parts,src.slice(end));
    }
  }
}
function go(next){
  if(life){screens[state].exit();life.abort();clearTimeout(idleTimer);main.replaceChildren();}
  if(modal.open)modal.close();modal.replaceChildren();paused=false;$('#shell').classList.remove('frozen');
  state=next;life=new AbortController();main.className=next;
  mix();chrome();screens[next].enter();if(!op)typeset(main);debugUI();window.scrollTo(0,0);
}
function visitHeader(){
  const p=session?.p, treating=state==='operation'||state==='epilogue';
  const later=treating&&p?.followUp&&session.step>=p.followUp.after;
  $('#top .brand span').textContent=treating&&p?.inpatient?D.hospital:D.clinic;
  const week=state==='menu'?save.week:run?.week;
  $('#top .date').textContent=later?p.followUp.when:week?C.days[week.day].date:D.date;
}
function chrome(){
  const home=state==='menu', hard=state==='operation'&&session.pressure==='hard';
  $('#top').innerHTML='<div class="brand"><i></i><span></span></div><div class="date"></div><div class="audio">'+btn('music',icon('music')+'<span>'+D.music+'</span>','plain soundtrack','aria-pressed="'+save.music+'" aria-label="'+D.music+'" title="'+(save.music?D.musicOn:D.musicOff)+'"')+btn('mute',icon(save.mute?'mute':'sound'),'plain','title="'+(save.mute?D.soundOff:D.soundOn)+'"')+'<input type="range" min="0" max="100" value="'+save.volume+'" aria-label="'+D.volume+'"></div>'+
    (home?'':(!hard&&state!=='epilogue'?btn('pause',icon('pause')+D.pause,'plain'):'')+btn('leave',D.menu,'outline compact'));
  visitHeader();
  const room=home&&Object.keys(save.keepsakes).length?btn('room',D.room+icon('next'),'plain roomLink'):'';
  $('#foot').innerHTML=(home?btn('lesson',icon('book')+(save.completed.includes(1)?D.repeat:D.lesson),'plain')+room:progress())+btn('author',icon('pen')+D.author,'plain'+(debug?' on':''));
}
function progress(){
  if(state==='operation'&&session.firstAid)return '<div class="route"><span class="now">Первая помощь</span>Опрос после остановки кровотечения</div>';
  const pos=['interview','card','operation','epilogue'].indexOf(state);
  const status=run.week?D.day+' '+(run.week.day+1)+' / 5'+(session?' · '+C.patient+' '+(run.index+1)+' / '+run.ids.length:''):D.solo;
  return '<div class="route">'+(state==='story'&&run.week.phase==='prologue'?C.prologue:status)+
    (pos>=0?D.phases.map((t,i)=>'<span class="'+(pos===i?'now':'')+'">'+t+'</span>').join(''):'')+'</div>';
}
document.addEventListener('input',e=>{
  if(e.target.matches('.audio input')){save.volume=+e.target.value;save.mute=false;volume();store();const b=$('#top [data-act=mute]');b.innerHTML=icon('sound');b.title=D.soundOn;}
});
function newRun(ids,day=false,guide=false){
  run={ids,index:0,results:[],day,guide};newPatient();
}
function newPatient(ward=false){
  const id=run.ids[run.index],p=P[id-1];
  session={p,lesson:run.guide&&id===1,finale:run.day&&id===8,chapter:run.week?.day,dayIndex:run.week?.day??save.days,independent:0,trust:100,asked:[],line:p.story,shown:[],proof:false,
    tests:[],vouchers:p.vouchers,diagnosis:'',risk:false,pressure:save.pressure[id]||p.pressure,
    errors:0,precision:100,handled:0,incidents:0,compLoss:0,time:0,step:0,pulse:B.firstPulse,branch:-1};
  session.kit=clinicShift.kit(P,run.week||save.week);
  session.practice=run.week?{}:{...save.practice};
  if(run.week)for(const name of session.kit)session.practice[name]=Math.min(2,run.week.records.filter(r=>!r.skipped&&P[r.id-1].tools.includes(name)).length);
  session.firstAid=ward&&session.finale;
  go(session.firstAid?'operation':run.day&&!ward?'corridor':'interview');
}
function score(){
  const s=session,p=s.p,[dx,invest,saved]=B.diagnosticPoints;
  const grades=[s.precision/100,Math.max(0,1-s.compLoss/B.weights[1]),
    ((s.diagnosis===p.diagnosis?dx:0)+(s.risk?invest:0)+saved*(s.proof&&s.risk&&s.tests.every(i=>p.tests[i].useful)?1:0))/(dx+invest+saved),
    s.trust/100,Math.max(0,1-(s.rush||0)/B.weights[4]-Math.max(0,s.time-(s.thinking||0)-p.tools.length*B.secondsPerStep)*B.pressure[s.pressure][1]/100)];
  const parts=grades.map((v,i)=>Math.round(v*B.weights[i])||0);
  const total=parts.reduce((a,b)=>a+b,0);
  return {parts,total,grade:B.grades.filter(n=>total>=n).length};
}
function rows(){
  const sc=score();
  return sc.parts.map((v,i)=>'<div class="row"><span>'+D.components[i]+'</span><b>'+v+' / '+B.weights[i]+'</b></div>').join('');
}
function pressure(allowNone=true){
  return '<div class="label">'+D.pressure+'</div><div class="seg">'+Object.entries(D.pressures).filter(([v])=>allowNone||v!=="none"||session.pressure===v).map(([v,t])=>btn('pressure:'+v,t,session.pressure===v?'active':'')).join('')+'</div>';
}
function setPressure(v){
  session.pressure=v;save.pressure[session.p.id]=v;store();chrome();debugUI();
  if(state==='card')card();if(op)op.refresh();
}
function popupBox(body){
  paused=state!=='operation'||session.pressure!=='hard';
  $('#shell').classList.toggle('frozen',paused);
  if(paused){op?.freeze();clearTimeout(idleTimer);}
  mix();op?.cancel();modal.innerHTML=body;
  if(!modal.open)modal.showModal();
}
function closeBox(){
  const frozen=paused;
  modal.close();modal.replaceChildren();paused=false;$('#shell').classList.remove('frozen');
  if(frozen){
    op?.resume();
    if((state==='interview'||state==='card')&&$('#idle')&&!$('#idle .recordNote'))idle();
  }
  mix();lastActive=Date.now();
}
modal.oncancel=e=>{e.preventDefault();closeBox();};
function pause(){
  if(state==='operation'&&session.pressure==='hard')return;
  popupBox('<h2>'+D.pause+'</h2><p>'+D.pauseLine+'</p><div class="actions">'+primary('close',D.resume)+btn('leave',D.menu,'outline')+'</div>');
}
function home(){
  const w=save.week,done=w?.phase==='done';
  const action=!w?D.start:done?C.revisit:C.continue;
  main.innerHTML='<div class="heroArt">'+img('clinic')+figures.portrait('intern','neutral','standing')+'</div><section class="intro"><h1>'+img('wordmark')+'<span>'+D.title+'</span></h1>'+
    '<p>'+(done?C.afterLine:w&&w.phase!=='prologue'?C.resumeLine:D.intro)+'</p><div class="weekName">'+campaignTitle(w)+'</div>'+weekStrip(w)+
    '<div class="actions">'+primary('day',action)+btn('list',icon('list')+D.list,'outline')+'</div>'+
    '<div class="settings"><label class="guide"><input type="checkbox" '+(save.guide?'checked':'')+' id="guide">'+D.lessonToggle+'</label>'+
    (w?btn('restart',C.again,'plain compact'):'')+'</div></section><small class="serial edition">Макет 1.0</small>';
  $('#guide').onchange=e=>{save.guide=e.target.checked;store();};
}
function replayOpen(id){
  return id===1||debug||save.week?.records.some(r=>r.id===id&&!r.skipped);
}
function menuList(){
  const issued=clinicShift.kit(P,save.week);
  main.innerHTML='<div class="titlebar"><h2>'+D.patients+'</h2>'+btn('back',icon('back')+D.back,'plain')+'</div>'+
    '<p class="kitNote">Повторный приём открывается после выписки. Выдано инструментов за неделю · '+issued.size+' / '+Object.keys(T).length+'</p>'+
    '<div class="roster">'+clinicShift.sort(P).map(p=>{
      const open=replayOpen(p.id),day=C.days.find(d=>d.ids.includes(p.id));
      return btn('patient:'+p.id,portrait(p)+'<div><small>'+day.week+' · № '+num(p.id)+'</small><strong>'+p.name+'</strong><span'+(open&&save.best[p.id]?' class="stamp" data-grade="'+save.best[p.id].grade+'"':'')+'>'+
        (!open?'После выписки':save.best[p.id]?D.grades[save.best[p.id].grade]+' · '+save.best[p.id].total:D.unseen)+'</span></div>'+(open?icon('next'):'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17"/></svg>'),'entry',open?'':'disabled');
    }).join('')+'</div>';
}
function keepsake(id){
  const p=P[id-1];
  const weekEntry=run?.week?.records.find(r=>r.id===id&&!r.skipped);
  return (weekEntry?.branch??save.keepsakes[id])===1?p.alternate:p.keepsake;
}
function giftButton(id,mode){
  const item=keepsake(id);
  const caption=mode==='ledge'?'':'<span>'+(mode==='new'?'<small>'+D.room+'</small>':'')+item.title+(mode==='new'?'<em>'+D.openGift+' →</em>':'')+'</span>';
  return btn('gift:'+id,img('keepsakes/'+item.art)+caption,'gift '+mode,'aria-label="'+item.title+'" title="'+item.title+'"');
}
function shelf(ids,mode='ledge'){
  if(!ids.length)return '';
  return '<div class="shelf '+mode+'">'+ids.map(id=>giftButton(id,mode)).join('')+'</div>';
}
function dayShelf(){
  return shelf(run.results.filter(r=>!r.skipped&&r.id!==8).map(r=>r.id));
}
function room(){
  const ids=Object.keys(save.keepsakes).map(Number);
  const recent=ids.includes(save.lastVisit)?keepsake(save.lastVisit):null;
  main.innerHTML='<div class="titlebar"><h2>'+D.room+'</h2>'+btn('back',icon('back')+D.back,'plain')+'</div>'+
    '<div class="staffroom"><aside>'+figures.portrait('tamara','personal')+'<blockquote>'+(recent?.line||D.roomLine)+'</blockquote></aside><div class="cupboard">'+
    Array.from({length:Math.ceil(ids.length/4)},(_,i)=>shelf(ids.slice(i*4,i*4+4),'wood')).join('')+'</div></div>';
}
function lookAt(id){
  const item=keepsake(id);
  const reaction=$('.staffroom blockquote');
  if(reaction)reaction.textContent=item.line;
  popupBox('<div class="memory"><div class="label">'+D.kept+' · № '+num(id)+'</div>'+img('keepsakes/'+item.art)+'<h3>'+item.title+'</h3><b>'+P[id-1].fullName+'</b><p>'+item.note+'</p>'+btn('close',D.backShelf,'outline compact')+'</div>');
}
// Between appointments the only mutable campaign state is the saved journal.
function continueWeek(phase,frame=0){
  if(!save.week)save.week=clinicShift.fresh();
  const w=save.week;
  if(phase)Object.assign(w,{phase,frame});
  if(w.phase==='dawn'&&w.day===0)w.phase='visit';
  if(w.phase==='done'){w.phase='ending';delete w.tape;}
  const results=w.records.slice(clinicShift.offset(C,w.day));
  run={day:true,ids:C.days[w.day].ids,index:results.length,results,guide:save.guide,week:w};
  session=null;
  store();
  if(w.phase==='visit')newPatient();
  else go(w.phase==='summary'?'summary':'story');
}
function advanceStory(){
  const {phase,frame}=run.week;
  if(phase==='prologue')return frame+1<C.prologueFrames.length?continueWeek(phase,frame+1):continueWeek('dawn');
  if(phase==='dawn')return continueWeek('visit');
  if(phase==='crisis')return newPatient(true);
  if(phase==='ending'&&frame===1&&run.week.tape==null)return;
  if(phase==='ending'&&frame<3)return continueWeek(phase,frame+1);
  if(phase==='ending'){
    Object.assign(run.week,{phase:'done',frame:0});store();go('menu');
  }
}
function weekStrip(w){
  const done=w?.phase==='done'||w?.phase==='ending';
  return '<div class="weekstrip">'+C.days.map((d,i)=>{
    const past=done||i<w?.day||i===w?.day&&w?.phase==='summary';
    return '<span class="'+(past?'past':i===(w?.day??0)?'current':'')+'">'+
      (past?'✓ ':'')+['ПН','ВТ','СР','ЧТ','ПТ'][i]+' '+d.date.slice(0,2)+'</span>';
  }).join('')+'</div>';
}
function campaignTitle(w){
  if(!w)return C.caption;
  if(w.phase==='prologue')return C.prologue+' · '+C.prologueFrames[w.frame][1];
  if(w.phase==='done')return C.finishLine;
  if(w.phase==='ending')return C.ending;
  if(w.phase==='crisis')return C.alarm+' · '+P[7].name;
  const day=C.days[w.day],n=w.records.length-clinicShift.offset(C,w.day);
  return D.day+' '+(w.day+1)+' · '+day.title+' · '+(w.phase==='summary'?D.total:C.patient+' '+(n+1)+' / '+day.ids.length);
}
function shot(art){
  const layers={
    desk:['corridor','person9'],nurse:['corridor','person9'],office:['week/cabinet','person10'],
    last:['corridor','person9'],receipt:['corridor','person8']
  };
  if(layers[art]){
    const [bg,person]=layers[art];
    return '<div class="still '+art+'">'+img(bg)+figures.portrait(({person8:8,person9:'tamara',person10:'boss'})[person],art==='last'?'relieved':'talking','actor'+(art==='desk'?' standing':''),true)+'</div>';
  }
  if(['morning','water','chess','film'].includes(art)){
    const props={morning:'chalk',water:'ticket',chess:'rook',film:'film'};
    return '<div class="still tableStill '+art+'">'+img('week/table')+img('keepsakes/'+props[art],'prop')+'</div>';
  }
  const tape=art==='playing'||art==='tape';
  const scene=tape?figures.portrait('prof',art==='playing'?'talking':'neutral','recorder'+(art==='tape'?' stillPhoto':''),art==='playing'):img('week/'+art);
  if(art==='tape')return btn('storyNext',scene,'still tape','aria-label="'+C.prologueFrames[5][6]+'"');
  return '<div class="still '+art+(tape?' recording':'')+'">'+scene+'</div>';
}
function exchange(who,line){
  return '<p class="exchange"><b>'+who+'</b>'+line+'</p>';
}
function passage(art,label,title,body,action,extra=''){
  main.innerHTML='<div class="spread">'+shot(art)+'<section><div class="label">'+label+'</div><h2>'+title+
    '</h2>'+body+'<div class="actions">'+primary('storyNext',action)+extra+'</div></section></div>';
}
function story(){
  const w=run.week,d=C.days[w.day],n=w.frame;
  if(w.phase==='prologue'){
    const [art,title,who,line,replyBy,reply,action]=C.prologueFrames[n];
    const label=C.prologue+' · '+(n+1)+' / '+C.prologueFrames.length;
    return passage(art,label,title,exchange(who,line)+exchange(replyBy,reply),action,btn('skipIntro',C.skip,'plain compact'));
  }
  if(w.phase==='dawn'){
    const label=D.day+' '+(w.day+1)+' · '+d.week+' · '+d.date.split(' 1986')[0];
    return passage(d.art,label,d.title,weekStrip(w)+'<p class="narration">'+d.detail+'</p>'+exchange(D.tamara,d.line),
      C.startDay);
  }
  if(w.phase==='crisis'){
    const issue=w.records.find(r=>r.id===14),index=issue?.held?3:issue?.recovered?4:w.orders.includes('copy')?6:
      w.orders.includes('sign')?0:issue?.proof?2:w.records.some(r=>r.grade<2)?5:1;
    const [who,line]=clinicShift.select(D,'finish',index);
    return passage('broken',d.week+' · '+C.atDoor,C.alarm,'<p class="narration">'+C.crack+'</p>'+exchange(D[who],line),C.toInspector);
  }
  const last=w.records.at(-1),branch=last.skipped?2:last.branch;
  if(n===0){
    const note=last.skipped?'':C.notices[branch===1?w.orders.includes('copy')?5:0:last.paper===1?3:w.records.find(r=>r.id===3)?.sheet===0?2:w.records.find(r=>r.id===9)?.proof?1:4];
    const file=last.paper===1&&branch===1?'На приложенном листе время дежурства и инициалы Тамары. Она кладёт запись рядом с чистовым актом.':C.files[last.paper??2];
    const trail=last.skipped?C.noReport:[file,...w.orders.map(job=>(job==='copy'?D.paperTrail:D.signedTrail)[branch]),D.diary[branch]].join(' ');
    return passage(branch===2?'last':'receipt',C.ending+' · '+d.week,C.endTitle[branch],
      '<p class="narration">'+C.endLine[branch]+'</p>'+exchange(branch===2?D.tamara:D.inspector,C.endQuote[branch]+(note?' '+note:''))+
      '<p class="diary">'+trail+'</p>',C.nextRecord,last.skipped?'':giftButton(8,'ledge'));
  }
  if(n===1){
    const choices=clinicShift.recordings(w);
    const list=choices.map(id=>btn('tape:'+id,id?P[id-1].name:'Оставить паузу','choice tapeChoice'+(w.tape===id?' chosen':''),'aria-pressed="'+(w.tape===id)+'"')).join('');
    passage('playing',C.ending+' · '+C.cassette,C.two,'<p class="narration">'+C.tapeEnd+'</p>'+
    exchange(D.prof,C.lastWord)+'<div class="label">О чём рассказать?</div>'+list,C.record);
    $('main [data-act="storyNext"]').disabled=w.tape==null;return;
  }
  if(n===2){
    const id=w.tape??clinicShift.recordings(w)[0],message=C.recordings[id?P[id-1].callback_tags[0]:'none'];
    return passage('playing',C.ending+' · '+C.toTape,C.answer,'<blockquote>'+message+'</blockquote>'+
      '<p class="diary">'+(C.lastAction[branch]||'')+'</p><p class="narration">'+C.click+'</p>'+exchange(C.beforeCrash,C.waiting),C.nextRoom);
  }
  const completed=w.records.filter(r=>!r.skipped);
  const totals=[[C.visits,completed.length+' / '+w.records.length],[C.proof,completed.filter(r=>r.proof).length+' / '+w.records.length],
    [C.grade,Math.round(w.records.reduce((n,r)=>n+r.total,0)/w.records.length)]];
  return passage('last',C.ending+' · '+C.journal,C.finishLine,'<p class="narration">'+C.lastScene+'</p>'+
    totals.map(([k,v])=>'<div class="row">'+k+'<b>'+v+'</b></div>').join('')+exchange(D.tamara,C.last),C.lastButton);
}
function postVisit(row){
  const [who,line,m]=clinicShift.select(D,'after',run.week.day,{...row,tags:P[row.id-1].callback_tags});
  if(!row.proof&&!row.skipped&&P[row.id-1].unknown){
    return {who:'tamara',name:D.tamara,phone:false,line:P[row.id-1].unknown,m:{...m,replyBy:'boss',reply:C.unknownReply[row.id%3]}};
  }
  const phone=who==='inspector'&&run.week.day<4;
  return {who,line,m,phone,name:phone?D.inspector+' · '+C.phone:D[who]};
}
function corridor(){
  const i=run.index,w=run.week,day=C.days[w.day],previous=run.results.at(-1);
  const opening=clinicShift.select(D,'opening',w.day);
  const {who,line,m,phone}=previous?postVisit(previous):{who:opening[0],line:opening[1],m:opening[2]};
  const job=m.job&&D.orders[m.job];
  const errand=!job?'':w.orders.includes(m.job)?'<span class="copyNote">✓ '+job.done+'</span>':
    btn('errand:'+m.job,icon('pen')+job.button,'outline compact','title="'+D.work+'"');
  const first=session.p.id===1;
  const found=id=>w.records.find(r=>r.id===id&&!r.skipped);
  const review=found(9)?.proof?'Строку для вечерников оставили. В шесть я сам проверю. ':'';
  const checks=w.day===4&&i===0?exchange(D.inspector,review+(w.orders.length?w.orders.map(key=>D.orders[key].echo).join(' '):D.checks[w.records.filter(r=>r.proof).length%D.checks.length])):'';
  const letter=w.day===2&&i===0&&found(3)?'<div class="diary">На вчерашнем бланке '+(found(3).sheet===0?'ваша пометка. Оба листа на месте.':'две разные записи. Пришлось оставить обе.')+' А в списке дежурных всего одна фамилия.</div>':'';
  const remember=previous?.id===11&&!previous.skipped?btn('listen',icon('cassette')+' Кассета','plain compact'):'';
  const welcome=first?'<p class="narration">'+day.detail+'</p>'+exchange(D.tamara,day.line):'';

  main.innerHTML='<div class="scene"><div class="hall">'+img('corridor')+
    (w.day===4&&!session.finale&&who!=='inspector'?img('inspector','shadowMan'):'')+
    (phone?img('week/phone','speaker handset'):figures.portrait(who==='inspector'?8:who,'talking','speaker standing',true))+dayShelf()+
    '</div><section><div class="label">'+day.week+' · '+C.patient+' '+(i+1)+' / '+run.ids.length+'</div><h2>'+(first?day.title:D[who])+
    '</h2>'+(phone?'<small class="wire">'+C.phone+'</small>':'')+welcome+'<blockquote>'+line+'</blockquote>'+letter+exchange(D[m.replyBy],m.reply)+checks+
    (session.finale?'':'<div class="label">'+D.patients+' · № '+num(session.p.id)+'</div><h3>'+session.p.name+'</h3>')+
    '<div class="actions">'+primary('accept',session.finale?C.call:D.accept)+errand+remember+(first&&!w.orders.includes('copy')?btn('readIntro',C.prologue,'plain compact'):'')+'</div></section></div>';
}
function logVisit(row){
  run.results.push(row);
  if(!run.day)return;
  clinicShift.admit(C,run.week,row);
  if(run.week.phase==='summary')save.days++;
}
function summary(){
  const w=run.week,d=C.days[w.day],final=w.day===C.days.length-1,previous=run.results.at(-1);
  const avg=Math.round(run.results.reduce((n,r)=>n+r.total,0)/run.ids.length);
  const skill=run.results.reduce((n,r)=>n+(r.independent||0),0);
  const together=previous.held||previous.seam==='nurse'||previous.delegated;
  const closing=w.day===2&&!previous.skipped?
    (previous.held?'У Брагиной вы вовремя позвали меня. Я держала край, вы освободили проволоку. Даже нитка уцелела.':
      previous.recovered?'Видели, как у Брагиной след закрылся? Вы его открыли снова. В следующий раз позовите меня.':
      previous.priority?'У Брагиной вы сперва прижали край. Я только подхватила валик. Завтра дежурим в паре.':d.latePlain):
    w.day===4?(
      previous.skipped?C.stopped:
      previous.rescued?'Дежурный расписался на полях. Под его подписью место осталось. Впишите, с чего вы продолжили.':
      previous.grade<2?'Устали, доктор. В журнал я сама допишу, где пришлось переделать.':
      previous.slip?'Два раза кисть ловили. В первый раз из-за портфеля, а во второй уже из-за бинта. Первый виток всё-таки сберегли.':
      previous.burns?'Помните, как вчера я вам ток отключала? Теперь сами знаете, когда руку поднять. Отметьте в журнале оба края.':
      together?d.late:'Посмотрите на первый шов за неделю и на этот. Вот теперь можно и халат снять.'):
    w.day===3&&previous.burns?'Завтра я тоже буду у стола. Только у выключателя никого не будет. Увидите жёлтую риску — поднимите руку.':
    skill>=Math.ceil(run.ids.length*1.5)&&previous.grade>=2?d.late:d.latePlain;
  const reaction=final?exchange(D.tamara,closing):(()=>{
    const {name,line,m}=postVisit(previous);
    return exchange(name,line)+exchange(D[m.replyBy],m.reply);
  })();
  const comment=previous.skipped?C.stopped:closing;
  const notice=w.orders.length&&[0,2].includes(w.day)&&w.orders.includes(w.day===0?'copy':'sign')?
    exchange(D.boss,C.receipts[w.day===0?0:1]):'';
  main.innerHTML='<div class="evening"><section><div class="label">'+d.week+' · '+C.evening+'</div><h2>'+d.title+'</h2>'+
    (!previous.skipped?'<p class="narration">'+d.close+(w.day===0&&previous.proof?' Тамара вписывает вечерний приём после шести.':'')+'</p>':'')+reaction+notice+
    (!final?exchange(D.tamara,comment):'')+'</section><div class="summary report"><div class="label">'+D.total+' · '+D.day+' '+(w.day+1)+' / 5</div>'+
    '<h2>'+D.mean+' · '+avg+'</h2>'+run.results.map(r=>'<div class="row">'+P[r.id-1].name+'<b>'+(r.skipped?D.failed:D.grades[r.grade]+' · '+r.total)+'</b></div>').join('')+
    (avg>=B.commendation?'<div class="stamp">'+D.thanks+'</div>':'')+dayShelf()+
    primary('tomorrow',final?C.openEnding:C.nextDay)+(!final?'<p class="label">'+C.tomorrow+' · '+C.days[w.day+1].title+'</p>':'')+'</div></div>';
}
function hint(text,who='tamara'){
  return '<div class="note">'+(who==='tamara'?img('person9'):figures.portrait('prof','talking','recordNote',true))+'<div><strong>'+D[who]+'</strong>'+text+'</div></div>';
}
function professorHint(){
  const p=session.p;
  return hint(state==='card'?(p.consult||D.consults[p.id-1]):session.follow?p.follow.professor:p.professor,'prof');
}
function idle(){
  clearTimeout(idleTimer);
  lastActive=Date.now();
  function checkIdle(){
    if(!paused&&Date.now()-lastActive>=B.hintSeconds*1000 && $('#idle')){
      $('#idle').innerHTML=professorHint();return;
    }
    idleTimer=setTimeout(checkIdle,1000);
  }
  idleTimer=setTimeout(checkIdle,B.hintSeconds*1000);
}
function interview(){
  const s=session,p=s.p;
  const reviewing=s.evidence&&!s.proof;
  const page=s.follow?p.follow:p;
  const opening=s.follow?page.line:p.story;
  const trustLimit=s.follow?65:s.asked.length?45:0;
  const skipLabel=p.follow?D.skipShort+' · '+D.skipLabel+' '+Math.round(Math.min(trustLimit,s.trust)*B.weights[3]/100)+'/10':D.noProof;
  const round=p.follow?' · '+(s.follow?D.secondRound:D.firstRound):'';
  const cassette=btn('prof',icon('cassette')+D.cassette,'plain prof');
  let right='';
  const recalled=reviewing?s.asked.map(i=>'<small>'+p.questions[i][1]+'</small>').join(''):'';
  if(s.proof) right='<div class="label">'+D.newTruth+'</div><blockquote>'+p.truth+'</blockquote>'+primary('card',D.next);
  else if(reviewing){
    if(s.reply)right='<p class="reply">'+s.reply+'</p>';
    right+='<div class="label">'+(s.follow?D.secondTitle:D.evidenceTitle)+'</div>'+page.evidence.map((c,i)=>btn('present:'+i,'<b>'+c.title+' <span>'+D.present+' →</span></b>'+c.text,'paperChoice',s.shown.includes(i)?'disabled':'')).join('');
    right+='<div class="actions">'+btn('ask',icon('back')+D.back,'plain')+cassette+'</div>';
  }
  else right=p.questions.map(([q],i)=>!s.follow&&i===p.follow?.question?'':btn('question:'+i,(i===p.follow?.question&&!s.asked.includes(i)?'Уточнить · ':'')+q+icon('next'),'choice '+(s.asked.includes(i)?'asked':''))).join('')+'<div class="actions">'+btn('evidence',icon('book')+D.inspect,'primary')+(p.id===1?'':btn('card',skipLabel,'plain','title="'+D.skipCost+'"'))+'</div>';
  main.innerHTML='<div class="conversation"><section class="portrait">'+figures.line(s)+'<div class="trust"><span>'+D.trust+'</span><meter min="0" max="100" value="'+s.trust+'"></meter><b>'+s.trust+'</b></div></section><section class="speech'+(reviewing?' reviewing':'')+'"><div class="label">№ '+num(p.id)+' / '+p.name+round+'</div><h2>'+p.fullName+'</h2>'+(s.proof?'':'<blockquote>'+(reviewing?opening:s.line)+'</blockquote>')+(recalled?'<div class="recalled">'+recalled+'</div>':'')+right+
    (s.proof?'':'<div id="idle">'+(s.lesson?hint(D.evidenceGuide):'')+'</div>'+(reviewing?'':cassette))+'</section></div>';
  idle();
}
function card(){
  const s=session,p=s.p;
  const note=run.week?.orders.map(key=>'<div class="copyNote">'+(key==='copy'?D.orders.copy.note+' · '+p.fullName:D.requestSheet+' · '+D.tamara)+'</div>').join('')||'';
  const tests=p.tests.map((t,i)=>btn('test:'+i,'<span>'+t.name+(t.cost===2?'<small>'+(t.note||D.shortage)+'</small>':'')+'</span><b>'+(s.tests.includes(i)?'✓':t.cost||D.free)+'</b>','choice test '+(t.cost?'':'free ')+(s.tests.includes(i)?'checked':''),s.tests.includes(i)||s.vouchers<t.cost?'disabled':'')).join('');
  const results=s.tests.map(i=>{
    const t=p.tests[i];
    return '<p><b>'+t.name+'</b> '+t.result+(t.effect?'<small>✓ '+D.perks[t.effect]+'</small>':'')+'</p>';
  }).join('');
  const sheet=run.week&&p.id===3?'<div class="sheet"><b>Что отправить на повторную сверку?</b>'+C.recheck.map((line,i)=>btn('sheet:'+i,line,'choice '+(s.sheet===i?'checked':''))).join('')+'</div>':'';
  const choice=p.hypotheses.map((t,i)=>btn('dx:'+i,t,'choice diagnosis '+(s.diagnosis===t?'checked':''))).join('');
  main.innerHTML='<div class="titlebar"><div><div class="label">'+D.book+' № '+num(p.id)+' · '+D.age+' '+p.age+'</div><h2>'+p.fullName+'</h2></div>'+btn('prof',icon('cassette')+D.cassette,'plain prof')+'</div><div class="cardGrid"><section><div class="label">'+D.tests+'</div><h3>'+(p.vouchers?D.vouchers+' · '+s.vouchers:D.free)+'</h3>'+tests+'</section><section class="results"><div class="label">'+D.results+'</div>'+note+'<p>'+ (s.proof?p.truth:s.follow?p.follow.line:p.story)+'</p>'+(results||'<em>'+D.empty+'</em>')+sheet+(s.risk?'<div class="warning">'+D.risk+'<strong>'+riskText()+'</strong></div>':'')+'</section><section><div class="label">'+D.diagnose+'</div>'+choice+
    (p.tools.includes('syringe')?'<p>'+D.prescription+' — <b>'+D.drugs[p.drug]+'</b></p>':'')+(p.id===8?pressure(false)+'<small>'+D.hardNote+'</small>':'')+btn('operate',D.operation+icon('next'),'primary',s.diagnosis&&(!s.lesson||s.tests.length)?'':'disabled')+'</section></div><div id="idle">'+(s.lesson?hint(D.cardGuide):p.vouchers?hint(D.voucherGuide):!s.tests.length?hint(D.diagnosticsGuide):'')+'</div>';
  idle();
}
function riskText(){
  const p=session.p,risks=p.complications.map(c=>D.riskSigns[c.type]);
  if(p.tools.includes('electrocautery'))risks.push(D.riskSigns.heat);
  return [...new Set(risks)].join(' · ')||'Первый шов сделаете вы. Перевязку закончит Тамара.';
}
function operate(){
  const s=session;
  if(run.week&&s.p.id===3&&!s.doubleChecked&&(!s.proof||s.sheet!==0)){
    return popupBox('<h2>Сверка в журнале</h2>'+hint('На старой обложке вторая группа. На новом бланке третья. Оба листа сохраню, а обложку надо проверить.')+
      primary('verifySheet','Отметить обложку и оставить оба листа'));
  }
  if(s.diagnosis===s.p.diagnosis&&s.risk)return go('operation');
  const wrong=s.diagnosis!==s.p.diagnosis;
  const decisions=wrong?s.p.hypotheses.filter(h=>h!==s.diagnosis)
    .map(h=>btn(h===s.p.diagnosis?'examine':'recheck',h,'choice')).join(''):primary('examine',D.moreLook);
  popupBox('<div class="label">'+D.exam+'</div><h3>'+s.p.name+'</h3><p>'+
    (wrong?D.firstDx+' «'+s.diagnosis+'». '+D.inspectDx:D.inspectTest)+'</p>'+hint(s.p.exam)+
    '<div class="actions exam">'+decisions+'</div>');
}
function diagnosisNotes(){
  const s=session,p=s.p,correct=s.diagnosis===p.diagnosis;
  const [dx,risk,kept]=B.diagnosticPoints,unit=B.weights[2]/(dx+risk+kept);
  const reasons=[];
  if(s.rush)reasons.push(D.rushNote+' −'+s.rush);
  if(s.snag)reasons.push(D.closingExam[p.id===5?'roll':p.id===7?'shard':'latch'].cause);
  if(s.slip&&p.id!==8)reasons.push(D.closingExam.brace.cause);
  if(s.burns&&p.id!==8)reasons.push('Перегревов за операцию — '+s.burns);
  if(s.orderLoss)reasons.push(D.priorityLost+' −'+s.orderLoss);
  if(!s.proof)reasons.push((s.follow?D.missedHalf:D.missedStory)+' −'+(B.weights[3]-score().parts[3]));
  const lostDx=correct?0:Math.round(unit*dx),lostRisk=s.risk?0:Math.round(unit*risk);
  const lostVouchers=B.weights[2]-score().parts[2]-lostDx-lostRisk;
  if(lostDx)reasons.push(D.dxLoss+(s.diagnosis?' «'+s.diagnosis+'»':'')+' −'+lostDx);
  if(lostRisk)reasons.push(D.riskLoss+' −'+lostRisk);
  if(lostVouchers>0)reasons.push((!s.risk?'Нет обоснованного исследования':!s.proof?'Не сверили рассказ':'Лишнее направление')+' −'+lostVouchers);
  const tip=p.tests.find(t=>t.useful&&t.cost<=p.vouchers);
  return '<div class="diagnosisNotes" data-correct="'+correct+'"><b>'+(correct?D.correct:D.incorrect)+'</b> '+p.diagnosis+'.'+
    (reasons.length?'<small>'+reasons.join(' · ')+'</small>':'')+
    (!s.risk&&tip?'<small>'+D.advice+' — '+tip.name+'. '+tip.result+'</small>':
      !correct?'<small>'+p.exam+'</small>':s.lastError?'<small>'+D.advice+' · '+s.lastError+'</small>':'')+'</div>';
}
function examReview(s){
  if(!s.p.finalExam||!s.seam)return '';
  const lines=[
    s.orderLoss?'Защёлка вышла первой. Край пришлось очистить заново.':
      s.held?'У защёлки валик держала я.':'Сначала вы прижали край. Защёлка подождала.',
    s.burns?'Перегревов — '+s.burns+'. Оба края доведены от метки.':'Оба края прошли без перегрева.',
    s.seam==='nurse'?(s.held?'До второго стежка я валик так и не отпустила.':'После первого стежка край взяла я.'):
      s.seam==='relief'?'Между стежками помог дежурный.':'Между стежками вы сами прижали край.',
    s.slip?'Кисть соскользнула. Начало витка сохранили.':'Кисть на месте. Шину поправили между витками.'
  ];
  return '<aside class="examReview"><strong>'+D.closingExam.review+'</strong><ol>'+lines.map(t=>'<li>'+t+'</li>').join('')+'</ol></aside>';
}
function epilogue(){
  const s=session,p=s.p,sc=score();
  if(p.pretty&&s.branch<0){
    const jobs=run.week?.orders||[],byHand=jobs.includes('copy')?'Аркадий расправил первый лист и положил рядом с чистовым.':'Аркадий подвинул к вам чернильницу. «Синие. Я уж сам распишусь».';
    const may=!s.proof?'<details class="mayFile"><summary>Заглянуть в майский акт</summary>'+p.evidence.find(e=>e.contradiction).text+'</details>':'';
    const documents=C.filing.map((label,i)=>i===2||jobs.includes(i===0?'copy':'sign')?btn('paper:'+i,label,'choice '+(s.paper===i?'checked':'')):'').join('');
    main.innerHTML='<div class="conversation"><div class="portrait">'+figures.portrait(8,'relieved','loosened')+'</div><section class="speech"><div class="label">'+D.phases[3]+'</div><h2>'+D.treat+'</h2><blockquote>'+D.finalNote+'</blockquote><p class="diary">'+byHand+'</p>'+may+documents+(s.paper==null?'':D.choices.map((t,i)=>btn('branch:'+i,t+icon('next'),'choice actBranch')).join(''))+'</section></div>';return;
  }
  if(!s.logged){
    logVisit({id:p.id,...clinicShift.procedure(p.id,s),proof:s.proof,branch:s.branch,independent:s.independent,total:sc.total,grade:sc.grade,
      ...(s.held?{held:true}:{}),...(s.delegated?{delegated:true}:{}),...(s.priority?{priority:true}:{}),
      ...(s.orderLoss?{recovered:true}:{}),...(p.id===3?{sheet:s.sheet??2}:{}),...(p.id===8?{paper:s.paper??2}:{})});s.logged=true;
    save.keepsakes[p.id]=s.branch===1?1:0;save.lastVisit=p.id;
    if(!save.best[p.id]||save.best[p.id].total<sc.total)save.best[p.id]=sc;
    if(!save.completed.includes(p.id))save.completed.push(p.id);
    store();
  }
  const sheet=run.week&&p.id===3?'<p class="diary">Ваша пометка · '+C.recheck[s.sheet??2]+(s.doubleChecked?' · Обложка сверена с Тамарой.':' · Оба листа сохранены.')+'</p>':'';
  const after=s.proof||!p.unheard?p.epilogues[sc.grade]:p.unheard;
  const discharge=p.pretty?'<blockquote>'+(s.branch===1?p.pretty:p.epilogues)[sc.grade]+'</blockquote>':
    '<p class="today">'+(p.followUp?'Первая встреча':'Сегодня')+' · '+p.today+'</p>'+sheet+'<div class="label">Позднее · Из журнала</div><blockquote>'+after+'</blockquote>';
  main.innerHTML='<div class="wrapup"><div>'+figures.portrait(p.id,'relieved','discharged stillPhoto')+'<div class="label">'+D.phases[3]+' · '+p.fullName+'</div><h2>'+p.name+'</h2>'+discharge+examReview(s)+(s.finale?'':giftButton(p.id,'new'))+(s.lesson?hint(D.tutorialDone):'')+'<div class="actions">'+primary('next',run.day?(run.index===run.ids.length-1?D.finish:D.after):D.menu)+(!run.day?btn('retry',D.retry,'outline'):'')+'</div></div><section class="report"><div class="stamp" data-grade="'+sc.grade+'">'+D.grades[sc.grade]+'</div><h2>'+sc.total+' / 100</h2>'+rows()+diagnosisNotes()+'<small>'+D.stampTime+' '+Math.floor(s.time/60)+' '+D.minutes+' '+Math.floor(s.time%60)+' '+D.seconds+'</small></section></div>';
}
function next(){
  if(!run.day)return go('menu');
  continueWeek();
}
function debugStats(){
  if(!debug||!session||!$('#stats'))return;
  const s=session;
  $('#stats').innerHTML=rows()+'<p>'+D.stats+' '+score().total+' · '+D.mistakes+' '+s.errors+' · '+D.incidents+' '+s.handled+'/'+s.incidents+' · '+Math.floor(s.time)+' '+D.seconds+'</p>'+(op?op.stats():'');
}
function debugUI(){
  const active=!!session&&!['menu','summary','story'].includes(state);
  $('#debug').hidden=!debug;
  $('#debug').innerHTML=debug?'<div class="titlebar"><b>'+D.author+'</b>'+btn('author','×','plain')+'</div>'+(active?pressure()+'<div id="stats"></div><div class="actions">'+btn('step',D.skipStep,'outline compact')+btn('skip',D.skipCase,'outline compact')+'</div>'+(op?btn('zones',(zones?'✓ ':'')+D.zones,'plain'):''):'')+btn('reset',D.reset,'plain danger'):'';
  debugStats();
}
const screens={
  menu:{enter(){session=null;run=null;home();},exit(){}},
  story:{enter:story,exit(){}},
  corridor:{enter:corridor,exit(){}},
  interview:{enter:interview,exit(){}},
  card:{enter:card,exit(){}},
  operation:{enter(){op=window.startOperation({main,$,session,D,B,T,btn,img,icon,listen,sound,store,save,riskText,visitHeader,paused:()=>paused,zones:()=>zones,stats:debugStats,
    converse:()=>{session.firstAid=false;go('interview');},
    passage:()=>{popupBox('<div class="label">Из журнала · '+session.p.followUp.when+'</div><h2>Второй приём Белова</h2>'+
      hint('Олег Миронович пришёл сам. Направление положил на стол, пальто уже сдал. Врач ждёт нас в операционной.')+primary('close','Открыть запись повторного приёма'));paused=true;op?.freeze();$('#shell').classList.add('frozen');mix();},
    finish:()=>go('epilogue')});},exit(){op.destroy();op=null;}},
  epilogue:{enter:epilogue,exit(){}},
  summary:{enter:summary,exit(){}}
};
document.addEventListener('keydown',e=>{
  if(e.key==='F2'){e.preventDefault();if(!modal.open)act('author');}
  if(e.key==='Escape'&&!modal.open){e.preventDefault();if(op)op.cancel();else if(state==='menu')home();else if(!['summary','epilogue'].includes(state))pause();}
});
document.addEventListener('click',e=>{
  const target=e.target.closest('button[data-act]');
  if(!target||target.disabled)return;
  const action=target.dataset.act;
  // The card replaces its opener under the mouse. Only ignore the same click burst.
  if(state==='interview'){
    const open=session.cardClick;
    if(open&&e.detail&&Math.hypot(e.clientX-open.x,e.clientY-open.y)<=5&&
       (e.detail>1||e.timeStamp-open.time<350)){
      open.time=e.timeStamp;
      return;
    }
    session.cardClick=action==='evidence'&&e.detail?{x:e.clientX,y:e.clientY,time:e.timeStamp}:null;
  }
  act(action);if(!op)typeset(main);debugStats();
});
function act(action){
  const [key,v]=action.split(':'),i=+v,s=session,p=s?.p;
  lastActive=Date.now();
  switch(key){
    case 'music':save.music=!save.music;mix();store();chrome();break;
    case 'mute':if(save.volume===0){save.volume=B.volume;save.mute=false;}else save.mute=!save.mute;volume();store();chrome();break;
    case 'lesson':newRun([1],false,true);break;
    case 'day':continueWeek();break;
    case 'restart':
      if(save.week.phase==='done'){save.week=null;continueWeek();break;}
      popupBox('<h2>'+C.changed+'</h2><p>'+C.restart+'</p><div class="actions">'+btn('close',D.no,'outline')+primary('restartYes',C.again)+'</div>');break;
    case 'restartYes':save.week=null;continueWeek();break;
    case 'tape':if(run.week.phase==='ending'&&clinicShift.recordings(run.week).includes(i)){run.week.tape=i;store();story();}break;
    case 'storyNext':advanceStory();break;
    case 'skipIntro':continueWeek('dawn');break;
    case 'readIntro':continueWeek('prologue');break;
    case 'tomorrow':
      if(run.week.day===C.days.length-1)continueWeek('ending');
      else {run.week.day++;continueWeek('dawn');}
      break;
    case 'list':menuList();break;
    case 'room':room();break;
    case 'gift':lookAt(i);break;
    case 'back':home();break;
    case 'patient':if(!replayOpen(i))break;newRun([i],false,save.guide);break;
    case 'retry':newRun([p.id],false,s.lesson);break;
    case 'pause':pause();break;
    case 'close':closeBox();break;
    case 'home':go('menu');break;
    case 'leave':{
      if(['story','summary','corridor'].includes(state)||(state==='epilogue'&&s.logged)){go('menu');break;}
      popupBox('<h2>'+D.exit+'</h2><p>'+(run.day?C.left:D.lose)+'</p><div class="actions">'+btn('close',D.resume,'primary')+btn('home',D.menu,'outline')+'</div>');
      break;
    }
    case 'errand':
      if(state==='corridor'&&D.orders[v]&&!run.week.orders.includes(v)){
        run.week.orders.push(v);store();corridor();
      }
      break;
    case 'listen':popupBox(hint(run.results.at(-1)?.proof?C.pausedFilm:'Часы у шахматистов идут, даже когда никто не ходит. А вы спросили, кто пустил часы?','prof')+btn('close','Отложить кассету','outline compact'));break;
    case 'accept':if(session.finale)continueWeek('crisis');else go('interview');break;
    case 'question':
      if(!s.follow&&i===p.follow?.question)break;
      if(!s.asked.includes(i)){s.asked.push(i);s.trust=Math.min(100,s.trust+B.bonusTrust);}
      s.line=p.questions[i][1];interview();break;
    case 'evidence':s.evidence=true;interview();break;
    case 'ask':s.evidence=false;s.line=s.follow?p.follow.line:p.story;s.reply='';interview();break;
    case 'present':{
      const section=s.follow?p.follow:p, clue=section.evidence[i];
      if(!clue||s.shown.includes(i))break;
      if(clue.contradiction&&s.follow&&!s.asked.includes(p.follow.question)){
        s.reply=D.compare;interview();break;
      }
      s.shown.push(i);
      if(clue.contradiction&&p.follow&&!s.follow){
        Object.assign(s,{follow:true,evidence:false,line:p.follow.line,reply:'',shown:[]});
      }else if(clue.contradiction)s.proof=true;
      else if(clue.clue)s.reply=clue.clue;
      else {s.trust=Math.max(0,s.trust-B.trustLoss);s.reply=section.wrong;}
      interview();break;
    }
    case 'prof':$('#idle').innerHTML=professorHint();$('#idle').scrollIntoView({block:'nearest'});break;
    case 'card':
      if(!s.proof)s.trust=Math.min(s.trust,s.follow?65:s.asked.length?45:0);
      go('card');break;
    case 'sheet':if(p.id===3){s.sheet=i;card();}break;
    case 'test':s.tests.push(i);s.vouchers-=p.tests[i].cost;s.risk||=p.tests[i].useful;card();break;
    case 'dx':s.diagnosis=p.hypotheses[i];card();break;
    case 'pressure':setPressure(v);break;
    case 'verifySheet':s.doubleChecked=true;closeBox();operate();break;
    case 'operate':operate();break;
    case 'recheck':{
      const answer=$('#modal [data-act=recheck]');
      answer.disabled=true;answer.textContent=D.confirmExam;break;
    }
    case 'examine':s.examined=true;go('operation');break;
    case 'paper':if(p.pretty&&s.branch<0){s.paper=i;epilogue();}break;
    case 'branch':if(s.paper==null)break;s.branch=i;epilogue();break;
    case 'next':next();break;
    case 'author':debug=!debug;if(state==='menu'&&$('.roster'))menuList();if(!debug)zones=false;op?.cancel();chrome();debugUI();op?.refresh();break;
    case 'zones':zones=!zones;op.refresh();debugUI();break;
    case 'reset':popupBox('<h3>'+D.confirm+'</h3><p>'+D.resetMore+'</p><div class="actions">'+btn('erase',D.yes,'primary')+btn('close',D.no,'outline')+'</div>');break;
    case 'erase':save=clean();store();volume();go('menu');break;
    case 'skip':if(!s.logged)logVisit({id:p.id,total:0,skipped:true});next();break;
    case 'step':
      if(op)op.skip();
      else if(state==='epilogue'){if(!s.logged){s.branch=0;epilogue();}else next();}
      else go(({corridor:'interview',interview:'card',card:'operation'})[state]);break;
    default:op?.action(key,v);
  }
}
go('menu');
if(new URLSearchParams(location.search).get('test')==='1'){
  const script=document.createElement('script');
  script.src='tools/test-hooks.js';
  script.onload=()=>window.installClinicTests({P,T,B,D,screens,go,newRun,score,
    read:()=>({state,session,op,paused,run})});
  document.head.append(script);
}
})();
