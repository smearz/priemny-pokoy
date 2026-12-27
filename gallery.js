'use strict';
const q=s=>document.querySelector(s),album=document.body,cast=window.GAME_DATA.characters;
const sample=(label,content)=>`<button class="sample">${content}<span>${label}</span></button>`;
const row=(name,detail,c='ink')=>`<h3 class="rowName" style="--swatch:var(--${c})">${name} <small>${detail}</small></h3>`;
const labels=['Покой','Речь','Тревога','Боль','Облегчение'];
q('#faces').innerHTML=cast.map(c=>row(c.name,c.loop+' · '+c.rare,c.accent)+'<div class="samples">'+
 c.expressions.map((em,i)=>sample(labels[i]||c.personal,figures.portrait(c.id,em,'',em==='talking'))).join('')+
 sample(typeof c.id==='number'?'На столе':'В коридоре',typeof c.id==='number'?figures.table(c.id,true):figures.portrait(c.id,'neutral','standing'))+'</div>').join('');
q('#shapes').innerHTML=cast.map(c=>figures.portrait(c.id,'neutral','stillPhoto')).join('');
q('#injuries').insertAdjacentHTML('beforeend',Object.entries(clinicFX.types).map(([id,title])=>
 row(title,'')+'<div class="samples plate">'+['До обработки','После очистки','После помощи','Осложнение'].map((label,i)=>sample(label,clinicFX.plate(id,i))).join('')+'</div>').join(''));
q('#tools').insertAdjacentHTML('beforeend',Object.entries(GAME_DATA.tools).map(([id,t])=>
 row(t.name,t.gesture)+'<div class="samples toolSamples">'+['Покой','Наведение','Выбран','Нужен','Недоступен','В руке','В работе','Запрет','Остывание'].map((label,i)=>sample(label,
 `<div class="toolStage">${i<5?'<div class="preview '+['','hover','selected','expected','disabled'][i]+'"><img src="'+printKit.url('tools/'+id)+'" alt=""></div>':clinicFX.sprite(id,['active','holding','forbidden','cooldown'][i-5],true)}</div>`)).join('')+
 (id==='applicator'?sample('Израсходован',clinicFX.sprite(id,'empty',true)):'')+'</div>').join(''));
function activate(b){
 q('.sample.live')?.classList.remove('live');
 void b.offsetWidth;b.classList.add('live');
}
album.addEventListener('click',e=>{const b=e.target.closest('.sample');if(b)activate(b)});
activate(q('.sample'));
for(const [id,cls] of Object.entries({quiet:'reduced',zone:'showZones',gray:'gray',flat:'flat'})){
 const b=q('#'+id);b.setAttribute('aria-pressed','false');
 b.onclick=()=>{b.setAttribute('aria-pressed',album.classList.toggle(cls));if(id==='flat')q('#people').scrollIntoView()};
}
q('#stop').onclick=()=>album.classList.add('frozen');
q('#play').onclick=()=>album.classList.remove('frozen');
