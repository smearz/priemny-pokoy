'use strict';
// A single portrait, using the same SVG image renderer as the original <img>.
// The three extra exposures live only in memory. Never write into the source file.
window.dachnik=(()=>{
  if(new URLSearchParams(location.search).get('still')==='1')document.documentElement.classList.add('dachnik-off');
  const source=clinicSheets.person1;
  const start='<g transform="rotate(-5 176 200)">';
  const end='</g>\n</svg>';
  const frames={};
  if(!source?.includes(start)||!source.endsWith(end))return {mount(){}};

  // The head includes the panama. Its outer box starts at (33.32,15.33) and
  // measures 278.46 x 267.55. The pin at (175.34,261.48) is inside the neck.
  const pose=(turn,dy)=>source.replace(start,
    `<g class="dachnik-head" style="transform-box:fill-box;transform-origin:51% 92%;transform:translateY(${dy}px) rotate(${turn}deg)">`+start
  ).replace(end,'</g>'+end);
  // One extra patch of ink under the existing lip. Its endpoints are the two
  // ends of the original closed line. The chin and both cheeks share that path.
  const mouth='<path class="f-ink dachnik-mouth" d="M150 222L181 221L175 228L159 229Z"/>';
  const drawings={
    first:pose(.44,.65),
    second:pose(.28,.45),
    word:source.replace(end,mouth+end)
  };
  const images=[];
  for(const [key,drawing] of Object.entries(drawings)){
    const name='dachnik-'+key;
    clinicSheets[name]=drawing;
    frames[key]=printKit.url(name);
    const img=new Image();
    img.src=frames[key];
    images.push(img);
  }
  const ready=Promise.all(images.map(image=>image.decode())).then(()=>true,()=>false);
  function mount(img,talking=false){
    if(!img||img.dataset.art!=='person1')return;
    ready.then(ok=>{
      if(!ok||!img.isConnected)return;
      for(const [key,url] of Object.entries(frames))img.style.setProperty('--d-'+key,'url("'+url+'")');
      img.classList.add('dachnik');
      img.classList.toggle('answering',talking);
    });
  }
  return {mount,ready,frames};
})();
