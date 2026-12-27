'use strict';
function check(condition,field){ if(!condition) throw Error(field); }
function validate(key,value,base,data) {
  function shape(v,s,path) {
    check(v!=null && typeof v===typeof s && Array.isArray(v)===Array.isArray(s),path);
    if(typeof v==='number') check(Number.isFinite(v)&&v>=0,path);
    if(typeof v==='string' && s) check(v.trim(),path);
    if(Array.isArray(s)) {
      if(!['tools','complications','questions','evidence','hypotheses','tests'].includes(path.split('.').pop())) check(v.length>=s.length,path);
      if(s.length) v.forEach((a,i)=>shape(a,s[i]??s[0],path+'.'+i));
    } else if(typeof s==='object') for(const k of Object.keys(s)) shape(v[k],s[k],path+'.'+k);
  }
  if(key!=='patients') shape(value,base||value,key);
  if(key==='patients'){
    check(Array.isArray(value)&&value.length>=8,'patients');
    value.forEach((p,i)=>{
      const test=(cond,f)=>check(cond,'['+i+'].'+f);
      test(p?.id===i+1,'id');
      if(base?.[i]) {
        const {unstable,pretty,...ref}=base[i];
        shape(p,ref,'['+i+']');
      }
      for(const f of ['name','story','fullName','truth','professor','wrong','body','diagnosis','exam']) test(typeof p[f]==='string'&&p[f].trim(),f);
      for(const f of i===7?['keepsake','alternate']:['keepsake']){
        const item=p[f];
        test(typeof item?.art==='string'&&/^[a-z0-9_-]+$/.test(item.art),f+'.art');
        for(const k of ['title','note','line'])test(typeof item[k]==='string'&&item[k].trim(),f+'.'+k);
      }
      test(['arm','burn','stomach'].includes(p.body),'body');
      test(['none','soft','hard'].includes(p.pressure),'pressure');
      test(p.evidence?.some(c=>c.contradiction&&c.text),'evidence.contradiction');
      test(p.tools?.length && p.tools.every(id=>Object.hasOwn(data.tools,id)),'tools');
      if('inpatient' in p)test(typeof p.inpatient==='boolean','inpatient');
      if(p.followUp){
        const {after,when,label,note}=p.followUp;
        test(Number.isInteger(after)&&after>0&&after<p.tools.length,'followUp.after');
        test([when,label,note].every(v=>typeof v==='string'&&v.trim()),'followUp');
        test(p.tools.indexOf('splint')>=0&&p.tools.indexOf('splint')<after&&p.tools.indexOf('scalpel')>=after,'followUp.tools');
      }
      if(p.woundCare)test(p.tools.includes('electrocautery')&&['gesture','hint','lesson'].every(k=>typeof p.woundCare[k]==='string'&&p.woundCare[k].trim()),'woundCare');
      test(p.difficulty>=1&&Number.isInteger(p.difficulty),'difficulty');
      test(Number.isInteger(p.vouchers)&&p.vouchers>=0,'vouchers');
      test(!p.tools.includes('tweezers')||data.dialogue.objectNames[p.object],'object');
      test(p.questions?.length && p.questions.every(q=>q.length===2),'questions');
      test(p.tests?.some(t=>t.useful)&&p.tests.every(t=>t.cost>=0&&t.name&&t.result),'tests');
      p.tests.forEach((t,j)=>test(t.useful?Object.hasOwn(data.dialogue.perks,t.effect):t.effect==='','tests.'+j+'.effect'));
      test(i!==0||p.tests.some(t=>t.cost<=p.vouchers),'tests.cost');
      test(p.hypotheses?.includes(p.diagnosis),'diagnosis');
      for(const field of ['epilogues','pretty']){
        if(field==='pretty'&&i!==7&&!(field in p))continue;
        const endings=p[field];
        test(Array.isArray(endings)&&endings.length===4,field);
        for(let j=0;j<4;j++)test(typeof endings[j]==='string'&&endings[j].trim(),field+'['+j+']');
      }
      test(data.dialogue.drugs[p.drug],'drug');
      test(Array.isArray(p.complications),'complications');
      p.complications.forEach((c,j)=>{
        test(c.type!=='heat','complications.'+j+'.type');
        test(Number.isFinite(c.probability)&&c.probability>=0&&c.probability<=1,'complications.'+j+'.probability');
        test(data.dialogue.events[c.type]&&c.after>=1&&c.after<p.tools.length,'complications.'+j);
      });
    });
  }
  if(key==='dialogue') {
    for(const k of ['bleeding','move','drop','heat'])check(value.events[k]?.[2]===({bleeding:'pressure_pad',move:'support',drop:'pressure_pad',heat:'applicator'})[k],'events.'+k);
  }
  if(key==='tools') for(const [id,t] of Object.entries(value)){
    check(t.id===id&&t.tolerance>0,id+'.tolerance');
    if(id==='bandage')check(Number.isInteger(t.turns),'bandage.turns');
    if(id==='needle_holder')check(Number.isInteger(t.pairs)&&t.pairs>=2,'needle_holder.pairs');
    if(id==='medical_tape')check(Number.isInteger(t.strips)&&t.strips>=2&&t.strips<=4,'medical_tape.strips');
    if(id==='applicator')check(Math.hypot(86/t.radiusX,39/t.radiusY)<1,'applicator.radiusX/radiusY');
    if(id==='scalpel')check(t.slow>0&&t.fast>t.slow,'scalpel.fast');
    if(['syringe','tourniquet','needle_holder'].includes(id)){
      check(Number.isFinite(t.min)&&t.min>0,id+'.min');
      check(Number.isFinite(t.max)&&t.max>t.min,id+'.max');
      check(Number.isFinite(t.limit)&&t.limit>=t.max,id+'.limit');
    }
    for(const f of ['turns','pairs','dose','seconds','extract','rub','heat','cooling','strips','angleStep','scaleStep','radiusX','radiusY'])
      if(f in t) check(t[f]>0,id+'.'+f);
  }
  if(key==='balance'){
    check(Number.isFinite(value.bleedChance)&&value.bleedChance>=0&&value.bleedChance<=1,'bleedChance');
    check(value.music?.tempo>=40&&value.music.tempo<=200,'music.tempo');
    for(const [k,v] of Object.entries(value.music))if(k!=='tempo')check(v>=0&&v<=1,'music.'+k);
    for(const f of ['monitorSeconds','firstPulse','pulseLimit','hintSeconds','heatLimit','supportSeconds','adjustMin','supportTolerance'])check(value[f]>0,f);
    check(value.adjustMin<1&&value.adjustMax>1,'adjustMax');
    check(value.stepDifficulty.every(a=>a>0),'stepDifficulty');
    check(value.grades.length===3&&value.grades[2]<=100&&value.grades[0]<value.grades[1]&&value.grades[1]<value.grades[2],'grades');
    check(value.weights.length===5&&value.weights.every(w=>w>0),'weights');
    check(value.weights?.reduce((a,b)=>a+b,0)===100,'weights');
    check(value.dayLength>=3 && value.dayLength<=5,'dayLength');
  }
}
if(typeof module!=='undefined')module.exports=validate;
