const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/boughs.js');
require('../js/tree.js');
const { word } = require('./helpers.js');

const { boughs, tree } = globalThis.Espalier;

test('labels on the tree never overlap, and every word is drawn', () => {
  const ids = boughs.BOUGHS.map((b) => b.id);
  const words = Array.from({ length: 180 }, (_, i) => word('x'.repeat(3 + ((i * 7) % 14)) + i, { bough: ids[i % ids.length] }));
  words.forEach((w, i) => { if (i % 3 === 1) w.parent = words[i - 1].id; });
  const boxes = tree.layout(words).boughs.flatMap((b) => b.spurs.flatMap((s) => s.leaves)).map((l) => ({
    x0: l.side > 0 ? l.x : l.x - l.width, x1: l.side > 0 ? l.x + l.width : l.x, y0: l.y - 13, y1: l.y + 13, id: l.id,
  }));
  assert.equal(new Set(boxes.map((b) => b.id)).size, 180);
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
    assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${a.id} overlaps ${b.id}`);
  }
});
