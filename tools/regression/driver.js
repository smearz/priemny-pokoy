'use strict';

const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const clinicRng = require('../../rng.js');
const patients = require('../../data/patients.json');
const balance = require('../../data/balance.json');
const root = path.resolve(__dirname, '../..');
const file = dir => pathToFileURL(path.resolve(dir, 'index.html')).href;
const testUrl = file(root) + '?test=1';
const viewport = {width: 1440, height: 960};

async function load(browser, url, {seed, reference, leaks} = {}) {
  const page = await browser.newPage({viewport});
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('crash', () => page.errors.push('Chromium crash'));
  const epoch = new Date('2026-01-01T12:00:00Z');
  await page.clock.install({time: epoch});
  await page.clock.pauseAt(new Date(epoch.getTime() + 1000));
  if (leaks) await page.addInitScript(require('./counters.js'));
  try {
    await page.goto(url);
    await page.waitForFunction(test => document.querySelector('main.menu') && (!test || window.PP_TEST), !reference);
    assert.equal(await page.locator('#errors').textContent(), '');
    if (reference) {
      assert.equal(await page.evaluate(() => 'PP_TEST' in window), false);
    }
    // UI-only smoke and the old build start via menu buttons, without startPatient.
    if (seed !== undefined) {
      if (!Number.isSafeInteger(seed)) throw Error('Expected an integer seed');
      await page.evaluate('Math.random = (' + clinicRng.toString() + ')(' + seed + '); void 0');
    }
    return page;
  } catch (e) {
    await page.close();
    throw e;
  }
}

// Send identical coordinates and clock increments to the unmodified copy, when requested.
class Driver {
  constructor(page, before) {
    this.page = page;
    this.pages = before ? [page, before] : [page];
    this.before = before;
  }
  async each(fn) {
    await Promise.all(this.pages.map(fn));
    for (const p of this.pages) if (p.errors.length) throw Error(p.errors.join(', '));
  }
  async wait(ms) {
    // One animation frame per slice. Stay below the game's 200 ms dt clamp.
    for (let left = Math.round(ms); left > 0; left -= 160) {
      await this.each(p => p.clock.fastForward(Math.min(160, left)));
    }
  }
  move([x, y]) { return this.each(p => p.mouse.move(x, y)); }
  down() { return this.each(p => p.mouse.down()); }
  up() { return this.each(p => p.mouse.up()); }
  state() { return this.page.evaluate(() => PP_TEST.getState()); }
  step() { return this.page.evaluate(() => PP_TEST.getStep()); }
  async click(action) {
    const [x, y] = await this.page.evaluate(action => {
      const button = document.querySelector('[data-act="' + action + '"]');
      if (!button || button.disabled) throw Error('Unavailable button ' + action);
      const b = button.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      if (!button.contains(document.elementFromPoint(x, y))) throw Error('Covered button ' + action);
      return [x, y];
    }, action);
    await this.each(p => p.mouse.click(x, y));
  }
  async start(id, seed, pressure) {
    await this.page.evaluate(options => PP_TEST.startPatient(options.id, options), {id, seed, pressure});
    if (this.before) {
      const original = new Driver(this.before);
      if (id === 1) {
        const b = await this.before.locator('#guide').boundingBox();
        await this.before.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      }
      await original.click('list');
      await original.click('patient:' + id);
    }
  }
  async admit(id, profile) {
    const p = patients[id - 1];
    if (profile !== 'P1' || id === 1) {
      if (!['P1', 'P2'].includes(profile)) await this.click('question:'+(p.follow?.question===0?1:0));
      await this.click('evidence');
      await this.click('present:' + p.evidence.findIndex(e => e.contradiction));
      if (p.follow && profile !== 'P2') {
        await this.click('question:' + p.follow.question);
        await this.click('evidence');
        await this.click('present:' + p.follow.evidence.findIndex(e => e.contradiction));
      }
    }
    await this.click('card');
    if (profile === 'P2') await this.click('test:0');
    else if (profile !== 'P1') {
      const useful = p.tests.map((t, i) => ({...t, i})).filter(t => t.useful && t.cost <= p.vouchers)
        .sort((a, b) => a.cost - b.cost);
      const chosen = profile === 'P5' && useful[0]?.cost === 0 ?
        useful.filter(t => t.cost === 0) : useful.slice(0, 1);
      for (const t of chosen) await this.click('test:' + t.i);
    }
    await this.click('dx:' + (['P1', 'P2'].includes(profile) ? 0 : p.hypotheses.indexOf(p.diagnosis)));
    if (await this.page.locator('[data-act="sheet:0"]').count())await this.click('sheet:0');
    await this.click('operate');
    if (await this.page.locator('[data-act=verifySheet]').count())await this.click('verifySheet');
    if (await this.page.locator('[data-act=examine]').count()) await this.click('examine');
    assert.equal((await this.state()).screen, 'operation');
  }
  async finish() {
    if(await this.page.locator('[data-act="paper:2"]').count()&&!await this.page.locator('[data-act="branch:0"]').count())await this.click('paper:2');
    if (await this.page.locator('[data-act="branch:0"]').count()) await this.click('branch:0');
    const s = await this.state();
    assert.ok(s.completed && s.screen === 'epilogue', 'No epilogue');
    assert.equal(await this.page.locator('.report h2').textContent(), s.score.total + ' / 100');
    assert.equal(await this.page.locator('.report .stamp').textContent(), s.score.grade);
    return s;
  }
  async compare(s) {
    const p = this.before;
    if (!s.completed) await p.keyboard.press('F2');
    const result = await p.evaluate(() => {
      const complete = !!document.querySelector('.wrapup .report');
      const el = document.querySelector(complete ? '.report' : '#stats');
      const parts = [...el.querySelectorAll('.row b')].map(b => parseInt(b.textContent, 10));
      return {complete, parts, total: complete ? parseInt(el.querySelector('h2').textContent, 10)
        : Number(el.querySelector('p').textContent.match(/\d+/)[0])};
    });
    return {...result, equal: result.complete === s.completed && result.total === s.score.total &&
      JSON.stringify(result.parts) === JSON.stringify(s.score.parts)};
  }
}

module.exports = {Driver, load, file, testUrl, root, patients, balance};
