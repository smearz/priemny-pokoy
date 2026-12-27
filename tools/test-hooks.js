'use strict';

if (new URLSearchParams(location.search).get('test') === '1') {
  window.installClinicTests = function ({P, T, B, D, screens, go, newRun, score, read}) {
    delete window.installClinicTests;

    function startPatient(id, {pressure, seed} = {}) {
      const patient = P.find(p => p.id === id);
      if (!patient) throw new RangeError('Unknown patient ' + id);
      pressure ??= patient.pressure;
      if (!Object.hasOwn(B.pressure, pressure)) throw new RangeError('Unknown pressure ' + pressure);
      const random = clinicRng(seed);
      newRun([id]);
      Object.assign(read().session, {pressure, random});
    }

    function skipTo(screen) {
      if (!Object.hasOwn(screens, screen)) throw new RangeError('Unknown screen ' + screen);
      const {session, run} = read();
      if (['summary','story','corridor'].includes(screen) && !run?.week) throw new Error('Start the campaign first');
      if (screen === 'story' && !['dawn','prologue','ending','crisis'].includes(run.week.phase)) throw new Error('No story scene here');
      if (screen === 'summary' && run.week.phase !== 'summary') throw new Error('Finish this day first');
      if (!['menu','story','summary'].includes(screen) && !session) throw new Error('Call startPatient first');
      if (screen === 'corridor' && !['visit','crisis'].includes(run.week.phase)) throw new Error('Start a visit first');
      go(screen);
    }

    function getState() {
      const {session: s, state: screen, op, paused} = read();
      if (!s) return {screen, patient: null, step: null, score: null, vitals: null,
        complications: null, vouchers: null, trust: null, paused};
      const {parts, total, grade} = score();
      const [accuracy, assistance, diagnostics, trust, pace] = parts;
      return {
        screen, patient: s.p.id, step: s.step, pressure: s.pressure, paused, lesson: s.lesson,
        score: {parts, accuracy, assistance, diagnostics, trust, pace, total,
          grade: D.grades[grade], operation: accuracy + assistance + pace},
        vitals: {pulse: s.pulse}, time: s.time, errors: s.errors, precision: s.precision,
        complications: {active: op?.inspect().event?.type ?? null, count: s.incidents,
          handled: s.handled, loss: s.compLoss},
        vouchers: s.vouchers, trust: s.trust, completed: !!s.logged
      };
    }

    function getStep() {
      const {op, session: s} = read();
      if (!op) return null;
      const {site, returning, board, id, t, tol, z, down, active, advance, event, scale,
        blood, coating, loc, dimensions, tray, rolls, C} = op.inspect();
      // Same transform as point(e) in operation.js, inverted for CSS pixels.
      const box = board.getBoundingClientRect();
      const sx = box.width / 760, sy = box.height / 490;
      const point = ([x, y]) => [box.left + x * sx, box.top + y * sy];
      const zone = (kind, center, rx, ry) => ({kind, center: point(center), rx: rx * sx, ry: ry * sy});
      let points = [], polyline = [], strips = [], zones = [];
      if (id === 'medical_tape') {
        strips = z.pts.slice(z.index).map(pair => pair.map(point));
        points = strips.flat();
      } else if (['bandage', 'electrocautery', 'scissors', 'scalpel'].includes(id)) {
        polyline = z.pts.slice(z.index).map(point);
        points = [polyline[0], polyline.at(-1)];
      } else if (id === 'needle_holder') {
        points = z.pts.slice(z.index).map(point);
      } else if (id === 'gauze_wipe') {
        points = blood.filter((_, i) => z.wipes[i] < 1).map(point);
      } else if (id === 'applicator') {
        points = coating.filter((_, i) => !z.spots.includes(i)).map(point);
        zones.push(zone('ellipse', C, t.radiusX, t.radiusY));
      } else if (id === 'tweezers') {
        points = (s.p.object === 'roll' ? rolls : [z.origin]).map(point);
        zones.push(zone('drop', tray, 145, 70));
      } else if (dimensions[id]) {
        const [w, h] = dimensions[id];
        points = [point(tray), point(loc[id])];
        zones.push({...zone('pickup', tray, w * z.size / 2, h * z.size / 2), angle: z.angle});
      } else {
        points = [point(loc[id])];
      }
      return {
        site, returning, interlude:document.querySelector('#modal').open&&s.p.id===6, tool: id, step: s.step, active, down, advancing: advance != null, index: z.index,
        event: event?.type ?? null, incident: s.incidents, locked: z.lock, heat: z.hot,
        points, polyline, strips, zones, tray: point(tray),
        tolerance: tol * sx, tolerances: {x: tol * sx, y: tol * sy, precise: tol * sx * B.markTolerance,
          finish: tol * sx * B.finishRadius, angle: t.angleError, size: t.scaleError, spacing: t.spacing * sx || undefined},
        seconds: t.seconds, min: t.min, max: t.max, limit: t.limit, extract: t.extract * sx || undefined,
        jerk: t.jerk * scale * sx || undefined, rub: t.rub * sx || undefined, dose: z.dose,
        angle: z.angle, size: z.size, angleStep: t.angleStep, sizeStep: t.scaleStep,
        drug: s.p.drug, prepared: z.jet
      };
    }

    window.PP_TEST = Object.freeze({
      listPatients: () => P.map(({id, name, pressure}) => ({id, name, pressure})),
      listTools: () => [...Object.keys(T), 'support'],
      startPatient, getState, getStep, skipTo
    });
  };
}
