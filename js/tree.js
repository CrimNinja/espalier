// Trains the words flat along wires, like an espaliered fruit tree on a wall.
// layout() is plain arithmetic; draw() turns it into SVG.
(function () {
  const E = (globalThis.Espalier ??= {});

  const PER_SPUR = 4;
  const ROW = 30; // between leaves on a spur
  const FOOT = 40; // bough to lowest leaf
  const CROWN = 34; // highest leaf to the next wire
  const TRUNK = 46; // trunk to first spur
  const LEAF = 40; // stem to where a label starts
  const labelWidth = (text) => LEAF + 10 + text.length * 8.6;

  // Relatives stay next to each other; unrelated words share spurs to save room.
  function spursFor(words) {
    const ids = new Set(words.map((w) => w.id));
    const kids = new Map();
    const roots = [];
    for (const w of words) {
      if (w.parent && ids.has(w.parent)) kids.set(w.parent, [...(kids.get(w.parent) || []), w]);
      else roots.push(w);
    }
    const clusters = roots.map((root) => {
      const out = [];
      const visit = (w) => {
        out.push(w);
        (kids.get(w.id) || []).forEach(visit);
      };
      visit(root);
      return out;
    });
    const spurs = [];
    for (const cluster of clusters) {
      const last = spurs.at(-1);
      if (last && last.length + cluster.length <= PER_SPUR) last.push(...cluster);
      else for (let i = 0; i < cluster.length; i += PER_SPUR) spurs.push(cluster.slice(i, i + PER_SPUR));
    }
    return spurs;
  }

  // Coordinates have the trunk at x = 0 and the ground at y = 0, with up negative.
  function layout(words) {
    const byId = new Map(words.map((w) => [w.id, w]));
    const groups = new Map();
    for (const w of [...words].sort((a, b) => a.addedAt - b.addedAt)) {
      const id = E.boughs.boughOf(w, byId);
      groups.set(id, [...(groups.get(id) || []), w]);
    }
    const boughs = [...groups].map(([id, list], i) => ({ id, side: i % 2 ? -1 : 1, tier: Math.floor(i / 2), spurs: spursFor(list) }));

    let base = -96;
    let reach = 0;
    const wires = [];
    for (let tier = 0; tier * 2 < boughs.length; tier++) {
      const pair = boughs.filter((b) => b.tier === tier);
      let tallest = 0;
      for (const bough of pair) {
        bough.y = base;
        let edge = TRUNK;
        bough.spurs = bough.spurs.map((list) => {
          tallest = Math.max(tallest, list.length);
          // Leaves alternate outward and inward from the stem.
          const width = (parity) => Math.max(8, ...list.filter((_, i) => i % 2 === parity).map((w) => labelWidth(w.text)));
          const inner = width(1);
          const x = bough.side * (edge + inner);
          edge += inner + width(0) + 14;
          const leaves = list.map((w, i) => ({
            id: w.id,
            text: w.text,
            x,
            y: base - FOOT - i * ROW,
            side: i % 2 ? -bough.side : bough.side,
            width: labelWidth(w.text),
          }));
          return { x, top: leaves.at(-1).y, leaves };
        });
        bough.end = Math.max(edge - 10, TRUNK + 9 * E.boughs.nameOf(bough.id).length);
        reach = Math.max(reach, bough.end);
      }
      wires.push(base);
      base -= FOOT + (tallest - 1) * ROW + CROWN + 30;
    }
    return { boughs, wires, reach, top: base };
  }

  const NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs = {}, ...children) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) node.setAttribute(k, v);
    node.append(...children);
    return node;
  }

  // A tapering limb through the given points.
  function limb(points, from, to) {
    const left = [];
    const right = [];
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)];
      const [bx, by] = points[Math.min(points.length - 1, i + 1)];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const half = (from + (to - from) * (i / (points.length - 1))) / 2;
      const nx = (-(by - ay) / len) * half;
      const ny = ((bx - ax) / len) * half;
      left.push(`${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}`);
      right.push(`${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)}`);
    });
    return s('path', { d: `M${left.join('L')}L${right.reverse().join('L')}Z`, class: 'limb' });
  }

  const sway = (n, seed) => 2.6 * Math.sin(n / 47 + seed) + 1.5 * Math.sin(n / 19 + seed * 2);

  function blossom(x, y, count) {
    const g = s('g', { transform: `translate(${x} ${y})`, class: 'blossom' });
    for (let i = 0; i < count; i++) g.append(s('ellipse', { cx: 0, cy: -5.6, rx: 3.9, ry: 5.4, transform: `rotate(${i * 72})` }));
    g.append(s('circle', { r: 2.4, class: 'eye' }));
    return g;
  }

  function leafNode(leaf, word, opts) {
    const { growth } = E;
    const petals = growth.petals(word);
    const started = growth.isStarted(word);
    const due = growth.isDue(word, opts.today);
    const scale = started ? 0.62 + 0.09 * word.strength : 0.5;
    const tilt = -14 - (E.practice.hash(word.id) % 14);
    const status = [
      !started ? 'closed bud' : due ? 'ready to practise' : 'growing',
      petals && `${petals} of ${growth.PETALS} petals`,
    ].filter(Boolean).join(', ');
    const state = `leaf${started ? '' : ' bud'}${due ? ' due' : ''}${opts.selected === word.id ? ' selected' : ''}${opts.near?.has(word.id) ? ' near' : ''}${opts.fresh === word.id ? ' fresh' : ''}`;
    const { side } = leaf;
    const g = s(
      'g',
      { class: state, role: 'button', tabindex: 0, 'data-id': word.id, 'aria-label': `${word.text}, ${status}`, transform: `translate(${leaf.x} ${leaf.y})` },
      s('rect', { x: side > 0 ? -8 : -leaf.width, y: -14, width: leaf.width + 8, height: 28, rx: 14, class: 'hit' }),
      s('g', { transform: `scale(${side} 1) rotate(${tilt})` },
        s('g', { class: 'blade-wrap' },
          s('path', { class: 'blade', transform: `scale(${scale})`, d: started ? 'M0 0C7-13 22-12 30 0C22 10 7 11 0 0Z' : 'M0 0C6-9 16-8 24 0C16 8 6 9 0 0Z' }),
          started ? s('path', { class: 'rib', d: `M2 0L${24 * scale} 0` }) : '')),
      petals ? blossom(0, 0, petals) : '',
      s('text', { x: side * LEAF, y: 5, 'text-anchor': side > 0 ? 'start' : 'end' }, word.text),
    );
    return g;
  }

  function draw(svg, words, opts) {
    const plan = layout(words);
    const byId = new Map(words.map((w) => [w.id, w]));
    const half = Math.max(plan.reach + 24, opts.width / 2);
    const height = Math.max(-plan.top + 70, opts.height);
    const ground = height - 30;
    svg.setAttribute('viewBox', `${-half} ${-ground} ${half * 2} ${height}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
    svg.style.width = opts.fit ? '100%' : `${half * 2}px`;
    svg.style.height = opts.fit ? '100%' : `${height}px`;
    svg.replaceChildren();

    // Wires run on above the tree: room to grow.
    const wires = [...plan.wires];
    for (let y = wires.length ? plan.top : -96; y > -ground + 40; y -= 150) wires.push(y);
    svg.append(s('g', { class: 'wires' }, ...wires.map((y) => s('path', { d: `M${-half} ${y}H${half}` }))));
    svg.append(s('rect', { x: -half, y: 0, width: half * 2, height: 30, class: 'soil' }));

    const lastWire = plan.wires.at(-1);
    const top = lastWire === undefined ? -64 : lastWire - 26;
    const trunk = [];
    for (let i = 0; i <= 40; i++) {
      const y = 4 + (top - 4) * (i / 40);
      trunk.push([sway(y, 1.3) * Math.min(1, -y / 40), y]);
    }
    const girth = 7 + Math.min(17, Math.sqrt(words.length) * 2.2);

    const wood = s('g', { class: 'wood' });
    const foliage = s('g');
    for (const bough of plan.boughs) {
      const seed = E.practice.hash(bough.id) % 9;
      const yAt = (d) => bough.y + 30 * Math.exp(-d / 26) + sway(d, seed) * Math.min(1, d / 60);
      const points = [];
      for (let d = 0; d <= bough.end; d += 8) points.push([bough.side * d, yAt(d)]);
      wood.append(limb(points, 5 + Math.min(9, bough.spurs.length * 1.6), 2.2));
      for (const spur of bough.spurs) {
        const y0 = yAt(Math.abs(spur.x));
        const lean = bough.side * -7;
        wood.append(s('path', { class: 'spur', d: `M${spur.x + lean} ${y0}Q${spur.x} ${y0 - 14} ${spur.x} ${y0 - 26}V${spur.top}` }));
        for (const leaf of spur.leaves) foliage.append(leafNode(leaf, byId.get(leaf.id), opts));
      }
      foliage.append(
        s('text', { class: 'bough-name', x: bough.side * TRUNK, y: bough.y + 24, 'text-anchor': bough.side > 0 ? 'start' : 'end' }, E.boughs.nameOf(bough.id)),
      );
    }
    wood.append(limb(trunk, girth, 3));
    wood.append(s('path', { class: 'limb', d: `M${-girth} 6Q${-girth / 2} 0 ${-girth / 2} -16H${girth / 2}Q${girth / 2} 0 ${girth} 6Z` }));
    if (!words.length) {
      wood.append(s('path', { class: 'spur', d: 'M0 -58Q1 -70 0 -78' }));
      for (const side of [1, -1]) foliage.append(s('path', { class: 'blade seedling', transform: `translate(0 -76) scale(${side * 0.8} .8) rotate(-32)`, d: 'M0 0C7-13 22-12 30 0C22 10 7 11 0 0Z' }));
    }
    svg.append(wood, foliage);
  }

  E.tree = { layout, draw, PER_SPUR };
})();
