// When words come back, how they grow, and how much is asked of you in a day.
(function () {
  const E = (globalThis.Espalier ??= {});

  // Days until a word returns, by strength.
  const INTERVALS = [1, 1, 3, 7, 16, 35, 80];
  const MAX_STRENGTH = INTERVALS.length - 1;
  const ROUND_SIZE = 8;
  const PETALS = 5;

  function dayOf(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function addDays(day, n) {
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  const isStarted = (word) => Boolean(word.startedOn);
  const isDue = (word, today) => isStarted(word) && word.due <= today;
  const petals = (word) => Math.min(PETALS, word.uses.length);

  // A word can only grow once a day, however often it is seen.
  function grow(word, today) {
    if (word.grownOn === today) return;
    word.strength = Math.min(MAX_STRENGTH, word.strength + 1);
    word.grownOn = today;
    const due = addDays(today, INTERVALS[word.strength]);
    if (!word.due || due > word.due) word.due = due;
  }

  function answer(word, correct, today) {
    word.startedOn ||= today;
    if (correct) return grow(word, today);
    word.strength = Math.floor(word.strength / 2);
    word.grownOn = today;
    word.due = addDays(today, 1);
  }

  // Returns false if the word already has its petal for today.
  function use(word, text, today) {
    word.startedOn ||= today;
    grow(word, today);
    const already = word.uses.some((u) => u.date === today);
    if (already) return false;
    word.uses.push({ date: today, text });
    return true;
  }

  // Returning words first, longest-waiting first. New ones only fill the space
  // left over, so a busy week never turns into a pile.
  function round(words, pace, today) {
    const due = words
      .filter((w) => isDue(w, today))
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, ROUND_SIZE);
    const startedToday = words.filter((w) => w.startedOn === today).length;
    const room = Math.min(ROUND_SIZE - due.length, Math.max(0, pace - startedToday));
    const fresh = words
      .filter((w) => !isStarted(w))
      .sort((a, b) => a.addedAt - b.addedAt)
      .slice(0, room);
    return [...due, ...fresh];
  }

  E.growth = { INTERVALS, MAX_STRENGTH, ROUND_SIZE, PETALS, dayOf, addDays, isStarted, isDue, petals, answer, use, round };
})();
