// The saved tree: one record in this browser, plus backup files.
(function () {
  const E = (globalThis.Espalier ??= {});
  const KEY = 'espalier';

  const empty = () => ({ app: 'espalier', version: 1, pace: 3, words: [], waiting: [], mission: null, backedUpOn: '' });

  const str = (v) => (typeof v === 'string' ? v : '');
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  const day = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : '');

  function tidyWord(w) {
    const senses = (Array.isArray(w?.senses) ? w.senses : [])
      .filter((x) => str(x?.def))
      .map((x) => ({ pos: str(x.pos), def: x.def, example: str(x.example) }));
    if (!str(w?.id) || !senses.length) return null;
    const startedOn = day(w.startedOn);
    return {
      id: w.id, text: str(w.text) || w.id, phonetic: str(w.phonetic), audio: str(w.audio).startsWith('https://') ? w.audio : '',
      sense: senses[w.sense] ? w.sense : 0, senses,
      synonyms: list(w.synonyms), antonyms: list(w.antonyms), related: list(w.related), nearby: list(w.nearby),
      origin: w.origin === null ? null : str(w.origin), metIn: str(w.metIn), bough: str(w.bough), parent: str(w.parent) || null, why: str(w.why),
      addedAt: Number(w.addedAt) || 0,
      strength: Math.min(E.growth.MAX_STRENGTH, Math.max(0, Math.floor(Number(w.strength)) || 0)),
      startedOn, due: day(w.due) || startedOn, grownOn: day(w.grownOn),
      uses: (Array.isArray(w.uses) ? w.uses : []).filter((u) => day(u?.date) && str(u.text)).map((u) => ({ date: u.date, text: u.text })),
    };
  }

  function parse(json) {
    const raw = JSON.parse(json);
    if (raw?.app !== 'espalier' || !Array.isArray(raw.words)) throw new Error('This is not an Espalier backup.');
    const words = [...new Map(raw.words.map(tidyWord).filter(Boolean).map((w) => [w.id, w])).values()];
    const ids = new Set(words.map((w) => w.id));
    for (const w of words) if (!ids.has(w.parent)) w.parent = null;
    const m = raw.mission;
    const missionOk = day(m?.date) && Array.isArray(m.ids) && m.ids.length && m.ids.every((id) => ids.has(id));
    return {
      ...empty(),
      pace: [1, 3, 5].includes(raw.pace) ? raw.pace : 3,
      words,
      waiting: list(raw.waiting),
      mission: missionOk ? { date: m.date, turn: Number(m.turn) || 0, kind: str(m.kind), ids: m.ids, done: Boolean(m.done) } : null,
      backedUpOn: day(raw.backedUpOn),
    };
  }

  function load() {
    const saved = localStorage.getItem(KEY);
    if (!saved) return empty();
    try {
      return parse(saved);
    } catch {
      // Keep whatever was there rather than overwriting it with an empty tree.
      localStorage.setItem(`${KEY}-damaged-${Date.now()}`, saved);
      return empty();
    }
  }
  const save = (state) => localStorage.setItem(KEY, JSON.stringify(state));

  function remove(state, id) {
    const gone = state.words.find((w) => w.id === id);
    if (!gone) return;
    const byId = new Map(state.words.map((w) => [w.id, w]));
    const bough = E.boughs.boughOf(gone, byId);
    const kids = state.words.filter((w) => w.parent === id);
    const heir = gone.parent || kids[0]?.id;
    for (const kid of kids) {
      kid.bough = bough;
      kid.parent = kid.id === heir ? null : heir;
      kid.why = '';
    }
    state.words = state.words.filter((w) => w.id !== id);
    if (state.mission?.ids.includes(id)) state.mission = null;
  }

  E.store = { KEY, empty, parse, load, save, remove };
})();
