// A word with every field filled in, so each test states only what it is about.
const T = '2026-12-24';
let clock = 0;
const word = (id, extra = {}) => ({
  id, text: id, phonetic: '', audio: '', sense: 0, senses: [{ pos: 'adjective', def: `meaning of ${id} thing`, example: '' }],
  synonyms: [], antonyms: [], related: [], nearby: [], origin: '', metIn: '', bough: 'odds', parent: null, why: '',
  addedAt: ++clock, strength: 0, startedOn: '', due: '', grownOn: '', uses: [], ...extra,
});

module.exports = { T, word };
