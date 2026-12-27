'use strict';
// Share one print plate and one palette across isolated <img> documents and SVG symbols.
window.printKit=(()=>{
  const sheets=window.clinicSheets;
  const styles=getComputedStyle(document.documentElement);
  const names=['paper','paper-shade','ink','ink-soft','accent-red','accent-green','ochre','stamp-blue','work','skin'];
  const colors=names.map(n=>'--'+n+':'+styles.getPropertyValue('--'+n).trim()).join(';');
  const xml=sheets.defs.match(/<defs>([\s\S]*?)<\/defs>/)[1];
  const paint=xml.match(/<style>[\s\S]*?<\/style>/)[0];
  const cache=new Map();
  const ns='http://www.w3.org/2000/svg',plate=document.createElementNS(ns,'svg');
  plate.setAttribute('class','plates');plate.setAttribute('aria-hidden','true');
  plate.innerHTML='<defs>'+xml+'</defs>';document.body.prepend(plate);
  const fallback=()=>'<svg viewBox="0 0 220 140" aria-hidden="true"><rect class="f-paper s-stamp-blue" x="4" y="4" width="212" height="132" stroke-width="5"/><text class="f-stamp-blue imprint print-sm" x="110" y="75" text-anchor="middle">РИСУНОК НЕ ГОТОВ</text></svg>';
  function url(name){
    if(cache.has(name))return cache.get(name);
    const src=sheets[name]||fallback().replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');
    const doc=src.replace(/<svg[^>]*>/,s=>s+'<style>:root{'+colors+'}</style>'+(/print-|f-(dots|slash|bar|win)/.test(src)?'<defs>'+xml+'</defs>':paint));
    const res=URL.createObjectURL(new Blob([doc],{type:'image/svg+xml'}));
    cache.set(name,res);return res;
  }
  function symbol(name){
    const id='art-'+name.replaceAll('/','-');
    if(!document.getElementById(id)){
      const part=document.createElementNS(ns,'symbol'),src=sheets[name]||fallback();
      part.id=id;part.setAttribute('viewBox',src.match(/viewBox="([^"]+)"/)[1]);
      part.innerHTML=src.replace(/^<svg[^>]+>|<\/svg>$/g,'');
      plate.firstChild.append(part);
    }
    return '#'+id;
  }
  document.documentElement.style.setProperty('--grain','url("'+url('paper')+'")');
  const icon=document.querySelector('link[rel=icon]');
  if(icon)icon.href=url('tools/dressing_pad');
  // Hold references so the first frame of a visit can use a decoded tray and thumbnail.
  const preloaded=Object.keys(sheets).filter(k=>/^(tools\/|person|visit|week\/|clinic$|corridor$|wordmark$|inspector$)/.test(k)).map(k=>{
    const i=new Image();i.src=url(k);return i;
  });
  return {url,symbol,fallback,ready:Promise.allSettled(preloaded.map(i=>i.decode()))};
})();
