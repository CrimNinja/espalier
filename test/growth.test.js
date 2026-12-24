const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/growth.js');
const { T, word } = require('./helpers.js');

const { growth } = globalThis.Espalier;

test('a word grows at most once a day and comes back later each time', () => {
  const w = word('a');
  growth.answer(w, true, T);
  growth.answer(w, true, T);
  assert.equal(w.strength, 1);
  assert.equal(w.due, '2026-12-25');
  growth.answer(w, true, '2026-12-25');
  assert.equal(w.due, '2026-12-28');
});

test('forgetting shrinks a word but never resets a strong one to nothing', () => {
  const w = word('a', { strength: 5, startedOn: '2026-01-01', due: T });
  growth.answer(w, false, T);
  assert.equal(w.strength, 2);
  assert.equal(w.due, '2026-12-25');
  growth.answer(w, true, T);
  assert.equal(w.strength, 2);
});

test('using a word gives one petal a day and also strengthens it', () => {
  const w = word('a');
  assert.equal(growth.use(w, 'one', T), true);
  assert.equal(growth.use(w, 'two', T), false);
  assert.equal(growth.petals(w), 1);
  assert.equal(w.strength, 1);
});

test('adding many words at once does not flood the day', () => {
  const words = Array.from({ length: 50 }, (_, i) => word(`w${i}`));
  const first = growth.round(words, 3, T);
  assert.equal(first.length, 3);
  first.forEach((w) => growth.answer(w, true, T));
  assert.equal(growth.round(words, 3, T).length, 0);
});

test('after a long break the round stays small and holds new words back', () => {
  const words = Array.from({ length: 40 }, (_, i) => word(`w${i}`, { startedOn: '2026-01-01', due: '2026-02-01' }));
  words.push(word('new'));
  const r = growth.round(words, 3, T);
  assert.equal(r.length, growth.ROUND_SIZE);
  assert.ok(!r.some((w) => w.id === 'new'));
});
