'use strict';

const {parseArgs} = require('node:util');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {matrix} = require('./matrix');
const {smoke, tools, leaks} = require('./modes');
const {save} = require('./report');

async function main() {
  const {values, positionals} = parseArgs({allowPositionals:true, options:{
    seeds:{type:'string', default:'5'}, tremor:{type:'string', default:'2'},
    jobs:{type:'string', default:'2'}, baseline:{type:'boolean'}, before:{type:'string'}
  }});
  const modes = {smoke, matrix, tools, leaks};
  const [mode = 'all'] = positionals;
  if (positionals.length > 1 || mode !== 'all' && !Object.hasOwn(modes, mode))
    throw Error('Выберите smoke, matrix, tools, leaks или all');
  const options = {...values, seeds:Number(values.seeds), tremor:Number(values.tremor), jobs:Number(values.jobs)};
  for (const key of ['seeds','jobs']) if (!Number.isSafeInteger(options[key]) || options[key] < 1)
    throw Error('--' + key + ' должно быть положительным целым');
  if (!(Number.isFinite(options.tremor) && options.tremor >= 0)) throw Error('Некорректное --tremor');
  if (values.before) fs.accessSync(path.resolve(values.before, 'index.html'));
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    const runs = {};
    for (const key of mode === 'all' ? Object.keys(modes) : [mode]) {
      runs[key] = await modes[key](browser, options);
    }
    if (save(runs, options)) process.exitCode = 1;
  } finally { await browser.close(); }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
