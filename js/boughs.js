// Decides where a word belongs: which bough, and next to which word you already know.
(function () {
  const E = (globalThis.Espalier ??= {});

  // Entries of five or more letters match as prefixes. Shorter ones match whole words
  // and their plain endings, so that "star" does not claim "start".
  const BOUGHS = [
    { id: 'time', name: 'Time and change', keys: 'time day year age ages old new moment brief short-lived tempor perman etern last lasting begin start end ending change chang becom season histor ancient modern former futur past present sudden gradual quick fast slow delay early late soon final transi fleet perpet endur contin period duration obsol renew decay' },
    { id: 'feeling', name: 'Feeling', keys: 'feel emotion sad happy happi joy grief sorrow anger angry fear afraid love hate desir longing yearn wistful pensive pleas delight melanch anxi worr calm peace content excit enthus passion hope despair mood miser cheer gloom nostalg envy jealous affection comfort distress lonel regret shame glad mourn irrit annoy bliss' },
    { id: 'mind', name: 'Mind and knowing', keys: 'mind think thought idea know knowledge understand reason logic intellig clever wise wisdom learn study belie opinion doubt certain confus puzzl mystery obscur theor concept imagin dream memor remember forget perceiv judg insight curios ignor stupid foolish scholar analy consider conscious intuit clear clarity evident obvious ambigu philosoph mental' },
    { id: 'speech', name: 'Speech and story', keys: 'speak speech spoken talk word words say said language express expression convers write writing written story tell express voice discuss argu eloqu verbal languag phrase name call describ explain statement remark utter articul concise terse chatter silent rhetor poem poet literar satir gossip quarrel comment critic' },
    { id: 'people', name: 'People and character', keys: 'person people someone friend famil social societ character behav manner polite rude shy bold brave coward gener selfish humble modest proud pride arrog stubborn lazy dilig careful careless polit sociab gregar outgoing reserv personal tempera diligen industrious persist determin resil courag kind kindness companion charm eager attent guest host' },
    { id: 'right', name: 'Right and wrong', keys: 'moral ethic good evil bad wrong right virtu vice honest dishon truth true false lie lies liar deceiv decei decept fraud trick cheat pretend hypocr just justice fair guilt blame innocen sin wicked cruel mercy forgiv duty honor honour sincer genuin fake corrupt loyal betray trust faith crime harm' },
    { id: 'power', name: 'Power and conflict', keys: 'power control rule ruler govern authori law legal war battle fight attack defen enemy conflict violen force strong strength weak domin command obey rebel oppos hostil aggress conquer victor defeat win influenc king politic militar threat danger destroy ruin submit resist compet destruct' },
    { id: 'nature', name: 'Nature and place', keys: 'nature natural earth land sea ocean water river mountain hill forest tree plant flower animal bird insect fish weather rain breeze storm snow cloud sky sun sunlight moon star stars night dark light place region country city house home room build street road field wood woods garden wild leaf leaves geograph' },
    { id: 'senses', name: 'Senses and beauty', keys: 'see sight look appear visib sound hear loud quiet noise music smell scent fragran odor odour touch soft smooth rough colour color bright shin glow sparkl beaut ugly eleg grace pretty decorat ornat art artist style pleasant harmon sweet sour texture shape pattern delicate melod radian lumin' },
    { id: 'body', name: 'Body and appetite', keys: 'body bodily head hand face eye eyes skin blood heart health healthy ill illness disease sick medic pain wound sleep sleepy tired fatigu energy food eat eating drink hungry hunger taste flavour flavor cook meal sexual birth death dead die dying drunk strength lethar appetit exhaust' },
    { id: 'amount', name: 'Size and amount', keys: 'size large big huge small tiny little great amount number numer many few much more most less quantity abund plenti scarce lack rare empty whole extrem excess enough suffic wide narrow length money wealth rich poor cost expens cheap valu wast measure degree common ubiquit everywhere enorm immens unlimited' },
    { id: 'doing', name: 'Movement and making', keys: 'move movement motion walk run running go going travel journey wander carry throw push pull turn rise fall make making made creat work working labor labour tool use used put join connect separat break cut hold fix repair produc act action activit perform effort attempt practic skill skilful easy difficult precis method order arrang organi combin mix gather collect' },
    { id: 'odds', name: 'Odds and ends', keys: '' },
  ].map((b) => ({ ...b, keys: b.keys.split(' ').filter(Boolean) }));

  const ENDING = /^(?:s|es|d|ed|ing|ly|y|ful|less|ness|er)?$/;
  const matches = (token, key) => token.startsWith(key) && (key.length > 4 || (key.length === 4 ? ENDING.test(token.slice(4)) : token === key));

  const STOP = new Set('a an the of to in on or and for with by as is be are was from that which who it its at not one very having being any other some such than into than used usually especially often something someone somebody state quality act manner person thing used can may has have more most make made cause'.split(' '));

  const tokens = (text) => (text || '').toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) || [];
  const contentWords = (text) => new Set(tokens(text).filter((t) => t.length > 3 && !STOP.has(t)));
  const definition = (word) => word.senses[word.sense]?.def || '';
  const has = (list, text) => (list || []).includes(text);
  const shared = (a, b) => (a || []).filter((x) => has(b, x));

  function classify(word) {
    const evidence = [
      [tokens(definition(word)), 3],
      [word.synonyms || [], 2],
      [word.related || [], 0.6],
    ];
    let best = { id: 'odds', score: 1.5 };
    for (const bough of BOUGHS) {
      let score = 0;
      for (const [list, weight] of evidence) {
        for (const token of list) {
          if (bough.keys.some((k) => matches(token, k))) score += weight;
        }
      }
      if (score > best.score) best = { id: bough.id, score };
    }
    return best.id;
  }

  function sameFamily(a, b) {
    let n = 0;
    while (n < a.length && a[n] === b[n]) n++;
    return n >= 5 && n >= Math.min(a.length, b.length) * 0.7;
  }

  // How closely two words are tied, with a reason worth reading.
  function relation(a, b) {
    if (has(a.antonyms, b.id) || has(b.antonyms, a.id)) return { score: 6, why: 'its opposite' };
    if (has(a.synonyms, b.id) || has(b.synonyms, a.id)) return { score: 6, why: 'a near twin in meaning' };
    if (sameFamily(a.id, b.id)) return { score: 5, why: 'the same word family' };
    const syn = shared(a.synonyms, b.synonyms);
    const rel = shared(a.related, b.related);
    const defA = contentWords(definition(a));
    const def = [...contentWords(definition(b))].filter((t) => defA.has(t));
    const direct = has(a.related, b.id) || has(b.related, a.id) ? 3 : 0;
    const score = direct + syn.length * 1.5 + rel.length * 0.6 + def.length;
    const bridge = syn[0] || rel[0];
    const why = bridge ? `both close to “${bridge}”` : direct ? 'a related meaning' : `both about “${def[0]}”`;
    return { score, why };
  }

  function closest(word, others) {
    let best = null;
    for (const other of others) {
      if (other.id === word.id) continue;
      const r = relation(word, other);
      if (r.score >= 3 && (!best || r.score > best.score)) best = { id: other.id, ...r };
    }
    return best;
  }

  // A branch keeps one bough: whichever its first word is on.
  function boughOf(word, byId) {
    const seen = new Set();
    let w = word;
    while (w.parent && byId.has(w.parent) && !seen.has(w.id)) {
      seen.add(w.id);
      w = byId.get(w.parent);
    }
    return BOUGHS.some((b) => b.id === w.bough) ? w.bough : 'odds';
  }

  function place(word, others) {
    const near = closest(word, others);
    if (near) {
      const byId = new Map(others.map((w) => [w.id, w]));
      return { parent: near.id, why: near.why, bough: boughOf(byId.get(near.id), byId) };
    }
    return { parent: null, why: '', bough: classify(word) };
  }

  const nameOf = (id) => BOUGHS.find((b) => b.id === id)?.name || 'Odds and ends';

  E.boughs = { BOUGHS, classify, relation, closest, boughOf, place, nameOf };
})();
