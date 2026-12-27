'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const P=require('../../data/patients.json'),D=require('../../data/dialogue.json');
const {rank,select}=require('../../shift.js');
const validate=require('../../validate');
const data={dialogue:D,tools:require('../../data/tools.json')};
const voices=require('../voices').repertoire({...data,patients:P});

const {fresh,admit,restore,offset}=require('../../shift.js'),C=D.campaign;
const grades=require('../../data/balance.json').grades;
test('five consecutive days, one appearance per chart, in order of difficulty',()=>{
  const roster=C.days.flatMap(d=>d.ids);
  assert.deepEqual(roster,[1,9,2,10,3,11,4,12,5,13,6,7,14,8]);
  assert.deepEqual(roster,P.slice().sort((a,b)=>rank(a)-rank(b)).map(a=>a.id));
  C.days.forEach((day,i)=>{
    assert.ok(day.date.startsWith(String(i+15)));
    assert.equal(new Date(Date.UTC(1986,8,15+i)).getUTCDay(),i+1);
    assert.ok(day.ids.filter(id=>P[id-1].callback_tags.includes('swallowed')).length<=1);
  });
});
test('only ordered, complete checkpoints resume; old standalone records cannot unlock Friday',()=>{
  const w=fresh(),load=()=>restore(C,grades,JSON.parse(JSON.stringify(w)));
  assert.deepEqual(load(),w);
  assert.equal(restore(C,grades,{days:9,length:5}),null);
  for(const [i,d] of C.days.entries()){
    w.day=i;w.phase='dawn';assert.equal(w.records.length,offset(C,i));assert.deepEqual(load(),w);
    w.phase='visit';
    assert.throws(()=>admit(C,w,{id:20}));
    for(const id of d.ids){
      admit(C,w,{id,total:81,grade:2,proof:true,branch:id===8?1:-1,independent:3});
      assert.deepEqual(load(),w);
    }
    assert.equal(w.phase,'summary');
  }
  w.phase='ending';w.frame=2;assert.deepEqual(load(),w);
  w.frame=4;assert.equal(load(),null);w.frame=0;w.phase='done';assert.deepEqual(load(),w);
  w.records[2].id=8;assert.equal(load(),null);
});
test('all scenes reachable, previous results and character matter',()=>{
  const used=new Set();
  for(let day=0;day<7;day++){
    if(day<5)used.add(select(D,'opening',day));
    used.add(select(D,'finish',day));
    for(const p of P.filter(p=>p.id!==8)){
      const tags=p.callback_tags;
      const low=select(D,'after',day,{tags,grade:1}),high=select(D,'after',day,{tags,grade:2});
      assert.notEqual(low[1],high[1]);assert.equal(low[2].tag,tags[0]);assert.equal(high[2].tag,tags[0]);
      for(const row of [low,high,select(D,'after',day,{tags,skipped:true})])used.add(row);
    }
  }
  assert.equal(used.size,D.scenes.length);
  for(const [role,n] of Object.entries({tamara:40,boss:40,inspector:25,prof:30}))assert.ok(voices[role].length>=n);
});
test('new charts need two comparisons and give a deterministic recovery for every trigger',()=>{
  for(const p of P.slice(8)){
    for(const rows of [p.evidence,p.follow.evidence])
      assert.equal(rows.filter(r=>r.contradiction).length,1);
    assert.ok(p.questions[p.follow.question]);
    assert.ok(!p.callback_tags.includes('swallowed'));
    assert.equal(new Set(p.epilogues).size,4);
    assert.ok(p.complications.length>=3);
    for(const c of p.complications){
      assert.ok(c.action&&c.cause&&c.probability===1);
      assert.ok(['miss','always','order'].includes(c.trigger));
      if(c.trigger==='order')assert.ok(p.pair);
    }
    for(const v of ['visit'+p.id,'keepsakes/'+p.keepsake.art,p.object].filter(Boolean)){
      assert.ok(fs.existsSync(path.resolve(__dirname,'../../assets/'+v+'.svg')));
    }
  }
});
test('malformed second-round proofs, duplicate endings and absent callback text fail before play',()=>{
  for(const mutate of [p=>p.follow.question=99,p=>p.follow.evidence.find(e=>!e.contradiction).contradiction=true,
    p=>p.epilogues[1]=p.epilogues[2],p=>p.callback_tags=['orphan'],p=>p.complications[1].action='']){
    const copy=structuredClone(P);
    mutate(copy[8]);
    assert.throws(()=>validate('patients',copy,copy,data));
  }
});

