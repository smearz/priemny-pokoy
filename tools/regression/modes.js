'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {root, testUrl, Driver, load} = require('./driver');
const {prepare, operate} = require('./play');
const {result, timed} = require('./matrix');

async function serve() {
  const mime = {html:'text/html', js:'text/javascript', css:'text/css', svg:'image/svg+xml', json:'application/json'};
  const server = http.createServer(async (req, res) => {
    try {
      const name = new URL(req.url, 'http://localhost').pathname.slice(1);
      const ext = path.extname(name).slice(1);
      if (!/^(?:[\w-]+\.(?:html|css|js)|tools\/test-hooks\.js|(?:data|assets)\/[\w/-]+\.\w+)$/.test(name) ||
          !Object.hasOwn(mime, ext)) throw Error('Unknown resource');
      const body = await fs.readFile(path.join(root, name));
      res.writeHead(200, {'Content-Type': mime[ext] + '; charset=utf-8'});
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  return server;
}

async function smoke(browser) {
  const server = await serve(), rows = [];
  try {
    for (const url of [testUrl, 'http://127.0.0.1:' + server.address().port + '/index.html?test=1']) {
      const protocol = new URL(url).protocol;
      let page;
      try {
        for (const suffix of ['', '?test=0']) {
          const plain = await load(browser, url.split('?')[0] + suffix, {reference:true});
          await plain.close();
        }
        page = await load(browser, url, {seed:0});
        const d = new Driver(page);
        for (const patient of [1, 2]) {
          await timed(async () => {
            if (patient === 1) await d.click('lesson');
            else {
              await d.click('list');
              assert.ok(await page.locator('[data-act="patient:2"]').isDisabled());
              await d.click('author'); // Explicit author preview of a locked chart.
              await d.click('patient:' + patient);
              await d.click('author');
            }
            assert.equal((await d.state()).lesson, patient === 1);
            await d.admit(patient, 'P5');
            const {state, issue} = await operate(d);
            rows.push({protocol, patient, ...result(state, issue)});
            if (state.completed) await d.click('next');
          });
        }
      } catch (e) {
        rows.push({protocol, ...result(null, e.message.split('\n')[0])});
      } finally { await page?.close(); }
    }
  } finally { server.close(); }
  return rows;
}

async function cancel(d, s, method) {
  await prepare(d, await d.step());
  await d.move(s.points[0]);
  await d.down();
  const page = d.page;
  try {
    assert.equal((await d.step()).down, true, 'gesture did not start');
    if (method === 'Esc') await page.keyboard.press('Escape');
    if (method === 'right') {
      await page.mouse.down({button:'right'});
      await page.mouse.up({button:'right'});
    }
    if (method === 'outside') await d.move([-30, -30]);
    if (method === 'switch') await d.move([4, 4]);
    if (method === 'blur') {
      // Moving focus to another browsing context triggers a native window blur
      // while the mouse is still held over the board. No synthetic mouse events.
      const blurred = await page.evaluate(() => {
        let trusted = false;
        window.addEventListener('blur', e => { trusted = e.isTrusted; }, {once: true});
        const frame = document.createElement('iframe');
        frame.style.display = 'block';
        frame.style.position = 'fixed';
        frame.style.left = '-1000px';
        document.body.append(frame);
        frame.contentWindow.focus();
        frame.remove();
        window.focus();
        return trusted;
      });
      assert.ok(blurred, 'blur did not fire');
    }
    if (!['outside','switch'].includes(method)) assert.ok(!(await d.step()).down, 'still held before release');
  } finally { await d.up(); }
  if (method === 'switch') {
    const available=page.locator('#instruments button:not(.selected)');
    // The first lesson has no second instrument. Use the visible cancel control there.
    const another=await available.count()?await available.first().getAttribute('data-act'):'cancel';
    await d.click(another);
    assert.ok(!(await d.step()).active, 'still selected after switch');
  }
  await d.wait(32);
  const after = await d.step();
  assert.ok(after && !after.down && !after.advancing && after.tool === s.tool && after.step === s.step,
    'gesture stuck or advanced on cancel');
}

async function tools(browser) {
  const page = await load(browser, testUrl);
  const d = new Driver(page), rows = [];
  try {
    for (const tool of await page.evaluate(() => PP_TEST.listTools())) {
      rows.push({tool, complete:false, Esc:false, right:false, switch:false, outside:false, blur:false, problems:[]});
    }
    // Patient 8 includes every ordinary instrument. Seed 0 also triggers support.
    await timed(async () => {
      await d.start(8, 0);
      await d.admit(8, 'P5');
      const seen = new Set();
      const {issue} = await operate(d, {
        onSuccess(tool) { rows.find(r => r.tool === tool).complete = true; },
        async probe(d, s) {
          if (seen.has(s.tool)) return;
          seen.add(s.tool);
          const row = rows.find(r => r.tool === s.tool);
          for (const method of ['Esc','right','switch','outside','blur']) {
            try { await cancel(d, s, method); row[method] = true; }
            catch (e) { row.problems.push(method + ' ' + e.message.split('\n')[0]); }
          }
        }
      });
      if (issue) throw Error(issue);
    }, 180000);
  } catch (e) {
    const row = rows.find(r => !r.complete) ?? rows.at(-1);
    row.problems.push(e.message.split('\n')[0]);
  } finally { await page.close(); }
  for (const row of rows) {
    if (!row.complete) row.problems.push('not completed');
    row.issue = row.problems.length ? 'stuck tool: ' + row.tool + ' / ' + row.problems.join(', ') : null;
  }
  return rows;
}

async function leaks(browser) {
  const page = await load(browser, testUrl, {leaks:true});
  const d = new Driver(page), samples = [], audio = new Set();
  const cdp = await page.context().newCDPSession(page);
  cdp.on('WebAudio.audioNodeCreated', ({node}) => audio.add(node.nodeId));
  cdp.on('WebAudio.audioNodeWillBeDestroyed', ({nodeId}) => audio.delete(nodeId));
  try {
    await cdp.send('WebAudio.enable');
    await d.click('music'); // Let the first scheduled bar drain. Keep sound effects on.
    await delay(3500);
    for (let replay = 1; replay <= 10; replay++) {
      await timed(async () => {
        await d.start(2, 0);
        await d.admit(2, 'P5');
        const {issue} = await operate(d);
        if (issue) throw Error(issue);
        await d.click('next');
        assert.equal((await d.state()).screen, 'menu');
        await d.wait(400);
        await delay(400);
        await cdp.send('HeapProfiler.collectGarbage');
        const counters = await page.evaluate(() => ppCounters());
        assert.ok(audio.size, 'Web Audio counters unavailable');
        samples.push({replay, ...counters, audioNodes:audio.size});
      });
    }
  } catch (e) {
    samples.push({replay:samples.length + 1, issue:e.message.split('\n')[0]});
  } finally { await page.close(); }
  return samples;
}
module.exports = {smoke, tools, leaks};
