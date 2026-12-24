const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/dictionary.js');
const { word } = require('./helpers.js');

const { dictionary } = globalThis.Espalier;

test('dictionary answers are reduced to what a word needs', () => {
  const r = dictionary.parseEntries([{ word: 'set', phonetics: [{ audio: '' }, { text: '/sɛt/', audio: '//x/y.mp3' }], meanings: [
    { partOfSpeech: 'noun', definitions: Array.from({ length: 12 }, (_, i) => ({ definition: `n${i}` })), synonyms: ['group', 'Group'] },
    { partOfSpeech: 'verb', definitions: [{ definition: 'v0', example: 'e' }] },
  ] }]);
  assert.equal(r.senses.length, 8);
  assert.equal(r.senses[1].pos, 'verb');
  assert.deepEqual(r.synonyms, ['group']);
  assert.equal(r.audio, 'https://x/y.mp3');
  const t = dictionary.parseEntries([{ meanings: [
    { partOfSpeech: 'noun', definitions: [{ definition: 'Something which is transient.' }] },
    { partOfSpeech: 'adjective', definitions: [{ definition: 'Passing with time.' }] },
  ] }], 'noun', 'transient');
  assert.equal(t.senses[0].def, 'Passing with time.');
  assert.equal(dictionary.baseForm([{ def: 'plural of fox' }]), 'fox');
  assert.equal(dictionary.baseForm([{ def: 'Lasting for a short period of time.' }]), '');
});
