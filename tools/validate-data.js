'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {parseArgs} = require('node:util');
const validateGame = require('../validate.js');
const {interview, explicitGraph} = require('./graph');
const words = require('./lint-words.json');
const record = v => v && typeof v === 'object' && !Array.isArray(v);
const list = v => Array.isArray(v) ? v : [];
const string = v => typeof v === 'string' && v.trim().length > 0;
const natural = v => Number.isSafeInteger(v) && v >= 0;
const fold = s => s.toLowerCase().replaceAll('ё', 'е').replace(/\s+/gu, ' ');
const patterns = ['forbidden', 'anachronisms'].flatMap(group => words[group].map(word => {
  const pattern = fold(word).replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&');
  return {word, group, re: new RegExp('(?<![\\p{L}\\p{N}])' + pattern + '(?![\\p{L}\\p{N}])', 'u')};
}));

// Parse only the two assignments produced by sync.cjs. Never execute a data file.
function twin(source, name) {
  const match = source.match(/^\s*window\.GAME_DATA\s*=\s*window\.GAME_DATA\s*\|\|\s*\{\s*\}\s*;\s*window\.GAME_DATA\.(\w+)\s*=\s*([\s\S]*?)\s*;?\s*$/);
  if (!match || match[1] !== name) throw Error('ожидалось присваивание window.GAME_DATA.' + name);
  return JSON.parse(match[2]);
}

function compare(a, b, field, error) {
  if (a === b) return;
  if ((Array.isArray(a) && Array.isArray(b)) || (record(a) && record(b))) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const f = field + (Array.isArray(a) ? '[' + k + ']' : '.' + k);
      if (!Object.hasOwn(a, k) || !Object.hasOwn(b, k)) error(f, 'поле отсутствует в одной из копий');
      else compare(a[k], b[k], f, error);
    }
  } else error(field, 'значение отличается от JSON');
}

