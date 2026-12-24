const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/growth.js');
require('../js/boughs.js');
require('../js/store.js');
const { T, word } = require('./helpers.js');

const { store } = globalThis.Espalier;

test('a backup survives the round trip and damaged ones are refused', () => {
  const state = store.empty();
  state.words.push(word('lucid', { uses: [{ date: T, text: 'A lucid point' }] }));
  assert.deepEqual(store.parse(JSON.stringify(state)).words, state.words);
  assert.throws(() => store.parse('{"hello":1}'));
  assert.throws(() => store.parse('nonsense'));
  const bad = store.parse(JSON.stringify({ app: 'espalier', words: [{ id: 'x' }, { id: 'ok', senses: [{ def: 'fine' }], parent: 'gone', audio: 'javascript:1' }] }));
  assert.equal(bad.words.length, 1);
  assert.equal(bad.words[0].parent, null);
  assert.equal(bad.words[0].audio, '');
});

test('removing a word keeps its relatives on the tree', () => {
  const state = store.empty();
  state.words = [word('a', { bough: 'time' }), word('b', { parent: 'a' }), word('c', { parent: 'a' })];
  store.remove(state, 'a');
  assert.deepEqual(state.words.map((w) => [w.id, w.parent, w.bough]), [['b', null, 'time'], ['c', 'b', 'time']]);
});
