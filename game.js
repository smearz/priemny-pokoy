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
const storageKey='priem-1986.1', clean=()=>({best:{},completed:[],volume:B.volume,mute:false,music:true,pressure:{},seen:[],practice:{},keepsakes:{},length:B.dayLength,days:0,guide:true});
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
  if([3,4,5].includes(prev.length))save.length=prev.length;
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
const img=(name,c='')=>'<img draggable="false" class="'+c+'" src="assets/'+name+'.svg" alt="">';
const num=n=>String(n).padStart(2,'0');
let state='',life,session,run,paused=false,debug=false,zones=false,op,idleTimer,lastActive;
const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal:life.signal});
function go(next){
  if(life){screens[state].exit();life.abort();clearTimeout(idleTimer);main.replaceChildren();}
  if(modal.open)modal.close();paused=false;
  state=next;life=new AbortController();main.className=next;
  mix();chrome();screens[next].enter();debugUI();window.scrollTo(0,0);
}
function visitHeader(){
  const p=session?.p, treating=state==='operation'||state==='epilogue';
  const later=treating&&p?.followUp&&session.step>=p.followUp.after;
  $('#top .brand span').textContent=treating&&p?.inpatient?D.hospital:D.clinic;
  $('#top .date').textContent=later?p.followUp.when:D.date;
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
  const pos=['interview','card','operation','epilogue'].indexOf(state);
  return '<div class="route">'+(run.day?D.day+' '+(run.index+1)+' / '+run.ids.length:D.solo)+
    (pos>=0?D.phases.map((t,i)=>'<span class="'+(pos===i?'now':'')+'">'+t+'</span>').join(''):'')+'</div>';
}
document.addEventListener('input',e=>{
  if(e.target.matches('.audio input')){save.volume=+e.target.value;save.mute=false;volume();store();const b=$('#top [data-act=mute]');b.innerHTML=icon('sound');b.title=D.soundOn;}
});
function newRun(ids,day=false,guide=false){
  run={ids,index:0,results:[],day,guide};newPatient();
}
function newPatient(){
  const id=run.ids[run.index],p=P[id-1];
  session={p,lesson:run.guide&&id===1,finale:run.day&&id===P.length,independent:0,trust:100,asked:[],line:p.story,shown:[],proof:false,
    tests:[],vouchers:p.vouchers,diagnosis:'',risk:false,pressure:save.pressure[id]||p.pressure,
    errors:0,precision:100,handled:0,incidents:0,compLoss:0,time:0,step:0,pulse:B.firstPulse,branch:-1};
  go(run.day?'corridor':'interview');
}
function score(){
  const s=session,p=s.p,[dx,invest,saved]=B.diagnosticPoints;
  const grades=[s.precision/100,Math.max(0,1-s.compLoss/B.weights[1]),
    ((s.diagnosis===p.diagnosis?dx:0)+(s.risk?invest:0)+saved*(p.vouchers?s.vouchers/p.vouchers:1))/(dx+invest+saved),
    s.trust/100,Math.max(0,1-Math.max(0,s.time-p.tools.length*B.secondsPerStep)*B.pressure[s.pressure][1]/100)];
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
  mix();op?.cancel();modal.innerHTML=body;
  if(!modal.open)modal.showModal();
}
function closeBox(){modal.close();paused=false;mix();lastActive=Date.now();}
modal.oncancel=e=>{e.preventDefault();closeBox();};
function pause(){
  if(state==='operation'&&session.pressure==='hard')return;
  popupBox('<h2>'+D.pause+'</h2><p>'+D.pauseLine+'</p><div class="actions">'+primary('close',D.resume)+btn('leave',D.menu,'outline')+'</div>');
}
function home(){
  main.innerHTML='<div class="heroArt">'+img('clinic')+img('intern')+'</div><section class="intro"><h1>'+img('wordmark')+'<span>'+D.title+'</span></h1><p>'+D.intro+'</p><div class="actions">'+primary('day',D.start)+btn('list',icon('list')+D.list,'outline')+'</div><div class="dayOpts" title="'+D.dayHelp+'"><div class="seg">'+[3,4,5].map(n=>btn('length:'+n,n,save.length===n?'active':'')).join('')+'</div>'+D.size+'</div><label class="guide"><input type="checkbox" '+(save.guide?'checked':'')+' id="guide">'+D.lessonToggle+'</label></section>';
  $('#guide').onchange=e=>{save.guide=e.target.checked;store();};
}
function menuList(){
  main.innerHTML='<div class="titlebar"><h2>'+D.patients+'</h2>'+btn('back',icon('back')+D.back,'plain')+'</div><div class="roster">'+P.map(p=>btn('patient:'+p.id,img('person'+p.id)+'<div><small>№ '+num(p.id)+'</small><strong>'+p.name+'</strong><span>'+(save.best[p.id]?D.grades[save.best[p.id].grade]+' · '+save.best[p.id].total:D.unseen)+'</span></div>'+icon('next'),'entry')).join('')+'</div>';
}
function keepsake(id){
  const p=P[id-1];
  return save.keepsakes[id]===1?p.alternate:p.keepsake;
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
  return shelf(run.results.filter(r=>!r.skipped).map(r=>r.id));
}
function room(){
  const ids=Object.keys(save.keepsakes).map(Number);
  const recent=ids.includes(save.lastVisit)?keepsake(save.lastVisit):null;
  main.innerHTML='<div class="titlebar"><h2>'+D.room+'</h2>'+btn('back',icon('back')+D.back,'plain')+'</div>'+
    '<div class="staffroom"><aside>'+img('person9')+'<blockquote>'+(recent?.line||D.roomLine)+'</blockquote></aside><div class="cupboard">'+
    shelf(ids.slice(0,4),'wood')+shelf(ids.slice(4),'wood')+'</div></div>';
}
function lookAt(id){
  const item=keepsake(id);
  const reaction=$('.staffroom blockquote');
  if(reaction)reaction.textContent=item.line;
  popupBox('<div class="memory"><div class="label">'+D.kept+' · № '+num(id)+'</div>'+img('keepsakes/'+item.art)+'<h3>'+item.title+'</h3><b>'+P[id-1].fullName+'</b><p>'+item.note+'</p>'+btn('close',D.backShelf,'outline compact')+'</div>');
}
function startDay(){
  const pool=P.slice(1,-1).map(p=>p.id),take=save.length-2;
  const mid=Array.from({length:take},(_,i)=>pool[(save.days*take+i)%pool.length]).sort((a,b)=>a-b);
  newRun([1,...mid,P.length],true,save.guide);
}
function corridor(){
  const i=run.index,last=i===run.ids.length-1,mid=i>=Math.floor(run.ids.length/2);
  const [who,line]=!i?['tamara',D.first]:last?['boss',D.bossNear]:i===run.ids.length-2?D.scenes[2]:mid?D.scenes[3]:D.scenes[(i-1+save.days)%2];
  const id={tamara:9,boss:10,inspector:8}[who];
  main.innerHTML='<div class="scene"><div class="hall">'+img('corridor')+(mid&&!last&&who!=='inspector'?img('inspector','shadowMan'):'')+img('person'+id,'speaker')+dayShelf()+'</div><section><div class="label">'+D.corridor+' · '+D.day+' '+(i+1)+' / '+run.ids.length+'</div><h2>'+D[who]+'</h2><blockquote>'+line+'</blockquote><div class="label">'+D.patients+' · № '+num(session.p.id)+'</div><h3>'+session.p.name+'</h3>'+primary('accept',D.accept)+'</section></div>';
}
function hint(text,who='tamara'){
  return '<div class="note">'+(who==='tamara'?img('person9'):icon('cassette'))+'<div><strong>'+D[who]+'</strong>'+text+'</div></div>';
}
function professorHint(){
  return hint(state==='card'&&session.p.id!==2?D.diagnosticsGuide:session.p.professor,'prof');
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
  const cassette=btn('prof',icon('cassette')+D.cassette,'plain prof');
  let right='';
  const recalled=reviewing?s.asked.map(i=>'<small>'+p.questions[i][1]+'</small>').join(''):'';
  if(s.proof) right='<div class="label">'+D.newTruth+'</div><blockquote>'+p.truth+'</blockquote>'+primary('card',D.next);
  else if(reviewing){
    if(s.reply)right='<p class="reply">'+s.reply+'</p>';
    right+='<div class="label">'+D.evidenceTitle+'</div>'+p.evidence.map((c,i)=>btn('present:'+i,'<b>'+c.title+' <span>'+D.present+' →</span></b>'+c.text,'paperChoice',s.shown.includes(i)?'disabled':'')).join('');
    right+='<div class="actions">'+btn('ask',icon('back')+D.back,'plain')+cassette+'</div>';
  }
  else right=p.questions.map(([q],i)=>btn('question:'+i,q+icon('next'),'choice '+(s.asked.includes(i)?'asked':''))).join('')+'<div class="actions">'+btn('evidence',icon('book')+D.inspect,'primary')+(p.id===1?'':btn('card',D.noProof,'plain'))+'</div>';
  main.innerHTML='<div class="conversation"><section class="portrait">'+img('person'+p.id)+'<div class="trust"><span>'+D.trust+'</span><meter min="0" max="100" value="'+s.trust+'"></meter><b>'+s.trust+'</b></div></section><section class="speech'+(reviewing?' reviewing':'')+'"><div class="label">№ '+num(p.id)+' / '+p.name+'</div><h2>'+p.fullName+'</h2>'+(s.proof?'':'<blockquote>'+(reviewing?p.story:s.line)+'</blockquote>')+(recalled?'<div class="recalled">'+recalled+'</div>':'')+right+
    (s.proof?'':'<div id="idle">'+(s.lesson?hint(D.evidenceGuide):'')+'</div>'+(reviewing?'':cassette))+'</section></div>';
  idle();
}
function card(){
  const s=session,p=s.p;
  const tests=p.tests.map((t,i)=>btn('test:'+i,'<span>'+t.name+(t.cost===2?'<small>'+(t.note||D.shortage)+'</small>':'')+'</span><b>'+(s.tests.includes(i)?'✓':t.cost||D.free)+'</b>','choice test '+(s.tests.includes(i)?'checked':''),s.tests.includes(i)||s.vouchers<t.cost?'disabled':'')).join('');
  const results=s.tests.map(i=>{
    const t=p.tests[i];
    return '<p><b>'+t.name+'</b> '+t.result+(t.effect?'<small>✓ '+D.perks[t.effect]+'</small>':'')+'</p>';
  }).join('');
  const choice=p.hypotheses.map((t,i)=>btn('dx:'+i,t,'choice diagnosis '+(s.diagnosis===t?'checked':''))).join('');
  main.innerHTML='<div class="titlebar"><div><div class="label">'+D.book+' № '+num(p.id)+' · '+D.age+' '+p.age+'</div><h2>'+p.fullName+'</h2></div>'+btn('prof',icon('cassette')+D.cassette,'plain prof')+'</div><div class="cardGrid"><section><div class="label">'+D.tests+'</div><h3>'+(p.vouchers?D.vouchers+' · '+s.vouchers:D.free)+'</h3>'+tests+'</section><section class="results"><div class="label">'+D.results+'</div><p>'+ (s.proof?p.truth:p.story)+'</p>'+(results||'<em>'+D.empty+'</em>')+(s.risk?'<div class="warning">'+D.risk+'<strong>'+riskText()+'</strong></div>':'')+'</section><section><div class="label">'+D.diagnose+'</div>'+choice+
    (p.tools.includes('syringe')?'<p>'+D.prescription+' — <b>'+D.drugs[p.drug]+'</b></p>':'')+(p.id===8?pressure(false)+'<small>'+D.hardNote+'</small>':'')+btn('operate',D.operation+icon('next'),'primary',s.diagnosis&&(!s.lesson||s.tests.length)?'':'disabled')+'</section></div><div id="idle">'+(s.lesson?hint(D.cardGuide):p.vouchers?hint(D.voucherGuide):!s.tests.length?hint(D.diagnosticsGuide):'')+'</div>';
  idle();
}
function riskText(){
  const p=session.p,risks=p.complications.map(c=>D.riskSigns[c.type]);
  if(p.tools.includes('electrocautery'))risks.push(D.riskSigns.heat);
  return [...new Set(risks)].join(' · ');
}
function operate(){
  const s=session;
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
  const lostDx=correct?0:Math.round(unit*dx),lostRisk=s.risk?0:Math.round(unit*risk);
  const lostVouchers=B.weights[2]-score().parts[2]-lostDx-lostRisk;
  if(lostDx)reasons.push(D.dxLoss+(s.diagnosis?' «'+s.diagnosis+'»':'')+' −'+lostDx);
  if(lostRisk)reasons.push(D.riskLoss+' −'+lostRisk);
  if(lostVouchers>0)reasons.push(D.spent+' '+(p.vouchers-s.vouchers)+'/'+p.vouchers+' (−'+lostVouchers+')');
  const tip=p.tests.find(t=>t.useful&&t.cost<=p.vouchers);
  return '<div class="diagnosisNotes"><b>'+(correct?D.correct:D.incorrect)+'</b> '+p.diagnosis+'.'+
    (reasons.length?'<small>'+reasons.join(' · ')+'</small>':'')+
    (!s.risk&&tip?'<small>'+D.advice+' — '+tip.name+'. '+tip.result+'</small>':
      !correct?'<small>'+p.exam+'</small>':s.lastError?'<small>'+D.advice+' · '+s.lastError+'</small>':'')+'</div>';
}
function epilogue(){
  const s=session,p=s.p,sc=score();
  if(p.pretty&&s.branch<0){
    main.innerHTML='<div class="conversation"><div class="portrait">'+img('person8')+'</div><section class="speech"><div class="label">'+D.phases[3]+'</div><h2>'+D.treat+'</h2><blockquote>'+D.finalNote+'</blockquote>'+D.choices.map((t,i)=>btn('branch:'+i,t+icon('next'),'choice')).join('')+'</section></div>';return;
  }
  if(!s.logged){
    run.results.push({id:p.id,branch:s.branch,independent:s.independent,...sc});s.logged=true;
    save.keepsakes[p.id]=s.branch===1?1:0;save.lastVisit=p.id;
    if(!save.best[p.id]||save.best[p.id].total<sc.total)save.best[p.id]=sc;
    if(!save.completed.includes(p.id))save.completed.push(p.id);
    store();
  }
  main.innerHTML='<div class="wrapup"><div><div class="label">'+D.phases[3]+' · '+p.fullName+'</div><h2>'+p.name+'</h2><blockquote>'+(s.branch===1?p.pretty:p.epilogues)[sc.grade]+'</blockquote>'+giftButton(p.id,'new')+(s.lesson?hint(D.tutorialDone):'')+'<div class="actions">'+primary('next',run.day?(run.index===run.ids.length-1?D.finish:D.after):D.menu)+(!run.day?btn('retry',D.retry,'outline'):'')+'</div></div><section class="report"><div class="stamp">'+D.grades[sc.grade]+'</div><h2>'+sc.total+' / 100</h2>'+rows()+diagnosisNotes()+'<small>'+D.stampTime+' '+Math.floor(s.time/60)+' '+D.minutes+' '+Math.floor(s.time%60)+' '+D.seconds+'</small></section></div>';
}
function summary(){
  const avg=Math.round(run.results.reduce((n,r)=>n+r.total,0)/run.ids.length);
  save.days++;store();
  const finale=run.results.at(-1);
  const line=finale.independent>=6?D.independent:run.results.some(r=>r.independent)?D.team:D.together;
  const ending=finale.skipped?'':'<p class="diary">'+D.diary[finale.branch]+'</p>';
  main.innerHTML='<div class="summary report"><div class="label">'+D.total+'</div><h2>'+D.mean+' · '+avg+'</h2>'+run.results.map(r=>'<div class="row">'+P[r.id-1].name+'<b>'+(r.skipped?D.failed:D.grades[r.grade]+' · '+r.total)+'</b></div>').join('')+(avg>=B.commendation?'<div class="stamp">'+D.thanks+'</div>':'')+ending+dayShelf()+hint(line)+primary('home',D.menu)+'</div>';
}
function next(){
  if(!run.day)return go('menu');
  if(run.index+1<run.ids.length){run.index++;newPatient();}
  else go('summary');
}
function debugStats(){
  if(!debug||!$('#stats'))return;
  const s=session;
  $('#stats').innerHTML=rows()+'<p>'+D.stats+' '+score().total+' · '+D.mistakes+' '+s.errors+' · '+D.incidents+' '+s.handled+'/'+s.incidents+' · '+Math.floor(s.time)+' '+D.seconds+'</p>'+(op?op.stats():'');
}
function debugUI(){
  const active=!['menu','summary'].includes(state);
  $('#debug').hidden=!debug;
  $('#debug').innerHTML=debug?'<div class="titlebar"><b>'+D.author+'</b>'+btn('author','×','plain')+'</div>'+(active?pressure()+'<div id="stats"></div><div class="actions">'+btn('step',D.skipStep,'outline compact')+btn('skip',D.skipCase,'outline compact')+'</div>'+(op?btn('zones',(zones?'✓ ':'')+D.zones,'plain'):''):'')+btn('reset',D.reset,'plain danger'):'';
  debugStats();
}
const screens={
  menu:{enter(){session=null;run=null;home();},exit(){}},
  corridor:{enter:corridor,exit(){}},
  interview:{enter:interview,exit(){}},
  card:{enter:card,exit(){}},
  operation:{enter(){op=window.startOperation({main,$,session,D,B,T,btn,img,icon,listen,sound,store,save,riskText,visitHeader,paused:()=>paused,zones:()=>zones,stats:debugStats,finish:()=>go('epilogue')});},exit(){op.destroy();op=null;}},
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
  act(action);debugStats();
});
function act(action){
  const [key,v]=action.split(':'),i=+v,s=session,p=s?.p;
  lastActive=Date.now();
  switch(key){
    case 'music':save.music=!save.music;mix();store();chrome();break;
    case 'mute':if(save.volume===0){save.volume=B.volume;save.mute=false;}else save.mute=!save.mute;volume();store();chrome();break;
    case 'lesson':newRun([1],false,true);break;
    case 'day':startDay();break;
    case 'length':save.length=i;store();home();break;
    case 'list':menuList();break;
    case 'room':room();break;
    case 'gift':lookAt(i);break;
    case 'back':home();break;
    case 'patient':newRun([i],false,save.guide);break;
    case 'retry':newRun([p.id],false,s.lesson);break;
    case 'pause':pause();break;
    case 'close':closeBox();break;
    case 'home':go('menu');break;
    case 'leave':{
      if(state==='summary'||(state==='epilogue'&&s.logged&&!run.day)){go('menu');break;}
      const savedVisit=state==='epilogue'&&s.logged&&run.day;
      popupBox('<h2>'+(savedVisit?D.exitDay:D.exit)+'</h2><p>'+(savedVisit?D.loseDay:D.lose)+'</p><div class="actions">'+btn('close',D.resume,'primary')+btn('home',D.menu,'outline')+'</div>');
      break;
    }
    case 'accept':go('interview');break;
    case 'question':
      if(!s.asked.includes(i)){s.asked.push(i);s.trust=Math.min(100,s.trust+B.bonusTrust);}
      s.line=p.questions[i][1];interview();break;
    case 'evidence':s.evidence=true;interview();break;
    case 'ask':s.evidence=false;s.line=p.story;interview();break;
    case 'present':
      s.shown.push(i);
      if(p.evidence[i].contradiction)s.proof=true;
      else if(p.evidence[i].clue)s.reply=p.evidence[i].clue;
      else {s.trust=Math.max(0,s.trust-B.trustLoss);s.reply=p.wrong;}
      interview();break;
    case 'prof':$('#idle').innerHTML=professorHint();$('#idle').scrollIntoView({block:'nearest'});break;
    case 'card':go('card');break;
    case 'test':s.tests.push(i);s.vouchers-=p.tests[i].cost;s.risk||=p.tests[i].useful;card();break;
    case 'dx':s.diagnosis=p.hypotheses[i];card();break;
    case 'pressure':setPressure(v);break;
    case 'operate':operate();break;
    case 'recheck':{
      const answer=$('#modal [data-act=recheck]');
      answer.disabled=true;answer.textContent=D.confirmExam;break;
    }
    case 'examine':s.examined=true;go('operation');break;
    case 'branch':s.branch=i;epilogue();break;
    case 'next':next();break;
    case 'author':debug=!debug;if(!debug)zones=false;op?.cancel();chrome();debugUI();op?.refresh();break;
    case 'zones':zones=!zones;op.refresh();debugUI();break;
    case 'reset':popupBox('<h3>'+D.confirm+'</h3><p>'+D.resetMore+'</p><div class="actions">'+btn('erase',D.yes,'primary')+btn('close',D.no,'outline')+'</div>');break;
    case 'erase':save=clean();store();volume();go('menu');break;
    case 'skip':if(!s.logged)run.results.push({id:p.id,total:0,skipped:true});next();break;
    case 'step':
      if(op)op.skip();
      else if(state==='epilogue'){if(!s.logged){s.branch=0;epilogue();}else next();}
      else go(({corridor:'interview',interview:'card',card:'operation'})[state]);break;
    default:op?.action(key,v);
  }
}
go('menu');
})();
