'use strict';
// A cut-out is a short sequence of still SVG images. Never touch the source
// portrait, its path data or the dimensions of its <img> element.
window.cutouts=(()=>{
  const ns='http://www.w3.org/2000/svg',cache=new Map();
  const rotate=(deg,dy=0)=>`translateY(${dy}px) rotate(${deg}deg)`;
  const shift=(x,y)=>`translate(${x}px,${y}px)`;
  function wrap(nodes,pin,transform,part){
    if(!nodes.length||nodes.some(n=>!n))throw Error('Missing cut-out');
    const g=nodes[0].ownerDocument.createElementNS(ns,'g');
    g.setAttribute('class','cutout-'+part);
    g.setAttribute('style',`transform-box:fill-box;transform-origin:${pin};transform:${transform}`);
    nodes[0].before(g);
    for(const node of nodes)g.appendChild(node);
  }
  // Existing head groups already contain hair, hat and expression. Pin just
  // above the collar. The two longer silhouettes need a higher neck joint.
  const head=(a,b,pin='50% 92%')=>(h,i)=>wrap([h],pin,i?b:a,'head');
  const eyes=h=>Array.from(h.querySelectorAll('g[transform^="translate(138 "],g[transform^="translate(207 "],g[transform^="translate(212 "]'));
  function glance(x1,y1,x2,y2){
    return (h,i)=>{
      const pair=eyes(h);
      if(pair.length!==2)throw Error('Missing eyes');
      for(const eye of pair){
        const mirrored=eye.getAttribute('transform').includes('scale(-1');
        // The second eye uses a reflected local coordinate system.
        wrap([eye.querySelector('circle')],'50% 50%',shift((i?x2:x1)*(mirrored?-1:1),i?y2:y1),'pupil');
      }
    };
  }
  const brow=(which,a,b)=>(h,i)=>{
    const eye=eyes(h)[which];
    // The inner end of each printed eyebrow is the hinge.
    wrap([eye.firstElementChild],'88% 60%',i?b:a,'brow');
  };
  const glasses=(a,b)=>(h,i)=>{
    const parts=Array.from(h.querySelectorAll('circle[r="27"],path[d^="M87 146L109"]'));
    if(parts.length!==3)throw Error('Missing frame');
    // Keep both lenses on the same bridge.
    wrap(parts,'50% 43%',i?b:a,'glasses');
  };
  function reels(svg,i){
    for(const x of [121,339]){
      const spokes=Array.from(svg.querySelectorAll(`g[transform$=" ${x} 164)"]`));
      if(spokes.length!==6)throw Error('Missing reel');
      // Six radial marks, centred on the printed hub. Never move the label.
      wrap(spokes,'50% 50%',rotate(i?2.9:1.55),'reel');
    }
  }
  function intern(svg,i){
    // Both pupils and the white glints move as one toward the waiting room.
    const eye=svg.querySelector('circle[cx="288"]');
    wrap([eye,eye.nextElementSibling,eye.nextElementSibling.nextElementSibling],
      '50% 50%',i?shift(-1.3,0):shift(-3,0),'eyes');
  }
  // The head of the distant silhouette stays against the top of the coat.
  const shadow=(svg,i)=>wrap([svg.querySelector('circle')],'50% 100%',shift(i?-.42:-1,.25),'head');
  // Idle timing, length of the cycle, line rhythm, two fixed exposures.
  // A line finishes before the first idle gesture can start.
  const cast={
    person2: ['settle',5.9,'careful',glasses(shift(0,2.1),shift(0,.8))],
    person3: ['accent',4.8,'firm',head(rotate(.36,-.9),shift(0,-.8))],
    person4: ['settle',5.6,'short',head(shift(0,-2.1),shift(0,-.7))],
    person5: ['scan',4.3,'short',glance(-2.2,0,1.9,-.3)],
    person6: ['listen',5.3,'careful',head(rotate(-.27),rotate(-.49,.12))],
    person7: ['accent',5.1,'firm',(h,i)=>{
      // Moustache anchored under the nose, not at a corner of the face.
      wrap([h.querySelector('path[d^="M173 197"]')],'50% 29%',i?rotate(.8):rotate(-1.65,-.35),'moustache');
    }],
    person8: ['scan',5.7,'careful',glance(-1.5,1.15,1.75,1)],
    person9: ['listen',6,'careful',brow(0,rotate(.9,-.55),rotate(1.45,-1.05))],
    person10:['accent',4.4,'short',glasses(shift(0,-2),rotate(.45,-.4))],
    visit9:  ['settle',5.5,'firm',brow(1,rotate(1.55,-.85),shift(0,-.85))],
    visit10: ['accent',4.6,'short',glance(-2,-.55,-1.1,0)],
    visit11: ['scan',5.95,'firm',glance(1.9,.05,-1.25,1.25)],
    visit12: ['settle',5.25,'careful',head(rotate(-.48),rotate(-.18))],
    visit13: ['listen',4.65,'short',head(rotate(.2,-.25),rotate(.44,-.58),'51% 85%')],
    visit14: ['accent',5.8,'firm',head(shift(.35,2),shift(.1,.8),'50% 73%')],
    intern:  ['settle',5.45,null,intern],
    inspector:['listen',5.9,null,shadow],
    'week/tape':['tape',4.2,null,reels],
    'week/side-b':['tape',4.2,null,reels]
  };
  function exposure(key,frame){
    const svg=new DOMParser().parseFromString(clinicSheets[key],'image/svg+xml').documentElement;
    const [, ,voice,move]=cast[key];
    const h=voice?svg.querySelector('g[transform$=" 175 250)"],g[transform$=" 174 224)"]'):svg;
    if(frame==='word'){
      // Add only the dark aperture. Keep the original lip below it, and
      // any moustache above it, in the illustrator's existing paint order.
      const lip=h.querySelector('path[d^="M147 212"],path[d^="M148 210"]');
      const open=svg.ownerDocument.createElementNS(ns,'path');
      open.setAttribute('class','f-ink cutout-mouth');
      open.setAttribute('stroke','none');
      open.setAttribute('d',key.startsWith('visit')?'M159 211L191 210L184 220L167 219Z':'M158 212L191 210L184 220L168 220Z');
      lip.after(open);
    }else move(h,frame==='second');
    return new XMLSerializer().serializeToString(svg);
  }
  function load(key){
    if(key==='person1')return dachnik;
    if(cache.has(key))return cache.get(key);
    const frames={},images=[];
    for(const name of cast[key][2]?['first','second','word']:['first','second']){
      const id='cutout/'+key+'/'+name;
      clinicSheets[id]=exposure(key,name);
      const img=new Image();
      img.src=frames[name]=printKit.url(id);
      images.push(img);
    }
    const ready=Promise.all(images.map(img=>img.decode())).then(()=>true,()=>false);
    const sheet={frames,images,ready};
    cache.set(key,sheet);
    return sheet;
  }
  function mount(img,talking=false){
    const key=img?.dataset.art;
    if(key==='person1')return dachnik.mount(img,talking);
    if(!Object.hasOwn(cast,key))return;
    const [gesture,cycle,voice]=cast[key];
    let sheet;
    try{sheet=load(key)}catch(error){console.warn('Static portrait',key,error);return}
    sheet.ready.then(ok=>{
      if(!ok||!img.isConnected||img.dataset.art!==key)return;
      for(const [name,url] of Object.entries(sheet.frames))img.style.setProperty('--pose-'+name,'url("'+url+'")');
      img.style.setProperty('--gesture','paper-'+gesture);
      img.style.setProperty('--cycle',cycle+'s');
      if(voice)img.style.setProperty('--voice','paper-'+voice);
      img.classList.add('cutout');
      img.classList.toggle('answering',Boolean(voice&&talking));
    });
  }
  return {mount,load,keys:['person1',...Object.keys(cast)]};
})();
