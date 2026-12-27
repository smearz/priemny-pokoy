'use strict';
// Reconcile the two reports by patient, player profile and seed. Never compare averages alone.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('reports/ui'),out=path.join(root,'after-art');
const load=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const get=(folder,name)=>load(path.join(root,folder,name+'.json'));
const read=folder=>get(folder,'matrix').modes.matrix.rows;
const key=r=>[r.patient,r.profile,r.seed].join('/');
const before=new Map(read('before-art').map(r=>[key(r),r])),now=read('after-art');
assert.equal(before.size,350);assert.equal(now.length,350);
const profiles={},differences=[];
for(const row of now){
 const id=key(row),old=before.get(id);
 assert(old,id);before.delete(id);
 if(!require('node:util').isDeepStrictEqual(row,old))differences.push({id,old,row});
 assert(row.completed&&!row.issue,id);
 (profiles[row.profile]??=[]).push(row.total);
}
assert.equal(before.size,0);
const formats=fs.readdirSync(out).filter(f=>fs.existsSync(path.join(out,f,'geometry.json')));
assert.equal(formats.length,6);
let stages=0;
const tools={};
for(const spec of formats){
 const dir=path.join(out,spec),a=get('before-art',spec+'/geometry'),b=get('after-art',spec+'/geometry');
 assert.deepEqual(b,a,spec);assert.equal(a.boards.length,14);
 for(const r of b.rows){
  stages++;
  for(const s of ['','-zones'])for(const kind of ['before-art','after-art'])assert(fs.statSync(path.join(root,kind,spec,r.name+s+'.png')).size>500);
 }
 for(let id=1;id<=14;id++)for(const frame of ['interview','table']){
  const name=String(id).padStart(2,'0')+'-'+frame+'.png';
  for(const kind of ['before-art','after-art'])assert(fs.statSync(path.join(root,kind,spec,name)).size>500);
 }
 assert(fs.statSync(path.join(dir,'gallery.jpg')).size>500);
 const metrics=load(path.join(dir,'gestures/metrics.json'));
 assert.equal(metrics.length,42);
 for(const r of metrics){
  assert(fs.statSync(path.join(dir,'gestures',r.tool+'-'+r.i+'.png')).size>500);
  assert(r.held===(r.i>0)&&r.error<.05&&r.cursor==='none');
  (tools[r.tool]??=[]).push(r.error);
 }
}
assert.equal(stages,120);
assert.equal(Object.keys(tools).length,14);
for(const v of Object.values(tools))assert.equal(v.length,18);
const budget=get('after-art','budget'),motion=get('after-art','motion');
assert.equal(budget.length,14);assert.deepEqual(motion.errors,[]);
const result={matrix:now.length,differences,averages:Object.fromEntries(Object.entries(profiles).map(([k,v])=>[k,+(v.reduce((a,b)=>a+b)/v.length).toFixed(3)])),formats,stages,
 maxError:Math.max(...Object.values(tools).flat()),byTool:Object.fromEntries(Object.entries(tools).map(([k,v])=>[k,Math.max(...v)])),
 animated:{samples:budget.reduce((n,r)=>n+r.samples,0),inside:Math.max(...budget.map(r=>r.inside.length)),outside:Math.max(...budget.map(r=>r.outside.length),...motion.interviews.map(r=>r.parts))}};
fs.writeFileSync(path.join(out,'comparison.json'),JSON.stringify(result,null,2)+'\n');
console.log({...result,differences:differences.length});
assert(result.animated.inside<=12&&result.animated.outside<=6);
assert.equal(differences.length,0);
