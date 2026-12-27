'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {root, balance} = require('./driver');
const thresholds = require('./thresholds.json');
const profiles = ['P1', 'P2', 'P3', 'P4', 'P5'];
const resources = ['dom', 'timeouts', 'intervals', 'listeners', 'audioNodes'];
const round = n => Number(n.toFixed(3));
const mean = a => a.length ? round(a.reduce((sum, n) => sum + n, 0) / a.length) : null;
const sign = n => (n > 0 ? '+' : '') + n;
const good = balance.grades[1];
const operationMax = balance.weights[0] + balance.weights[1] + balance.weights[4];
const eventCount = rows => rows.reduce((sum, r) =>
  sum + Number(!!r.firstAttempt?.issue) + Number(!!r.issue || r.completed === false), 0);

function averages(rows) {
  const values = {};
  for (const profile of profiles) {
    values[profile] = mean(rows.filter(r => r.profile === profile && r.completed).map(r => r.total));
  }
  const p2 = rows.filter(r => r.profile === 'P2' && r.completed);
  const spread = [];
  for (const a of p2) {
    const b = rows.find(r => r.profile === 'P5' && r.patient === a.patient && r.seed === a.seed && r.completed);
    if (b) spread.push(b.total - a.total);
  }
  return {...values, spread:mean(spread), pairs:spread.length};
}

function analyze(mode, rows, limits = thresholds) {
  const warnings = [], failures = [];
  const s0 = eventCount(rows);
  if (s0 > limits.maxS0) warnings.push('S0 — ' + s0 + ' при допустимых ' + limits.maxS0);
  const stats = {s0, warnings, failures};
  if (mode === 'matrix') {
    stats.averages = averages(rows);
    stats.profiles = profiles.map(profile => {
      const runs = rows.filter(r => r.profile === profile);
      const completed = runs.filter(r => r.completed);
      return {profile, runs:runs.length, completed:completed.length, s0:eventCount(runs),
        operation:mean(completed.map(r => r.operation)), total:stats.averages[profile]};
    });
    stats.byPatient = [...new Set(rows.map(r => r.patient))].map(patient =>
      ({patient, ...averages(rows.filter(r => r.patient === patient))}));
    const {spread} = stats.averages;
    if (spread === null || spread < limits.minSpread)
      warnings.push('P5 − P2 — ' + (spread ?? 'нет пар') + ', нужно ≥ ' + limits.minSpread);
    for (const p of limits.belowGood) {
      const score = stats.averages[p];
      if (score === null || score >= good)
        warnings.push(p + ' — ' + (score ?? 'нет завершений') + ', нужно < ' + good + ' («Хорошо»)');
    }
    const compared = rows.filter(r => r.before);
    if (compared.length) {
      stats.matched = compared.filter(r => r.before.equal).length;
      if (stats.matched !== rows.length) failures.push('С исходной версией совпало ' + stats.matched + ' из ' + rows.length);
    }
  }
  if (mode === 'leaks' && rows.length === 10 && !s0) {
    stats.growth = Object.fromEntries(resources.map(k => [k, rows.at(-1)[k] - rows[0][k]]));
    if (stats.growth.dom >= limits.domGrowthUnder)
      warnings.push('Рост DOM — ' + stats.growth.dom + ', нужно < ' + limits.domGrowthUnder);
  }
  return stats;
}

function identity(mode, r) {
  if (mode === 'matrix') return [r.patient, r.profile, r.seed].join('/');
  if (mode === 'smoke') return [r.protocol, r.patient].join('/');
  if (mode === 'tools') return r.tool;
  return String(r.replay);
}

function diff(mode, rows, baseline) {
  if (!baseline) return null;
  const previous = new Map(baseline.rows.map(r => [identity(mode, r), r]));
  const changes = [];
  for (const row of rows) {
    const key = identity(mode, row), old = previous.get(key);
    if (!old) { changes.push([key, 'новая строка']); continue; }
    previous.delete(key);
    const changed = [];
    function compare(k, a, b) {
      if (a === b) return;
      const delta = Number.isFinite(a) && Number.isFinite(b) ? ' (' + sign(round(b - a)) + ')' : '';
      changed.push(k + ' ' + (a ?? '—') + ' → ' + (b ?? '—') + delta);
    }
    for (const k of [...resources, 'complete','Esc','right','outside','switch','blur',
      'operation','total','grade','completed','duration','errors','issue']) compare(k, old[k], row[k]);
    for (const k of ['count','handled','loss','active']) compare(k, old.complications?.[k], row.complications?.[k]);
    compare('первый запуск', old.firstAttempt?.issue, row.firstAttempt?.issue);
    row.parts?.forEach((value, i) => compare('parts[' + i + ']', old.parts?.[i], value));
    if (changed.length) changes.push([key, changed.join(', ')]);
  }
  for (const key of previous.keys()) changes.push([key, 'строка отсутствует']);
  return changes;
}

function table(headers, rows) {
  const format = v => typeof v === 'boolean' ? v ? 'да' : 'нет' :
    String(v ?? '—').replaceAll('|', '\\|').replaceAll('\n', ' ');
  const line = fields => '| ' + fields.map(format).join(' | ') + ' |';
  return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n');
}

