'use strict';
// Extra exposures for Grachyov only. All positions are in the original
// 760 x 490 plate or the 56 x 56 tool box. No alternate input coordinates.
window.dachnikOperation=(()=>{
  // The added drawings are discrete working positions. They share the original
  // screw, springs and handle rings. The open pose always uses the source SVG.
  const svg=ink=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56">'+ink+'</svg>';
  const stroke=(d,w=3,c='ink')=>'<path class="s-'+c+'" fill="none" stroke-width="'+w+'" d="'+d+'"/>';
  const fill=(d,c)=>'<path class="f-'+c+'" d="'+d+'"/>';
  const rings='<g class="f-work s-ink" stroke-width="4"><circle cx="17" cy="43" r="8"/><circle cx="38" cy="43" r="8"/></g>';
  const gauze=d=>clinicSheets['tools/gauze_wipe'].replace('</svg>',fill(d,'accent-red')+'</svg>');
  const drawings={
    snip:svg(stroke('M22 37L30 4L32 14L26 30M33 37L24 4L23 14L29 31',5)+rings+
      '<circle class="f-paper s-ink" cx="27" cy="27" r="4" stroke-width="3"/>'),
    dab:gauze('M15 31L23 27L27 35L21 42L18 39Z'),
    wipe:gauze('M14 30L23 22L30 24L33 32L29 38L34 42L22 47ZM32 22L37 19L40 25L35 27Z'),
    grip:svg(stroke('M12 51L19 34L42 6Q50 3 49 12L23 39L14 51',5)+stroke('M21 27L28 33M26 21L33 27')),
    catch:svg(stroke('M21 36L40 12L50 7M34 36L25 28L38 10L47 5M21 31H34',4)+rings+
      stroke('M48 6Q26 1 25 15L28 18',3,'accent-red')),
    pull:svg(stroke('M21 36L40 12L50 7M34 36L25 28L38 10L47 5M21 31H34',4)+rings+
      stroke('M48 6L23 7L6 15',3,'accent-red'))
  };
  function register(){
    for(const [pose,drawing] of Object.entries(drawings)){
      const key='dachnik-op/'+pose;
      if(clinicSheets[key])continue;
      clinicSheets[key]=drawing;
      printKit.symbol(key);
      const img=new Image();img.src=printKit.url(key);
    }
  }

  // Paper edges pull apart one notch at a time. Reveal the actual arm and
  // wound through the slit, leaving the target line and its endpoints on top.
  const slits=[
    '',
    'M157 235L164 229L192 231L214 235L184 242L164 240Z',
    'M157 235L165 225L196 229L226 222L261 232L283 235L229 242L202 249L173 244Z',
    'M157 235L166 219L198 226L227 216L281 221L302 226L353 235L296 246L270 247L212 257L173 250Z',
    'M157 235L166 213L198 220L227 211L281 211L317 206L357 216L387 228L424 235L361 251L308 260L263 255L212 261L173 255Z',
    'M157 235L170 205L203 211L238 193L298 197L322 187L394 204L443 206L477 235L442 262L403 259L361 272L322 284L250 265L212 272L172 258Z'
  ];
  const folds=[
    '',
    'M157 235L170 217L214 235L164 229Z',
    'M157 235L173 208L226 222L196 229L165 225ZM157 235L173 244L229 242L202 249L173 259Z',
    'M157 235L179 195L227 216L198 226L166 219ZM157 235L173 250L212 257L270 247L185 272Z',
    'M157 235L179 183L227 211L198 220L166 213ZM157 235L173 255L212 261L263 255L184 280Z',
    'M157 235L182 171L238 193L203 211L170 205ZM157 235L172 258L212 272L250 265L186 296Z'
  ];
  function sleeve(n,image,blood,spot){
    const d=slits[n];
    if(!d)return '';
    return '<defs><clipPath id="sleeve-slit"><path d="'+d+'"/></clipPath></defs>'+
      '<g clip-path="url(#sleeve-slit)">'+image('arm')+image('wound')+
      blood.map(pt=>spot(...pt,34)).join('')+'</g>'+
      fill(folds[n],'work')+stroke(folds[n],3)+stroke(d,3);
  }

  // Wiping lifts distinct patches. No scaling the five red circles.
  const blot=fill('M-29 -11L-8 -20L13 -12L25 -16L31 5L19 23L6 18L-12 26L-25 16Z M14 29L22 25L28 32L22 40L16 38Z','accent-red')+
    stroke('M-25 -5L-9 -11L0 -8',4,'skin');
  const trace=fill('M-23 13L-13 8L5 12L-7 19L-19 18Z M14 29L23 26L27 34L19 37Z','accent-red');
  const glints=['',stroke('M-19 -12L-11 -17L-6 -16',4,'paper'),stroke('M-13 -13L-5 -16L3 -13',4,'paper')];
  function stain(x,y,progress,original,shine){
    const place=art=>'<g transform="translate('+x+' '+y+')">'+art+'</g>';
    if(progress>=1)return '';
    if(progress>=.65)return place(trace);
    if(progress>=.22)return place(blot);
    return original(x,y,34)+(shine?place(glints[shine]):'');
  }

  // Both edges meet only on the accepted second release. The ink stroke
  // through the actual punctures is still laid down by the game itself.
  const seam=[
    '',
    fill('M196 214L334 191L489 221L491 250L329 287L197 244Z','skin')+
      fill('M199 225L326 206L404 222L485 231L416 252L332 268L254 246Z','shade')+
      fill('M208 229L275 227L326 217L402 231L481 232L412 240L333 251L275 237Z','accent-red')+
      stroke('M208 229L275 227L326 217L402 231L481 232L412 240L333 251L275 237Z',4)+
      fill('M245 231L329 228L405 236L333 242Z','ink'),
    fill('M196 214L334 191L489 221L491 250L329 287L197 244Z','skin')+
      fill('M204 228L277 221L319 212L365 224L412 225L481 232L414 242L365 245L333 257L277 243Z','shade')+
      stroke('M208 229L275 231L319 226L341 235L373 232L402 236L480 232',8,'accent-red')+
      stroke('M208 229L275 231L319 226L341 235L373 232L402 236L480 232',3)+
      stroke('M323 215L333 224M350 224L360 216M322 248L335 242M352 244L360 251',3,'accent-red')
  ];
  function thread(z,first,down,taut){
    if(z.index===2){
      const [x,y]=first,[u,v]=z.lastMark;
      const knot=x+(u-x)*(225-y)/(v-y);
      return seam[2]+'<g transform="translate('+knot+' 225)">'+
        stroke('M-16 -9L0 0L16 -6M-5 -1L4 2',4)+'<circle r="5" class="f-ink"/></g>';
    }
    const start=z.index===1?first:z.pts[0];
    if(!z.index&&!down)return '';
    const [x,y]=start;
    if(!z.index)return stroke('M'+down.pos.join(' ')+'q-14 -14 -29 2l-7 10',3);
    const end=down?down.pos:z.pts[1];
    const d='M'+x+' '+y+(taut?'L':'Q'+(x+62)+' 238 ')+end.join(' ');
    return (taut?seam[1]:'')+stroke(d,5,'paper')+stroke(d,3);
  }

  return function create(main,board,image){
    register();
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    let last='',first=null,shine=0,enabled=false,taut=false,step='',entered=0;
    // Use the operation's paused clock. No timers or listeners outlive the board.
    function changed(id,time,down,hold,min){
      enabled=!media.matches&&!document.documentElement.classList.contains('dachnik-off');
      if(step!==id){step=id;entered=time}
      const phase=(time-entered)%5.2;
      shine=enabled&&id==='gauze_wipe'&&!down&&phase>=3.2&&phase<3.56?(phase<3.38?1:2):0;
      taut=enabled&&id==='needle_holder'&&!!down&&hold>=min;
      const key=enabled+':'+shine+':'+taut;
      if(last===key)return false;
      last=key;return true;
    }
    // While held, the working end of the drawing is pinned to (0,0).
    // Only the art inside the cursor moves. Its parent and progress arc stay put.
    const pins={
      scissors:[27,6,225],gauze_wipe:[13,45,0],
      tweezers:[13,51,0],needle_holder:[50,7,191]
    };
    function icon(id,pose,held){
      const badge=board.querySelector('#marks use');
      const button=main.querySelector('#instruments .selected img');
      const cursor=held&&badge?'none':'';
      if(board.style.cursor!==cursor)board.style.cursor=cursor;
      if(!badge&&!button)return;
      const key=pose?'dachnik-op/'+pose:'tools/'+id;
      if(badge&&(badge.dataset.art!==key||held!==badge.hasAttribute('transform'))){
        badge.setAttribute('href',printKit.symbol(key));badge.dataset.art=key;
        const [x,y,angle]=pins[id];
        badge.setAttribute('x',held?-x:12);
        badge.setAttribute('y',held?-y:-45);
        badge.setAttribute('width',held?56:32);
        badge.setAttribute('height',held?56:32);
        if(held)badge.setAttribute('transform','rotate('+angle+')');
        else badge.removeAttribute('transform');
      }
      if(button&&button.src!==printKit.url(key))button.src=printKit.url(key);
    }
    function expose(id,z,down,advance,blood,spot){
      let pose='',layer='';
      const held=enabled&&!!down;
      if(enabled&&id==='scissors'){
        const n=advance?5:Math.min(4,Math.floor(z.index/13));
        if(held&&z.index%13<7)pose='snip';
        layer=sleeve(n,image,blood,spot);
      }
      if(held&&id==='gauze_wipe'&&z.wipes.some(v=>v>0))pose=z.wipes.some(v=>v>=.65)?'wipe':'dab';
      if(enabled&&id==='tweezers'){
        if(held)pose='grip';
        if(advance||held&&z.pos[0]>510&&z.pos[0]<697&&z.pos[1]>348&&z.pos[1]<465){
          layer='<rect x="534" y="376" width="138" height="58" fill="var(--wash)"/>';
        }
      }
      if(id==='needle_holder'){
        if(!z.index)first=null;
        if(z.index===1)first=z.lastMark;
        if(held)pose=taut?'pull':'catch';
        if(enabled)layer=thread(z,first||z.pts[0],down,taut);
      }
      icon(id,pose,held);
      if(!enabled)return null;
      const wet=z.wipes.findIndex(v=>v<.22);
      return {layer,working:held,landed:id==='tweezers'&&advance,
        stain:(x,y,j)=>stain(x,y,z.wipes[j],spot,j===wet?shine:0)};
    }
    return {changed,expose};
  };
})();
