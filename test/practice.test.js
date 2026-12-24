const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/practice.js');
const { T, word } = require('./helpers.js');

const { practice } = globalThis.Espalier;

test('a word is recognised in its ordinary forms only', () => {
  for (const [s, w] of [['She carried on', 'carry'], ['making do', 'make'], ['it was subtly done', 'subtle'], ['we planned it', 'plan'], ['Meandering home', 'meander'], ['two foxes', 'fox']]) assert.ok(practice.contains(s, w), s);
  for (const [s, w] of [['the planet', 'plan'], ['a cart', 'car'], ['', 'plan']]) assert.ok(!practice.contains(s, w), s);
});

test('questions have one right answer and do not give the word away', () => {
  const words = [word('ephemeral', { synonyms: ['transient'] }), word('transient'), word('candid')];
  for (let i = 0; i < 50; i++) {
    const q = practice.question(words[0], words);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options[q.answer], words[0].senses[0].def);
    assert.ok(!q.options.includes(words[1].senses[0].def));
  }
  const strong = word('dwindle', { strength: 3, senses: [{ pos: 'verb', def: 'To dwindle away', example: 'Stocks dwindled.' }] });
  assert.ok(!practice.question(strong, [], () => 0.9).def.includes('dwindle'));
  assert.deepEqual(practice.question(strong, [], () => 0.1).answers, ['dwindled', 'dwindle']);
});

test('one slip in a long word is close, not wrong', () => {
  assert.equal(practice.check(' Ephemeral ', ['ephemeral']), 'right');
  assert.equal(practice.check('ephemerl', ['ephemeral']), 'close');
  assert.equal(practice.check('cot', ['cat']), 'wrong');
});

test('missions favour unused words, and swapping changes the word', () => {
  const words = ['a', 'b', 'c', 'd', 'e'].map((id) => word(id, { startedOn: T }));
  const seen = new Set();
  for (let t = 0; t < 24; t++) {
    const m = practice.mission(words, T, t);
    assert.equal(new Set(m.ids).size, m.ids.length);
    seen.add(m.ids[0]);
  }
  assert.equal(seen.size, 5);
  assert.equal(practice.mission([], T), null);
  assert.equal(practice.mission([words[0]], T).ids.length, 1);
});
