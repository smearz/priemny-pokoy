'use strict';

const entries = obj => obj && typeof obj === 'object' ? Object.entries(obj) : [];
const has = (obj, key) => Object.hasOwn(obj ?? {}, key);

// Follow edges from the entry and in reverse from every exit. A loop with a way
// out is valid. A closed component is a dead end even if each node has choices.
function checkGraph(nodes, start, error, path) {
  const edges = new Map(), reverse = new Map(), exits = [];
  for (const id of nodes.keys()) {
    edges.set(id, []);
    reverse.set(id, []);
  }
  if (!nodes.has(start)) error(path, 'нет начального узла ' + start);
  for (const [id, node] of nodes) {
    if (node.exit) exits.push(id);
    for (const [target, field] of node.edges) {
      if (!nodes.has(target)) error(field, 'нет узла ' + target);
      else {
        edges.get(id).push(target);
        reverse.get(target).push(id);
      }
    }
  }
  function walk(graph, sources) {
    const seen = new Set(sources);
    for (const id of seen) for (const next of graph.get(id) || []) seen.add(next);
    return seen;
  }
  const reachable = walk(edges, [start]), canExit = walk(reverse, exits);
  for (const [id, node] of nodes) {
    if (!reachable.has(id)) error(node.path, 'недостижимый узел ' + id);
    if (!canExit.has(id)) error(node.path, 'из узла ' + id + ' нет пути к выходу');
  }
}

// Current patient files encode the interview as question/answer pairs and
// evidence cards. A contradiction unlocks the truth. Patient 1 cannot skip it.
function interview(p, path, error) {
  const nodes = new Map();
  function add(id, field, exit = false) {
    const node = {path: path + '.' + field, edges: [], exit};
    nodes.set(id, node);
    return target => node.edges.push([target, node.path]);
  }
  const ask = add('story', 'story'), show = add('evidence', 'evidence');
  ask('evidence');
  show('story');
  add('card', 'hypotheses', true);
  if (p.id !== 1) ask('card');
  add('truth', 'truth')('card');
  const statements = new Set();
  if (typeof p.story === 'string' && p.story.trim()) statements.add('story');
  for (const [i, pair] of entries(p.questions)) {
    const id = 'questions[' + i + ']';
    if (typeof pair?.[1] === 'string' && pair[1].trim()) statements.add(id);
    ask(id);
    add(id, id)('story');
  }
  for (const [key, statement] of entries(p.statements)) {
    const id = Array.isArray(p.statements) ? statement?.id : key;
    if (id == null || statements.has(String(id))) error(path + '.statements.' + key, 'пустой или повторный id');
    else statements.add(String(id));
  }
  // A second round requires both a remembered answer and a matching card.
  // Looking at the card too early leaves the player free to return to questions.
  if (p.follow) {
    const next = add('follow', 'follow.line');
    next('card');
    const question = 'questions[' + p.follow.question + ']';
    if (!statements.has(question)) error(path + '.follow.question', 'нет вопроса ' + question);
    else next('recalled');
    const remembered = add('recalled', 'follow.question');
    for (const [i, clue] of entries(p.follow.evidence)) {
      const field = 'follow.evidence[' + i + ']';
      if (clue?.statement !== question) error(path + '.' + field, 'нужен ответ ' + question);
      remembered(field);
      add(field, field)(clue?.contradiction === true ? 'truth' : 'follow');
    }
  }
  for (const [i, card] of entries(p.evidence)) {
    const id = 'evidence[' + i + ']';
    show(id);
    add(id, id)(card?.contradiction === true ? (p.follow ? 'follow' : 'truth') : 'evidence');
    // Without explicit ids the game's cards all refer to the opening statement.
    const keys = ['statement', 'statementId', 'statementIds', 'ref'].filter(k => has(card, k));
    if (!keys.length && !statements.has('story')) error(path + '.' + id, 'нет исходной реплики story');
    for (const key of keys) {
      const refs = [card[key]].flat();
      if (!refs.length || refs.some(ref => !statements.has(String(ref)))) {
        error(path + '.' + id + '.' + key, 'нет реплики ' + JSON.stringify(refs));
      }
    }
  }
  checkGraph(nodes, 'story', error, path);
}

// Additional authoring data may use explicit nodes (array or keyed object).
function explicitGraph(graph, path, error) {
  const nodes = new Map();
  for (const [key, raw] of entries(graph.nodes)) {
    const field = path + '.nodes.' + key;
    const id = raw?.id ?? (Array.isArray(graph.nodes) ? undefined : key);
    if (id == null || id === '' || nodes.has(String(id))) {
      error(field + '.id', 'пустой или повторный id');
      continue;
    }
    const node = {path: field, edges: [], exit: !!(raw?.exit || raw?.end || raw?.terminal)};
    nodes.set(String(id), node);
    function link(value, where, required) {
      if (typeof value === 'string' || typeof value === 'number') node.edges.push([String(value), where]);
      else if (value?.exit || value?.end) node.exit = true;
      else {
        const k = ['next', 'to', 'target', 'goto'].find(k => has(value, k));
        if (k && value[k] === null) node.exit = true;
        else if (k) node.edges.push([String(value[k]), where + '.' + k]);
        else if (required) error(where, 'не указан переход');
      }
    }
    link(raw, field, false);
    if (has(raw, 'choices')) {
      if (!Array.isArray(raw.choices) || !raw.choices.length) error(field + '.choices', 'пустой список выбора');
      else raw.choices.forEach((v, i) => link(v, field + '.choices[' + i + ']', true));
    }
  }
  const start = graph.entry ?? graph.startId ?? graph.start ?? nodes.keys().next().value;
  checkGraph(nodes, String(start), error, path + '.start');
}

module.exports = {interview, explicitGraph};
