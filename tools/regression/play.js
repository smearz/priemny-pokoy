'use strict';
const {balance} = require('./driver');
const clinicRng = require('../../rng.js');

const profiles = {
  P1: {sigma: 0, reaction: null, pace: 1},
  P2: {sigma: 3, reaction: 180, pace: 0.32},
  P3: {sigma: 1.5, reaction: balance.lateSeconds * 1000 + 500, pace: 1.1},
  P4: {sigma: 0.7, reaction: 0, pace: 1},
  P5: {sigma: 0, reaction: 0, pace: 1}
};

function noise(seed, sigma) {
  const random = clinicRng(seed ^ 0x517cc1b7);
  return ([x, y]) => {
    const radius = sigma * Math.sqrt(-2 * Math.log(1 - random()));
    const theta = 2 * Math.PI * random();
    return [x + radius * Math.cos(theta), y + radius * Math.sin(theta)];
  };
}

async function prepare(d, s) {
  if (!s.active) await d.click('tool:' + s.tool);
  if (s.tool === 'syringe' && !s.prepared) await d.click('vial:' + s.drug);
  if (s.tool === 'applicator' && s.dose <= 0) await d.click('refill');
  if (s.sizeStep || s.angleStep) {
    for (const [mode, delta, step] of [['size', 1 - s.size, s.sizeStep], ['angle', -s.angle, s.angleStep]]) {
      if (!delta || !step) continue;
      await d.click('adjust:' + mode);
      for (let i = 0; i < Math.round(Math.abs(delta) / step); i++) await d.click('tune:' + Math.sign(delta));
    }
  }
}

function serpentine(points) {
  const rows = new Map();
  for (const pt of points) {
    if (!rows.has(pt[1])) rows.set(pt[1], []);
    rows.get(pt[1]).push(pt);
  }
  return [...rows.values()].flatMap((row, i) => i % 2 ? row.reverse() : row);
}

async function gesture(d, s, jitter, pace) {
  const first = s.points[0];
  const move = pt => d.move(jitter(pt));
  const hold = () => d.wait(s.seconds ? s.seconds * 1000 + 80 : (s.min * 0.8 + s.max * 0.2) * 1000);
  await move(first);
  await d.down();
  try {
    if (s.polyline.length) {
      const cut = s.tool === 'scalpel';
      const stride = cut ? 3 : 6;
      for (let i = 1; i < s.polyline.length; i++) {
        if (i % stride && i !== s.polyline.length - 1) continue;
        await d.wait((cut ? 48 : 24) * pace);
        await move(s.polyline[i]);
      }
    } else if (s.tool === 'gauze_wipe') {
      const r = s.tolerance * 0.65;
      for (const [x, y] of s.points) {
        for (let i = 0; i <= Math.ceil(s.rub / (r * 2)); i++) {
          await d.wait(55 * pace);
          await move([x + (i % 2 ? r : -r), y]);
        }
      }
    } else if (s.tool === 'applicator') {
      // Also move inside the first spot when only one remains after a refill.
      await move([first[0] + 3, first[1]]);
      for (const pt of serpentine(s.points)) {
        await d.wait(65 * pace);
        await move(pt);
      }
    } else if (s.tool === 'tweezers') {
      const [x, y] = first;
      for (let i = 1; i <= 8; i++) {
        await d.wait(46 * pace);
        await move([x + s.extract * 1.25 * i / 8, y]);
      }
      await d.wait(100 * pace);
      await move(s.tray);
    } else if (s.strips.length) {
      await d.wait(150 * pace);
      await move(s.strips[0][1]);
    } else if (s.zones.some(z => z.kind === 'pickup')) {
      await d.wait(230 * pace);
      await move(s.points[1]);
      if (s.min) await hold();
    } else if (s.min || s.seconds) {
      await hold();
    } else throw Error('Unknown gesture ' + s.tool);
  } finally {
    await d.up();
  }
}

async function operate(d, {profile = 'P5', seed = 0, tremor = 2, probe, onSuccess, onInterview, cool=false} = {}) {
  const cfg = profiles[profile], jitter = noise(seed, cfg.sigma * tremor);
  const seen = new Set();
  let previous, attempts = 0;
  for (let i = 0; i < 250; i++) {
    const s = await d.step();
    if (!s && onInterview && (await d.state()).screen==='interview') { await onInterview(); continue; }
    if (!s) return {state: await d.finish()};
    if (s.interlude) { await d.click('close'); continue; }
    if (s.advancing) {
      onSuccess?.(s.tool);
      await d.wait(balance.delay + 50);
      if ((await d.step())?.advancing) throw Error('freeze: ' + s.tool);
      continue;
    }
    if (s.event && !seen.has(s.incident)) {
      seen.add(s.incident);
      if (cfg.reaction === null) {
        await d.wait(30000);
        const state = await d.state();
        if (state.screen === 'epilogue') return {state: await d.finish()};
        if (state.complications.active) return {state, issue: 'no epilogue: P1 / ' + s.event};
        continue;
      }
      if (cfg.reaction) await d.wait(cfg.reaction);
    }
    if (s.site && !s.site.held && !['P1','P2'].includes(profile) && s.tool !== s.site.priority) {
      await d.click('tool:' + s.site.priority);
      continue;
    }
    if (s.locked) {
      await d.wait(2000);
      if ((await d.step())?.locked) throw Error('stuck tool: ' + s.tool);
      continue;
    }
    const key = [s.step, s.event, s.tool, s.index, s.returning].join('/');
    if (key !== previous) attempts = 0;
    previous = key;
    if (++attempts > 12) return {state: await d.state(), issue: 'stuck tool: ' + key};
    if (probe && await probe(d, s)==='delegated')continue;
    if(cool && s.tool==='electrocautery' && s.polyline.length>66){
      if(s.heat>15)await d.wait(1500);
      s.polyline=s.polyline.slice(0,61);
    }else if(cool&&s.tool==='electrocautery'&&s.heat>15)await d.wait(1500);
    await d.wait(220 * cfg.pace);
    await prepare(d, await d.step());
    await gesture(d, s, jitter, cfg.pace);
    if ((await d.step())?.down) throw Error('stuck tool after mouseup: ' + key);
  }
  throw Error('freeze: step budget');
}
module.exports = {operate, profiles, prepare, noise};
