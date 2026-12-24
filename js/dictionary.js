// Looks a word up. Definitions, near words and origins come from three free services;
// only the first is needed for a word to be planted.
(function () {
  const E = (globalThis.Espalier ??= {});
  const MAX_SENSES = 8;

  const clean = (text) => text.trim().replace(/\s+/g, ' ').replace(/[’]/g, "'").toLowerCase();
  const isWord = (text) => text.length <= 60 && /^\p{L}[\p{L}' -]*$/u.test(text);
  const unique = (list) => [...new Set(list)];

  async function getJson(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
    return res.json();
  }

  // mainPos is how the word is mostly used, so its commonest sense comes first.
  function parseEntries(entries, mainPos = '', text = '') {
    const senses = [];
    const synonyms = [];
    const antonyms = [];
    let phonetic = '';
    let audio = '';
    // Take meanings in turn from each part of speech, so a word with ten noun
    // meanings still shows its verb.
    const queues = [];
    for (const entry of entries) {
      phonetic ||= entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || '';
      audio ||= entry.phonetics?.find((p) => p.audio)?.audio || '';
      for (const m of entry.meanings || []) {
        synonyms.push(...(m.synonyms || []));
        antonyms.push(...(m.antonyms || []));
        queues.push(
          (m.definitions || []).map((d) => {
            synonyms.push(...(d.synonyms || []));
            antonyms.push(...(d.antonyms || []));
            return { pos: m.partOfSpeech || '', def: d.definition, example: d.example || '' };
          }),
        );
      }
    }
    queues.sort((a, b) => (b[0]?.pos === mainPos) - (a[0]?.pos === mainPos));
    while (senses.length < MAX_SENSES && queues.some((q) => q.length)) {
      for (const q of queues) if (q.length && senses.length < MAX_SENSES) senses.push(q.shift());
    }
    // "Something which is transient" explains nothing to someone asking what transient means.
    const circular = (x) => Boolean(text) && x.def.toLowerCase().split(/[^\p{L}'-]+/u).includes(text);
    senses.sort((a, b) => circular(a) - circular(b));
    if (audio.startsWith('//')) audio = `https:${audio}`;
    return {
      phonetic,
      audio,
      senses,
      synonyms: unique(synonyms.map(clean)),
      antonyms: unique(antonyms.map(clean)),
    };
  }

  const POS = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' };
  function parseDatamuseDefs(hit) {
    return (hit?.defs || []).slice(0, MAX_SENSES).map((d) => {
      const [pos, def] = d.split('\t');
      return { pos: POS[pos] || '', def: (def || '').trim(), example: '' };
    });
  }

  function parseRelated(hits) {
    const words = (hits || []).filter((h) => /^[a-z]+$/.test(h.word));
    const syn = (h) => Boolean(h.tags?.includes('syn'));
    // Without a single true synonym the rest are loose associations, not neighbours.
    const trusted = words.some(syn);
    const freq = (h) => Number(h.tags?.find((t) => t.startsWith('f:'))?.slice(2) || 0);
    return {
      related: words.map((h) => h.word).slice(0, 40),
      // Worth learning next: neither everyday nor so rare nobody would follow you.
      nearby: words
        .filter((h) => trusted && h.word.length > 4 && freq(h) > 0.08 && freq(h) < 12)
        .sort((a, b) => syn(b) - syn(a))
        .map((h) => h.word)
        .slice(0, 12),
    };
  }

  // "simple past of run" is not worth a leaf of its own; "run" is.
  function baseForm(senses) {
    const first = senses[0]?.def || '';
    const m = first.match(/\b(?:plural|past|participle|tense|form|comparative|superlative|indicative)\b.*\bof (?:the verb )?([\p{L}'-]+)\W*$/iu);
    return m ? m[1].toLowerCase() : '';
  }

  function parseOrigin(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('style, sup, script').forEach((n) => n.remove());
    let english = false;
    let etymology = false;
    for (const node of doc.querySelectorAll('h2, h3, h4, p')) {
      if (node.tagName === 'H2') {
        if (english) return '';
        english = node.textContent.trim() === 'English' || node.id === 'English';
      } else if (node.tagName !== 'P') {
        etymology = english && node.textContent.trim().startsWith('Etymology');
      } else if (etymology) {
        const text = node.textContent.replace(/\s+/g, ' ').trim();
        if (text) return shorten(text, 300);
      }
    }
    return '';
  }

  function shorten(text, max) {
    if (text.length <= max) return text;
    const cut = text.slice(0, max);
    const stop = cut.lastIndexOf('. ');
    return stop > max / 3 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
  }

  // '' means Wiktionary has none; null means it could not be asked, so ask again another day.
  async function origin(text) {
    try {
      const page = await getJson(`https://en.wiktionary.org/w/api.php?action=parse&prop=text&format=json&origin=*&redirects=1&page=${encodeURIComponent(text)}`);
      return page?.parse ? parseOrigin(page.parse.text['*']) : '';
    } catch {
      return null;
    }
  }

  async function lookUp(input) {
    const text = clean(input);
    const q = encodeURIComponent(text);
    const [main, exact, near, from] = await Promise.allSettled([
      getJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${q}`),
      getJson(`https://api.datamuse.com/words?sp=${q}&md=dp&max=1`),
      getJson(`https://api.datamuse.com/words?ml=${q}&md=f&max=60`),
      origin(text),
    ]);

    const hit = exact.value?.[0]?.word === text ? exact.value[0] : null;
    const mainPos = POS[hit?.tags?.find((t) => POS[t])] || '';
    const entry = main.value ? parseEntries(main.value, mainPos, text) : { phonetic: '', audio: '', senses: [], synonyms: [], antonyms: [] };
    if (!entry.senses.length) entry.senses = parseDatamuseDefs(hit);

    if (!entry.senses.length) {
      // Only call it "not a word" if a dictionary actually said so.
      if (main.status === 'rejected') throw new Error('offline');
      const [spelt, begins] = await Promise.allSettled([
        getJson(`https://api.datamuse.com/words?sl=${q}&max=6`),
        getJson(`https://api.datamuse.com/sug?s=${q}&max=6`),
      ]);
      const guesses = [...(begins.value || []), ...(spelt.value || [])].map((h) => h.word);
      return { found: false, text, suggestions: unique(guesses).filter((w) => w !== text && isWord(w)).slice(0, 6) };
    }

    return {
      found: true,
      text,
      base: hit?.defHeadword?.toLowerCase() || baseForm(entry.senses),
      ...entry,
      ...parseRelated(near.value),
      origin: from.value,
    };
  }

  E.dictionary = { clean, isWord, lookUp, origin, parseEntries, parseRelated, parseDatamuseDefs, baseForm, shorten };
})();