test('campaign rejects broken order and missing scenes, including the last checkpoint',()=>{
  const docs={...data,patients:P};
  for(const change of [d=>d.campaign.days[3].ids.reverse(),d=>d.campaign.days[0].ids.pop(),
    d=>d.scenes.splice(0,1),d=>d.campaign.prologueFrames[4][0]='unknown']){
    const copy=structuredClone(D);change(copy);
    assert.throws(()=>validate('dialogue',copy,copy,docs));
  }
  const w={...fresh(),phase:'crisis',day:4,records:C.days.flatMap(d=>d.ids).slice(0,-1).map(id=>({id,skipped:true,total:0}))};
  assert.deepEqual(restore(C,grades,w),w);
  admit(C,w,{id:8,skipped:true,total:0});
  assert.equal(w.phase,'summary');
  assert.deepEqual(restore(C,grades,w),w);
});

test('neither a fixed slot nor text length wins a majority of interviews or diagnoses',()=>{
  const statements=P.flatMap(p=>[p,p.follow].filter(Boolean).map(s=>[s.evidence.map(e=>e.text),s.evidence.findIndex(e=>e.contradiction)]));
  const diagnoses=P.map(p=>[p.hypotheses,p.hypotheses.indexOf(p.diagnosis)]);
  for(const rows of [statements,diagnoses]){
    for(const i of [0,1,2]){
      assert.ok(rows.filter(([choices,k])=>i===k).length<=rows.length/2);
      assert.ok(rows.filter(([choices,k])=>choices.map((v,j)=>j).sort((a,b)=>choices[a].length-choices[b].length)[i]===k).length<=rows.length/2);
    }
  }
  for(const p of P.slice(8))assert.ok(!(p.evidence[0].contradiction&&p.follow.evidence[0].contradiction));
});
test('new tools arrive through the week, with no emergency introducing one early',()=>{
  const W=fresh(),{kit}=require('../../shift.js'),counts=[];
  for(const d of C.days){
    const from=kit(P,W).size;
    for(const id of d.ids){
      const p=P[id-1],prev=kit(P,W);
      for(const c of p.complications){
        const needed=D.events[c.type][2];
        assert.ok(needed==='support'||prev.has(needed)||p.tools.slice(0,c.after).includes(needed),id+' / '+needed);
      }
      W.records.push({id});
    }
    counts.push(kit(P,W).size-from);
  }
  assert.deepEqual(counts,[4,5,3,1,1]);
  assert.equal(kit(P,fresh()).size,0);
  assert.equal(kit(P,{records:[{id:8,skipped:true}]}).size,0);
});
test('the recording and the two-site decisions survive reload, including silence',()=>{
  const {recordings}=require('../../shift.js');
  const w={...fresh(),day:4,phase:'ending',frame:2,orders:['copy','sign'],tape:12};
  w.records=C.days.flatMap(d=>d.ids).map(id=>({id,independent:3,total:85,proof:true,grade:2,branch:id===8?0:-1}));
  Object.assign(w.records[7],{held:true});
  Object.assign(w.records.at(-1),{paper:1,delegated:true,priority:true});
  assert.deepEqual(recordings(w),[1,12,14]);assert.deepEqual(restore(C,grades,w),w);
  for(const r of w.records)r.proof=r.id===1;
  assert.equal(restore(C,grades,w).tape,undefined);
  w.tape=0;assert.deepEqual(restore(C,grades,w),w);
});

test('Friday restores outcomes and ignores unrelated or malformed notes in earlier records',()=>{
  const {procedure}=require('../../shift.js');
  const w={...fresh(),day:4,phase:'summary'};
  w.records=C.days.flatMap(d=>d.ids).map(id=>({id,independent:3,total:85,proof:true,grade:2,branch:id===8?0:-1}));
  assert.deepEqual(restore(C,grades,w),w); // prior saves have no procedure fields
  const visit=w.records.at(-1);
  Object.assign(visit,{burns:2,slip:true,snag:true,seam:'nurse',rescued:true});
  assert.deepEqual(restore(C,grades,w),w);
  assert.deepEqual(procedure(6,visit),{burns:2});
  assert.deepEqual(procedure(14,visit),{slip:true});
  assert.deepEqual(procedure(8,{burns:-1,seam:'other',rescued:1}),{});
});
test('both final arcs require cooling even without idle heat',()=>{
  const b=require('../../data/balance.json'), p=P[7];
  for(const n of p.finalExam.arcs)assert.ok(n*b.endOfWeek.arcHeat>=b.heatLimit);
  const a=structuredClone(P);
  a[7].finalExam.arcs.pop();
  assert.throws(()=>validate('patients',a,P,data),/finalExam.arcs/);
  const bad=structuredClone(b);
  bad.endOfWeek.turnWarn=b.overheatWarning;
  assert.throws(()=>validate('balance',bad,b,data),/endOfWeek.heat/);
});
