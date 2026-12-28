'use strict';
// A filmstrip of the actual SVG boards. The game and its save manager are never loaded.
(()=>{
  const $=s=>document.querySelector(s),board=$('#board'),steps=$('#steps'),seek=$('#seek'),roll=$('#cases');
  const {patients,dialogue,tools}=GAME_DATA;
  const cases=dialogue.campaign.days.flatMap(day=>day.ids.map(id=>({day,p:patients.find(p=>p.id===id)})));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const still=new URLSearchParams(location.search).get('still')==='1';
  const num=n=>String(n).padStart(2,'0');
  let frames=[],cuts=[],current=-1,frame=0,timer,key,request=0,playing=false;
  async function unpack(name){
    const data=Uint8Array.from(atob(operationReels[name]),c=>c.charCodeAt(0));
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }
  function chapter(p,{tool,event,part,step}){
    if(event==='heat')return ['Схема нагрева','Отметить место перегрева'];
    if(event==='move')return ['Помощь Тамаре',dialogue.support];
    const target={glass:'осколок стекла',key:'ключ',shard:'обломок жести',latch:'защёлку',node:'узел',clip:'проволоку'}[p.object];
    let {name,gesture}=tools[tool];
    if(event==='drop')gesture='Прижать точку при падении давления';
    if(event==='bleeding')gesture='Остановить повторное кровотечение';
    if(part==='cut')gesture='Продолжить разрез';
    if(part==='pivot')gesture='Поправить шину после первого витка';
    if(part==='wrap')gesture='Закончить бинтование';
    if(tool==='tweezers'&&target)gesture='Извлечь '+target;
    if(p.id===5&&tool==='tweezers')gesture='Извлечь '+({1:'первый',2:'второй',4:'третий'})[step]+' свёрток';
    if(tool==='gauze_wipe'&&p.id===9)gesture='Убрать меловую пыль';
    if(tool==='gauze_wipe'&&((p.id===8&&step===10)||p.id===13))gesture='Открыть вторую дугу';
    if(tool==='electrocautery'&&(p.woundCare||p.id===13)){
      gesture=(part==='arc'?'Вторая дуга':'Первая дуга')+(p.woundCare?' по краю раны':' по контуру узла');
    }
    return [name,gesture];
  }
  function scrollToButton(list,button){
    const area=list.getBoundingClientRect(),box=button.getBoundingClientRect();
    if(box.top<area.top||box.bottom>area.bottom)list.scrollTop+=box.top-area.top-(area.height-box.height)/2;
    if(box.left<area.left||box.right>area.right)list.scrollLeft+=box.left-area.left-(area.width-box.width)/2;
  }
  function revealCurrent(){
    for(const list of [roll,steps]){
      const button=list.querySelector('[aria-current]');
      if(button)scrollToButton(list,button);
    }
  }
  function show(n){
    frame=Math.max(0,Math.min(frames.length-1,n));
    const f=frames[frame];
    board.innerHTML=f.html;
    seek.value=frame;
    $('#count').textContent=(frame+1)+' / '+frames.length;
    const i=cuts.findLastIndex(c=>c<=frame);
    if(i===current)return;
    if(current>=0)steps.children[current].removeAttribute('aria-current');
    current=i;
    const button=steps.children[i];
    button.setAttribute('aria-current','step');
    scrollToButton(steps,button);
    board.setAttribute('aria-label',button.title);
  }
  function schedule(){
    clearTimeout(timer);
    if(!playing||!frames.length)return;
    if(frame===frames.length-1)return play(false);
    const delay=frame===cuts[current]?520:frames[frame].done?460:frames[frame].held?130:240;
    timer=setTimeout(()=>{show(frame+1);schedule()},delay);
  }
  function play(run){
    playing=run;
    if(run&&frame===frames.length-1)show(0);
    $('#play').textContent=run?'Пауза':frame===frames.length-1?'Сначала':'Пуск';
    schedule();
  }
  function jump(i){
    const index=Math.min(cuts.length-1,Math.max(0,i));
    show(cuts[index]);
    if(location.protocol!=='file:')history.replaceState(null,'','#'+key+'-'+(index+1));
    play(playing);
  }
  function track(p){
    steps.replaceChildren();
    cuts=[];
    let previous;
    frames.forEach((f,i)=>{
      const sign=[f.tool,f.step,f.event,f.part].join('.');
      if(sign===previous)return;
      previous=sign;
      const n=cuts.length;
      cuts.push(i);
      const [name,gesture]=chapter(p,f);
      const b=document.createElement('button');
      b.title=name+' · '+gesture;
      b.innerHTML=`<b>${num(n+1)}</b><img alt="" src="${printKit.url('tools/'+f.tool)}"><span>${name}<small>${gesture}</small></span>`;
      b.onclick=()=>jump(n);
      steps.append(b);
    });
  }
  function fail(err){
    play(false);
    $('#error').hidden=false;
    $('#error').textContent='Не удалось открыть запись. Проверьте комплект файлов и версию браузера.';
    console.error(err);
  }
  async function select(id,chapter=0){
    const ticket=++request;
    const next=await unpack(id);
    if(ticket!==request)return;
    play(false);
    key=id;
    const extra=id==='interrupted';
    const index=cases.findIndex(({p})=>p.id===(extra?8:Number(id)));
    const {day,p}=cases[index];
    roll.querySelector('[aria-current]')?.removeAttribute('aria-current');
    roll.children[index].setAttribute('aria-current','true');
    scrollToButton(roll,roll.children[index]);
    $('#day').textContent=day.week+'  ·  '+day.date;
    $('#who').textContent=p.fullName;
    $('#reason').textContent=p.diagnosis;
    $('#variant').hidden=p.id!==8;
    $('#variant').textContent=extra?'К основной записи':'Повтор с перегревом электроножа';
    $('#variant').onclick=()=>select(extra?8:'interrupted',extra?'electrocautery':'heat_map').catch(fail);
    current=-1;
    frames=next;
    seek.max=frames.length-1;
    track(p);
    const cut=typeof chapter==='string'?cuts.findIndex(i=>frames[i].tool===chapter):chapter;
    jump(cut);
    play(!still&&!reduced.matches&&!document.hidden);
  }
  function openLink(){
    const [raw,part]=location.hash.slice(1).split('-');
    const id=raw==='interrupted'?raw:cases.some(c=>c.p.id===Number(raw))?Number(raw):cases[0].p.id;
    select(id,Number.isInteger(+part)&&+part>0?+part-1:0).catch(fail);
  }
  async function start(){
    $('#symbols').innerHTML=await unpack('symbols');
    for(const {p,day} of cases){
      const b=document.createElement('button');
      b.innerHTML=`<img src="${printKit.url((p.id>8?'visit':'person')+p.id)}" alt="">${p.fullName.split(' ').at(-1)}`;
      b.title=p.fullName+' · '+day.week;
      b.onclick=()=>select(p.id).catch(fail);
      roll.append(b);
    }
    const scrub=n=>{if(frames.length){show(n);play(false)}};
    $('#prev').onclick=()=>scrub(frame-1);
    $('#next').onclick=()=>scrub(frame+1);
    seek.oninput=()=>scrub(+seek.value);
    board.onclick=$('#play').onclick=()=>play(!playing);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)});
    reduced.addEventListener('change',()=>{if(reduced.matches)play(false)});
    new ResizeObserver(revealCurrent).observe(steps);
    window.addEventListener('hashchange',openLink);
    openLink();
  }
  start().catch(fail);
})();
