'use strict';

const {load, Driver, patients, testUrl, file} = require('./driver');
const {operate, profiles} = require('./play');

function result(s, issue) {
  return {
    operation: s?.score?.operation ?? null, total: s?.score?.total ?? null,
    parts: s?.score?.parts ?? null, grade: s?.score?.grade ?? null,
    complications: s?.complications ?? null, completed: s?.completed ?? false,
    duration: s ? Number(s.time.toFixed(3)) : null, errors: s?.errors ?? null,
    issue: issue || (s?.completed ? null : 'no epilogue')
  };
}

async function timed(work, ms = 90000) {
  let timer;
  try {
    return await Promise.race([work(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('freeze: timeout')), ms);
    })]);
  } finally { clearTimeout(timer); }
}

async function cell(browser, options, {patient, profile, seed}) {
  let page, before, d;
  try {
    return await timed(async () => {
      page = await load(browser, testUrl);
      if (options.before) before = await load(browser, file(options.before), {reference: true, seed});
      d = new Driver(page, before);
      await d.start(patient, seed);
      await d.admit(patient, profile);
      const {state, issue} = await operate(d, {profile, seed, tremor: options.tremor});
      const row = result(state, issue);
      if (before) row.before = await d.compare(state);
      return row;
    });
  } catch (e) {
    const state = d && await timed(() => d.state(), 1500).catch(() => null);
    return result(state, e.message.split('\n')[0]);
  } finally {
    await Promise.all([page?.close(), before?.close()]);
  }
}

// Separate a slow parallel run from a reproducible stall. Keep both attempts
// in the report, including the original S0, even when the replay succeeds.
async function retryTimeouts(browser, options, rows) {
  if (options.jobs <= 1) return;
  for (const row of rows) {
    if (row.issue !== 'freeze: timeout') continue;
    const {patient, profile, seed, ...firstAttempt} = row;
    console.log('Повтор без параллельных запусков', patient, profile, seed);
    const replay = await cell(browser, options, {patient, profile, seed});
    Object.assign(row, replay, {firstAttempt});
  }
}

async function matrix(browser, options) {
  const rows = [];
  for (const {id} of patients) for (const profile of Object.keys(profiles)) {
    for (let seed = 0; seed < options.seeds; seed++) rows.push({patient: id, profile, seed});
  }
  let index = 0, count = 0;
  async function worker() {
    while (index < rows.length) {
      const row = rows[index++];
      Object.assign(row, await cell(browser, options, row));
      console.log(++count + '/' + rows.length, row.patient, row.profile, row.seed, row.total,
        row.issue || '', options.before && !row.before?.equal ? 'DIFF' : '');
    }
  }
  await Promise.all(Array.from({length: Math.min(options.jobs, rows.length)}, worker));
  await retryTimeouts(browser, options, rows);
  return rows;
}

module.exports = {matrix, timed, result, retryTimeouts};
