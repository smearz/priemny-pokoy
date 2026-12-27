// Run only after editing the JSON sources. Validate all records before overwriting a twin.
const fs=require('node:fs');
const vm=require('node:vm');
const validate=require('./validate.js');
const data={};
const names=['dialogue','balance','tools','patients','characters'];
const path=name=>__dirname+'/data/'+name;
for(const name of names){
  const window={};
  try{
    vm.runInNewContext(fs.readFileSync(path(name)+'.js','utf8'),{window},{timeout:200});
  }catch{ /* Missing twins are regenerated from JSON. */ }
  try{
    const value=JSON.parse(fs.readFileSync(path(name)+'.json','utf8'));
    validate(name,value,window.GAME_DATA?.[name]||value,data);
    data[name]=value;
  }catch(e){
    console.error('Ошибка в data/'+name+'.json — '+e.message);
    process.exit(1);
  }
}
for(const name of names){
  fs.writeFileSync(path(name)+'.js','window.GAME_DATA = window.GAME_DATA || {};\nwindow.GAME_DATA.'+name+' = '+JSON.stringify(data[name],null,2)+';\n');
}