function markdown(report) {
  const lines = ['# Приёмный покой · ' + report.date,
    'Операция даёт до ' + operationMax + ' баллов за точность, помощь и темп. Итог учитывает диагностику и доверие. Время дано в игровых секундах. Осложнения показаны как число обработанных из возникших.',
    'При остановке указаны текущие баллы и расчётная оценка. В средние входят только выписанные пациенты. Для разницы P5 − P2 берутся завершённые пары с одинаковыми пациентом и сидом.'];
  for (const [mode, run] of Object.entries(report.modes)) {
    const {stats, rows, limits} = run;
    lines.push('## ' + mode, run.at + ' · S0 — ' + stats.s0);
    for (const item of stats.warnings) lines.push((limits.enforce ? '**FAIL** ' : '**WARN** ') + item);
    for (const item of stats.failures) lines.push('**FAIL** ' + item);
    if (mode === 'matrix') {
      lines.push('Сидов на профиль — ' + run.seeds + '. Базовое дрожание — ' + run.tremor + ' px.');
      if (stats.matched !== undefined) lines.push('С исходной игрой совпало ' + stats.matched + ' из ' + rows.length + ' строк.');
      for (const r of rows.filter(r => r.firstAttempt)) {
        lines.push('Пациент ' + r.patient + ', ' + r.profile + ', сид ' + r.seed +
          '. Первая попытка превысила лимит 90 с и учтена в S0. В таблице приведён результат отдельного повтора.');
      }
      lines.push(table(['Профиль','Сценарии','Выписки','S0','Средняя операция','Средний итог'],
        stats.profiles.map(p => [p.profile, p.runs, p.completed, p.s0, p.operation, p.total])));
      lines.push(table(['Пациент', ...profiles, 'P5 − P2','Пар'],
        [...stats.byPatient, stats.averages].map(a => [a.patient ?? 'Все', ...profiles.map(p => a[p]), a.spread, a.pairs])));
    }
    if (mode === 'leaks') {
      const fields = ['Повтор','DOM','Таймеры','Интервалы','Слушатели','Аудиоузлы','S0'];
      const data = rows.map(r => [r.replay, ...resources.map(k => r[k]), r.issue]);
      if (stats.growth) data.push(['Прирост', ...resources.map(k => sign(stats.growth[k])), '']);
      lines.push(table(fields, data));
    } else if (mode === 'tools') {
      lines.push(table(['Инструмент','Завершён','Esc','ПКМ','Смена','Вне окна','Потеря фокуса','S0'],
        rows.map(r => [r.tool, r.complete, r.Esc, r.right, r.switch, r.outside, r.blur, r.issue])));
    } else {
      const compared = stats.matched !== undefined;
      const columns = mode === 'smoke' ? ['Протокол','Пациент'] : ['Пациент','Профиль','Сид'];
      lines.push(table([...columns,'Операция','Итог','Оценка','Осложнения','Выписка','Секунды', ...(compared ? ['До изменений'] : []),'S0'],
        rows.map(r => [...(r.protocol ? [r.protocol, r.patient] : [r.patient, r.profile, r.seed]),
          r.operation, r.total, r.grade, r.complications && r.complications.handled + '/' + r.complications.count,
          r.completed, r.duration, ...(compared ? [r.before && r.before.total + (r.before.equal ? ' ✓' : ' ≠')] : []), [r.firstAttempt?.issue && 'таймаут первой попытки', r.issue].filter(Boolean).join(', ') || null])));
    }
    if (run.diff) lines.push('### Изменения относительно baseline.json',
      run.diff.length ? table(['Строка','Разница'], run.diff) : 'Изменений нет.');
  }
  return lines.join('\n\n') + '\n';
}

function save(runs, options, dir = path.join(root, 'reports')) {
  fs.mkdirSync(dir, {recursive:true});
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth()+1, now.getDate()].map(n => String(n).padStart(2,'0')).join('');
  const base = path.join(dir, 'baseline.json'), prefix = path.join(dir, 'regression-' + date);
  const read = file => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {date, modes:{}};
  const baseline = read(base), report = read(prefix + '.json');
  const write = (file, obj) => fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
  let failed = false;
  for (const [mode, rows] of Object.entries(runs)) {
    const stats = analyze(mode, rows);
    if (mode === 'matrix' && options.before && stats.matched === undefined)
      stats.failures.push('Нет результатов сравнения с исходной версией');
    const config = mode === 'matrix' ? {seeds:options.seeds, tremor:options.tremor} : {};
    const run = {at:now.toISOString(), ...config, limits:{...thresholds, good}, stats, rows};
    const changes = diff(mode, rows, baseline.modes[mode]);
    report.modes[mode] = {...run, diff:changes};
    if (options.baseline) baseline.modes[mode] = run;
    console.log(mode, rows.length, '· S0', stats.s0);
    if (stats.averages) console.log(stats.averages);
    if (stats.growth) console.log(stats.growth);
    if (stats.matched !== undefined) console.log('Совпало', stats.matched, '/', rows.length);
    for (const msg of stats.warnings) console.log(thresholds.enforce ? 'FAIL' : 'WARN', msg);
    for (const msg of stats.failures) console.log('FAIL', msg);
    if (changes) {
      console.log('Изменений относительно baseline.json', changes.length);
      for (const [key, detail] of changes) console.log(key, detail);
    }
    failed ||= stats.failures.length > 0 || (thresholds.enforce && stats.warnings.length > 0);
  }
  write(prefix + '.json', report);
  fs.writeFileSync(prefix + '.md', markdown(report));
  if (options.baseline) write(base, {...baseline, date});
  console.log(prefix + '.{md,json}');
  return failed;
}

module.exports = {analyze, diff, save};
