'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {analyze, diff, save} = require('../regression/report');
const {noise} = require('../regression/play');
const thresholds = require('../regression/thresholds.json');
const rng = require('../../rng');

test('seed zero is repeatable and input jitter uses an independent stream', () => {
  const a = rng(0), b = rng(0), j = noise(0, 6), k = noise(0, 6);
  for (let i = 0; i < 50; i++) {
    assert.equal(a(), b());
    assert.deepEqual(j([2,4]), k([2,4]));
  }
  assert.notEqual(rng(1)(), rng(0)());
  assert.deepEqual(noise(3, 0)([4,5]), [4,5]);
});

const cell = (profile, total, seed = 0) => ({profile, total, seed, patient:1, completed:true});
const rows = [cell('P1',71), cell('P2',60), cell('P5',100)];
test('strict boundary, paired spread and S0 use only real completions for averages', () => {
  const stats = analyze('matrix', rows);
  assert.equal(stats.averages.spread, 40);
  assert.equal(stats.warnings.length, 0);
  const bad = analyze('matrix', [cell('P1',72), cell('P2',72), cell('P5',100),
    {...cell('P2',0,1), completed:false, issue:'no epilogue'}, cell('P5',97,1)]);
  assert.equal(bad.s0, 1);
  assert.equal(bad.averages.spread, 28);
  assert.equal(bad.averages.P2, 72);
  assert.equal(bad.warnings.length, 4);
  const measurements = Array.from({length:10}, (_, i) => ({dom:i, timeouts:1, intervals:1, listeners:4, audioNodes:5}));
  assert.equal(analyze('leaks', measurements, {...thresholds, domGrowthUnder:9}).warnings.length, 1);
});

test('baseline is stable across mode runs and includes numeric differences', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-reports-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  assert.deepEqual(diff('matrix', [...rows].reverse(), {rows}), []);
  assert.equal(save({matrix:rows}, {baseline:true, seeds:1, tremor:2}, dir), false);
  const baseline = fs.readFileSync(path.join(dir,'baseline.json'),'utf8');
  const updates = [cell('P1',81), ...rows.slice(1)];
  assert.equal(save({matrix:updates}, {seeds:1, tremor:2}, dir), thresholds.enforce);
  assert.equal(fs.readFileSync(path.join(dir,'baseline.json'),'utf8'), baseline);
  const md = fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f => f.endsWith('.md'))),'utf8');
  assert.ok(md.includes('71 → 81 (+10)'));
});

test('leak counters handle listener identity, automatic removal and cancelled timers', async () => {
  const vm = require('node:vm');
  const window = {setTimeout, setInterval, clearTimeout, clearInterval};
  // Isolate patched prototypes from the Node test runner.
  class Target extends EventTarget {}
  const document = {createTreeWalker:() => ({nextNode:() => null})};
  const source = require('../regression/counters').toString();
  vm.runInNewContext('(' + source + ')()', {window, EventTarget:Target, location:{search:'?test=1'},
    URLSearchParams, document, NodeFilter:{SHOW_ALL:0}});
  const target = new Target(), fn = () => {}, ctl = new AbortController();
  target.addEventListener('a', fn);
  target.addEventListener('a', fn);
  target.addEventListener('b', fn, {once:true});
  target.addEventListener('c', fn, {signal:ctl.signal});
  assert.equal(window.ppCounters().listeners, 3);
  target.dispatchEvent(new Event('b'));
  target.removeEventListener('a', fn);
  ctl.abort();
  assert.equal(window.ppCounters().listeners, 0);
  const interval = window.setInterval(fn, 200);
  const timer = window.setTimeout(fn, 200);
  assert.equal(window.ppCounters().intervals, 1);
  assert.equal(window.ppCounters().timeouts, 1);
  window.clearInterval(interval);
  window.clearTimeout(timer);
  await new Promise(resolve => window.setTimeout(resolve, 1));
  assert.equal(window.ppCounters().intervals, 0);
  assert.equal(window.ppCounters().timeouts, 0);
});

test('a successful serial retry retains the initial S0 without duplicating the score', () => {
  const withRetry = rows.map(r => r.profile !== 'P2' ? r : {...r, firstAttempt:{issue:'freeze: timeout'}});
  const stats = analyze('matrix', withRetry);
  assert.equal(stats.s0, 1);
  assert.equal(stats.averages.pairs, 1);
  assert.equal(stats.averages.P2, 60);
  assert.ok(diff('matrix', withRetry, {rows})[0][1].includes('timeout'));
});
