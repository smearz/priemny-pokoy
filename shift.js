'use strict';
// A checkpoint is a prefix of one fixed week. It contains no live operation,
// DOM state or user-supplied dialogue. Scores in the old journal stay separate.
const clinicShift=(()=>{
  const rank=p=>p.rank??p.difficulty*10;
  const sort=pool=>pool.slice().sort((a,b)=>rank(a)-rank(b)||a.id-b.id);
  const fresh=()=>({version:1,day:0,phase:'prologue',frame:0,records:[],orders:[]});
  const offset=(C,day)=>C.days.slice(0,day).reduce((n,d)=>n+d.ids.length,0);
  // Certification follows completed campaign visits, independent of solo practice and scores.
  function kit(P,w){
    return new Set((w?.records||[]).filter(r=>!r.skipped).flatMap(r=>P[r.id-1].tools));
  }
  function recordings(w){
    const heard=w.records.filter(r=>r.id!==8&&r.proof&&!r.skipped);
    const partner=heard.find(r=>r.held)||heard.find(r=>r.id===11);
    const ids=[...new Set([heard[0]?.id,partner?.id,heard.at(-1)?.id].filter(Boolean))];
    if(ids.length<2)ids.push(0);
    return ids;
  }
  // Keep old checkpoints readable. Copy only the actions recorded for this visit.
  function procedure(id,r){
    const details={};
    if([5,7,8].includes(id)&&r.snag===true)details.snag=true;
    if([14,8].includes(id)&&r.slip===true)details.slip=true;
    if([6,8].includes(id)&&Number.isSafeInteger(r.burns)&&r.burns>0)details.burns=r.burns;
    if(id===8){
      if(['self','nurse','relief'].includes(r.seam))details.seam=r.seam;
      if(r.rescued===true)details.rescued=true;
    }
    return details;
  }
  function restore(C,grades,w){
    if(!w||w.version!==1||!Number.isInteger(w.day)||!C.days[w.day]||
      !Number.isInteger(w.frame)||w.frame<0||!Array.isArray(w.records)||!Array.isArray(w.orders))return null;
    const {day,phase,frame}=w,ids=C.days.flatMap(d=>d.ids),start=offset(C,day),end=start+C.days[day].ids.length;
    const n=w.records.length;
    const valid={
      prologue:day===0&&!n&&frame<C.prologueFrames.length,
      dawn:n===start&&!frame,
      visit:n>=start&&n<end&&!frame,
      summary:n===end&&!frame,
      crisis:day===C.days.length-1&&n===end-1&&!frame,
      ending:day===C.days.length-1&&n===end&&frame<4,
      done:day===C.days.length-1&&n===end&&!frame
    };
    if(valid[phase]!==true)return null;
    const records=[];
    for(const [i,r] of w.records.entries()){
      if(!r||r.id!==ids[i]||!Number.isInteger(r.total)||r.total<0||r.total>100)return null;
      if(r.skipped===true){records.push({id:r.id,total:0,skipped:true});continue;}
      if(r.id===8&&![0,1].includes(r.branch))return null;
      records.push({id:r.id,...procedure(r.id,r),total:r.total,grade:grades.filter(g=>r.total>=g).length,
        ...(r.held===true?{held:true}:{}),...(r.delegated===true?{delegated:true}:{}),
        ...(r.recovered===true?{recovered:true}:{}),...(r.priority===true?{priority:true}:{}),
        ...(r.id===3&&Number.isInteger(r.sheet)&&r.sheet>=0&&r.sheet<=2?{sheet:r.sheet}:{}),
        ...(r.id===8&&[0,1,2].includes(r.paper)?{paper:r.paper}:{}),
        proof:r.proof===true,branch:r.id===8?r.branch:-1,independent:Number.isSafeInteger(r.independent)?r.independent:0});
    }
    const orders=['copy','sign'].filter((job,i)=>w.orders.includes(job)&&(day>2*i||day===2*i&&phase!=='dawn'&&phase!=='prologue'));
    const result={version:1,day,phase,frame,records,orders};
    if(['ending','done'].includes(phase)&&recordings(result).includes(w.tape))result.tape=w.tape;
    return result;
  }
  function admit(C,w,row){
    const today=C.days[w.day],i=w.records.length-offset(C,w.day);
    if(!['visit','crisis'].includes(w.phase)||today.ids[i]!==row.id)throw Error('Unexpected appointment');
    w.records.push(row);
    if(i===today.ids.length-1)w.phase='summary';
  }
  function select(D,stage,day,previous){
    if(stage==='opening')return D.scenes.find(([,,m])=>m.stage===stage&&m.day===day);
    if(stage==='finish'){
      const endings=D.scenes.filter(([,,m])=>m.stage===stage);
      return endings[day%endings.length];
    }
    const kind=previous.skipped?'skipped':previous.grade>=2?'good':'care';
    return D.scenes.find(([,,m])=>m.stage==='after'&&m.result===kind&&(m.tag==='*'||previous.tags.includes(m.tag)));
  }
  return {rank,sort,fresh,restore,procedure,offset,admit,select,kit,recordings};
})();
if(typeof module!=='undefined')module.exports=clinicShift;
