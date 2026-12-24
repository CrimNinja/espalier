// Questions, daily missions, and recognising a word inside a sentence.
(function () {
  const E = (globalThis.Espalier ??= {});

  // Words worth having, all usable in ordinary conversation. Also supplies
  // wrong answers while the tree is small.
  const STARTERS = [
    ['candid', 'adjective', 'Open and honest, even when it is awkward.'],
    ['meander', 'verb', 'To wander along a winding path without hurry.'],
    ['uncanny', 'adjective', 'Strange in a way that is hard to explain.'],
    ['quibble', 'verb', 'To argue over something trivial.'],
    ['serendipity', 'noun', 'Finding something good without looking for it.'],
    ['tenacious', 'adjective', 'Holding on firmly and refusing to give up.'],
    ['dwindle', 'verb', 'To become gradually smaller or fewer.'],
    ['gregarious', 'adjective', 'Fond of company.'],
    ['conundrum', 'noun', 'A confusing problem with no easy answer.'],
    ['placate', 'verb', 'To make someone less angry.'],
    ['ubiquitous', 'adjective', 'Seeming to be everywhere at once.'],
    ['lull', 'noun', 'A short quiet spell between busy ones.'],
    ['savour', 'verb', 'To enjoy slowly and completely.'],
    ['flippant', 'adjective', 'Not taking a serious thing seriously.'],
    ['banter', 'noun', 'Friendly teasing talk.'],
    ['mundane', 'adjective', 'Ordinary to the point of being dull.'],
    ['scrutinize', 'verb', 'To examine very closely.'],
    ['whimsical', 'adjective', 'Playful and a little odd.'],
    ['nuance', 'noun', 'A small difference that matters.'],
    ['fathom', 'verb', 'To understand after much thought.'],
    ['brisk', 'adjective', 'Quick and energetic.'],
    ['knack', 'noun', 'A natural skill for doing something.'],
    ['relish', 'verb', 'To take great pleasure in.'],
    ['pensive', 'adjective', 'Deep in quiet thought.'],
    ['ordeal', 'noun', 'A long and painful experience.'],
    ['embellish', 'verb', 'To add decoration or invented detail.'],
    ['frugal', 'adjective', 'Careful not to waste money.'],
    ['lucid', 'adjective', 'Clear and easy to understand.'],
    ['foible', 'noun', 'A small harmless weakness of character.'],
    ['mollify', 'verb', 'To calm someone who is upset.'],
    ['resilient', 'adjective', 'Able to recover quickly after trouble.'],
    ['camaraderie', 'noun', 'Warm trust among people who do things together.'],
    ['procrastinate', 'verb', 'To keep putting off what should be done.'],
    ['ambivalent', 'adjective', 'Having mixed feelings.'],
    ['facade', 'noun', 'A front that hides what is behind it.'],
    ['bask', 'verb', 'To lie enjoying warmth or praise.'],
    ['succinct', 'adjective', 'Said in few words, and clearly.'],
    ['hiatus', 'noun', 'A pause in something that will go on later.'],
    ['coax', 'verb', 'To persuade gently and patiently.'],
    ['zealous', 'adjective', 'Full of eager energy for a cause.'],
  ].map(([id, pos, def]) => ({ id, pos, def }));

  const sense = (word) => word.senses[word.sense] || word.senses[0];
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Matches a word and its regular endings: carry, carries, carried, carrying.
  function pattern(text) {
    const w = escape(text);
    const forms = [`${w}(?:'s|e?s|e?d|ing|ly|e?r|e?st|ness)?`];
    const last = text.at(-1);
    if (last === 'e') forms.push(`${escape(text.slice(0, -1))}(?:ing|y|able|ation)`);
    if (last === 'y') forms.push(`${escape(text.slice(0, -1))}i(?:es|ed|er|est|ly|ness)`);
    if (/[^aeiouwxy]$/.test(text)) forms.push(`${w}${last}(?:ing|ed|er|est|y)`);
    return new RegExp(`(?<![\\p{L}])(?:${forms.join('|')})(?![\\p{L}])`, 'iu');
  }
  const contains = (sentence, text) => pattern(text).test(sentence);

  function blank(sentence, text) {
    const m = sentence.match(pattern(text));
    if (!m) return null;
    return { before: sentence.slice(0, m.index), after: sentence.slice(m.index + m[0].length), answer: m[0].toLowerCase() };
  }

  function hideWord(definition, text) {
    return definition.replace(new RegExp(pattern(text).source, 'giu'), '…');
  }

  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return row[b.length];
  }

  // 'right', 'close' (one slip in a longer word) or 'wrong'.
  function check(typed, answers) {
    const t = typed.trim().toLowerCase().replace(/’/g, "'");
    if (answers.includes(t)) return 'right';
    return t && answers.some((a) => a.length >= 6 && distance(t, a) === 1) ? 'close' : 'wrong';
  }

  function shuffle(list, random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function wrongMeanings(word, words, random) {
    const avoid = new Set([word.id, ...word.synonyms, ...word.related]);
    const { pos, def } = sense(word);
    // Skip relatives: their meanings could fairly be marked right.
    const own = words
      .filter((w) => !avoid.has(w.id) && w.parent !== word.id && word.parent !== w.id && !w.synonyms.includes(word.id) && !w.related.includes(word.id))
      .map((w) => ({ id: w.id, ...sense(w) }));
    const taken = new Set([...avoid, ...own.map((w) => w.id)]);
    const pool = [...shuffle(own, random), ...shuffle(STARTERS.filter((s) => !taken.has(s.id)), random)];
    const ranked = [...pool.filter((p) => p.pos === pos), ...pool.filter((p) => p.pos !== pos)];
    return [...new Set(ranked.map((p) => p.def))].filter((d) => d !== def).slice(0, 3);
  }

  // Easy questions first; typing from memory once a word has taken hold.
  function question(word, words, random = Math.random) {
    const { def, example } = sense(word);
    if (word.strength < 2) {
      const options = shuffle([def, ...wrongMeanings(word, words, random)], random);
      return { kind: 'choose', id: word.id, options, answer: options.indexOf(def) };
    }
    const sentences = [...word.uses.map((u) => u.text), word.metIn, example].filter((s) => s && blank(s, word.id));
    if (sentences.length && random() < 0.6) {
      const gap = blank(sentences[Math.floor(random() * sentences.length)], word.id);
      return { kind: 'gap', id: word.id, ...gap, def: hideWord(def, word.id), answers: [...new Set([gap.answer, word.id])] };
    }
    return { kind: 'recall', id: word.id, def: hideWord(def, word.id), answers: [word.id] };
  }

  const MISSIONS = [
    { id: 'message', text: 'Send someone a message today with this word in it.' },
    { id: 'saw', text: 'Describe something you saw today.' },
    { id: 'film', text: 'Sum up a film, book or game in one sentence.' },
    { id: 'person', text: 'Describe someone you know, without naming them.' },
    { id: 'grumble', text: 'Complain about something very small, very seriously.' },
    { id: 'opening', text: 'Write the first line of a novel.' },
    { id: 'child', text: 'Use it so that a ten-year-old could guess what it means.' },
    { id: 'headline', text: 'Write a newspaper headline about your day.' },
    { id: 'aloud', text: 'Say it out loud to someone, then note down what you said.' },
    { id: 'excuse', text: 'Invent an excuse for being late.' },
    { id: 'food', text: 'Review the last thing you ate.' },
    { id: 'pair', text: 'Get both words into one sentence.', pair: true },
  ];

  function hash(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return (h ^ (h >>> 15)) >>> 0;
  }

  // Least-used words come up first. The same day and turn always give the same mission.
  function mission(words, today, turn = 0) {
    if (!words.length) return null;
    const lastUse = (w) => w.uses.at(-1)?.date || '';
    const ranked = [...words].sort(
      (a, b) =>
        Boolean(b.startedOn) - Boolean(a.startedOn) ||
        a.uses.length - b.uses.length ||
        lastUse(a).localeCompare(lastUse(b)) ||
        a.addedAt - b.addedAt,
    );
    const pool = ranked.slice(0, 6);
    const start = hash(today) % pool.length;
    const word = pool[(start + turn) % pool.length];
    const kinds = MISSIONS.filter((m) => !m.pair || words.length >= 4);
    const kind = kinds[(hash(`${today}kind`) + turn) % kinds.length];
    const ids = [word.id];
    if (kind.pair) ids.push(ranked.filter((w) => w !== word)[hash(today + word.id) % (ranked.length - 1)].id);
    return { date: today, turn, kind: kind.id, ids, done: false };
  }
  const missionText = (id) => MISSIONS.find((m) => m.id === id)?.text || MISSIONS[0].text;

  E.practice = { STARTERS, sense, contains, blank, hideWord, check, question, mission, missionText, hash };
})();
