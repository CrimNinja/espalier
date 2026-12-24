(function () {
  const { growth, boughs, dictionary, practice, tree, store } = globalThis.Espalier;
  const $ = (id) => document.getElementById(id);

  let state = store.load();
  let view = { kind: 'today' };
  let fit = false;
  let fresh = '';
  let lookupTurn = 0;

  const today = () => growth.dayOf();
  const find = (id) => state.words.find((w) => w.id === id);
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const niceDate = (day) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  // Everything from the dictionary or a backup goes in as text, never as HTML.
  function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k in node && k !== 'list') node[k] = v;
      else node.setAttribute(k, v);
    }
    node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
    return node;
  }
  const button = (text, onclick, className = '') => h('button', { type: 'button', className, onclick }, text);

  let toastTimer;
  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), 4000);
  }

  function save() {
    try {
      store.save(state);
    } catch {
      toast('Your browser would not save this. Download a backup so you do not lose it.');
    }
  }

  // ---------- The wall

  function drawTree() {
    const box = $('scroller');
    const selected = view.kind === 'word' ? view.id : '';
    const word = find(selected);
    const near = new Set(word ? state.words.filter((w) => w.parent === word.id || w.id === word.parent).map((w) => w.id) : []);
    tree.draw($('tree'), state.words, { width: box.clientWidth, height: box.clientHeight, fit, today: today(), selected, near, fresh });
    const overflows = box.scrollWidth > box.clientWidth + 2 || box.scrollHeight > box.clientHeight + 2;
    $('fit').hidden = !fit && !overflows;
    $('fit').textContent = fit ? 'Zoom in' : 'See whole tree';
    $('fit').setAttribute('aria-pressed', fit);
    const used = state.words.filter((w) => w.uses.length).length;
    $('tally').textContent = state.words.length ? `${plural(state.words.length, 'word')}, ${used} in blossom` : '';
    $('known').replaceChildren(...state.words.map((w) => h('option', { value: w.text })));
  }

  function centreTrunk() {
    const box = $('scroller');
    box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
    box.scrollTop = box.scrollHeight;
  }

  function reveal(id) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const node = $('tree').querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (!node || fit) return;
    const box = $('scroller');
    const a = node.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (a.left >= b.left && a.right <= b.right && a.top >= b.top + 50 && a.bottom <= b.bottom) return;
    box.scrollBy({ left: (a.left + a.right - b.left - b.right) / 2, top: (a.top + a.bottom - b.top - b.bottom) / 2, behavior: calm ? 'auto' : 'smooth' });
  }

  $('tree').addEventListener('click', (e) => {
    const leaf = e.target.closest('.leaf');
    if (leaf) openWord(leaf.dataset.id);
  });
  $('tree').addEventListener('keydown', (e) => {
    const leaf = e.target.closest('.leaf');
    if (leaf && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openWord(leaf.dataset.id);
    }
  });
  $('fit').addEventListener('click', () => {
    fit = !fit;
    drawTree();
    if (!fit) centreTrunk();
  });

  // ---------- The side

  function show(next) {
    view = next;
    render();
    const heading = $('panel').querySelector('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    if (matchMedia('(max-width: 860px)').matches) $('add').scrollIntoView({ block: 'start' });
    else document.querySelector('.side').scrollTop = 0;
  }

  function render() {
    if (view.kind === 'word' && !find(view.id)) view = { kind: 'today' };
    const panels = { today: todayPanel, word: wordPanel, looking: lookingPanel, found: foundPanel, missing: missingPanel, failed: failedPanel };
    $('panel').replaceChildren(...[panels[view.kind](view)].flat().filter(Boolean));
    drawTree();
  }

  function openWord(id) {
    lookupTurn++;
    fresh = '';
    show({ kind: 'word', id });
    reveal(id);
    if (find(id).origin === null) fillOrigin(id);
  }

  async function fillOrigin(id) {
    const origin = await dictionary.origin(id);
    const word = find(id);
    if (origin === null || !word) return;
    word.origin = origin;
    save();
    const slot = document.getElementById('origin');
    if (origin && slot && view.kind === 'word' && view.id === id) slot.replaceWith(originBlock(word));
  }
  // Added on its own so that filling it in never disturbs a sentence being written.
  const originBlock = (word) => h('div', { id: 'origin', className: 'block', hidden: !word.origin }, h('h3', {}, 'Where it comes from'), h('p', {}, word.origin || ''));

  function goToday() {
    lookupTurn++;
    fresh = '';
    $('word').value = '';
    show({ kind: 'today' });
  }
  const back = () => button('Back to today', goToday, 'text');

  function starterButton(label, className = 'quiet') {
    const options = practice.STARTERS.filter((s) => !find(s.id));
    if (!options.length) return null;
    return button(label, () => lookUp(options[Math.floor(Math.random() * options.length)].id), className);
  }

  function todayPanel() {
    if (!state.words.length) {
      return [
        h('div', { className: 'block' },
          h('h2', {}, 'Your tree starts with one word'),
          h('p', {}, 'Add a word you have come across. It gets looked up and grafted onto the branch where its meaning belongs, next to words like it.'),
          h('p', {}, 'Leaves grow when you remember a word. Blossoms open when you use one.'),
          starterButton('Give me a word')),
        waitingBlock(),
        settings(),
      ];
    }
    return [missionBlock(), practiceBlock(), waitingBlock(),
      h('div', { className: 'block' },
        h('h2', {}, 'Nothing new today?'),
        h('p', { className: 'soft' }, 'Take one that is easy to fit into conversation.'),
        starterButton('Give me a word')),
      settings()];
  }

  function currentMission() {
    const m = state.mission;
    if (!m || m.date !== today() || !m.ids.every(find)) {
      state.mission = practice.mission(state.words, today());
      save();
    }
    return state.mission;
  }

  function missionBlock() {
    const m = currentMission();
    const words = m.ids.map(find);
    if (m.done) {
      return h('div', { className: 'block' },
        h('h2', {}, 'Used today'),
        h('p', {}, `You put ${words.map((w) => w.text).join(' and ')} to work.`),
        button('Try another', () => swapMission(), 'quiet'));
    }
    return h('div', { className: 'block' },
      h('h2', {}, 'Use it today'),
      words.map((w) => h('div', {},
        h('button', { type: 'button', className: 'mission-word', onclick: () => openWord(w.id) }, w.text),
        h('p', { className: 'def' }, practice.sense(w).def))),
      h('p', {}, practice.missionText(m.kind)),
      useForm(words, 'Save my sentence', () => {
        m.done = true;
      }),
      button('Swap this one', () => swapMission(), 'text'));
  }

  function swapMission() {
    state.mission = practice.mission(state.words, today(), (state.mission?.turn || 0) + 1);
    save();
    render();
  }

  // One sentence, checked for the words it should contain.
  function useForm(words, label, after = () => {}) {
    const names = words.map((w) => w.text).join(' and ');
    const input = h('textarea', { 'aria-label': `Your sentence with ${names}`, placeholder: `A sentence with ${names}`, maxLength: 600 });
    const note = h('p', { className: 'warn', hidden: true });
    let insisted = '';
    const form = h('form', { className: 'stack', onsubmit(e) {
      e.preventDefault();
      const text = input.value.trim();
      const missing = words.filter((w) => !practice.contains(text, w.id));
      if (!text || (missing.length && insisted !== text)) {
        insisted = text;
        note.hidden = false;
        note.textContent = text
          ? `I can’t see ${missing.map((w) => w.text).join(' or ')} in there. If you used an unusual form, save again to keep it.`
          : 'Write the sentence first.';
        input.focus();
        return;
      }
      const opened = words.map((w) => growth.use(w, text, today()));
      after();
      save();
      render();
      toast(opened.some(Boolean) ? (opened.length > 1 ? 'New petals opened.' : `${words[0].text} has a new petal.`) : `${words[0].text} already opened a petal today. Come back tomorrow for the next.`);
      words.forEach((w) => reveal(w.id));
    } }, input, note, h('div', { className: 'actions' }, h('button', { type: 'submit' }, label)));
    return form;
  }

  function practiceBlock() {
    const words = growth.round(state.words, state.pace, today());
    const practised = state.words.some((w) => w.grownOn === today());
    if (!words.length) {
      return h('div', { className: 'block' },
        h('h2', {}, 'Practice is done'),
        h('p', { className: 'soft' }, 'Nothing needs you until tomorrow.'));
    }
    return h('div', { className: 'block' },
      h('h2', {}, practised ? 'A few more, if you like' : 'Practise'),
      h('p', { className: 'soft' }, `${plural(words.length, 'word')}. About ${words.length > 4 ? 'two minutes' : 'a minute'}.`),
      button('Start', () => startRound(words)));
  }

  function waitingBlock() {
    if (!state.waiting.length) return null;
    return h('div', { className: 'block' },
      h('h2', {}, 'Waiting to be looked up'),
      h('div', { className: 'chips' }, state.waiting.map((text) => button(text, () => lookUp(text), 'quiet'))));
  }

  function settings() {
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, async onchange() {
      const chosen = file.files[0];
      if (!chosen) return;
      try {
        const next = store.parse(await chosen.text());
        restoring.replaceChildren(
          h('p', {}, `This backup has ${plural(next.words.length, 'word')}. It will replace the ${plural(state.words.length, 'word')} here now.`),
          h('div', { className: 'actions' },
            button('Replace my tree', () => {
              state = next;
              save();
              goToday();
              centreTrunk();
              toast('Backup restored.');
            }),
            button('Keep this one', () => restoring.replaceChildren(), 'text')));
      } catch {
        restoring.replaceChildren(h('p', { className: 'warn' }, 'That file is not an Espalier backup.'));
      }
      file.value = '';
    } });
    const restoring = h('div', {});
    const pace = h('select', { id: 'pace', onchange() {
      state.pace = Number(pace.value);
      save();
      render();
      $('panel').querySelector('details').open = true;
      $('pace').focus();
    } }, [[1, 'One a day'], [3, 'Up to three a day'], [5, 'Up to five a day']].map(([value, text]) => h('option', { value, selected: state.pace === value }, text)));
    return h('div', { className: 'block' }, h('details', {},
      h('summary', {}, 'Pace and backup'),
      h('div', {},
        h('label', { htmlFor: 'pace' }, 'New words to start practising'), pace,
        h('p', { className: 'soft' }, 'Add as many as you like. The rest wait on the tree as closed buds.')),
      h('div', { className: 'actions' }, button('Download backup', backup, 'quiet'), button('Restore a backup', () => file.click(), 'quiet'), file),
      h('p', { className: 'soft' }, state.backedUpOn ? `Last backup: ${niceDate(state.backedUpOn)}.` : 'Your words live only in this browser. Clearing its data removes them.'),
      restoring));
  }

  function backup() {
    state.backedUpOn = today();
    save();
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    h('a', { href: url, download: `espalier-${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    render();
  }

  // ---------- Looking up and planting

  $('add').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = dictionary.clean($('word').value);
    if (!text) return $('word').focus();
    if (find(text)) {
      $('word').value = '';
      openWord(text);
      return;
    }
    if (!dictionary.isWord(text)) return toast('Use letters only: one word or a short phrase.');
    lookUp(text);
  });

  async function lookUp(text) {
    if (find(text)) return openWord(text);
    const turn = ++lookupTurn;
    fresh = '';
    show({ kind: 'looking', text });
    try {
      const result = await dictionary.lookUp(text);
      if (turn !== lookupTurn) return;
      show(result.found ? { kind: 'found', result, sense: 0, metIn: '' } : { kind: 'missing', ...result });
    } catch {
      if (turn === lookupTurn) show({ kind: 'failed', text });
    }
  }

  const lookingPanel = ({ text }) => h('div', { className: 'block' }, h('h2', {}, `Looking up ${text}…`));

  function failedPanel({ text }) {
    const keep = () => {
      if (!state.waiting.includes(text)) state.waiting.push(text);
      save();
      $('word').value = '';
      goToday();
    };
    return h('div', { className: 'block' },
      h('h2', {}, 'The dictionary did not answer'),
      h('p', {}, 'Check your connection and try again, or keep the word here for later.'),
      h('div', { className: 'actions' }, button('Try again', () => lookUp(text)), button('Keep for later', keep, 'quiet')));
  }

  function missingPanel({ text, suggestions }) {
    const def = h('input', { id: 'own', maxLength: 300, placeholder: 'What does it mean?' });
    return [
      h('div', { className: 'block' },
        h('h2', {}, `No entry for ${text}`),
        suggestions.length ? [h('p', {}, 'Did you mean one of these?'), h('div', { className: 'chips' }, suggestions.map((s) => button(s, () => lookUp(s), 'quiet')))] : null),
      h('form', { className: 'block', onsubmit(e) {
        e.preventDefault();
        if (!def.value.trim()) return def.focus();
        plant({ text, senses: [{ pos: '', def: def.value.trim(), example: '' }] }, 0, '');
      } },
      h('label', { htmlFor: 'own' }, 'Slang, a name, another language? Write your own meaning.'), def,
      h('button', { type: 'submit', className: 'quiet' }, 'Plant it anyway')),
      back(),
    ];
  }

  function makeWord(result, sense, metIn) {
    const word = {
      id: result.text, text: result.text, phonetic: result.phonetic || '', audio: result.audio || '', sense, senses: result.senses,
      synonyms: result.synonyms || [], antonyms: result.antonyms || [], related: result.related || [], nearby: result.nearby || [],
      origin: result.origin === undefined ? '' : result.origin, metIn, addedAt: Date.now(), strength: 0, startedOn: '', due: '', grownOn: '', uses: [],
    };
    return Object.assign(word, boughs.place(word, state.words));
  }

  function whereText(word) {
    const byId = new Map(state.words.map((w) => [w.id, w]));
    const bough = boughs.nameOf(boughs.boughOf(word, byId));
    const parent = word.parent && find(word.parent);
    if (!parent) return `On the ${bough} bough.`;
    return `On the ${bough} bough, beside ${parent.text}${word.why ? `: ${word.why}` : ''}.`;
  }

  function hear(word) {
    const speak = () => {
      if (!('speechSynthesis' in window)) return toast('No recording for this word.');
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word.text);
      u.lang = 'en';
      speechSynthesis.speak(u);
    };
    if (!word.audio) return speak();
    new Audio(word.audio).play().catch(speak);
  }

  const sayLine = (word) => h('div', { className: 'say' }, word.phonetic && h('span', { className: 'soft' }, word.phonetic), button('Hear it', () => hear(word), 'text'));

  function foundPanel(v) {
    const { result } = v;
    const where = h('p', { className: 'soft' });
    const update = () => {
      where.textContent = whereText(makeWord(result, v.sense, ''));
    };
    const metIn = h('input', { id: 'met', maxLength: 300, value: v.metIn, placeholder: 'A sentence, a film, a friend', oninput: () => (v.metIn = metIn.value) });
    update();
    return [
      h('form', { className: 'block', onsubmit(e) {
        e.preventDefault();
        plant(result, v.sense, metIn.value.trim());
      } },
      h('h2', { className: 'headword' }, result.text),
      sayLine(result),
      result.base && result.base !== result.text ? h('p', {}, 'This is a form of ', button(result.base, () => lookUp(result.base), 'text'), '. You may want that instead.') : null,
      h('fieldset', {},
        h('legend', {}, result.senses.length > 1 ? 'Which meaning did you meet?' : 'Meaning'),
        result.senses.map((s, i) => h('label', { className: 'sense' },
          h('input', { type: 'radio', name: 'sense', checked: i === v.sense, onchange: () => { v.sense = i; update(); } }),
          h('span', {}, s.pos && h('span', { className: 'pos' }, `${s.pos}  `), s.def)))),
      h('div', { style: 'width:100%' }, h('label', { htmlFor: 'met' }, 'Where did you meet it? (optional)'), metIn),
      where,
      h('button', { type: 'submit' }, 'Plant it')),
      back(),
    ];
  }

  function plant(result, sense, metIn) {
    if (find(result.text)) return openWord(result.text);
    const first = !state.words.length;
    const word = makeWord(result, sense, metIn);
    state.words.push(word);
    state.waiting = state.waiting.filter((t) => t !== word.id);
    save();
    // Ask the browser not to clear the tree when it runs short of space.
    if (first) navigator.storage?.persist?.().catch(() => {});
    $('word').value = '';
    fresh = word.id;
    show({ kind: 'word', id: word.id });
    reveal(word.id);
  }

  // ---------- One word

  function marked(sentence, word) {
    const b = practice.blank(sentence, word.id);
    if (!b) return [sentence];
    return [b.before, h('mark', {}, sentence.slice(b.before.length, sentence.length - b.after.length)), b.after];
  }

  function wordPanel({ id }) {
    const word = find(id);
    const s = practice.sense(word);
    const petals = growth.petals(word);
    const nearby = word.nearby.filter((w) => !find(w)).slice(0, 5);
    const byId = new Map(state.words.map((w) => [w.id, w]));
    const bough = h('select', { id: 'bough', onchange() {
      word.bough = bough.value;
      word.parent = null;
      word.why = '';
      save();
      render();
      reveal(word.id);
    } }, boughs.BOUGHS.map((b) => h('option', { value: b.id, selected: b.id === boughs.boughOf(word, byId) }, b.name)));
    const sensePick = h('select', { id: 'sense', onchange() {
      word.sense = Number(sensePick.value);
      save();
      render();
    } }, word.senses.map((x, i) => h('option', { value: i, selected: i === word.sense }, dictionary.shorten(x.def, 80))));
    const removing = h('div', {}, button('Remove this word', () => {
      removing.replaceChildren(
        h('p', {}, `Remove ${word.text}${word.uses.length ? ` and ${plural(word.uses.length, 'sentence')}` : ''}?`),
        h('div', { className: 'actions' },
          button('Remove', () => {
            store.remove(state, word.id);
            save();
            goToday();
            toast(`${word.text} removed.`);
          }),
          button('Keep', render, 'text')));
    }, 'text'));

    return [
      back(),
      h('div', { className: 'block' },
        h('h2', { className: 'headword' }, word.text),
        sayLine(word),
        h('p', { className: 'def' }, s.pos && h('span', { className: 'pos' }, `${s.pos}  `), s.def),
        s.example && h('p', { className: 'quote' }, marked(s.example, word)),
        h('p', { className: 'soft' }, whereText(word)),
        word.metIn && h('p', {}, h('strong', {}, 'You met it: '), marked(word.metIn, word))),
      h('div', { className: 'block' },
        h('h3', {}, petals === 0 ? 'Use it to open its blossom' : petals < growth.PETALS ? `${petals} of ${growth.PETALS} petals open` : 'In full blossom'),
        useForm([word], 'Save my sentence', () => {
          if (state.mission?.ids.length === 1 && state.mission.ids[0] === word.id) state.mission.done = true;
        }),
        word.uses.length ? h('ul', { className: 'uses' }, word.uses.slice().reverse().map((u) => h('li', { className: 'quote' }, marked(u.text, word), h('time', { dateTime: u.date }, niceDate(u.date))))) : null),
      nearby.length ? h('div', { className: 'block' },
        h('h3', {}, 'Could grow beside it'),
        h('div', { className: 'chips' }, nearby.map((w) => button(w, () => lookUp(w), 'quiet')))) : null,
      originBlock(word),
      h('div', { className: 'block' }, h('details', {},
        h('summary', {}, 'Move or change'),
        h('div', {}, h('label', { htmlFor: 'bough' }, 'Bough'), bough),
        word.senses.length > 1 ? h('div', {}, h('label', { htmlFor: 'sense' }, 'Meaning'), sensePick) : null,
        h('p', { className: 'soft' }, 'Definitions and origins from ', h('a', { href: `https://en.wiktionary.org/wiki/${encodeURIComponent(word.id)}`, target: '_blank', rel: 'noopener', style: 'color:inherit' }, 'Wiktionary'), ', CC BY-SA.'),
        removing)),
    ];
  }

  // ---------- A round of practice

  function startRound(words) {
    const box = $('practice');
    const queue = words.map((w) => ({ id: w.id, retry: false, meet: !growth.isStarted(w) }));
    const total = queue.length;
    const missed = new Set();
    let settled = 0;

    const frame = (...children) => {
      box.replaceChildren(h('div', { className: 'round' },
        h('div', { className: 'round-bar' },
          h('div', { className: 'pips', role: 'img', 'aria-label': `${settled} of ${total} done` }, Array.from({ length: total }, (_, i) => h('i', { className: i < settled ? 'done' : '' }))),
          button('Stop here', () => box.close(), 'text')),
        ...children));
    };

    function next() {
      const item = queue.shift();
      if (!item) return finish();
      const word = find(item.id);
      if (!word) return next();
      if (item.meet) return meet(word, item);
      ask(word, item);
    }

    function meet(word, item) {
      const s = practice.sense(word);
      const go = button('Got it', () => {
        // Ask after something else has had a chance to push it out of mind.
        queue.splice(Math.min(2, queue.length), 0, { ...item, meet: false });
        next();
      });
      frame(
        h('p', { className: 'soft' }, 'A bud is opening'),
        h('h2', { className: 'headword' }, word.text), sayLine(word),
        h('p', { className: 'def' }, s.pos && h('span', { className: 'pos' }, `${s.pos}  `), s.def),
        word.origin && h('p', { className: 'soft' }, word.origin),
        h('p', {}, whereText(word)),
        h('div', { className: 'actions' }, go));
      go.focus();
    }

    function settle(word, item, ok) {
      if (!item.retry) {
        growth.answer(word, ok, today());
        save();
      }
      if (ok) settled++;
      else {
        missed.add(word.id);
        queue.push({ id: word.id, retry: true, meet: false });
      }
    }

    function verdict(word, ok, text, children = []) {
      const go = button(queue.length ? 'Next' : 'Finish', next);
      const s = practice.sense(word);
      const node = h('div', { className: 'round', role: 'status' },
        h('p', { className: `verdict${ok ? ' good' : ''}` }, text), children,
        !ok && h('p', { className: 'def' }, h('strong', {}, word.text), ': ', s.def),
        !ok && word.parent && find(word.parent) && h('p', { className: 'soft' }, whereText(word)),
        h('div', { className: 'actions' }, go));
      box.firstChild.append(node);
      go.focus();
      node.scrollIntoView({ block: 'nearest' });
    }

    function ask(word, item) {
      const q = practice.question(word, state.words);
      if (q.kind === 'choose') {
        const buttons = q.options.map((text, i) => button(text, () => {
          const ok = i === q.answer;
          buttons.forEach((b, j) => {
            b.disabled = true;
            if (j === q.answer) b.classList.add('correct');
          });
          if (!ok) buttons[i].classList.add('missed');
          settle(word, item, ok);
          verdict(word, ok, ok ? 'Yes.' : 'Not that one. It will come round again.');
        }, 'quiet'));
        frame(h('h2', { className: 'headword' }, word.text), sayLine(word), h('div', { className: 'options' }, buttons));
        buttons[0].focus();
        return;
      }
      const input = h('input', { 'aria-label': 'The word', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, maxLength: 80 });
      const hint = h('p', { className: 'soft' });
      const submit = h('button', { type: 'submit' }, 'Check');
      const help = button('Give me a hint', () => {
        const a = q.answers[0];
        hint.textContent = `Starts with “${a.slice(0, a.length > 6 ? 2 : 1)}”, ${a.length} characters.`;
        help.remove();
        input.focus();
      }, 'text');
      const giveUp = button('Show me', () => done('wrong'), 'text');
      const done = (result) => {
        const ok = result !== 'wrong';
        [input, submit].forEach((n) => (n.disabled = true));
        help.remove();
        giveUp.remove();
        settle(word, item, ok);
        verdict(word, ok, result === 'right' ? 'Yes.' : result === 'close' ? `Yes, with one slip. It is spelt ${q.answers[0]}.` : 'It will come round again.');
      };
      const form = h('form', { className: 'stack', onsubmit(e) {
        e.preventDefault();
        if (input.disabled) return;
        if (!input.value.trim()) return input.focus();
        done(practice.check(input.value, q.answers));
      } }, input, hint, h('div', { className: 'actions' }, submit, help, giveUp));
      frame(
        h('h2', {}, q.kind === 'gap' ? 'Fill the gap' : 'Which word is this?'),
        q.kind === 'gap' ? [h('p', { className: 'def' }, q.before, '_____', q.after), h('p', { className: 'soft' }, q.def)] : h('p', { className: 'def' }, q.def),
        form);
      input.focus();
    }

    function finish() {
      const knew = total - missed.size;
      const go = button('Back to the tree', () => box.close());
      frame(
        h('h2', {}, missed.size ? `${knew} of ${total} first time` : 'All of them, first time'),
        missed.size ? h('p', {}, `Back tomorrow: ${[...missed].join(', ')}.`) : null,
        state.mission && !state.mission.done && state.mission.date === today()
          ? h('p', {}, `One thing left worth doing: use ${state.mission.ids.join(' and ')} in a sentence today.`) : null,
        h('div', { className: 'actions' }, go));
      box.querySelector('.round-bar button').remove();
      go.focus();
    }

    next();
    box.showModal();
    box.querySelector('.round > :not(.round-bar) button, .round input')?.focus();
  }
  $('practice').addEventListener('close', () => {
    $('practice').replaceChildren();
    show({ kind: 'today' });
  });

  // ---------- Keeping up with the world outside

  let lastDay = today();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && today() !== lastDay && !$('practice').open) {
      lastDay = today();
      render();
    }
  });
  // Another tab changed the tree.
  window.addEventListener('storage', (e) => {
    if (e.key !== store.KEY || $('practice').open) return;
    state = store.load();
    render();
  });
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawTree, 120);
  });

  render();
  centreTrunk();
  document.fonts?.ready.then(() => $('word').value || $('word').focus({ preventScroll: true }));
})();
