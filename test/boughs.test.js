const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/boughs.js');
const { word } = require('./helpers.js');

const { boughs } = globalThis.Espalier;

test('a word goes beside its synonym, with a reason', () => {
  const t = word('transient', { bough: 'time' });
  const e = word('ephemeral', { synonyms: ['transient'], senses: [{ pos: 'adjective', def: 'Lasting for a short period of time.' }] });
  const p = boughs.place(e, [t, word('gregarious', { bough: 'people' })]);
  assert.deepEqual([p.parent, p.bough], ['transient', 'time']);
  assert.match(p.why, /twin/);
});

test('unrelated words start their own place by meaning', () => {
  const w = (def, synonyms = []) => boughs.classify(word('x', { synonyms, senses: [{ pos: '', def }] }));
  assert.equal(w('Lasting for a short period of time.'), 'time');
  assert.equal(w('Deep sadness or sorrow.', ['grief']), 'feeling');
  assert.equal(w('Full of longing or yearning.'), 'feeling');
  assert.equal(w('Zzz qqq.'), 'odds');
});

test('a parent loop in damaged data does not hang', () => {
  const a = word('a', { parent: 'b' });
  const b = word('b', { parent: 'a' });
  assert.ok(boughs.boughOf(a, new Map([['a', a], ['b', b]])));
});
