'use strict';
function check(condition,field){ if(!condition) throw Error(field); }
function validate(key,value,base,data) {
  function shape(v,s,path) {
    check(v!=null && typeof v===typeof s && Array.isArray(v)===Array.isArray(s),path);
    if(typeof v==='number') check(Number.isFinite(v)&&v>=0,path);
    if(typeof v==='string' && s) check(v.trim(),path);
    if(/\.(tests|evidence|complications)$/.test(path))return; // optional fields vary by entry, checked below
    if(path==='dialogue.scenes'||path==='dialogue.campaign.days') return; // scene metadata depends on its stage, validated below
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
      const tag=p.callback_tags?.[0];
      test(tag&&Array.isArray(p.callback_tags),'callback_tags');
      if(p.id!==8){
        test(data.dialogue.campaign.recordings[tag]&&data.dialogue.margins[tag]&&['care','good'].every(result=>data.dialogue.scenes
          .some(([,,m])=>m.tag===tag&&m.result===result&&m.stage==='after')),'callback_tags.scenes');
      }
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
      const nonempty=v=>typeof v==='string'&&v.trim().length>0;
      const validRows=a=>Array.isArray(a)&&a.length===3&&a.every(r=>nonempty(r.title)&&nonempty(r.text)
        &&typeof r.contradiction==='boolean'&&(r.clue===undefined||nonempty(r.clue)))
        &&a.filter(r=>r.contradiction).length===1;
      test(validRows(p.evidence),'evidence.contradiction');
      if(p.id!==8)test(nonempty(p.today)&&(p.id===1||nonempty(p.unknown)&&nonempty(p.unheard)),'today');
      if(p.id===8)test(p.tools[0]==='scissors'&&p.tools[1]==='pressure_pad'&&p.pair?.at>1,'firstAid');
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
      test(p.tests?.some(t=>t.useful&&t.cost<=p.vouchers)&&p.tests.every(t=>Number.isInteger(t.cost)&&t.cost>=0&&nonempty(t.name)&&nonempty(t.result)&&typeof t.useful==='boolean'&&(t.note===undefined||nonempty(t.note))),'tests');
      p.tests.forEach((t,j)=>test(t.useful?Object.hasOwn(data.dialogue.perks,t.effect):t.effect==='','tests.'+j+'.effect'));
      test(i!==0||p.tests.some(t=>t.cost<=p.vouchers),'tests.cost');
      test(p.hypotheses?.includes(p.diagnosis)&&p.hypotheses.length===3&&new Set(p.hypotheses).size===3&&p.hypotheses.every(nonempty),'diagnosis');
      for(const field of ['epilogues','pretty']){
        if(field==='pretty'&&i!==7&&!(field in p))continue;
        const endings=p[field];
        test(Array.isArray(endings)&&endings.length===4,field);
        for(let j=0;j<4;j++)test(typeof endings[j]==='string'&&endings[j].trim(),field+'['+j+']');
      }
      if(p.pair)test(Number.isInteger(p.pair.at)&&p.pair.at>=0&&p.tools[p.pair.at+1]&&p.pair.labels.length===2&&[0,1].includes(p.pair.urgent)
        &&p.complications.some(c=>c.trigger==='order'&&c.after===p.pair.at+1),'pair');
      if(p.pivot)test(p.tools.includes('splint')&&p.tools.includes('bandage'),'pivot');
      if(p.id===8){
        const e=p.finalExam;
        test(p.pivot&&p.sector&&p.pair?.at+2===p.tools.indexOf('electrocautery')&&
          p.tools.indexOf('needle_holder')===p.pair.at+4&&p.stitches===2,'finalExam.tools');
        test(e?.phases?.length===4&&e.phases.every(x=>typeof x==='string'&&x.trim()),'finalExam.phases');
        test(e.arcs?.length===2&&e.arcs.every(a=>Number.isInteger(a)&&a>0),'finalExam.arcs');
        test([e.seam?.cause,e.seam?.action,e.assist,e.stay,e.done].every(x=>typeof x==='string'&&x.trim()),'finalExam.seam');
      }else test(!p.finalExam,'finalExam');
      if(p.sector)test(p.tools.includes('electrocautery')&&p.tools[p.tools.indexOf('electrocautery')+1]==='gauze_wipe','sector');
      if(p.id>8){
        test(new Set(p.epilogues).size===4,'epilogues');
        test(p.tests.some(t=>t.useful&&t.cost<=p.vouchers),'tests.cost');
        const q=p.follow;
        test(q?.line&&q.professor&&q.wrong&&Number.isInteger(q.question)&&p.questions[q.question]
          && validRows(q.evidence)&&q.evidence.every(e=>e.statement==='questions['+q.question+']'),'follow');
        test(p.consult&&p.lead&&p.beats?.length===p.tools.length&&p.beats.every(Boolean),'beats');
        test(p.rank>10&&p.rank<80&&p.callback_tags?.length,'rank');
        test(p.complications?.length>=3,'complications');
      }
      test(data.dialogue.drugs[p.drug],'drug');
      test(Array.isArray(p.complications),'complications');
      p.complications.forEach((c,j)=>{
        if(p.id>8||c.trigger)test(nonempty(c.cause)&&nonempty(c.action)&&['miss','order','always'].includes(c.trigger)&&c.probability===1,'complications.'+j+'.trigger');
        test(c.type!=='heat','complications.'+j+'.type');
        test(Number.isFinite(c.probability)&&c.probability>=0&&c.probability<=1,'complications.'+j+'.probability');
        test(data.dialogue.events[c.type]&&Number.isInteger(c.after)&&c.after>=1&&(c.after<p.tools.length||c.trigger==='miss'&&c.after===p.tools.length),'complications.'+j);
      });
    });
    check(value.length===14,'patients.length');
    check(new Set(value.map(p=>p.rank??p.difficulty*10)).size===value.length,'patients.rank');
  }
  if(key==='dialogue') {
    const c=value.campaign;
    check(c?.days?.length===5,'campaign.days');
    const order=[1,9,2,10,3,11,4,12,5,13,6,7,14,8];
    const all=c.days.flatMap(d=>d.ids);
    check(all.length===order.length&&all.every((id,i)=>id===order[i]),'campaign.order');
    c.days.forEach((d,i)=>{
      check(d.ids.length===(i?3:2)&&['date','week','title','detail','line','close','late','latePlain','art'].every(k=>typeof d[k]==='string'&&d[k].trim())
        &&['morning','water','chess','film','office'].includes(d.art),'campaign.days.'+i);
      check(value.scenes.filter(([,,m])=>m.stage==='opening'&&m.day===i).length===1,'campaign.opening.'+i);
    });
    check(c.prologueFrames?.length>=5&&c.prologueFrames.every(row=>row.length===7&&row.every(s=>typeof s==='string'&&s.trim())
      &&['road','case','desk','nurse','office','tape','playing'].includes(row[0])),'campaign.prologue');
    const who=['boss','tamara','inspector'];
    check(value.scenes?.length>=30&&new Set(value.scenes.map(s=>s[1])).size>=30,'scenes');
    for(const stage of ['opening','finish'])check(value.scenes.some(s=>s[2]?.stage===stage),'scenes.'+stage);
    value.scenes.forEach(([speaker,line,m],i)=>{
      check(who.includes(speaker)&&line?.trim()&&['opening','after','finish'].includes(m?.stage)
        && ['any','good','care','skipped'].includes(m.result)&&m.tag&&(!m.job||value.orders[m.job])
        && (m.stage==='finish'||(who.includes(m.replyBy)&&m.reply?.trim())),'scenes.'+i);
    });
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
    const late=value.endOfWeek;
    check(late?.restHeat>0&&late.restHeat<late.turnWarn&&late.turnWarn<value.overheatWarning&&
      value.overheatWarning<1&&late.arcHeat>0,'endOfWeek.heat');
    check(late.rollDrag>0&&late.rollDrag<=1&&late.wrapLead>0&&late.wrapSpeed>0,'endOfWeek.motion');
    check(value.reliefSeconds>value.lateSeconds,'reliefSeconds');
    check(value.rushCost>0&&Object.values(value.fastMotion).every(n=>Number.isFinite(n)&&n>0),'fastMotion');
    check(value.adjustMin<1&&value.adjustMax>1,'adjustMax');
    check(value.stepDifficulty.every(a=>a>0),'stepDifficulty');
    check(value.grades.length===3&&value.grades[2]<=100&&value.grades[0]<value.grades[1]&&value.grades[1]<value.grades[2],'grades');
    check(value.weights.length===5&&value.weights.every(w=>w>0),'weights');
    check(value.weights?.reduce((a,b)=>a+b,0)===100,'weights');

  }
}
if(typeof module!=='undefined')module.exports=validate;
