'use strict';
// A single drawing is used on the form, in the corridor and at the head of the table.
window.figures=(()=>{
  let serial=0;
  const cards=new Map(GAME_DATA.characters.map(c=>[c.id,c]));
  const shapes=new Map();
  for(const c of cards.values()){
    const src=clinicSheets[c.asset];
    if(src)shapes.set(c.id,src.slice(src.indexOf('>')+1,src.lastIndexOf('</svg>')));
  }
  function portrait(id,emotion='neutral',role='',speak=false){
    const c=cards.get(id);
    if(!c||!shapes.has(id))return printKit.fallback();
    const prefix='figure-'+(++serial)+'-';
    const pose=c.expressions.includes(emotion)?emotion:'neutral';
    const standing=role.includes('standing')&&id!=='prof';
    const src=shapes.get(id).replace(/ id="(\w+)"/g,(_,name)=>` id="${prefix}${name}" data-part="${name}"`);
    return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" data-art="${c.asset}" data-person="${id}" data-idle="${c.idle}" class="actorArt ${role} mood-${pose}${speak?' speaking':''}" style="--cycle:${c.seconds}s" viewBox="0 0 360 ${standing?730:440}" preserveAspectRatio="xMidYMax meet" stroke-linecap="round" stroke-linejoin="round">${src}</svg>`;
  }
  function line(s){
    const {p}=s,m=cards.get(p.id)?.mood||{};
    const ix=p.questions.findIndex(pair=>pair[1]===s.line);
    const mood=s.proof?m.truth:s.reply||s.trust<90?m.wrong:s.evidence?'neutral':ix>=0?m.questions?.[ix]:s.follow?m.follow:m.story;
    return portrait(p.id,mood,'interviewFace'+(p.id===8?' loosened':''),!s.evidence||!!s.reply||s.proof);
  }
  function table(id,cut=false){
    // Cropping the shoulder in this insert can never mask a playable point.
    return `<svg class="tableLook${cut?' openedCoat':''}" viewBox="0 0 224 98" aria-hidden="true">
     <path class="f-paper-shade s-ink" stroke-width="3" d="M1 7H221V96H1Z"/>
     <path class="f-paper s-ink" stroke-width="2" d="M3 19L27 11L87 14L113 79L82 93L13 90Z"/>
     <g class="patientPose"><g transform="translate(7 86) rotate(-82) scale(.234)">${portrait(id,'neutral','onTable loosened').replace('viewBox=', 'width="360" height="440" viewBox=')}</g></g>
     <path class="f-work s-ink" stroke-width="2" d="M88 94L105 11L138 12L148 95Z"/>
     <path class="cuffFlap s-ink f-paper" stroke-width="2" d="M72 85L97 76L109 64L95 92L76 93Z"/>
     <path class="f-ink-soft" d="M133 11H219V94H133Z"/>
     <path class="f-paper" d="M136 14H216V91H136Z"/>
     <svg x="137" y="15" width="79" height="76" viewBox="0 200 360 245" preserveAspectRatio="xMidYMid meet" class="beside" stroke-linecap="round" stroke-linejoin="round">${prop(id)}</svg>
    </svg>`;
  }
  const propCache=new Map();
  function prop(id){
    if(!propCache.has(id)){
      const part=new DOMParser().parseFromString(clinicSheets[cards.get(id).asset]||'<svg/>','image/svg+xml').getElementById('prop');
      if(!part){propCache.set(id,'');}
      else{
        const bounds=document.createElementNS('http://www.w3.org/2000/svg','svg');
        bounds.setAttribute('class','plates');bounds.append(document.importNode(part,true));
        bounds.firstChild.removeAttribute('id');document.body.append(bounds);
        const b=bounds.firstChild.getBBox(),k=Math.min(315/b.width,218/b.height);
        propCache.set(id,'<g transform="translate(180 323) scale('+k+') translate('+(-b.x-b.width/2)+' '+(-b.y-b.height/2)+')">'+part.innerHTML+'</g>');
        bounds.remove();
      }
    }
    return propCache.get(id);
  }
  function react(root,mood,low=false){
    const face=root?.querySelector('.onTable');
    if(!face)return;
    const prev=face.dataset.mood||'neutral';
    if(prev!==mood){
      face.classList.replace('mood-'+prev,'mood-'+mood);
      face.dataset.mood=mood;
    }
    face.classList.toggle('pale',low);
  }
  return {portrait,line,table,react};
})();
