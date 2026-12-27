'use strict';
// Consume the recorded screenshots and matrix JSON. Never round a score or recompute a grade.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dir=path.resolve(process.env.UI_OUT||'reports/ui');
const read=f=>fs.readFileSync(f,'utf8'),load=f=>JSON.parse(read(path.join(dir,f)));
const unique=a=>[...new Set(a)].sort(),problems=[];
const check=(condition,...info)=>{if(!condition)problems.push(info)};
const report={problems,frames:0,measurements:[],contrast:{},sameBoards:0,targets:0,source:{}};
const css=read(path.join(root,'style.css'));
const art=path.join(root,'assets');
const svgs=fs.readdirSync(art,{recursive:true}).filter(x=>x.endsWith('.svg'));
const svg=svgs.map(f=>read(path.join(art,f))).join('\n');
const code=['art.js','game.js','operation.js','index.html','styleguide.html'].map(f=>read(path.join(root,f))).join('\n');
const hex=s=>unique(s.match(/#[0-9a-f]{3,8}\b/gi)||[]);
const colors=hex(css.split('}')[0]);
const off=hex(css+code+svg).filter(x=>!colors.includes(x));
report.source={colors,off,svg:svgs.length,svgHex:hex(svg),patterns:(svg.match(/<pattern\b/g)||[]).length,shadow:unique([...css.matchAll(/box-shadow:([^;}]+)/g)].map(m=>m[1])),type:unique([...css.matchAll(/font-size:([^;}]+)/g)].map(m=>m[1]))};
check(colors.length<=10&&!off.length&&!hex(svg).length,'palette');
check(report.source.type.length<=6,'type');
const prefix=process.argv[2]||'after';
const baseline=load('before/matrix.json').modes.matrix,after=load(prefix+'/matrix.json').modes.matrix;
const map=m=>Object.fromEntries(m.rows.map(r=>[[r.patient,r.profile,r.seed].join('/'),r]));
const a=map(baseline),b=map(after);
const diff=unique([...Object.keys(a),...Object.keys(b)]).filter(k=>!require('node:util').isDeepStrictEqual(a[k],b[k]));
report.matrix={tested:after.rows.length,seeds:after.seeds,tremor:after.tremor,s0:after.stats.s0,averages:after.stats.averages,diff};
check(baseline.seeds===after.seeds&&baseline.tremor===after.tremor&&after.stats.s0===0&&Object.keys(b).length===350&&!diff.length,'matrix',diff);
const specs=['1280x720','1366x768','1920x1080','2560x1440'].flatMap(x=>[x,x+'-90',x+'-125']);
for(const spec of specs){
 const src=prefix+'/'+spec,layout=load(src+'/layout.json'),rows=layout.record;
 const old=load('reference/'+spec+'/layout.json').record;
 const sizes=unique(rows.flatMap(r=>r.sizes));
 const y=r=>JSON.stringify(r.trust);
 const scroll=rows.filter(r=>r.height>r.view[1]+1).map(r=>r.name);
 const controls=rows.flatMap(r=>r.actions.map(a=>a[1]));
 const min=Math.min(...controls.flatMap(b=>b.slice(2)));
 const trust=unique(rows.filter(r=>r.trust).map(y));
 check(rows.length===68&&unique(rows.map(r=>r.name)).length===68,spec,'incomplete');
 check(!layout.errors.length&&!layout.requests.length,spec,'network or page error');
 check(sizes.length<=6,spec,'type',sizes);
 check(trust.length===1,spec,'moving trust',trust);
 check(min>=40,spec,'hit size',min);
 for(const prev of old){
   const cur=rows.find(r=>r.name===prev.name);
   if(cur&&JSON.stringify(cur.board)===JSON.stringify(prev.board))report.sameBoards++;
   else check(false,spec,prev.name,'board',prev.board,cur?.board);
 }
 for(const r of rows){
   const id=spec+'/'+r.name;
   check(fs.existsSync(path.join(dir,src,r.name+'.jpg')),id,'screenshot');
   check(r.width<=r.view[0],id,'page width');
   for(const k of ['clips','overlaps','obscured','small','covered','missing'])check(!r[k].length,id,k,r[k]);
   for(const v of r.contrast){
     report.contrast[v.pair]=v.ratio;
     check(v.ratio>=4.5,id,'contrast',v);
   }
 }
 report.measurements.push({spec,count:rows.length,sizes,min,scroll});
 report.frames+=rows.length;report.targets+=controls.length;
}
report.minContrast=Math.min(...Object.values(report.contrast));
fs.writeFileSync(path.join(dir,'verification.json'),JSON.stringify(report,null,2)+'\n');
console.log(report.frames,'screens,',report.targets,'controls,',report.sameBoards,'matching boards,',report.minContrast,'min text contrast,',diff.length,'changed matrix rows,',problems.length,'issues');
if(problems.length){console.log(problems.slice(0,12));process.exitCode=1}
else assert.equal(report.frames,specs.length*68);