function inspect(value, field, key, error, warn, limit) {
  if (/probability$|chance$/i.test(key) && !(Number.isFinite(value) && value >= 0 && value <= 1))
    error(field, 'вероятность должна быть от 0 до 1');
  if (record(value) && Object.hasOwn(value, 'nodes')) explicitGraph(value, field, error);
  if (typeof value === 'string') {
    const text = fold(value);
    for (const {re, word, group} of patterns) if (re.test(text))
      warn(field, (group === 'forbidden' ? 'штамп' : 'анахронизм') + ' «' + word + '»');
    const max = limit ?? words.boxes[key] ?? words.maxLine;
    value.split(/\r?\n/).forEach((line, i) => {
      const size = [...line].length;
      if (size > max) warn(field, 'строка ' + (i + 1) + ' длиннее лимита (' + size + ' > ' + max + ')');
      if (/["']/.test(line)) warn(field, 'прямые кавычки, нужны «ёлочки»');
      if (/(?:^|\s)-(?=\s|$)|^-(?=[А-ЯЁ])/u.test(line)) warn(field, 'дефис вместо тире —');
    });
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => inspect(v, field + '[' + i + ']', key, error, warn, limit));
  } else if (record(value)) {
    for (const [k, v] of Object.entries(value)) inspect(v, field + '.' + k, k, error, warn, limit);
  }
}

function patients(data, error) {
  const tools = data.tools ?? {}, dialogue = data.dialogue ?? {};
  if (!list(data.patients).length) error('$', 'нет пациентов');
  list(data.patients).forEach((p, index) => {
    const f = '$[' + index + ']';
    const check = (v, k, msg = 'поле отсутствует или некорректно') => { if (!v) error(f + '.' + k, msg); };
    if (!record(p)) return error(f, 'ожидалась карта пациента');
    check(p.id === index + 1, 'id', 'ожидался id ' + (index + 1));
    for (const k of ['name','fullName','story','truth','wrong','professor','diagnosis','exam']) check(string(p[k]), k);
    check(natural(p.age) && p.age > 0, 'age');
    check(natural(p.difficulty) && p.difficulty > 0, 'difficulty');
    check(natural(p.vouchers), 'vouchers', 'нужно целое число ≥ 0');
    check(['arm','burn','stomach'].includes(p.body), 'body');
    check(['none','soft','hard'].includes(p.pressure), 'pressure');
    check(typeof p.object === 'string' && (!list(p.tools).includes('tweezers') ||
      Object.hasOwn(dialogue.objectNames ?? {}, p.object)), 'object');
    check(natural(p.drug) && string(dialogue.drugs?.[p.drug]), 'drug');
    for (const k of ['tools','questions','evidence','hypotheses','tests'])
      check(list(p[k]).length, k, 'пустой список или неверный тип');
    list(p.tools).forEach((id, i) => check(string(id) && Object.hasOwn(tools, id),
      'tools[' + i + ']', 'нет инструмента ' + id));
    list(p.questions).forEach((q, i) => check(list(q).length === 2 && q.every(string),
      'questions[' + i + ']', 'нужны вопрос и ответ'));
    list(p.evidence).forEach((e, i) => {
      for (const k of ['title','text']) check(string(e?.[k]), 'evidence[' + i + '].' + k);
      check(typeof e?.contradiction === 'boolean', 'evidence[' + i + '].contradiction');
    });
    check(list(p.evidence).some(e => e?.contradiction === true), 'evidence', 'нет верной улики');
    interview(p, f, error);
    check(list(p.hypotheses).every(string) && list(p.hypotheses).includes(p.diagnosis),
      'hypotheses', 'нет верного диагноза или есть пустой вариант');
    list(p.tests).forEach((t, i) => {
      const prefix = 'tests[' + i + '].';
      for (const k of ['name','result']) check(string(t?.[k]), prefix + k);
      check(natural(t?.cost), prefix + 'cost');
      check(typeof t?.useful === 'boolean', prefix + 'useful');
      check(t?.useful ? Object.hasOwn(dialogue.perks ?? {}, t.effect) : t?.effect === '', prefix + 'effect');
    });
    check(list(p.tests).some(t => t?.useful), 'tests', 'нет полезных исследований');
    for (const k of ['epilogues', ...(index === 7 || 'pretty' in p ? ['pretty'] : [])])
      check(list(p[k]).length === 4 && p[k].every(string), k, 'нужны четыре непустых эпилога');
    for (const k of ['keepsake', ...(index === 7 || 'alternate' in p ? ['alternate'] : [])])
      for (const part of ['art','title','note','line']) check(string(p[k]?.[part]), k + '.' + part);
    check(Array.isArray(p.complications), 'complications');
    list(p.complications).forEach((c, i) => {
      const prefix = 'complications[' + i + '].';
      check(natural(c?.after) && c.after > 0 && (c.after < list(p.tools).length || c.trigger === 'miss' && c.after === list(p.tools).length), prefix + 'after');
      check(c?.type !== 'heat' && Object.hasOwn(dialogue.events ?? {}, c?.type), prefix + 'type');
      check(Object.hasOwn(c ?? {}, 'probability'), prefix + 'probability');
    });
  });
}

function characters(value, data, error) {
  const people=list(value),ids=new Set(),assets=new Set(),contours=new Set();
  const required=[...list(data.patients).map(p=>p?.id),'tamara','boss','prof','intern'];
  const expressions=['neutral','talking','nervous','pain','relieved','personal'];
  const layers=['body','clothes','head','brows','eyes','mouth','hands','prop','overlay'];
  const palette=['paper','paper-shade','ink','ink-soft','accent-red','accent-green','ochre','stamp-blue','work','skin'];
  people.forEach((card,i)=>{
    const f='$['+i+']';
    if(!record(card))return error(f,'нет карточки персонажа');
    const {id,asset,expressions:faces,accent,silhouette,mood}=card;
    if(!required.includes(id)||ids.has(id))error(f+'.id','неизвестный или повторный персонаж');
    ids.add(id);
    for(const field of ['name','prop','feature','silhouette','clothing','posture','personal','idle','variation','clue','table','loop','rare']){
      if(!string(card[field]))error(f+'.'+field,'нет описания');
    }
    if(!palette.includes(accent))error(f+'.accent','нет такой краски');
    if(contours.has(accent+silhouette))error(f+'.silhouette','силуэт и краска повторяются');
    contours.add(accent+silhouette);
    if(!(Number.isFinite(card.seconds)&&card.seconds>=3&&card.seconds<=8))error(f+'.seconds','период вне диапазона');
    for(const name of expressions)if(!list(faces).includes(name))error(f+'.expressions','нет выражения '+name);
    if(mood!==undefined){
      if(!record(mood))error(f+'.mood','ожидалась карта настроений');
      else for(const face of Object.values(mood).flat())if(!expressions.includes(face))error(f+'.mood','неизвестное выражение '+face);
    }
    if(!string(asset)||!/^[a-zA-Z0-9_-]+$/.test(asset)||assets.has(asset))return error(f+'.asset','нет уникального идентификатора рисунка');
    assets.add(asset);
    const file=path.resolve(__dirname,'../assets',asset+'.svg');
    if(!fs.existsSync(file))return error(f+'.asset','нет рисунка '+asset);
    const src=fs.readFileSync(file,'utf8');
    for(const name of layers)if(src.split('id="'+name+'"').length!==2)error(f+'.asset','проверьте слой '+name);
    if(!src.includes('figure-'+id+'"'))error(f+'.asset','рисунок относится к другому персонажу');
  });
  for(const id of required)if(!ids.has(id))error('$','нет персонажа '+id);
}

function validate(dir, limit) {
  const issues = [], data = Object.create(null);
  const report = (level, file) => (field, problem) => issues.push({level, file: 'data/' + file, field, problem});
  const required = ['dialogue','balance','tools','patients','characters'];
  const names = new Set([...required, ...fs.readdirSync(dir).filter(v => /\.(json|js)$/.test(v))
    .map(v => path.parse(v).name)]);
  for (const name of names) {
    const json = name + '.json', js = name + '.js', error = report('ERROR', json);
    const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
    try { data[name] = JSON.parse(read(json)); } catch (e) { error('$', e.message); }
    try {
      const copy = twin(read(js), name);
      if (name in data) compare(data[name], copy, '$', report('ERROR', js));
    } catch (e) { report('ERROR', js)('$', e.message); }
    if (!(name in data)) continue;
    const value = data[name];
    inspect(value, '$', '', error, report('WARN', json), limit);
    if (name === 'patients') patients(data, error);
    if (name === 'characters') characters(value, data, error);
    if (name === 'balance') {
      const weights = list(value?.weights);
      if (weights.length !== 5 || !weights.every(n => Number.isFinite(n) && n > 0) ||
          weights.reduce((sum, n) => sum + n, 0) !== 100) error('$.weights', 'пять положительных весов должны давать 100');
    }
    if (name === 'tools') {
      if (!record(value) || !Object.keys(value).length) error('$', 'нет инструментов');
      for (const [id, tool] of Object.entries(value ?? {})) {
        if (tool?.id !== id) error('$.' + id + '.id', 'id не совпадает с ключом');
        if (!string(data.dialogue?.toolNames?.[id])) error('$.' + id, 'нет подписи в dialogue.toolNames');
      }
      for (const [event, spec] of Object.entries(data.dialogue?.events ?? {})) {
        const id = spec?.[2];
        if (id !== 'support' && !Object.hasOwn(value ?? {}, id))
          report('ERROR','dialogue.json')('$.events.' + event + '[2]', 'нет инструмента ' + id);
      }
    }
    if (name === 'dialogue') {
      if (list(value?.choices).length !== 2 || !value.choices.every(string))
        error('$.choices', 'нужны два варианта записи для инспектора');
      if (list(value?.scenes).length < 4) error('$.scenes', 'нужны четыре сцены');
      list(value?.scenes).forEach((scene, i) => {
        if (!['boss','tamara','inspector'].includes(scene?.[0]) || !string(value[scene[0]]) || !string(scene[1]))
          error('$.scenes[' + i + ']', 'неизвестный персонаж или пустая реплика');
      });
    }
    // Retain additional engine-specific constraints (tool limits, effects, etc.).
    if (required.includes(name)) {
      try { validateGame(name, value, value, data); }
      catch (e) {
        if (!issues.some(item => item.level === 'ERROR' && item.file === 'data/' + json))
          error(e instanceof TypeError ? '$' : e.message, 'нарушено правило игры: ' + e.message);
      }
    }
  }
  if(!issues.some(i=>i.level==='ERROR')){
    const error=report('ERROR','dialogue.json');
    const voices=require('./voices').repertoire(data);
    for(const [k,min] of Object.entries({tamara:40,boss:40,prof:30,inspector:25})){
      if(voices[k].length<min)error('$.scenes.'+k,'реплик '+voices[k].length+', требуется '+min);
    }
    const informal=/(?<![а-яё])(ты|тебе|тобой|твой|тебя|твоя|твою|твоё|твои|сам-то|давай|смотри|скажи|покажи|оставь|погоди|иди|держи|возьми|подай|пиши)(?![а-яё])/iu;
    for(const [k,lines] of Object.entries(voices)){
      for(const line of lines)if(informal.test(line))report('WARN','dialogue.json')('$.voices.'+k,'проверьте обращение «'+line+'»');
    }
    for(const p of data.patients.slice(8)){
      const lines=[p.story,p.truth,p.wrong,p.exam,p.follow.wrong,p.follow.line,...p.questions.flat()];
      for(const line of lines)if(informal.test(line))report('WARN','patients.json')('$['+(p.id-1)+']','проверьте обращение «'+line+'»');
    }
  }
  return issues;
}

if (require.main === module) {
  try {
    const {values} = parseArgs({options: {'max-line': {type: 'string'}, 'data-dir': {type: 'string'}}});
    const max = values['max-line'] === undefined ? undefined : Number(values['max-line']);
    if (max !== undefined && (!Number.isSafeInteger(max) || max <= 0)) throw Error('Нужен положительный --max-line');
    const issues = validate(values['data-dir'] ?? path.resolve(__dirname, '../data'), max);
    for (const i of issues) console.log(i.level, i.file, i.field, '—', i.problem);
    const errors = issues.filter(i => i.level === 'ERROR').length;
    console.log('Ошибок', errors, '· предупреждений', issues.length - errors);
    process.exitCode = errors ? 1 : 0;
  } catch (e) {
    console.error('ERROR', e.message);
    process.exitCode = 1;
  }
}
module.exports = {validate};
