'use strict';
// Count distinct spoken strings only. Keep UI labels, exam findings, endings,
// and repeated uses of a line out of both the sample and the lower bounds.
function repertoire({dialogue:d, patients:p, tools:t}) {
  const inspector=p.find(v=>v.id===8);
  const speakers={
    tamara:[d.tutorialDone,d.roomLine,d.independent,d.team,d.together,...p.map(a=>a.keepsake?.line),...Object.values(t).map(i=>i.lesson)],
    boss:[],
    prof:[...p.map(a=>a.professor),...p.flatMap(a=>[a.follow?.professor,a.consult]),...d.consults],
    inspector:[...d.checks,...Object.values(d.orders).map(a=>a.echo),inspector.story,inspector.truth,inspector.wrong,
      ...inspector.evidence.map(e=>e.clue),...d.campaign.notices,...inspector.questions.map(q=>q[1])],
    hero:p.flatMap(a=>a.questions.map(q=>q[0]))
  };
  const c=d.campaign;
  speakers.boss.push(...c.receipts,c.prologueFrames[4][3]);
  speakers.prof.push(c.lastWord,c.prologueFrames[6][3]);
  speakers.tamara.push(...c.days.flatMap(day=>[day.line,day.late,day.latePlain]),c.last,c.prologueFrames[3][3],c.prologueFrames[3][5],c.endQuote[2]);
  speakers.inspector.push(...c.endQuote.slice(0,2));
  speakers.hero.push(c.prologueFrames[2][5],...Object.values(c.recordings));
  for(const [speaker,line,m] of d.scenes){
    speakers[speaker].push(line);
    if(m.replyBy)speakers[m.replyBy].push(m.reply);
  }
  return Object.fromEntries(Object.entries(speakers).map(([k,a])=>[k,[...new Set(a.filter(Boolean))]]));
}
function sample(lines,seed){
  const next=require('../rng')(seed);
  const rows=[];
  for(const [speaker,group] of Object.entries(lines)){
    const pool=group.slice();
    for(let i=0;i<4;i++)rows.push([speaker,pool.splice(Math.floor(next()*pool.length),1)[0]]);
  }
  for(let i=rows.length-1;i>0;i--){
    const j=Math.floor(next()*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]];
  }
  return rows;
}
if(require.main===module){
  const patients=require('../data/patients.json'),dialogue=require('../data/dialogue.json');
  const lines=repertoire({patients,dialogue,tools:require('../data/tools.json')});
  const names=patients.flatMap(p=>p.fullName.split(' ')).concat(['Аркади','Борисович','Тамар','Ильинич','Зин','Пелаге','Фомич','Зоя']);
  const hide=new RegExp('(?<![А-Яа-яЁё])(?:'+names.map(x=>x.replace(/[аяйь]$/u,'')).join('|')+')[а-яё]*','gu');
  for(const [speaker,group] of Object.entries(lines))console.log(speaker,group.length);
  sample(lines,Number(process.argv[2]||1891986)).forEach(([who,r],i)=>console.log(i+1,process.argv.includes('--key')?who:'',r.replace(hide,'…')));
}
module.exports={repertoire,sample};
