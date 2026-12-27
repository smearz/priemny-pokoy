'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {validate} = require('../validate-data');
const source = path.resolve(__dirname, '../../data');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-data-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  fs.cpSync(source, dir, {recursive:true});
  const read = key => JSON.parse(fs.readFileSync(path.join(dir, key + '.json')));
  function write(key, data) {
    const body = JSON.stringify(data);
    fs.writeFileSync(path.join(dir, key + '.json'), body);
    fs.writeFileSync(path.join(dir, key + '.js'),
      'window.GAME_DATA = window.GAME_DATA || {};\nwindow.GAME_DATA.' + key + ' = ' + body + ';\n');
  }
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../validate-data.js'),
    '--data-dir', dir, ...args], {encoding:'utf8'});
  return {dir, read, write, run};
}

test('repository twins and implicit interview graphs', () => {
  assert.deepEqual(validate(source).filter(i => i.level === 'ERROR'), []);
});

test('bad fields are reported together even when twins match', t => {
  const {read, write, run} = fixture(t);
  const p = read('patients');
  delete p[0].name;
  p[0].vouchers = -1;
  p[1].complications[0].probability = 1.1;
  p[2].tools[0] = 'missing';
  p[3].epilogues.pop();
  p[4].evidence[0].statementId = 'ghost';
  p[5].questions = [];
  p[6].evidence.forEach(e => e.contradiction = false);
  write('patients', p);
  const b = read('balance');
  b.weights[0]++;
  b.bleedChance = -1;
  write('balance', b);
  const {status, stdout} = run();
  assert.equal(status, 1);
  for (const field of ['[0].name','[0].vouchers','[1].complications[0].probability','[2].tools[0]',
    '[3].epilogues','[4].evidence[0].statementId','[5].questions','[6].truth','weights','bleedChance'])
    assert.ok(stdout.includes(field), stdout);
});

test('unpaired and divergent files, malformed JS never runs', t => {
  const {dir, read, run} = fixture(t);
  const p = read('patients');
  p[0].vouchers++;
  fs.writeFileSync(path.join(dir,'patients.json'), JSON.stringify(p));
  fs.appendFileSync(path.join(dir,'tools.js'), 'process.exit(42)');
  fs.writeFileSync(path.join(dir,'extra.js'), 'window.GAME_DATA = window.GAME_DATA || {}; window.GAME_DATA.extra = {};');
  fs.writeFileSync(path.join(dir,'missing.json'), '{}');
  const {status, stdout} = run();
  assert.equal(status, 1);
  for (const text of ['patients.js $[0].vouchers','tools.js','extra.json','missing.js']) assert.ok(stdout.includes(text));
});

test('text lint warns, keeps Russian word boundaries, respects the line override', t => {
  const {read, write, run} = fixture(t);
  const d = read('dialogue');
  d.intro = '- ОК, "тихий шепот" и контент. Окно, сок и бок-о-бок.';
  write('dialogue', d);
  const {status, stdout} = run('--max-line', '40');
  assert.equal(status, 0);
  for (const phrase of ['анахронизм «ок»','тихий шёпот','контент','дефис','кавычки','лимита'])
    assert.ok(stdout.includes(phrase));
  assert.equal(stdout.match(/анахронизм «ок»/g).length, 1);
});

test('explicit graph reports closed cycles, empty choices, dangling edges and unreachable exits', t => {
  const {write, run} = fixture(t);
  write('branch', {start:'a', nodes:{
    a:{choices:[{next:'b'},{to:'ghost'}]}, b:{next:'a'}, c:{choices:[]}, end:{exit:true}
  }});
  const {status, stdout} = run();
  assert.equal(status, 1);
  for (const text of ['нет узла ghost','пустой список','недостижимый узел end','из узла a нет пути'])
    assert.ok(stdout.includes(text), stdout);
  write('branch', {entry:'a', nodes:[
    {id:'a', choices:[{next:'b'}]}, {id:'b', choices:[{to:'a'},{exit:true}]}
  ]});
  assert.equal(run().status, 0);
});

test('character cards reject missing expressions, layers, invalid moods and absent images', t => {
  const {read,write,run}=fixture(t),all=read('characters');
  all[0].expressions.splice(3,1);
  all[1].asset='not-in-the-atlas';
  all[2].mood.truth='invalid';
  all[3].asset='clinic';
  delete all[4].asset;
  all.pop();
  write('characters',all);
  const {status,stdout}=run();
  assert.equal(status,1);
  for(const expected of ['[0].expressions','[1].asset','[2].mood','[3].asset','[4].asset','нет персонажа intern'])
    assert(stdout.includes(expected),stdout);
});
