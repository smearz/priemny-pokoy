'use strict';
// A committed local mirror keeps the same SVG sources usable over file: and HTTP.
// Run only when editing artwork. Startup never reads SVG over fetch().
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../assets');
const files=fs.readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.svg')).sort();
const art=Object.fromEntries(files.map(p=>[p.slice(0,-4).split(path.sep).join('/'),fs.readFileSync(path.join(root,p),'utf8').trim()]));
const src='// Local SVG mirror. Refresh with node tools/pack-art.cjs\nwindow.clinicSheets='+JSON.stringify(art,null,1)+';\n';
const name=path.join(root,'atlas.js');
if(process.argv.includes('--check'))require('node:assert/strict').equal(fs.readFileSync(name,'utf8'),src);
else fs.writeFileSync(name,src);
console.log(files.length+' SVG');
