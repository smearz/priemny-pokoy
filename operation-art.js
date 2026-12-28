'use strict';
// Additional cut-out exposures. All positions are in the original
// 760 x 490 plate or the 56 x 56 tool box. No alternate input coordinates.
window.operationArt=(()=>{
  // The added drawings are discrete working positions. They share the original
  // screw, springs and handle rings. The open pose always uses the source SVG.
  const svg=ink=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56">'+ink+'</svg>';
  const stroke=(d,w=3,c='ink')=>'<path class="s-'+c+'" fill="none" stroke-width="'+w+'" d="'+d+'"/>';
  const fill=(d,c)=>'<path class="f-'+c+'" d="'+d+'"/>';
  const rings='<g class="f-work s-ink" stroke-width="4"><circle cx="17" cy="43" r="8"/><circle cx="38" cy="43" r="8"/></g>';
  const gauze=d=>clinicSheets['tools/gauze_wipe'].replace('</svg>',fill(d,'accent-red')+'</svg>');
  const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="f-'+c+'"/>';
  const place=(x,y,art,angle=0)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')">'+art+'</g>';
  const over=(id,ink)=>clinicSheets['tools/'+id].replace('</svg>',ink+'</svg>');
  // The barrel and needle never shift. Only the plunger and the fill change.
  const dose=(x,y)=>svg(fill('M12 35L33 14L43 24L22 45Z','paper')+
    fill('M13 35L'+(x-5)+' '+(y-5)+'L'+(x+5)+' '+(y+5)+'L22 45Z','work')+
    stroke('M12 35L33 14L43 24L22 45Z M5 52L17 40M26 9L48 31M21 27L27 33M27 21L33 27',4)+
    place(x,y,stroke('M-6 -6L6 6M0 0L10 -10M4 -16L16 -4',4)));
  const roller=(n)=>svg(fill('M6 '+(12+n)+'H50V49H6Z','paper')+
    fill('M10 45L15 '+(25+n)+'L31 '+(28+n)+'L42 34L46 45Z','shade')+
    stroke('M6 '+(12+n)+'H50V49H6Z M12 43H44',4)+
    place(0,n,stroke('M28 0V22M18 13L28 23L38 13',5)));
  const drawings={
    snip:svg(stroke('M22 37L30 4L32 14L26 30M33 37L24 4L23 14L29 31',5)+rings+
      '<circle class="f-paper s-ink" cx="27" cy="27" r="4" stroke-width="3"/>'),
    dab:gauze('M15 31L23 27L27 35L21 42L18 39Z'),
    wipe:gauze('M14 30L23 22L30 24L33 32L29 38L34 42L22 47ZM32 22L37 19L40 25L35 27Z'),
    grip:svg(stroke('M12 51L19 34L42 6Q50 3 49 12L23 39L14 51',5)+stroke('M21 27L28 33M26 21L33 27')),
    catch:svg(stroke('M21 36L40 12L50 7M34 36L25 28L38 10L47 5M21 31H34',4)+rings+
      stroke('M48 6Q26 1 25 15L28 18',3,'accent-red')),
    pull:svg(stroke('M21 36L40 12L50 7M34 36L25 28L38 10L47 5M21 31H34',4)+rings+
      stroke('M48 6L23 7L6 15',3,'accent-red')),
    chalk:over('gauze_wipe',stroke('M17 33L33 27M20 40L38 33',5,'paper')),
    press:roller(5),compress:roller(11),
    steady:svg(fill('M9 29L15 34L15 16L22 16L23 27L25 9L32 9L33 24L38 13H44V36L37 51H19Z','ochre')+
      stroke('M9 29L15 34L15 16L22 16L23 27L25 9L32 9L33 24L38 13H44V36L37 51H19ZM18 38L37 37',3)),
    inject:dose(32,25),empty:dose(23,34),
    wet:over('applicator',dot(13,43,7,'work')+stroke('M9 42L12 39L16 39',2,'paper')),
    spent:over('applicator',dot(13,43,7,'paper-shade')+dot(15,41,3,'work')),
    chart:over('heat_map',stroke('M15 35L23 41L37 26',4,'accent-green')),
    blade:over('scalpel',fill('M9 46L26 27L29 31L17 44Z','paper')+stroke('M35 17L41 11',3,'work')),
    deep:over('scalpel',fill('M9 46L26 27L29 31L17 44Z','accent-red')),
    warm:over('electrocautery',stroke('M5 47L16 35',4,'ochre')+dot(30,26,4,'ochre')),
    hot:over('electrocautery',stroke('M5 47L16 35',4,'accent-red')+dot(30,26,4,'accent-red')),
    unroll:over('medical_tape',fill('M20 39H53V48H20Z','paper')+stroke('M20 39H53V48H20',3)),
    tear:over('medical_tape',fill('M20 39H45L40 43L46 49H20Z','paper')+stroke('M20 39H45L40 43L46 49H20',3)),
    lift:over('dressing_pad',fill('M6 30L23 44L6 44Z','work')+stroke('M6 30L23 44',3)),
    flat:over('dressing_pad',stroke('M10 17V39M46 17V39',4,'accent-green')),
    brace:over('splint',stroke('M19 30L29 40M28 16L39 27',4,'paper')),
    fitted:over('splint',stroke('M19 30L29 40M28 16L39 27',5,'accent-green')),
    buckle:over('tourniquet',stroke('M8 28H28V18',5,'paper')),
    cinched:over('tourniquet',stroke('M6 28H28V38H48',5,'work')+dot(27,28,4,'ink')),
    wrap:over('bandage',stroke('M9 17L29 8M13 23L33 14',3,'work')+stroke('M35 37L43 31',3)),
    turn:over('bandage',stroke('M9 17L29 8M13 23L33 14',3,'work')+stroke('M35 37L41 45',3))
  };
  function register(){
    for(const [pose,drawing] of Object.entries(drawings)){
      const key='working/'+pose;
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
  // A cut reveals the same condition that follows the sleeve. Never expose a
  // hidden second site or a later visit through the slit.
  const bruise=fill('M231 245L263 214L307 210L321 226L357 212L398 218L417 238L383 256L339 252L310 263L270 247Z','shade')+
    stroke('M274 218L300 227M361 243L387 234',3,'accent-red');
  function chalk(x,y){
    return place(x,y,fill('M-27 4L-22 -15L-6 -20L23 -14L29 3L13 13L11 21L-15 17Z','paper-shade')+
      stroke('M-17 1L12 -7M-9 10L8 4',6,'paper')+dot(-17,-22,4,'paper'));
  }
  function beneath(p,image,blood,spot){
    let field=image('arm');
    if(p.id===10)return field+'<ellipse cx="275" cy="236" rx="46" ry="57" class="f-accent-red s-ink" stroke-width="4"/>'+
      dot(269,213,20,'skin')+dot(291,254,18,'skin')+dot(260,256,10,'skin');
    if(p.id===6||p.id===11)return field+bruise;
    field+=image('wound');
    if(p.id===9)return field+blood.map(([x,y])=>chalk(x,y)).join('');
    if(p.id===12)return field+stroke('M289 236L321 239L358 227L398 231',6,'ink-soft');
    if([7,8,14].includes(p.id))return field+dot(p.id===7?296:258,227,35,'accent-red')+
      dot(p.id===7?325:283,221,15,'accent-red');
    return field+blood.map(pt=>spot(...pt,34)).join('');
  }
  function sleeve(n,p,image,blood,spot){
    const d=slits[n];
    if(!d)return '';
    return '<defs><clipPath id="sleeve-slit"><path d="'+d+'"/></clipPath></defs>'+
      '<g clip-path="url(#sleeve-slit)">'+beneath(p,image,blood,spot)+'</g>'+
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
  // One drawing per accepted pair count. The open portion tapers into the
  // joined edge. Straight masks between stitches would leave a vertical cut.
  function partial(second,tight){
    const end=second?352:273;
    const high=second?392:334;
    const edge='M208 229L248 231L'+end+' 233';
    const banks='M'+end+' 233L'+high+(tight?' 222':' 211')+'L419 230L481 232L418 245L'+
      high+(tight?' 246':' 258')+'Z';
    const opening='M'+(end+16)+' 233L'+high+(tight?' 230':' 223')+'L432 235L'+high+(tight?' 239':' 247')+'Z';
    return fill('M196 214L334 191L489 221L491 250L329 287L197 244Z','skin')+
      stroke(edge,8,'accent-red')+stroke(edge,3)+
      fill(banks,'accent-red')+stroke(banks,4)+fill(opening,'ink');
  }
  function joined(points,count,tight){
    const done=Math.floor(points.length/2);
    if(!done)return tight?seam[1]:'';
    let art=done===count?seam[2]:partial(done>=2,tight);
    for(let i=0;i<done;i++){
      const a=points[i*2],b=points[i*2+1];
      const knot=a[0]+(b[0]-a[0])*(225-a[1])/(b[1]-a[1]);
      art+='<g transform="translate('+knot+' 225)">'+stroke('M-16 -9L0 0L16 -6M-5 -1L4 2',4)+dot(0,0,5,'ink')+'</g>';
    }
    return art;
  }
  function thread(z,marks,down,taut){
    const paired=z.index%2===1;
    const complete=joined(marks,z.pts.length/2,paired&&taut);
    if(!paired)return complete+(down?stroke('M'+down.pos.join(' ')+'q-14 -14 -29 2l-7 10',3):'');
    const [x,y]=z.lastMark,end=down?down.pos:z.pts[z.index];
    const d='M'+x+' '+y+(taut?'L':'Q'+(x+62)+' 238 ')+end.join(' ');
    return complete+stroke(d,5,'paper')+stroke(d,3);
  }

  // The ink is printed behind the guide and never ahead of the actual cut.
  function incision(pts,index){
    const end=index===pts.length-1?index:index-index%5;
    if(end<2)return '';
    const strip=pts.slice(0,end+1);
    const edge=(sign)=>strip.map(([x,y],j)=>[x,y+sign*Math.min(9,j*2,(end-j)*2)]);
    const banks='M'+edge(-1).join('L')+'L'+edge(1).reverse().join('L')+'Z';
    return fill(banks,'accent-red')+stroke(banks,2)+stroke('M'+strip.join('L'),3);
  }
  // Tangents come from the tool's actual recorded path, including the two
  // separate arcs on Friday and the changed axis after the first turn.
  function impressions(pts,index,wrap){
    let out='';
    for(let i=5;i<=index;i+=wrap?9:7){
      const [x,y]=pts[i],[u,v]=pts[i-2];
      const angle=Math.atan2(y-v,x-u)*180/Math.PI;
      const ink=wrap?stroke('M-3 -10L1 10M2 -10L6 10',2,'paper-shade'):
        stroke('M-3 -4L2 4',3,'work')+stroke('M2 -4L5 2',2,'paper');
      out+=place(x,y,ink,angle);
    }
    return out;
  }

  // Dressing corners, the raised edge of the pad, the splint straps and
  // the tongue of the buckle all follow the original piece's local transform.
  function piece(id,ready){
    if(id==='dressing_pad')return ready?
      stroke('M-110 -28V-46H-91M91 46H110V28M-110 28V46H-91M91 -46H110V-28',4,'accent-green'):
      fill('M-117 21L-84 52H-117Z','work')+stroke('M-119 21L-84 54',3);
    if(id==='tourniquet')return ready?stroke('M-15 -4L-3 8L16 -10',5)+stroke('M-14 -48H13M-14 48H13',4,'paper'):
      stroke('M-13 0H13',5)+fill('M-12 21H11L6 47L-13 50Z','ink');
    const tie=ready?stroke('M-9 -19V19M9 -19V19',4)+stroke('M0 -19V19',14,'work'):stroke('M-7 -16L7 16',4,'paper');
    return place(-106,0,tie)+place(106,0,tie);
  }
  const tapeEnd=fill('M-9 -8L-3 -11L3 -8L9 -11V9H-9Z','paper-shade')+stroke('M-8 -3H8M-8 2H8',2,'ink-soft');
  function pressure(pt,level,done){
    const [x,y]=pt;
    const pad=fill('M-43 -21L35 -27L44 20L-34 25Z','paper')+
      stroke('M-43 -21L35 -27L44 20L-34 25Z',3)+
      stroke('M-34 -11L-28 15M28 -17L34 11',4,'paper-shade');
    const patch=done?stroke('M-16 -2L-3 9L17 -10',5,'accent-green'):
      level?fill('M-19 -3L-2 -15L16 -9L21 5L4 13L-15 9Z','shade'):dot(-6,-3,9,'shade');
    return place(x,y,pad+patch);
  }
  // After the applicator reaches the last point the film remains visible
  // underneath the dressing. The two burns keep their separate outlines.
  const film=fill('M-46 -15L-35 -39L-6 -50L30 -39L45 -8L40 28L11 48L-25 43L-43 21Z','work')+
    stroke('M-33 -12L-27 -25L-12 -32M13 34L29 21',5,'paper');
  function treated(patient,revealed){
    if(patient===2)return '<g opacity=".63">'+place(260,240,film)+place(335,231,film)+place(413,235,film)+'</g>';
    if(patient===10)return '<g opacity=".63">'+place(275,236,film)+(revealed?place(404,234,film):'')+'</g>';
    return '';
  }

  const pins={
    // Working end in the 56 x 56 drawing, then the turn about that point.
    scissors:[27,6,225],gauze_wipe:[13,45,0],tweezers:[13,51,0],needle_holder:[50,7,191],
    pressure_pad:[24,41,20],support:[18,42,18],syringe:[5,52,0],applicator:[13,43,0],
    heat_map:[29,39,35],scalpel:[6,50,0],electrocautery:[4,48,0],
    dressing_pad:[7,39,0],tourniquet:[5,28,-42],splint:[11,43,0],
    medical_tape:[48,46,89],bandage:[25,45,38]
  };
  return function create(main,board,image,p,B){
    register();
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    let last='',shine=0,level=0,step=null,entered=0,pairs=0;
    const marks=[];
    const motion=()=>!media.matches&&!document.documentElement.classList.contains('dachnik-off');
    let enabled=motion();
    function stitch(point,total){
      pairs=total/2;
      marks.push(point.slice());
    }
    // A held tool only needs a repaint when it crosses a threshold.
    // Use the operation's paused clock. No timers or listeners outlive the board.
    function changed(id,time,down,hold,t,z){
      enabled=motion();
      if(step!==z){step=z;entered=time}
      const phase=(time-entered)%5.2;
      shine=enabled&&(id==='gauze_wipe'||id==='applicator')&&!down&&phase>=3.2&&phase<3.56?(phase<3.38?1:2):0;
      level=0;
      if(enabled&&down){
        if(t.min)level=hold>=t.min?2:hold>=t.min*.45?1:0;
        if(t.seconds)level=hold>=t.seconds*.65?2:hold>=t.seconds*.32?1:0;
        if(id==='electrocautery')level=z.hot>B.heatLimit*B.overheatWarning?2:1;
      }
      if(enabled&&down&&id==='scalpel'&&z.depth>.77)level=2;
      const key=enabled+':'+shine+':'+level;
      if(last===key)return false;
      last=key;return true;
    }
    function icon(id,pose,held){
      const badge=board.querySelector('#marks use');
      const button=main.querySelector('#instruments .selected img');
      const cursor=held&&badge?'none':'';
      if(board.style.cursor!==cursor)board.style.cursor=cursor;
      if(!badge&&!button)return;
      const key=pose?'working/'+pose:'tools/'+id;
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
    function expose({tool,z,down,advance,blood,spot,t,loc,fit,has,returning,interrupted,discovered,fixed}){
      if(!enabled){icon(tool,'',false);return null}
      const held=!!down,done=!!advance;
      let layer='',onPath='',front='',pose='',press='',pieceInk='';
      const closed=has('needle_holder')||interrupted?.id==='needle_holder';
      if(closed&&tool!=='needle_holder'&&!has('dressing_pad')&&marks.length>=2){
        layer+=joined(marks,pairs,false)+fixed.join('');
      }
      if(tool==='dressing_pad'&&has('applicator'))layer+=treated(p.id,discovered);
      if(tool==='bandage'&&has('splint'))layer+=place(...loc.splint,piece('splint',true));
      const chalkDust=p.id===9&&!has('gauze_wipe')&&tool==='gauze_wipe'&&!interrupted;
      switch(tool){
        case 'scissors':{
          const n=done?5:Math.min(4,Math.floor(z.index/13));
          if(held&&z.index%13<7)pose='snip';
          layer=sleeve(n,p,image,blood,spot);
          break;
        }
        case 'gauze_wipe':
          if(held&&z.wipes.some(v=>v>0))pose=chalkDust?'chalk':z.wipes.some(v=>v>=.65)?'wipe':'dab';
          break;
        case 'tweezers':
          if(held)pose='grip';
          if(done||held&&z.pos[0]>510&&z.pos[0]<697&&z.pos[1]>348&&z.pos[1]<465){
            layer+='<rect x="534" y="376" width="138" height="58" fill="var(--wash)"/>';
          }
          break;
        case 'needle_holder':
          if(held)pose=level===2?'pull':'catch';
          layer+=thread(z,marks,down,level===2);
          break;
        case 'pressure_pad':
          if(held)pose=level?'compress':'press';
          if(held||done)press=pressure(loc.pressure_pad,level,done);
          break;
        case 'support':
          if(held&&level)pose='steady';
          if(held||done){
            const [x,y]=loc.support;
            layer+=place(x,y,stroke(level||done?'M-39 -11V10M39 -11V10':'M-47 -17V14M47 -17V14',5,'ink-soft'));
          }
          break;
        case 'syringe':
          if(held&&level)pose=level===2?'empty':'inject';
          if(done)front=place(...loc.syringe,dot(0,0,9,'paper')+dot(0,0,4,'accent-red'));
          break;
        case 'heat_map':
        case 'applicator':{
          const chart=tool==='heat_map';
          if(held)pose=chart?'chart':z.dose<t.dose*.33?'spent':'wet';
          if(!chart&&shine&&z.spots.length)front=place(...z.pts[z.spots[0]],glints[shine]);
          break;
        }
        case 'scalpel':
          if(held)pose=level===2?'deep':'blade';
          onPath=incision(z.pts,z.index);
          if(p.id===4&&returning==='cut'){
            const first=Array.from({length:28},(_,i)=>[213+127*i/27,235-16*Math.sin(i*Math.PI/54)]);
            layer+=incision(first,27);
          }
          break;
        case 'electrocautery':
          if(held)pose=level===2?'hot':'warm';
          onPath=impressions(z.pts,z.index,false);
          if(z.lock)front=place(...z.pts[z.index],stroke('M-8 -7L8 7M-8 7L8 -7',4,'paper'));
          break;
        case 'bandage':
          if(held)pose=z.index%36<18?'wrap':'turn';
          onPath=impressions(z.pts,z.index,true);
          break;
        case 'medical_tape':
          if(held){
            const [a,b]=z.pts[down.strip];
            const near=Math.abs(down.pos[1]-b[1])<24;
            pose=near?'tear':'unroll';
            onPath=place(...down.pos,tapeEnd,a[1]<b[1]?180:0);
          }
          for(const [a,b] of z.pts.slice(0,z.index)){
            front+=place(...a,tapeEnd,a[1]>b[1]?180:0)+place(...b,tapeEnd,a[1]<b[1]?180:0);
          }
          break;
        case 'tourniquet':
        case 'dressing_pad':
        case 'splint':{
          const ready=done||(tool==='tourniquet'?level===2:fit);
          if(held)pose=tool==='tourniquet'?(ready?'cinched':'buckle'):
            tool==='splint'?(ready?'fitted':'brace'):(ready?'flat':'lift');
          if(held||done)pieceInk=piece(tool,ready);
          break;
        }
      }
      icon(tool,pose,held);
      const wet=z.wipes.findIndex(v=>v<.22);
      return {layer,front,onPath,working:held,landed:done,press,pieceInk,
        stain(x,y,j){
          const n=z.wipes[j];
          if(chalkDust){
            if(n>=.65)return place(x,y,stroke('M-7 12L9 6',5,'paper'));
            if(n>=.22)return place(x,y,stroke('M-14 3L6 -6M-7 12L9 6',6,'paper'));
            return spot(x,y,34)+(held||z.wipes.some(v=>v>0)?chalk(x,y):'');
          }
          return stain(x,y,n,spot,j===wet?shine:0);
        }};
    }
    return {changed,expose,stitch};
  };
})();
