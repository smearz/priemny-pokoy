'use strict';
// Visual vocabulary. No input, timing, random or score decisions are made here.
window.clinicFX=(()=>{
 const types={cut:'Порез',glass:'Осколок стекла',burn1:'Ожог без пузырей',burn:'Ожог с пузырями',ooze:'Мелкие кровоточащие участки',vessel:'Сосуд',
   key:'Ключ',roll:'Свёрток',stamp:'Печать',latch:'Защёлка',clip:'Скоба из проволоки',shard:'Жесть',infection:'Местное воспаление',node:'Узел',
   fracture:'Перелом',bruise:'Ушиб и отёк',shock:'Падение давления'};
 const use=(key,x=0,y=0,w=760,h=490)=>`<use href="${printKit.symbol(key)}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
 const group=(cls,x,y,art)=>`<g transform="translate(${x} ${y})"><g class="${cls}">${art}</g></g>`;
 const path=(d,fill='none',stroke='ink',weight=3)=>`<path d="${d}" class="s-${stroke} f-${fill}" stroke-width="${weight}" stroke-linecap="round"${fill==='none'?' fill="none"':''}/>`;
 const circle=(r,fill,x=0,y=0)=>`<circle cx="${x}" cy="${y}" r="${r}" class="f-${fill}"/>`;
 const drop=path('M0 -9Q15 9 0 12Q-14 10 0 -9Z','accent-red','accent-red',1);
 const shine=(x,y)=>group('sheen',x,y,path('M-8 1Q-6 -7 2 -7','none','paper',3));
 const gel=(x,y)=>group('gel',x,y,path('M-14 -1Q-13 -13 -1 -14','none','paper',4));
 const pool=(x,y)=>group('seep',x,y,path('M-8 -3Q4 2 5 13L4 26Q8 38 14 29Q7 19 10 13Q14 -4 5 -11Z','accent-red','accent-red',0)+drop);
 const jet=(x,y)=>group('stream',x,y,path('M-11 -2L-18 17Q-14 24 -7 17L4 6L23 10Q32 4 25 -2L14 -9Z','accent-red','accent-red',0));
 const inflammation=(x,y,level=1)=>group('rim',x,y,`<g transform="scale(${level})" opacity=".58">${path('M-92 4Q-68 -51 -5 -22Q56 -51 91 -10L82 14Q43 -7 -12 7Q-56 -10 -92 4Z','shade','accent-red',3)}
   ${path('M-79 -5L-61 -24L-16 -23L-54 -12Z M27 -27L58 -31L74 -15L40 -20Z','slash','accent-red',0)}</g>`);
 const lump=(x,y)=>group('nodePulse',x,y,path('M-33 -12Q-28 -27 -11 -28','none','skin',4));
 const bruise=(x,y,scale=1)=>group('swelling',x,y,`<g transform="scale(${scale})"><path class="f-stamp-blue" opacity=".34" d="M-50 13Q-40 -28 6 -23Q60 -16 49 17L22 24L-17 18Z"/>
  ${path('M-44 4Q-11 -38 42 -5','none','ink-soft',3)}${path('M-35 6Q-15 -13 7 -7','none','paper-shade',4)}</g>`);
 function fracture(x,y,scale=1){
  return group('bend',x,y,`<g transform="scale(${scale})">${path('M-82 14Q-39 -2 -13 -7L2 -24L68 16L42 22L0 5L-19 18Z','skin','skin',0)}
  ${path('M-84 13L-23 0L1 -24L33 2L66 13','none','ink',5)}
  ${path('M-18 3L-2 16L13 5L25 14','none','ink-soft',3)}</g>`);
 }
 const heat=(x,y)=>group('warmEdge',x,y,`<path class="f-ochre" opacity=".5" d="M-58 2L-32 -19L33 -18L62 3L34 16L-40 21Z"/>${[-29,-8,13,34].map(a=>path('M'+a+' 11q11 -7 1 -11t2 -12','none','accent-red',4)).join('')}`);
 const stitch=(x,y)=>group('tieOff',x,y,path('M-6 -5L6 4L-1 6L-5 0L5 -7','none','ink',3));
 function tissue({p,has,id,later,event,cut}){
   let a='';
   const clothed=p.tools.includes('scissors')&&!has('scissors');
   if(clothed)return a;
   if([6,8,11,14].includes(p.id)&&!later&&!has('splint')){
     a+=fracture(111,123,.76)+bruise(97,155,.69);
   }
   if(p.id===5&&cut&&!has('applicator')&&!has('needle_holder')){
     // Outside the coating ellipse and any selectable roll.
     a+=inflammation(433,174,.47);
   }
   if(p.id===2&&!has('dressing_pad'))a+=shine(315,209);
   if(p.id===7&&has('tourniquet')&&!has('dressing_pad'))a+=path('M173 134L201 140L202 343L174 347Z','shade','ink',0);
   if(event==='heat')a+=heat(340,119);
   if(event==='bleeding'&&id!=='pressure_pad')a+=pool(354,262);
   return a;
 }
 function plate(kind,i){
   const complication=i===3,done=i===2,clean=i===1,spot=kind==='shock',burn=kind.startsWith('burn'),bone=kind==='fracture'||kind==='bruise';
   const foreign=['glass','key','stamp','roll','latch','shard','clip'].includes(kind);
   let a=use(kind==='burn'?'burn':'arm');
   if(spot){
     a=figures.table(8,true).replace('class="tableLook','x="30" y="53" width="700" height="348" class="tableLook')
       .replace('mood-neutral','mood-'+(done?'relieved':clean?'nervous':'pain')+(done||clean?'':' pale'));
     if(clean)a+=dropAt(248,191);
     if(complication)a+=group('trace',365,415,path('M-230 0H-85L-56 -8L-26 20L-9 -56L12 37L26 0H113L147 -17L172 0H231','none','accent-green',9));
   }else if(bone){
     a+=bruise(323,226,clean?.83:1.55);
     if(kind==='fracture')a+=fracture(348,156,clean?.72:1.2);
     if(done||complication)a+=atAngle(complication?14:0,use('splint',190,242,310,46));
     if(done)a+=[0,1,2,3,4].map(j=>group('wrap',240+j*41,235,
      path('M-29 -92L10 -91L37 87L-2 92Z','paper','ink-soft',2)+path('M-20 -87L5 85','none','paper-shade',4))).join('');
     if(complication)a+=bruise(460,206,1);
   }else if(burn){
     if(kind==='burn1')a+=path('M204 201Q289 158 325 185L443 178L477 245L397 280L237 268Z','accent-red','accent-red');
     else a+=shine(314,208);
     if(clean)a+=gel(276,227)+gel(374,219)+gel(405,270)+path('M244 267Q312 305 378 276','none','work',12);
     if(done)a+=use('dressing_pad',218,178,244,114)+path('M251 142V212M429 264V319','none','paper',21);
     if(complication)a+=group('blister',503,220,circle(33,'accent-red')+circle(21,'skin')+shine(-2,-3));
   }else{
     a+=done?path('M211 231Q314 226 342 239L481 232','none','accent-red',6):use('wound');
     if(done)a+=[253,340,425].map(x=>group('thread',x,235,path('M-2 -34L3 35','none','ink',5)+stitch(0,0))).join('');
     if(!done&&foreign)a+=use(kind,clean?334:301,clean?162:196,86,86);
     if(kind==='infection'&&!done)a+=inflammation(336,222,clean?.84:1.36);
     if(kind==='node'&&!done)a+=group('nodePulse',340,232,use('node',-67,-56,134,112)+(clean?path('M-52 -44L-15 -59L16 -57L46 -45','none','paper',7):''));
     if(!i&&!['node','infection','ooze','vessel'].includes(kind))a+=circle(29,'accent-red',263,229)+pool(257,246)+circle(18,'accent-red',398,237);
     if(clean)a+=gel(238,234);
     if(kind==='vessel'&&!done){
       a+=circle(clean?20:38,'accent-red',340,235)+circle(clean?10:19,'accent-red',362,218)+jet(357,224);
       if(complication)a+=circle(29,'accent-red',316,269)+pool(315,291);
     }else if(kind==='ooze'&&!done){
       for(const [x,y] of [[250,217],[291,256],[388,201],[430,229]].slice(clean?2:0)){
         a+=circle(13,'accent-red',x,y)+pool(x,y);
       }
       if(complication)a+=pool(345,290)+circle(14,'accent-red',345,286);
     }else if(complication)a+=kind==='node'||kind==='infection'?heat(336,163):pool(318,277)+circle(29,'accent-red',308,261)+circle(18,'accent-red',368,224);
   }
   const mask=bone?'<rect x="185" y="243" width="310" height="46"/>':burn?'<ellipse cx="340" cy="235" rx="129" ry="81"/>':'<circle cx="340" cy="235" r="26"/>';
   return `<svg class="case-${kind} phase-${i}" viewBox="0 0 760 490" aria-hidden="true">${use('drape')}${a}${spot?'':'<g class="testMask" fill="var(--zone)" stroke="var(--ochre)" stroke-width="4">'+mask+'</g>'}</svg>`;
 }
 const atAngle=(angle,art)=>`<g transform="rotate(${angle} 340 265)">${art}</g>`;
 const dropAt=(x,y)=>group('bead',x,y,path('M0 -11Q-17 13 0 14Q17 14 0 -11Z','work','ink',2));
 // The point (6,38) is the contact tip in every local viewBox, independently of zoom.
 const rim=d=>path(d,'none','paper',5)+path(d,'none','ink',2.4);
 const loop=(x,y)=>circle(6.6,'paper',x,y)+circle(5.3,'ink',x,y)+circle(2.6,'work',x,y);
 const part=(name,art)=>`<g class="${name}">${art}</g>`;
 const contact=d=>path(d,'paper','ink',2.2);
 const head=d=>path(d,'work','ink',2.2);
 const tips={
  scissors:part('snipA',rim('M6 38L17 25L35 25')+loop(35,25))+part('snipB',rim('M6 38L17 25L14 10')+loop(14,9))+circle(3,'ink',17,25)+circle(1.3,'ochre',17,25),
  gauze_wipe:contact('M6 38L10 9L34 7L38 33Z')+path('M13 11L33 9L24 25L8 30Z','paper-shade','ink',1.5)+part('stain',path('M6 38L9 22L17 19L21 23L28 21L29 32Z','accent-red','ink',1)),
  applicator:rim('M10 34L34 10')+part('wick',head('M6 38Q0 33 11 25Q20 21 21 29Q20 40 6 38Z')+circle(5,'accent-red',10,33))+path('M8 32L11 29','none','paper',2),
  tweezers:rim('M6 38L10 30L34 6')+part('pinch',rim('M6 38L16 35L37 9L34 6'))+path('M23 17L29 21M26 14L32 18','none','ink',2),
  needle_holder:rim('M6 38Q-1 24 16 24L28 9M12 24L34 24')+part('pull',path('M7 39Q12 43 23 34T41 37','none','ink',1.6))+loop(29,9)+loop(35,24),
  dressing_pad:part('pad',contact('M6 38L3 15L34 8L39 31Z')+path('M12 17L31 14L33 28L14 31Z','paper-shade','ink-soft',1)+path('M22 18V27M17 23H27','none','accent-red',3.5)),
  medical_tape:head('M6 38L10 26L30 12L37 24L14 40Z')+part('spindle',circle(13,'ink',27,16)+circle(10,'ochre',27,16)+loop(27,16)),
  bandage:contact('M6 38L4 24L24 7L40 23L13 38Z')+part('spindle',circle(12,'ink',29,22)+circle(10,'paper',29,22)+loop(29,22)+circle(2,'ink',36,19)),
  pressure_pad:part('squeeze',contact('M6 38L4 28L14 8L34 7L40 18L25 37Z')+head('M21 7Q5 13 14 24L24 34L36 14Z')+loop(29,16)),
  tourniquet:part('tighten',rim('M6 38L17 12Q23 3 35 9Q44 17 26 27L6 38')+path('M7 36L12 26L31 18L35 25Z','accent-red','ink',2)+path('M16 24L26 19L30 29L21 33Z','ochre','ink',2)),
  splint:part('brace',path('M6 38L3 31L31 4L40 13L12 40Z','ochre','ink',2.5)+path('M9 29L16 35M14 24L21 30M19 19L26 25M24 14L31 20M29 9L36 15','none','ink',2)),
  syringe:rim('M6 38L19 25')+atAngleSmall(-45,6,38,contact('M13 -6H37V6H13Z')+part('liquid',head('M14 -4H31V4H14Z'))+path('M18 -6V-2M22 -6V-2M26 -6V-2M36 -9V9','none','ink',2)+part('plunger',rim('M31 -4V4M31 0H44M44 -6V6')))+part('needleDrop',circle(2.6,'accent-green',6,40)),
  scalpel:part('blade',head('M6 38Q5 27 19 18L25 25Q20 35 6 38Z')+contact('M15 20L33 3L40 10L23 28Z')+path('M23 16L28 21M26 13L31 18M29 10L34 15','none','ink',2)),
  electrocautery:part('haze',circle(7,'ochre',8,36)+path('M4 28q-4 -5 1 -9t0 -8M11 25q-4 -6 0 -11','none','ink-soft',1.8))+
   rim('M6 38L20 24M34 10Q41 3 41 16V35')+head('M13 25L31 6L38 13L20 32Z')+path('M19 20L25 26','none','accent-red',4)
 };
 function atAngleSmall(deg,x,y,art){return `<g transform="translate(${x} ${y}) rotate(${deg})">${art}</g>`}
 const tipCross='<path class="debugTip s-stamp-blue" d="M0 38H12M6 32V44" fill="none" stroke-width="1"/>';
 function sprite(id,state='active',test=false){
   const work=tips[id]||use('tools/'+id,1,1,38,38);
   return `<svg class="handTool${test?' example':''}" data-tool="${id}" data-mode="${state}" x="-6" y="-38" width="44" height="44" viewBox="0 0 44 44" stroke-linejoin="round" aria-hidden="true">
     <g class="workingEnd">${work}</g>
     <g class="stopTool">${loop(30,14)}${path('M25 9L35 19','none','accent-red',3)}</g>
     <g class="coolTool">${circle(9,'ink',30,14)}${path('M26 8H34L26 20H34Z','none','paper',2)}</g>
     <circle class="tip f-ink s-paper" cx="6" cy="38" r="1.7" stroke-width=".9"/>
     ${test?tipCross:''}</svg>`;
 }
 // Keep the exact original monitor cadence. No autonomous animation clock.
 const monitor=`<svg viewBox="0 0 124 40" class="scope" aria-hidden="true">
   <path class="s-ink-soft" stroke-width="1" d="M2 3H121V38H2ZM2 20H121M30 4V38M60 4V38M90 4V38"/>
   <path d="M3 22H22L28 18L36 24L41 22H49L55 33L61 5L66 34L73 22H85L94 16L100 22H121"/>
   <path class="s-paper trace" d="M56 31L61 5L65 32"/></svg>`;
 // The scene contains only flat SVG primitives made by the renderer. Keep their live
 // nodes for continuous drags. A discrete change of stage can add or retire marks.
 const scenes=new WeakMap();
 function paint(root,markup){
   const last=scenes.get(root);
   if(last?.markup===markup)return;
   const tags=markup.match(/<[a-zA-Z][^>]*>/g)||[];
   const skeleton=markup.replace(/<([a-zA-Z]+)[^>]*>/g,'<$1>');
   if(!last||last.skeleton!==skeleton||last.nodes.length!==tags.length){
     root.innerHTML=markup;
     scenes.set(root,{markup,skeleton,tags,nodes:[...root.querySelectorAll('*')]});
     return;
   }
   for(let i=0;i<tags.length;i++){
     if(tags[i]===last.tags[i])continue;
     const el=last.nodes[i],names=new Set();
     for(const [,key,value] of tags[i].matchAll(/ ([a-zA-Z:-]+)="([^"]*)"/g)){
       names.add(key);
       if(el.getAttribute(key)!==value)el.setAttribute(key,value);
     }
     if(el.attributes.length>names.size)for(const key of el.getAttributeNames())if(!names.has(key))el.removeAttribute(key);
   }
   last.markup=markup;last.tags=tags;
 }
 return {types,plate,sprite,monitor,shine,gel,pool,jet,lump,stitch,tissue,paint};
})();
