'use strict';
// A separate viewer. No game state, storage or alternate versions of the drawings.
(()=>{
  const $=sel=>document.querySelector(sel);
  const {dialogue:D,patients}=GAME_DATA;
  const notes={
    1:'Дважды кивает. Панама сидит крепко.',
    2:'Очки съезжают на кончик носа и на миг там задерживаются.',
    3:'Поднимает подбородок, как у доски почёта.',
    4:'На секунду вытягивает шею, чтобы заглянуть за дверь.',
    5:'Смотрит в одну сторону, потом в другую.',
    6:'Чуть склоняет голову, словно ловит дальнюю станцию.',
    7:'Шевелит усами, прежде чем взять слово.',
    8:'Пробегает глазами по строчке в журнале.',
    9:'Приподнимает одну бровь. Можно отвечать с места.',
    10:'Поглядывает в сторону, как в боковое зеркало.',
    11:'Быстро оглядывает кабинет, задерживает взгляд внизу.',
    12:'Чуть склоняет голову набок, будто сверяет кромки.',
    13:'Подаётся вбок, чтобы не заслонять экран.',
    14:'Коротко кивает, придерживая плечом ремень сумки.'
  };
  const roles=[
    ['person9','Тамара',D.tamara,'Медсестра','Едва приподнимает бровь и даёт договорить.'],
    ['person10','Аркадий',D.boss,'Заведующий','Очки дёргаются вверх и снова садятся на переносицу.'],
    ['week/tape','Профессор','Профессор','Запись на кассете','Между паузами по два раза поворачиваются катушки.'],
    ['intern','Интерн','Молодой врач','Практикант','Переводит взгляд от бумаг к очереди.'],
    ...D.campaign.days.flatMap(day=>day.ids.map(id=>{
      const p=patients[id-1];
      return [(id>8?'visit':'person')+id,p.fullName.split(' ').at(-1),p.fullName,p.name+' · '+day.week,notes[id]];
    }))
  ];
  const alternate={
    person8:['inspector','В коридоре','К портрету','За дверью виден силуэт. Крылов осторожно подаётся в сторону.'],
    'week/tape':['week/side-b','Сторона Б','Сторона А','На обороте кассеты осталась свободная плёнка.']
  };
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const frozen=()=>still.matches||document.documentElement.classList.contains('dachnik-off');
  const labels={rest:'Покой',first:'Жест · кадр 1',second:'Жест · кадр 2',word:'Речь'};
  const faces=roles.map(([id,label,name])=>{
    const button=document.createElement('button'),icon=new Image(),span=document.createElement('span');
    button.dataset.key=id;button.title=name;icon.src=printKit.url(id);icon.alt='';span.textContent=label;
    button.append(icon,span);$('#roll').append(button);button.onclick=()=>select(id);
    return button;
  });
  const poseButtons=Array.from(document.querySelectorAll('[data-pose]'));
  let key,sheet,mainKey;
  function show(pose){
    const manual=Boolean(labels[pose]);
    const img=new Image();
    img.id='actor';img.dataset.art=key;img.alt=$('#name').textContent;
    img.src=sheet.frames[pose]||printKit.url(key);
    $('#frame').replaceChildren(img);
    $('#stage').classList.remove('paused');
    $('#freeze').disabled=manual;
    $('#freeze').textContent='Пауза';
    $('#freeze').setAttribute('aria-pressed','false');
    for(const btn of poseButtons)btn.setAttribute('aria-pressed',String(btn.dataset.pose===pose));
    $('#caption').textContent=labels[pose]||'В движении';
    if(!manual)cutouts.mount(img,pose==='line');
  }
  function select(id){
    const n=roles.findIndex(([k])=>k===id||alternate[k]?.[0]===id);
    if(n===-1)return select('person9');
    const [base,,name,role,note]=roles[n],alt=alternate[base];
    key=id;mainKey=base;sheet=cutouts.load(key);
    faces.forEach((face,i)=>face.setAttribute('aria-pressed',String(i===n)));
    if($('#roll').scrollWidth>$('#roll').clientWidth)faces[n].scrollIntoView({block:'nearest',inline:'nearest'});
    $('#name').textContent=name;
    $('#role').textContent=role+(base==='week/tape'?' · Сторона '+(key===base?'А':'Б'):'');
    $('#counter').textContent=String(n+1).padStart(2,'0')+' / '+roles.length;
    $('#note').textContent=key===base?note:alt[3];
    $('#other').hidden=!alt;
    if(alt)$('#other').textContent=alt[key===base?1:2];
    $('.pair').classList.toggle('reels',base==='week/tape');
    $('#original').src=printKit.url(key);
    $('#speak').hidden=$('[data-pose="word"]').hidden=!sheet.frames.word;
    $('#motion').hidden=!frozen();
    $('.modes').hidden=frozen();
    if(location.protocol!=='file:')history.replaceState(null,'','#'+key);
    show(frozen()?'rest':'line');
  }
  for(const btn of poseButtons)btn.onclick=()=>show(btn.dataset.pose);
  $('#play').onclick=()=>show('idle');
  $('#speak').onclick=()=>show('line');
  $('#other').onclick=()=>select(key===mainKey?alternate[mainKey][0]:mainKey);
  $('#freeze').onclick=()=>{
    const paused=$('#stage').classList.toggle('paused');
    $('#freeze').setAttribute('aria-pressed',String(paused));
    $('#freeze').textContent=paused?'Продолжить':'Пауза';
    $('#caption').textContent=paused?'Пауза':'В движении';
  };
  if(document.documentElement.classList.contains('dachnik-off'))$('header a').href='index.html?still=1';
  still.addEventListener('change',()=>select(key));
  window.addEventListener('hashchange',()=>select(location.hash.slice(1)));
  select(location.hash.slice(1)||'person9');
})();
