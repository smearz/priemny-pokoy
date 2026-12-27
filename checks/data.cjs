const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const exec=require('node:child_process').spawnSync;
const root=path.resolve(__dirname,'..');
const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'reception-test-'));
for(const f of ['data','sync.cjs','validate.js'])fs.cpSync(path.join(root,f),path.join(temp,f),{recursive:true});
const run=()=>exec(process.execPath,['sync.cjs'],{cwd:temp,encoding:'utf8'});
const patients=path.join(temp,'data/patients.json'),tools=path.join(temp,'data/tools.json');
const read=path=>fs.readFileSync(path,'utf8');
const before=read(path.join(temp,'data/patients.js'));
const P=JSON.parse(read(patients)),T=JSON.parse(read(tools));
const balance=path.join(temp,'data/balance.json'),B=JSON.parse(read(balance));
for(const p of P)for(const gift of [p.keepsake,p.alternate].filter(Boolean)){
  assert(fs.existsSync(path.join(root,'assets/keepsakes',gift.art+'.svg')),gift.art);
}
const dialogue=path.join(temp,'data/dialogue.json'),D=JSON.parse(read(dialogue));
for(const [file,bad,field] of [
  [dialogue,{...D,events:{...D.events,drop:[...D.events.drop.slice(0,2),'syringe']}},/events.drop/],
  [patients,P.map(p=>p.id===6?{...p,followUp:{...p.followUp,after:1}}:p),/followUp.tools/],
  [patients,[{...P[0],keepsake:{...P[0].keepsake,art:'../file'}},...P.slice(1)],/keepsake.art/],
  [patients,[{...P[0],tests:P[0].tests.map(t=>t.useful?{...t,effect:'invalid'}:t)},...P.slice(1)],/tests.1.effect/],
  [patients,[{...P[0],complications:[{type:'heat',after:1,probability:1}]},...P.slice(1)],/complications.0.type/],
  [patients,[...P.slice(0,7),{...P[7],pretty:[...P[7].pretty.slice(0,3),' ']}],/patients.json.*\[7\]\.pretty\[3\]/],
  [balance,{...B,bleedChance:2},/balance.json.*bleedChance/],
  [tools,{...T,syringe:{...T.syringe,limit:0}},/tools.json.*syringe.limit/]
]){
  const original=read(file);
  fs.writeFileSync(file,JSON.stringify(bad));
  assert.match(run().stderr,field);
  assert.equal(read(path.join(temp,'data/patients.js')),before);
  fs.writeFileSync(file,original);
}
P[0].name='Пробная запись';
fs.writeFileSync(patients,JSON.stringify(P));
T.electrocautery.cooling=0;fs.writeFileSync(tools,JSON.stringify(T));
assert.match(run().stderr,/tools.json.*electrocautery.cooling/);
assert.equal(read(path.join(temp,'data/patients.js')),before);
T.electrocautery.cooling=60;fs.writeFileSync(tools,JSON.stringify(T));
assert.equal(run().status,0);
assert.match(read(path.join(temp,'data/patients.js')),/Пробная запись/);
const all=fs.readdirSync(path.join(root,'data')).filter(f=>f.endsWith('.json')).map(f=>read(path.join(root,'data',f))).join(' ');
assert.doesNotMatch(all,/в этот момент|судьба распорядилась|тихий шёпот|казалось, время остановилось|ощущение тревоги|неуловим|словно тень|в мире, где|не просто|и это только начало|пронзительная тишина|сердце пропустило удар|стартап|кейс|токсичн|окей|(?<![а-яё])ок(?![а-яё])|лайк|контент|менеджер|стресс|24\/7|полис|гаджет/iu);
console.log('PASS invalid edit, valid edit, vocabulary');
