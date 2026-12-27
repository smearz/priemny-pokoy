'use strict';

// Installed by Playwright before the first game script, only for the leaks run.
module.exports = function counters() {
  if (new URLSearchParams(location.search).get('test') !== '1') return;
  const timers = new Set(), intervals = new Set();
  const timeout = window.setTimeout, interval = window.setInterval;
  window.setTimeout = function (fn, delay, ...args) {
    if (typeof fn !== 'function') return timeout(fn, delay, ...args);
    const id = timeout(function (...values) {
      timers.delete(id);
      return fn.apply(this, values);
    }, delay, ...args);
    timers.add(id);
    return id;
  };
  window.setInterval = function (...args) {
    const id = interval(...args);
    intervals.add(id);
    return id;
  };
  for (const key of ['clearTimeout', 'clearInterval']) {
    const clear = window[key];
    window[key] = id => {
      timers.delete(id);
      intervals.delete(id);
      return clear(id);
    };
  }

  // Weak keys and handles must not keep old screen elements or callbacks alive.
  const targets = new WeakMap(), handles = new Set();
  const proto = EventTarget.prototype, add = proto.addEventListener, remove = proto.removeEventListener;
  const capture = options => typeof options === 'boolean' ? options : !!options?.capture;
  proto.addEventListener = function (type, fn, options) {
    if (!fn || options?.signal?.aborted) return add.call(this, type, fn, options);
    let entries = targets.get(this);
    if (!entries) {
      entries = new Set();
      targets.set(this, entries);
      handles.add(new WeakRef(entries));
    }
    const cap = capture(options);
    if ([...entries].some(e => e.type === type && e.fn === fn && e.cap === cap)) return;
    const entry = {type, fn, cap, signal: options?.signal};
    entry.wrapper = options?.once ? function (event) {
      entries.delete(entry);
      if (entry.signal) remove.call(entry.signal, 'abort', entry.onAbort);
      return typeof fn === 'function' ? fn.call(this, event) : fn.handleEvent(event);
    } : fn;
    add.call(this, type, entry.wrapper, options);
    entries.add(entry);
    if (entry.signal) {
      entry.onAbort = () => entries.delete(entry);
      add.call(entry.signal, 'abort', entry.onAbort, {once: true});
    }
  };
  proto.removeEventListener = function (type, fn, options) {
    const entries = targets.get(this);
    const entry = [...(entries || [])].find(e => e.type === type && e.fn === fn && e.cap === capture(options));
    if (entry) {
      entries.delete(entry);
      if (entry.signal) remove.call(entry.signal, 'abort', entry.onAbort);
    }
    return remove.call(this, type, entry?.wrapper ?? fn, options);
  };

  window.ppCounters = () => {
    let listeners = 0, dom = 1;
    for (const handle of handles) {
      const entries = handle.deref();
      if (entries) listeners += entries.size;
      else handles.delete(handle);
    }
    const walk = document.createTreeWalker(document, NodeFilter.SHOW_ALL);
    while (walk.nextNode()) dom++;
    return {dom, timeouts: timers.size, intervals: intervals.size, listeners};
  };
};
