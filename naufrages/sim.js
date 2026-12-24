// Simulation pure : aucune référence à l'affichage. L'état est du JSON simple.
// Tous les réglages d'équilibrage sont dans CFG et DEF.
(function (root) {
  const N = 30, T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, ROCK: 5, POND: 6 };

  const CFG = {
    ticksPerDay: 24,
    start: { pop: 4, food: 4, water: 22, wood: 0, stone: 0 },
    need: { food: 1, water: 1 },          // par personne et par jour
    falcon: { speed: 3, rest: 5, view: 2.3 }, // faucon : cases par heure, repos entre deux vols, rayon découvert
    arrive: { base: 1, vigie: 1 },        // naufragés rejetés sur la plage après chaque tempête, et en plus avec une vigie
    berry: { max: 6, grow: 0.06, load: 3, pick: 6 }, // arbuste : baies, repousse par jour ; panier et heures par baie d'un bras libre
    starve: 22, thirst: 34, heal: 9,      // points de santé par jour
    stormEvery: 8, stormHours: 9,
    stormBreak: 0.14, stormBreakGrow: 0.04, // risque de casse par bâtiment
    treeShield: 0.07, treeShieldMax: 0.7, // un arbre proche protège du vent
    stormHurt: 75, stormHurtRand: 50,      // dégâts par personne sans abri : 75 + hasard x 50, donc 1 chance sur 2 de mourir en pleine santé
    // sangliers : première attaque, combien, santé, morsure par heure, part reçue par un soldat, coup d'un soldat et d'un civil mordu, viande, heures avant de repartir
    beast: { first: 11, per: 4, max: 8, hp: 60, bite: 12, armor: .5, hit: 30, fist: 5, meat: 3, stay: 14, pace: .85, warn: 1, warnVigie: 2 },
    stormSpoil: 0.05,                     // part de nourriture perdue, x force
    ship: { wood: 34, food: 24 }, fireWood: 4, // l'introduction : ce qu'on sauve du bateau en un seul voyage, et le bois du premier feu
    // Niveaux 1, 2, 3 : vitesse de travail, réserve, places de travail en plus, lits d'un abri, risque de casse
    levels: { speed: [1, 1.25, 1.5], store: [50, 80, 120], crew: [0, 1, 2], beds: [4, 6, 8], risk: [1, .7, .5], cost: [{ wood: 10, stone: 5 }, { wood: 20, stone: 15 }], work: [2, 4] },
// Âges : le feu de camp devient cabane puis grande maison. Chaque âge débloque des bâtiments (DEF.age) et le niveau suivant des autres.
    ages: [
      { name: 'Campement', home: 'Feu de camp', beds: 2 },
      { name: 'Hameau', home: 'Cabane', beds: 4, cost: { wood: 20, food: 8 }, work: 2.5 },
      { name: 'Village', home: 'Grande maison', beds: 6, cost: { wood: 40, stone: 15, food: 15 }, work: 5, need: { abri: 2, pierre: 1, potager: 1, vigie: 1, caserne: 1 } },
    ],
    treeWood: 15, rockStone: 40, regrow: 0.012,
    pondMax: 260, pondRain: 0.15, ponds: 7, // point d'eau : capacité, part rendue par une tempête, nombre sur l'île
fishMin: 70,                          // poissons du plus petit banc ; ils ne se renouvellent pas
    boat: ['la coque', 'le pont et le mât', 'les voiles'], provisions: 3, // le bateau : toujours les mêmes étapes ; vivres par passager pour partir
    razeWork: 0.4, razeCost: 2, repairWork: 1.5, walk: 1.5, loaded: 0.5, crewMax: 4,       // 4 personnes au plus par chantier
  };

  const DEF = {
    camp:   { name: 'Feu de camp', max: 0 },
    wreck:  { name: 'Bateau échoué', max: 4 }, // n'existe que pendant l'introduction
    abri:   { name: 'Abri', max: 0, cost: { wood: 10 }, work: 3, beds: 4, on: [T.SAND, T.GRASS], text: 'Protège 4 personnes pendant les tempêtes.' },
    peche:  { name: 'Pêcherie', max: 2, cost: { wood: 8 }, work: 2.5, make: { food: 1 },
      load: 5, chop: 4, // poissons portés par voyage, heures par poisson
      coast: 1, on: [T.SAND, T.GRASS], text: 'Au bord de l’eau. 2 cannes et une réserve de 50 poissons. Chacun va au banc le plus proche et rapporte jusqu’à 5 poissons. Un banc vidé ne se repeuple pas : il faudra en trouver d’autres.' },
    eau:    { name: 'Collecteur', max: 2, cost: { wood: 8 }, work: 2.5, make: { water: 1 },
      load: 5, chop: 2.6, // litres portés par voyage, heures par litre
      on: [T.SAND, T.GRASS], text: '2 seaux et une réserve de 50 eau. Chacun va remplir son seau au point d’eau douce le plus proche et rapporte 5 eau. Un point d’eau s’épuise : une tempête n’en rend qu’un peu.' },
    bois:   { name: 'Bûcherons', max: 2, cost: { wood: 6 }, work: 2, make: { wood: 1 },
      load: 5, chop: 2.5, // bûches portées par voyage, heures de coupe par bûche
      on: [T.SAND, T.GRASS], text: '2 haches et une réserve de 50 bois. Chacun va couper à l’arbre le plus proche et rapporte jusqu’à 5 bûches sur son dos : plus c’est loin, plus c’est lent.' },
    pierre: { name: 'Carrière', age: 1, max: 2, cost: { wood: 10 }, work: 3, make: { stone: 1 },
      load: 5, chop: 5, // pierres portées par voyage, heures par pierre
      on: [T.SAND, T.GRASS], text: '2 pioches et une réserve de 50 pierre. Chacun va au rocher le plus proche et rapporte jusqu’à 5 pierres sur son dos. Les rochers ne repoussent pas.' },
    potager:{ name: 'Potager', age: 1, max: 2, cost: { wood: 8, stone: 6 }, work: 4, make: { food: 3.5 }, use: { water: 1.5 }, on: [T.GRASS], text: 'La seule nourriture qui ne s’épuise pas, mais il consomme de l’eau. Réserve de 50.' },
    vigie:  { name: 'Vigie', age: 1, one: 1, max: 1, cost: { wood: 12 }, work: 3, explore: 1, on: [T.SAND, T.GRASS, T.ROCK], text: 'L’éclaireur lâche son faucon vers la brume la plus proche. Il découvre un coin de l’île, puis revient : plus c’est loin, plus c’est long. Avec une vigie, un naufragé de plus vous rejoint après chaque tempête. ' },
    caserne:{ name: 'Caserne', age: 1, max: 2, cost: { wood: 15, stone: 5 }, work: 3, on: [T.SAND, T.GRASS], text: '2 soldats. Quand des sangliers attaquent, ils courent au plus proche et le combattent. Ils ne produisent rien.' },
    chantier:{ name: 'Chantier naval', age: 2, one: 1, max: 0, cost: { wood: 20, stone: 10 }, work: 7, coast: 1, on: [T.SAND], text: 'Sur une plage. Construit le bateau en 3 étapes : la coque, le pont et le mât, les voiles. Fini, il emmène tout le monde. ',
      section: { wood: 40, stone: 10, work: 9 } },
  };
  const NAMES = 'Awa,Basile,Chloé,Diego,Elsa,Farid,Gaia,Hugo,Inès,Jonas,Kenza,Louis,Maya,Noé,Olga,Pablo,Rosa,Sami,Tess,Ugo,Vera,Wen,Yara,Zoé,Anton,Bintou,Clara,Driss,Emil,Fleur,Goran,Hana,Ivan,Jade,Karl,Lina,Milo,Nora,Omar,Prune'.split(',');

  const idx = (x, y) => y * N + x, X = i => i % N, Y = i => (i / N) | 0;
  const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const dist = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b));
  function rnd(s) { let t = s.r = (s.r + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function near(i, r) { const o = [], x0 = X(i), y0 = Y(i), k = Math.ceil(r); for (let y = y0 - k; y <= y0 + k; y++) for (let x = x0 - k; x <= x0 + k; x++) if (inb(x, y) && Math.hypot(x - x0, y - y0) <= r + .01) o.push(idx(x, y)); return o; }
  const at = (s, i) => s.b.find(b => b.i === i);
  const log = (s, m, k) => { s.log.push({ d: day(s), m, k: k || '' }); if (s.log.length > 60) s.log.shift(); };
  const day = s => Math.floor(s.tick / CFG.ticksPerDay) + 1;

  function noise(s) { const g = Array.from({ length: 100 }, () => rnd(s)); return (x, y) => { x /= 4; y /= 4; const a = x | 0, b = y | 0, u = x - a, v = y - b, f = t => t * t * (3 - 2 * t), G = (p, q) => g[(q * 10 + p) % 100]; return (G(a, b) * (1 - f(u)) + G(a + 1, b) * f(u)) * (1 - f(v)) + (G(a, b + 1) * (1 - f(u)) + G(a + 1, b + 1) * f(u)) * f(v); }; }

  function create(seed) {
    for (let k = 0; ; k++) { const s = tryCreate((seed + k * 7919) | 0); if (s) { s.seed = seed; return s; } }
  }
  function tryCreate(seed) {
    const s = { v: 1, r: seed, tick: 0, t: [], q: [], seen: [], stump: [], cache: [], b: [], p: [], nid: 1, met: 0, res: null, storms: 0, stormEnd: -1, offer: 0, offerAt: -1, sections: 0, secProg: 0, secPaid: false, intro: 1, over: null, log: [], dead: 0 };
    const h = noise(s), m = noise(s), k = noise(s);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d = Math.hypot((x - 14.5) / 13.6, (y - 14.5) / 12.6), e = 1.02 - d + (h(x, y) - .5) * .62;
      let t = e < .06 ? T.DEEP : e < .2 ? T.SHALLOW : e < .34 ? T.SAND : T.GRASS;
      if (t === T.GRASS) { if (k(x, y) > .73) t = T.ROCK; else if (m(x, y) > .5) t = T.FOREST; }
      s.t.push(t); s.q.push(t === T.FOREST ? CFG.treeWood : t === T.ROCK ? CFG.rockStone : 0); s.seen.push(0);
    }
    // plus grande terre d'un seul tenant
    const land = i => s.t[i] >= T.SAND, mark = Array(N * N).fill(0); let best = [];
    for (let i = 0; i < N * N; i++) if (land(i) && !mark[i]) { const c = [i]; mark[i] = 1; for (let j = 0; j < c.length; j++) for (const n of near(c[j], 1)) if (land(n) && !mark[n]) { mark[n] = 1; c.push(n); } if (c.length > best.length) best = c; }
    if (best.length < 260) return null;
    const keep = new Set(best); for (let i = 0; i < N * N; i++) if (land(i) && !keep.has(i)) { s.t[i] = T.SHALLOW; s.q[i] = 0; }
    // départ : une plage du sud, près d'herbe, d'arbres et de rochers
    const sands = best.filter(i => s.t[i] === T.SAND && Y(i) > 15 && near(i, 1).some(n => s.t[n] === T.SHALLOW) && near(i, 4).filter(n => s.t[n] === T.FOREST).length > 5 && near(i, 7).some(n => s.t[n] === T.ROCK) && near(i, 3).filter(n => s.t[n] === T.SAND || s.t[n] === T.GRASS).length > 12);
    if (!sands.length) return null;
    const c = sands[(rnd(s) * sands.length) | 0];
    const w = near(c, 3).filter(n => s.t[n] === T.SHALLOW).sort((a, b) => dist(b, c) - dist(a, c))[0];
    if (w == null) return null;
    const pond = near(c, 5).filter(n => s.t[n] === T.GRASS && dist(n, c) >= 2.5); if (!pond.length) return null;
    s.t[pond[(rnd(s) * pond.length) | 0]] = T.POND;
    const far = best.filter(i => s.t[i] === T.GRASS && dist(i, c) > 10); if (far.length < 12) return null;
    for (let j = 1, P = []; j < CFG.ponds; j++) for (let k = 0; k < 60; k++) { const f = far[(rnd(s) * far.length) | 0]; if (P.every(p => dist(p, f) > 5)) { P.push(f); s.t[f] = T.POND; break; } }
    const spots = best.filter(i => s.t[i] !== T.POND && s.t[i] !== T.ROCK && dist(i, c) > 8);
    for (let j = 0; j < 6; j++) { const a = spots[(rnd(s) * spots.length) | 0]; if (!s.cache.some(z => z.i === a)) s.cache.push({ i: a, k: ['stone', 'wood', 'food', 'stone', 'wood', 'food'][j], n: [12, 20, 14, 10, 24, 14][j] }); }
    s.res = { food: CFG.start.food, water: CFG.start.water, wood: CFG.start.wood, stone: CFG.start.stone };
    s.b.push({ id: s.nid++, k: 'camp', i: c, w: 0, todo: 0, up: 0, dmg: 0 }, { id: s.nid++, k: 'wreck', i: w, w: CFG.start.pop, todo: 0, up: 0, dmg: 0 });
    s.camp = c; for (const n of near(c, 6.5)) s.seen[n] = 1;
    for (let j = 0; j < CFG.start.pop; j++) addPerson(s, 90);
    s.p.forEach((p, n) => { const kind = n % 2 ? 'wood' : 'food'; p.x = p.ox = X(w); p.y = p.oy = Y(w); p.at = s.b[1].id; p.job = { b: s.b[1].id, st: 'hut', kind, load: CFG.ship[kind] / (CFG.start.pop / 2) }; });
    log(s, 'Quatre rescapés. Ils prennent tout ce qu’ils peuvent porter et gagnent la plage.', 'info');
    return s;
  }
  function addPerson(s, hp) { s.p.push({ id: s.met, n: NAMES[s.met % NAMES.length], hp, at: 0, site: 0, on: 0 }); s.met++; }

  const free = s => s.p.length - s.b.reduce((a, b) => a + b.w, 0);
  const works = b => !b.todo && !b.dmg && !b.raze;
  const L = CFG.levels, lvl = b => Math.min(2, b.up || 0), speedOf = b => L.speed[lvl(b)], bedsOf = b => b.k === 'camp' ? CFG.ages[lvl(b)].beds : b.k === 'abri' ? L.beds[lvl(b)] : 0;
  const age = s => lvl(s.b[0]), unlocked = (s, k) => (DEF[k].age || 0) <= age(s);
  const maxOf = b => { const m = DEF[b.k].max; return m > 1 && b.k !== 'wreck' ? m + L.crew[lvl(b)] : m; };
  const beds = s => s.b.reduce((a, b) => a + (works(b) ? bedsOf(b) : 0), 0);
  // Qui dort où : les plus faibles d'abord, abri par abri (même règle que pendant la tempête)
  // Pendant la tempête, chacun garde la place qu'il avait à son arrivée.
  function lodge(s) {
    if (s.lodged && s.tick < s.stormEnd) { const o = {}, inn = new Set(); for (const id in s.lodged) if (s.b.some(b => b.id == id)) { o[id] = s.p.filter(p => s.lodged[id].includes(p.id)); o[id].forEach(p => inn.add(p.id)); } return { by: o, out: s.p.filter(p => !inn.has(p.id)) }; }
    const q = [...s.p].sort((a, b) => a.hp - b.hp || a.id - b.id), o = {}; for (const b of s.b) if (bedsOf(b) && works(b)) o[b.id] = q.splice(0, bedsOf(b)); return { by: o, out: q }; }
  const eff = s => { const a = s.p.reduce((x, p) => x + p.hp, 0) / (s.p.length || 1); return Math.max(.4, Math.min(1, a / 60)); };
  const treesNear = (s, i) => near(i, 2).filter(n => s.t[n] === T.FOREST).length;
  const force = s => s.storms + 1;                     // force de la prochaine tempête
  const nextStorm = s => (s.storms + 1) * CFG.stormEvery - s.tick / CFG.ticksPerDay; // en jours
  function breakRisk(s, b) { if (b.k === 'camp' || b.k === 'wreck' || b.todo || b.raze) return 0; const base = CFG.stormBreak + CFG.stormBreakGrow * s.storms; return Math.min(.95, base * (1 - Math.min(CFG.treeShieldMax, treesNear(s, b.i) * CFG.treeShield)) * L.risk[lvl(b)]); }

  function why(s, k, i) { // raison du refus, ou ''
    const d = DEF[k]; if (!unlocked(s, k)) return 'Il faut d’abord ' + (d.age === 1 ? 'une cabane' : 'une grande maison'); if (!s.seen[i]) return 'Zone inexplorée';
    if (at(s, i)) return 'Case occupée';
    if (!d.on.includes(s.t[i])) return s.t[i] === T.FOREST ? 'Il y a des arbres ici' : 'Terrain inadapté';
    if (d.coast && !near(i, 1.5).some(n => s.t[n] <= T.SHALLOW)) return 'Doit toucher la mer';
    if (d.one && s.b.some(b => b.k === k)) return 'Il y en a déjà un exemplaire, un seul suffit';
    return '';
  }
  const can = (s, c) => Object.keys(c).every(k => !(k in s.res) || s.res[k] >= c[k]);
  const pay = (s, c) => { for (const k in c) take(s, k, c[k]); };

  // Filet de sécurité : sans camp, sans bois et sans bois à bord, le camp de bûcherons devient gratuit
  const costOf = (s, k) => k === 'bois' && !s.b.some(b => b.k === k) && s.res.wood + hold(s).wood + s.p.reduce((a, p) => a + (p.job && p.job.kind === 'wood' ? p.job.load : 0), 0) < DEF.bois.cost.wood ? {} : DEF[k].cost;
  function build(s, k, i) { const d = DEF[k], c = costOf(s, k); if (why(s, k, i) || !can(s, c)) return null; pay(s, c); const b = { id: s.nid++, k, i, w: 0, todo: d.work, up: 0, dmg: 0, paid: c.wood || 0 }; s.b.push(b); s.stump = s.stump.filter(z => z !== i); return b; }
  function assign(s, b, n) { const m = works(b) ? maxOf(b) : 0; n = Math.max(0, Math.min(m, n, b.w + free(s))); b.w = n; }
  // Améliorer : on paie, puis les bras libres viennent faire les travaux ; le bâtiment continue de tourner pendant ce temps
  const upCost = b => b.k === 'wreck' || b.k === 'chantier' || lvl(b) > 1 ? null : b.k === 'camp' ? CFG.ages[lvl(b) + 1].cost : L.cost[lvl(b)];
  const upWork = b => b.k === 'camp' ? CFG.ages[Math.min(2, lvl(b) + 1)].work : L.work[Math.min(1, lvl(b))];
  const upLocked = (s, b) => b.k !== 'camp' && lvl(b) >= age(s); // un bâtiment ne dépasse pas l'âge du village
  // Objectifs de bâtiments pour passer à l'âge suivant : [bâtiment, debout, demandé]
  const goals = s => Object.entries((CFG.ages[age(s) + 1] || {}).need || {}).map(([k, n]) => [k, Math.min(n, s.b.filter(b => b.k === k && works(b)).length), n]);
  const unmet = (s, b) => b.k === 'camp' && goals(s).some(g => g[1] < g[2]);
  const canUp = (s, b) => { const c = upCost(b); return !!c && !unmet(s, b) && !b.upg && works(b) && !upLocked(s, b) && can(s, c); };
  function prioritize(s, b) { const on = !b.prio; for (const z of s.b) delete z.prio; if (on) b.prio = 1; }
  // Le chantier naval n'a pas de niveaux : à la place, on y lance à la main chaque étape du bateau
  const canLaunch = (s, b) => b.k === 'chantier' && works(b) && !s.secPaid && !boatDone(s) && can(s, DEF.chantier.section);
  function launch(s, b) { if (!canLaunch(s, b)) return false; const c = DEF.chantier.section; pay(s, { wood: c.wood, stone: c.stone }); s.secPaid = true; s.secProg = 0; log(s, 'Bateau : on commence ' + CFG.boat[s.sections] + '.', 'info'); return true; }
  function upgrade(s, b) { if (!canUp(s, b)) return false; pay(s, upCost(b)); b.upg = upWork(b); return true; }
  // Démonter : un peu de bois, du temps, et des bras sur place. Un chantier pas encore fini s'annule, bois rendu.
  function raze(s, b) {
    if (b.k === 'camp' || b.k === 'wreck') return false;
    if (b.raze) { delete b.raze; return true; }
    if (b.todo) { s.res.wood += b.paid ?? DEF[b.k].cost.wood; s.b = s.b.filter(z => z !== b); return true; }
    if (s.res.wood < CFG.razeCost) return false;
    take(s, 'wood', CFG.razeCost); b.w = 0; b.dmg = 0; delete b.upg; b.raze = DEF[b.k].work * CFG.razeWork; return true;
  }
  function remove(s, b) { // fin du démontage : la réserve part dans les autres bâtiments qui ont de la place, le reste est perdu
    const r = STORE[b.k], n = b.st || 0; if (r) s.res[r] -= n; s.b = s.b.filter(z => z !== b); if (r) store(s, r, n);
  }
  // Après une tempête, des naufragés s'échouent sur une plage connue et rejoignent le camp à pied
  function land(s, n) {
    const f = field(s, s.camp), B = []; for (let i = 0; i < N * N; i++) if (s.t[i] === T.SAND && s.seen[i] && f.d[i] > 2.5 && f.d[i] < 11 && near(i, 1).some(m => s.t[m] === T.SHALLOW) && !at(s, i)) B.push(i);
    const i = B.length ? B[(rnd(s) * B.length) | 0] : s.camp;
    for (let j = 0; j < n; j++) { addPerson(s, 60); const p = s.p[s.p.length - 1]; p.x = p.ox = X(i); p.y = p.oy = Y(i); }
    s.landed = { i, tick: s.tick }; log(s, (n > 1 ? n + ' naufragés s’échouent' : 'Un naufragé s’échoue') + ' sur la plage et ' + (n > 1 ? 'rejoignent' : 'rejoint') + ' le camp.', 'good');
  }

  // Production par jour d'un bâtiment, telle qu'affichée et telle que simulée
  function flow(s, b) {
    const d = DEF[b.k], o = {}; if (!works(b) || !b.w) return o;
    const m = b.w * eff(s) * speedOf(b);
    if (d.make) for (const k in d.make) o[k] = d.make[k] * m;
    if (HUT[b.k]) { const t = nearest(s, b); o[HUT[b.k]] = !t || blocked(s, b) ? 0 : b.w * loadOf(b) * 24 / tripHours(s, b, t.d); }
    if (d.use) for (const k in d.use) o[k] = (o[k] || 0) - d.use[k] * b.w;
    return o;
  }
  // Pourquoi un bâtiment ne peut plus rien produire, ou ''
  function stalled(s, b) {
    if (!works(b)) return '';
    if (HUT[b.k]) return !nearest(s, b) ? { peche: 'plus de poissons', bois: 'plus d’arbres', pierre: 'plus de rochers', eau: 'points d’eau à sec' }[b.k] : blocked(s, b) ? 'réserve pleine' : '';
    if (b.k === 'potager' && s.res.water <= 0) return 'plus d’eau';
    if (b.k === 'potager' && blocked(s, b)) return 'réserve pleine';
    if (b.k === 'vigie' && !s.seen.includes(0)) return 'île explorée';
    return '';
  }
  // l'étape du bateau en cours est un chantier comme un autre : les bras libres s'en chargent
  const stage = (s, b) => b.k === 'chantier' && s.secPaid && !boatDone(s) ? DEF.chantier.section.work - s.secProg : 0;
  const pending = s => s.b.filter(b => b.dmg || b.todo || b.raze || b.upg || stage(s, b)).sort((a, b) => (b.dmg > 0) - (a.dmg > 0) || a.id - b.id);
  // ---- Positions : chacun a un poste (p.at), ou un site à construire (p.site), et s'y rend à pied ----
  const inStorm = s => s.tick < s.stormEnd;
  function post(s) { // attribue les personnes aux postes, en bougeant le moins de monde possible
    for (const p of s.p) if (p.x == null) { p.x = p.ox = X(s.camp); p.y = p.oy = Y(s.camp) + .5; }
    const want = {}, d2 = (p, i) => Math.hypot(p.x - X(i), p.y - Y(i));
    for (const b of s.b) if (b.w) want[b.id] = b.w;
    for (const p of s.p) if (p.at) { if (want[p.at] > 0) want[p.at]--; else p.at = 0; }
    const fill = (b, n, key) => { while (n-- > 0) { const c = s.p.filter(p => !p.at && (key === 'at' || !p.site)).sort((a, z) => d2(a, b.i) - d2(z, b.i))[0]; if (!c) return; c[key] = b.id; } };
    for (const b of s.b) if (want[b.id]) fill(b, want[b.id], 'at');
    // constructeurs : on finit ce qu'on a commencé, puis on va au plus proche ; un chantier prioritaire passe avant tout
    const J = pending(s), first = J.find(b => b.prio), cnt = {}; for (const b of J) cnt[b.id] = 0;
    for (const p of s.p) if (p.at) p.site = 0; else if (p.site) { if (cnt[p.site] == null || cnt[p.site] >= CFG.crewMax) p.site = 0; else cnt[p.site]++; }
    const go = (p, b) => { if (p.site) cnt[p.site]--; p.site = b.id; cnt[b.id]++; }, far = (p, b) => field(s, b.i).d[tile(p)];
    if (first) for (const p of s.p.filter(p => !p.at && p.site !== first.id).sort((a, z) => far(a, first) - far(z, first))) if (cnt[first.id] < CFG.crewMax) go(p, first);
    for (const p of s.p) if (!p.at && !p.site) { let best = null, q = 1e9; for (const b of J) if (cnt[b.id] < CFG.crewMax && far(p, b) < q) { q = far(p, b); best = b; } if (best) go(p, best); }
  }
  // Chemins à pied vers une case : distance et case suivante, en évitant l'eau autant que possible.
  // L'eau ne change jamais, donc on garde les résultats en mémoire (hors sauvegarde).
  const PATHS = new WeakMap();
  function field(s, to) {
    let m = PATHS.get(s.t); if (!m) PATHS.set(s.t, m = new Map()); if (m.has(to)) return m.get(to);
    const d = new Float32Array(N * N).fill(1e9), next = new Int16Array(N * N).fill(-1), q = [to]; d[to] = 0; next[to] = to;
    const cost = i => s.t[i] === T.DEEP ? 9 : s.t[i] === T.SHALLOW ? 4 : 1;
    for (let h = 0; h < q.length; h++) { const c = q[h], x = X(c), y = Y(c); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if ((u || v) && inb(x + u, y + v)) { const n = idx(x + u, y + v), e = d[c] + (u && v ? 1.414 : 1) * cost(c === to ? n : c); if (e < d[n] - 1e-4) { d[n] = e; next[n] = c; q.push(n); } } }
    const f = { d, next }; m.set(to, f); return f;
  }
  const tile = p => idx(Math.max(0, Math.min(N - 1, Math.round(p.x))), Math.max(0, Math.min(N - 1, Math.round(p.y))));
  function walkTo(s, p, to, h, slow = 1) { // marche au plus h heures ; renvoie le temps qui reste une fois arrivé, sinon 0
    const f = field(s, to), v = CFG.walk * slow;
    for (let k = 0; k < 40 && h > 1e-9; k++) {
      const c = tile(p), n = c === to ? to : f.next[c], dx = X(n) - p.x, dy = Y(n) - p.y, d = Math.hypot(dx, dy);
      if (n === to && d < 1e-6) return h;
      if (d > h * v) { p.x += dx / d * h * v; p.y += dy / d * h * v; return 0; }
      p.x = X(n); p.y = Y(n); h -= d / v;
    }
    return 0;
  }

  // ---- Bûcherons : prendre une hache, aller à l'arbre le plus proche, couper, rapporter ----
  const HUT = { bois: 'wood', peche: 'food', eau: 'water', pierre: 'stone' };
  const STORE = { ...HUT, potager: 'food' };        // le potager a une réserve aussi, mais on y travaille sur place      // cabanes à réserve, et ce qu'elles stockent
  const capOf = b => STORE[b.k] ? L.store[lvl(b)] : 0;
  const loadOf = b => DEF[b.k].load;

  // Bancs de poissons : dans l'eau peu profonde près du bord. q = poissons présents, max = capacité.
  function fish(s) {
    if (s.fish) return s.fish;
    const g = { r: (s.seed ?? s.r) ^ 0x51F15EED }, spots = []; s.fish = [];
    for (let i = 0; i < N * N; i++) if (s.t[i] === T.SHALLOW && !s.b.some(b => dist(b.i, i) < 1.5) && near(i, 1).some(n => s.t[n] === T.SAND || s.t[n] === T.GRASS)) spots.push(i);
    const add = i => { const max = CFG.fishMin + Math.round(rnd(g) * 4) * 5; s.fish.push({ i, q: max, max }); };
    const home = spots.filter(i => dist(i, s.camp) < 5.5); if (home.length) add(home[(rnd(g) * home.length) | 0]);
    for (let k = 0; k < 400 && s.fish.length < 11; k++) { const i = spots[(rnd(g) * spots.length) | 0]; if (s.fish.every(f => dist(f.i, i) > 4.2)) add(i); }
    return s.fish;
  }
  function nearestFish(s, b, busy) { // le banc connu le plus proche où il reste du poisson, et le bord d'où pêcher
    const f = field(s, b.i); let r = null, q = 1e9;
    fish(s).forEach((z, n) => { if (z.q < 1 || !s.seen[z.i]) return; const L = near(z.i, 1).filter(i => s.t[i] >= T.SAND); for (const i of L.length ? L : near(z.i, 1.5)) if (s.t[i] >= T.SAND && s.t[i] !== T.POND) { const v = f.d[i] + (busy && busy.includes(i) ? .6 : 0); if (v < q) { q = v; r = { i, d: f.d[i], f: n }; } } });
    return r;
  }
  const nearest = (s, b, busy) => b.k === 'peche' ? nearestFish(s, b, busy) : nearestTile(s, b, busy);
  // Les points d'eau s'épuisent : une petite source les remplit lentement, la pluie d'une tempête bien davantage
  function ponds(s) { if (!s.ponds) { s.ponds = []; s.t.forEach((t, i) => { if (t === T.POND) { s.ponds.push(i); s.q[i] = CFG.pondMax; } }); } return s.ponds; }
  // Arbustes : jamais coupés, ils portent des baies que les bras libres rapportent à la pêcherie ou au potager
  const isBush = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v) <= .36; };
  function berries(s) { if (!s.berry) { s.berry = {}; s.t.forEach((t, i) => { if (t === T.FOREST && isBush(i)) s.berry[i] = CFG.berry.max; }); } return s.berry; }
  function nearestBush(s) {
    const B = berries(s), f = field(s, s.camp), busy = s.p.filter(z => z.job && z.job.b === 'baies' && z.job.tree != null).map(z => z.job.tree); let best = -1, q = 1e9;
    for (const k in B) { const i = +k, free = B[i] - busy.filter(z => z === i).length; if (free >= 1 && s.seen[i] && f.d[i] < q) { q = f.d[i]; best = i; } }
    return best < 0 ? null : { i: best, d: q };
  }
  const room = b => Math.max(0, capOf(b) - (b.st || 0));
  const larder = s => s.b.filter(b => STORE[b.k] === 'food' && !b.todo && !b.raze && room(b) > .01).sort((a, b) => dist(a.i, s.camp) - dist(b.i, s.camp))[0]; // où déposer baies et viande
  function forage(s, p) { // une heure de cueillette ; renvoie false s'il n'y a rien à faire
    const C = CFG.berry, B = berries(s), j = p.job || (p.job = { b: 'baies', st: 'hut', load: 0, kind: 'food' }); let h = 1;
    const seek = () => { const t = nearestBush(s); if (t) { j.tree = t.i; j.st = 'go'; } else { delete j.tree; j.st = 'hut'; } return !!t; };
    for (let k = 0; k < 10 && h > 1e-9; k++) {
      if (j.st === 'hut') {
        if (j.load) { const to = larder(s); if (!to) return false; h = walkTo(s, p, to.i, h, CFG.loaded); if (h <= 1e-9) return true; j.load -= store(s, 'food', j.load, to); if (j.load > 1e-9) return true; j.load = 0; }
        if (!larder(s) || !seek()) { delete p.job; return false; }
      } else if (j.st === 'go') { h = walkTo(s, p, j.tree, h, j.load ? CFG.loaded : 1); if (h > 1e-9) { j.st = 'cut'; j.left = C.pick; } }
      else {
        const w = Math.min(j.left, h * eff(s)); j.left -= w; h -= w / eff(s); if (j.left > 1e-9) return true;
        if (B[j.tree] >= 1) { B[j.tree] -= 1; j.load += 1; j.left = C.pick; }
        if (j.load >= C.load) { delete j.tree; j.st = 'hut'; } else if (!(B[j.tree] >= 1)) { if (!seek() && !j.load) { delete p.job; return false; } }
      }
    }
    return true;
  }
  function forageRate(s) { // baies par jour rapportées par tous les bras vraiment libres
    const n = s.p.filter(p => !p.at && !p.site).length, t = n && larder(s) && nearestBush(s); if (!t) return 0;
    return n * CFG.berry.load * 24 / (t.d / CFG.walk * (1 + 1 / CFG.loaded) + CFG.berry.load * CFG.berry.pick / eff(s));
  }
  const TILE = { bois: T.FOREST, pierre: T.ROCK, eau: T.POND };
  function nearestTile(s, b, busy) { // l'arbre connu le plus proche à pied ; on évite celui d'un collègue s'il y en a un autre à côté
    if (b.k === 'eau') ponds(s);
    const f = field(s, b.i); let best = -1, q = 1e9;
    for (let i = 0; i < N * N; i++) if (s.t[i] === TILE[b.k] && s.seen[i] && (b.k !== 'eau' || s.q[i] >= 1) && (b.k !== 'bois' || !isBush(i))) { const v = f.d[i] + (busy && busy.includes(i) ? 1.2 : 0); if (v < q) { q = v; best = i; } }
    return best < 0 ? null : { i: best, d: f.d[best] };
  }
  const tripHours = (s, b, d) => d / CFG.walk * (1 + 1 / CFG.loaded) + loadOf(b) * DEF[b.k].chop / (eff(s) * speedOf(b)); // chargé, on marche deux fois moins vite
  // Chaque ressource est gardée dans les bâtiments qui la produisent. Le camp n'a que le tas sauvé du naufrage (inCamp) :
  // il se vide et ne se remplit plus. On puise d'abord dedans, puis dans les réserves les plus pleines.
  const huts = (s, r) => s.b.filter(b => STORE[b.k] === r && !b.todo);
  const inCamp = (s, r) => Math.max(0, s.res[r] - huts(s, r).reduce((a, b) => a + (b.st || 0), 0));
  const capacity = (s, r) => huts(s, r).reduce((a, b) => a + capOf(b), 0);
  const full = (s, r) => { const H = huts(s, r); return H.length > 0 && H.every(b => room(b) < .01); };
  function store(s, r, n, first) { // range n unités dans les réserves qui ont de la place ; renvoie ce qui a été rangé
    let left = n; for (const b of [...(first ? [first] : []), ...huts(s, r)]) { const k = Math.min(left, room(b)); if (k > 0) { b.st = (b.st || 0) + k; s.res[r] += k; left -= k; } } return n - left;
  }
  function tidy(s) { // le camp ne compte pas comme stockage : son tas est rangé dès qu'un bâtiment a de la place
    for (const r of ['food', 'water', 'wood', 'stone']) { let n = inCamp(s, r); if (n > 1e-9) for (const b of huts(s, r)) { const k = Math.min(n, room(b)); if (k > 0) { b.st = (b.st || 0) + k; n -= k; } } }
  }
  const blocked = (s, b) => room(b) <= 1e-9;
  function take(s, r, n) {
    n = Math.min(n, s.res[r]); const c = Math.min(n, inCamp(s, r)); s.res[r] -= n; n -= c; const H = huts(s, r).filter(b => b.st > 0);
    while (n > 1e-9 && H.length) { H.sort((a, b) => b.st - a.st); const k = Math.min(n, H[0].st, 1); H[0].st -= k; n -= k; if (H[0].st <= 1e-9) { H[0].st = 0; H.shift(); } }
  }
  // Une heure de travail d'un bûcheron ou d'un pêcheur : prendre son outil, aller au plus proche, remplir son dos, rapporter
  function gather(s, p, b) {
    const r = HUT[b.k], sea = b.k === 'peche', each = DEF[b.k].chop / speedOf(b), full = loadOf(b), j = p.job || (p.job = { b: b.id, st: 'hut', load: 0, kind: r }); b.st = b.st || 0; let h = 1;
    const alive = () => sea ? !!fish(s)[j.f] && fish(s)[j.f].q >= 1 : s.t[j.tree] === TILE[b.k] && (b.k !== 'eau' || s.q[j.tree] >= 1);
    const seek = () => { const t = nearest(s, b, s.p.filter(z => z !== p && z.job && z.job.tree != null).map(z => z.job.tree)); if (t) { j.tree = t.i; j.f = t.f; j.st = 'go'; } else { delete j.tree; j.st = 'hut'; } return !!t; };
    for (let k = 0; k < 16 && h > 1e-9; k++) {
      if (j.st === 'hut') { // déposer à la cabane ; si elle est pleine, attendre
        if (j.load) {
          h = walkTo(s, p, b.i, h, CFG.loaded); if (h <= 1e-9) return;
          const n = Math.min(j.load, room(b)); b.st += n; s.res[r] += n; j.load -= n; if (j.load > 1e-9) return; j.load = 0;
        }
        if (!j.tool) { h = walkTo(s, p, b.i, h); if (h <= 1e-9) return; j.tool = 1; }
        if (blocked(s, b)) { walkTo(s, p, b.i, h); return; }
        if (!seek()) return;
      } else if (j.st === 'go') {
        if (!alive() && !seek()) continue;
        h = walkTo(s, p, j.tree, h, j.load ? CFG.loaded : 1); if (h > 1e-9) { j.st = 'cut'; j.left = each; }
      } else { // coupe ou pêche, une unité à la fois
        if (alive()) {
          const w = Math.min(j.left, h * eff(s)); j.left -= w; h -= w / eff(s); if (j.left > 1e-9) return;
          j.left = each;
          if (sea) { fish(s)[j.f].q -= 1; j.load += 1; }
          else if (b.k === 'eau') { j.load += 1; s.q[j.tree] -= 1; }
          else { const i = j.tree, n = Math.min(1, s.q[i]); j.load += n; s.q[i] -= n; if (s.q[i] <= 1e-9) { if (b.k === 'bois') s.stump.push(i); s.t[i] = T.GRASS; s.q[i] = 0; } }
        }
        if (j.load >= full - 1e-9) { delete j.tree; j.st = 'hut'; }
        else if (!alive()) { // plus rien ici et le dos n'est pas plein : finir juste à côté, sinon rentrer
          const me = tile(p), t = sea ? null : near(me, 2.3).filter(n => s.t[n] === TILE[b.k] && s.seen[n] && s.q[n] > 1e-9 && (b.k !== 'bois' || !isBush(n))).sort((x, y) => dist(x, me) - dist(y, me))[0];
          if (t != null) { j.tree = t; j.st = 'go'; } else if (j.load) { delete j.tree; j.st = 'hut'; } else if (!seek()) return;
        }
      }
    }
  }

  // ---- Introduction : tout le monde vide le bateau, puis on allume le feu et le bateau n'est plus qu'une épave (décor) ----
  const hold = s => s.hold || (s.hold = { food: 0, wood: 0 });
function endIntro(s) {
    if (s.p.some(p => p.job && p.job.load)) return;
    s.wreckAt = s.b.find(b => b.k === 'wreck').i; s.b = s.b.filter(b => b.k !== 'wreck'); s.intro = 0; s.introEnd = s.tick; take(s, 'wood', CFG.fireWood);
    for (const p of s.p) { p.at = p.on = 0; delete p.job; } log(s, 'Le feu est allumé. Le bateau, vidé, s’est brisé : ce n’est plus qu’une épave.', 'good');
  }
  function skipIntro(s) { for (let k = 0; s.intro && k < 200; k++) step(s); return s; }
  function migrate(s) { const o = migrate0(s); const has = k => o.b.some(b => b.k === k); if (!o.b[0].up && !o.b[0].aged) o.b[0].up = has('chantier') ? 2 : o.b.some(b => DEF[b.k].age === 1 || b.up) ? 1 : 0; o.b[0].aged = 1; for (const b of o.b) if (b.k === 'chantier') { b.up = 0; delete b.upg; } for (const b of o.b) b.w = Math.min(b.w, maxOf(b)); return o; }
  function migrate0(s) { // anciennes parties : plus d'épave ni de pièces, on convertit ce qui restait
    if (s.res.parts == null) return s; const w = s.b.find(b => b.k === 'wreck');
    for (const p of s.p) if (w && p.at === w.id) { p.at = p.on = 0; delete p.job; }
    if (w) s.wreckAt = w.i; s.b = s.b.filter(b => b.k !== 'wreck'); s.res.food += hold(s).food; s.res.wood += hold(s).wood; s.res.stone += Math.round(s.res.parts * 2); delete s.res.parts; delete s.wreck; s.hold = { food: 0, wood: 0 }; s.intro = 0;  s.introEnd = -99;
    for (const c of s.cache) if (c.k === 'parts') { c.k = 'stone'; c.n *= 2; } return s;
  }
  function salvage(s, p) { const j = p.job; if (j && j.load && walkTo(s, p, s.camp, 1, CFG.loaded) > 1e-9) { s.res[j.kind] += j.load; j.load = 0; } }

  function move(s) { // une heure de déplacements ; p.on = le bâtiment où la personne travaille vraiment
    post(s); const storm = inStorm(s), soon = nextStorm(s) < .25, bed = {}, L = storm || soon ? lodge(s) : null;
    if (L) for (const id in L.by) for (const p of L.by[id]) bed[p.id] = +id;
    for (const p of s.p) {
      const job = s.b.find(b => b.id === (p.at || p.site)), hold = p.site || (job && job.k === 'chantier'); // les constructeurs restent jusqu'au dernier moment
      const hide = storm || (soon && !hold);
      p.ox = p.x; p.oy = p.y;
      if (p.job && p.job.b !== (p.at || (p.site ? 0 : 'baies'))) { if (p.job.load) store(s, p.job.kind || 'wood', p.job.load); delete p.job; } // change de métier : ce qu'il portait est rangé s'il y a de la place
      if (!hide && p.at && job && HUT[job.k] && works(job)) { p.inn = 0; p.on = job.id; gather(s, p, job); continue; }
      if (!hide && p.at && job && job.k === 'caserne' && works(job) && s.beasts && s.beasts.length) { p.inn = 0; p.on = 0; const z = prey(s.beasts, p); walkTo(s, p, tile(z), 1); continue; }
      if (!hide && p.at && job && job.k === 'wreck') { p.inn = 0; p.on = job.id; salvage(s, p); continue; }
      if (!hide && !job && !s.intro) { p.inn = 0; p.on = -1; if (forage(s, p)) continue; p.on = 0; }
      const to = hide ? s.b.find(b => b.id === bed[p.id]) || s.b[0] : job || s.b[0], left = walkTo(s, p, to.i, 1) > 1e-9;
      p.on = left && !hide && job ? job.id : 0; p.inn = left && hide && bed[p.id] === to.id ? 1 : 0;
    }
  }
  // ---- Sangliers : ils sortent des bois entre deux tempêtes et foncent sur la personne la plus proche ----
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), prey = (L, a) => L.reduce((m, z) => !m || gap(z, a) < gap(m, a) ? z : m, null);
  const soldiers = s => s.b.reduce((n, b) => n + (b.k === 'caserne' && works(b) ? b.w : 0), 0);
  const herd = s => Math.min(CFG.beast.max, 1 + (s.raids || 0), Math.ceil(s.p.length / CFG.beast.per)); // un de plus à chaque fois, sans dépasser un pour trois habitants
  function raidAt(s) { // entre deux tempêtes, jamais pendant
    if (s.beastAt == null) { const D = CFG.ticksPerDay, E = CFG.stormEvery, c = Math.max(0, Math.floor(Math.max(s.tick + D, (CFG.beast.first - 3) * D) / D / E)); s.beastAt = Math.round((c * E + 3 + rnd(s) * 3) * D); if (s.beastAt <= s.tick + D) s.beastAt += E * D; }
    return s.beastAt;
  }
  const nextRaid = s => (raidAt(s) - s.tick) / CFG.ticksPerDay;
  const warned = s => nextRaid(s) <= (s.b.some(b => b.k === 'vigie' && works(b) && b.w) ? CFG.beast.warnVigie : CFG.beast.warn);
  function raid(s) {
    const f = field(s, s.camp), n = herd(s), all = [...Array(N * N).keys()].filter(i => s.t[i] >= T.SAND && s.t[i] !== T.POND && f.d[i] > 7 && f.d[i] < 15), W = all.filter(i => s.t[i] === T.FOREST), L = W.length ? W : all.length ? all : [s.camp], d = L[(rnd(s) * L.length) | 0];
    s.beasts = []; for (let k = 0; k < n; k++) { const x = X(d) + (rnd(s) - .5) * .9, y = Y(d) + (rnd(s) - .5) * .9; s.beasts.push({ id: s.nid++, x, y, ox: x, oy: y, hp: CFG.beast.hp, home: d, t: 0 }); }
    s.raids = (s.raids || 0) + 1; s.fight = { n, dead: s.dead, meat: 0 }; s.beastAt = null; const D = CFG.ticksPerDay, E = CFG.stormEvery; s.beastAt = Math.round((Math.floor(s.tick / D / E + 1) * E + 3 + rnd(s) * 3) * D);
    log(s, n + ' sangliers attaquent !' + (soldiers(s) ? '' : ' Aucun soldat pour les arrêter.'), 'bad');
  }
  function beasts(s) { // une heure d'attaque
    const C = CFG.beast, B = s.beasts; if (!B || !B.length) return;
    for (const z of B) {
      z.ox = z.x; z.oy = z.y; z.t++; if (z.t > C.stay) z.away = 1;
      const p = z.away ? null : prey(s.p.filter(p => !p.inn && p.hp > 0), z);
      if (!p) { z.away = 1; if (walkTo(s, z, z.home, 1, C.pace) > 1e-9 || z.t > C.stay + 20) z.gone = 1; continue; }
      if (gap(z, p) > .9) walkTo(s, z, tile(p), 1, C.pace);
      if (gap(z, p) <= 1.1) { p.hp -= C.bite * (isSoldier(s, p) ? C.armor : 1) * (.7 + .6 * rnd(s)); p.bit = s.tick; if (p.hp <= 0) z.away = 1; else if (!isSoldier(s, p)) z.hp -= C.fist; }
    }
    for (const p of s.p) if (p.hp > 0 && isSoldier(s, p)) { const z = prey(B.filter(z => z.hp > 0 && !z.gone), p); if (z && gap(z, p) <= 1.3) z.hp -= C.hit * speedOf(s.b.find(b => b.id === p.at)) * (.7 + .6 * rnd(s)); }
    for (const z of B) if (z.hp <= 0) s.fight.meat += store(s, 'food', C.meat);
    const killed = B.filter(z => z.hp <= 0).length; s.fight.killed = (s.fight.killed || 0) + killed; s.beasts = B.filter(z => z.hp > 0 && !z.gone);
    if (killed) log(s, (killed > 1 ? killed + ' sangliers tués' : 'Un sanglier tué') + ' : +' + killed * C.meat + ' nourriture.', 'good');
    if (!s.beasts.length) s.fightEnd = 1;
  }
  const isSoldier = (s, p) => !!p.at && s.b.some(b => b.id === p.at && b.k === 'caserne' && works(b));
  const here = (s, b) => s.p.reduce((n, p) => n + (p.on === b.id && (p.at === b.id || p.site === b.id) ? 1 : 0), 0);
  const travel = (s, b) => { const l = s.p.filter(p => (p.at === b.id || p.site === b.id) && p.on !== b.id); return l.length ? Math.max(...l.map(p => field(s, b.i).d[tile(p)])) / CFG.walk / CFG.ticksPerDay : 0; };

  // Qui construit quoi, et dans combien de jours chaque chantier sera fini.
  // extra : travail d'un bâtiment envisagé, ajouté en fin de file sous la clé 'new'.
  function eta(s, extra) {
    const o = {}, e = eff(s), q = pending(s).map(b => ({ id: b.id, i: b.i, prio: b.prio ? 1 : 0, t: b.raze || b.dmg || b.todo || b.upg || stage(s, b), w: travel(s, b), h: s.p.filter(p => !p.at && p.site === b.id).length, here: here(s, b) }));
    if (extra) q.push({ id: 'new', i: s.camp, prio: 0, t: extra, w: 0, h: 0, here: 0 });
    let spare = free(s) - q.reduce((a, j) => a + j.h, 0); const give = from => { for (const j of [...q].sort((a, b) => b.prio - a.prio || dist(a.i, from) - dist(b.i, from))) { const k = Math.min(CFG.crewMax - j.h, spare); if (k > 0) { j.h += k; spare -= k; } } };
    if (spare > 0) give(s.camp);
    for (const j of q) { o[j.id] = { crew: j.h, here: j.here, days: Infinity }; j.t += j.h * e * j.w; }
    for (let now = 0, n = 0; q.length && n < 200; n++) {
      const run = q.filter(j => j.h); if (!run.length) break; const d = Math.min(...run.map(j => j.t / (j.h * e))); now += d;
      for (const j of run) { j.t -= j.h * e * d; if (j.t <= 1e-9) { o[j.id].days = now; q.splice(q.indexOf(j), 1); spare += j.h; give(j.i); } }
    }
    return o;
  }
  function rates(s) {
    const o = { food: 0, water: 0, wood: 0, stone: 0 };
    for (const b of s.b) { const f = flow(s, b); for (const k in f) o[k] += f[k]; }
    o.food += forageRate(s);
    o.food -= s.p.length; o.water -= s.p.length; return o;
  }

  // Faucons de la vigie : un par éclaireur présent. Aller, découvrir, revenir, se reposer.
  function falcons(s, b) {
    const F = b.fal || (b.fal = []), C = CFG.falcon, x0 = X(b.i), y0 = Y(b.i), n = here(s, b), grounded = inStorm(s) || nextStorm(s) < .25;
    while (F.length < b.w) F.push({ x: x0, y: y0, ox: x0, oy: y0, st: 'rest', left: 1 }); if (!b.w) for (let k = F.length; k--;) if (F[k].st === 'rest') F.splice(k, 1); else F[k].st = 'back'; // plus personne à la vigie : le faucon rentre se poser
    const fly = (f, x, y, h) => { const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy); if (d > h * C.speed) { f.x += dx / d * h * C.speed; f.y += dy / d * h * C.speed; return 0; } f.x = x; f.y = y; return h - d / C.speed; };
    F.forEach((f, k) => {
      f.ox = f.x; f.oy = f.y; let h = 1;
      for (let g = 0; g < 6 && h > 1e-9; g++) {
        if (f.st === 'rest') {
          f.left -= h; if (f.left > 0 || grounded || k >= n) { f.left = Math.max(0, f.left); return; } h = Math.min(1, -f.left);
          let to = -1, q = 1e9; for (let i = 0; i < N * N; i++) if (!s.seen[i] && !F.some(z => z !== f && z.st === 'out' && dist(z.to, i) < 3)) { const v = dist(i, b.i) + (s.t[i] === T.DEEP ? 6 : 0); if (v < q) { q = v; to = i; } }
          if (to < 0) { f.left = 0; return; } f.to = to; f.st = 'out';
        } else if (f.st === 'out') { h = fly(f, X(f.to), Y(f.to), h); if (h > 1e-9) { for (const i of near(f.to, C.view)) reveal(s, i); f.st = 'back'; } }
        else { h = fly(f, x0, y0, h); if (h > 1e-9) { f.st = 'rest'; f.left = C.rest / speedOf(b) ** 2; } }
      }
    });
  }
  function reveal(s, i) {
    if (s.seen[i]) return; s.seen[i] = 1;
    const c = s.cache.find(z => z.i === i); if (!c) return;
    s.cache = s.cache.filter(z => z !== c); s.res[c.k] += c.n;
    log(s, 'Caisse échouée : +' + c.n + ' ' + { stone: 'pierre', wood: 'bois', food: 'nourriture' }[c.k] + '.', 'good');
  }

  function step(s) {
    if (s.over) return;
    const dt = 1 / CFG.ticksPerDay, R = s.res; s.tick++;
    // chantiers et réparations par les bras libres (4 par site au plus)
    // et seulement par ceux qui sont arrivés sur place
    for (const b of s.b) if (b.prio && !b.todo && !b.dmg && !b.raze && !b.upg && !stage(s, b)) delete b.prio;
    move(s); if (s.intro) endIntro(s);
    const jobs = pending(s);
    if (jobs.length) for (const b of jobs) { const h = here(s, b); if (!h) continue; const w = h * dt * eff(s); if (b.raze) { b.raze -= w; if (b.raze <= 1e-9) { remove(s, b); log(s, DEF[b.k].name + ' : démontage terminé.'); } } else if (!b.dmg && !b.todo && b.upg) { b.upg -= w; if (b.upg <= 1e-9) { delete b.upg; b.up = lvl(b) + 1; if (b.k === 'camp') { s.newAge = b.up; log(s, CFG.ages[b.up].home + ' terminée : le ' + CFG.ages[b.up].name.toLowerCase() + ' est né !', 'good'); } else log(s, DEF[b.k].name + ' : niveau ' + (b.up + 1) + ' !', 'good'); } } else if (!b.dmg && !b.todo && stage(s, b)) { s.secProg += w; if (stage(s, b) <= 1e-9) { s.secProg = 0; s.secPaid = false; s.sections++; log(s, boatDone(s) ? 'Le bateau est terminé ! Il peut emmener tout le monde.' : 'Bateau : ' + CFG.boat[s.sections - 1] + ', c’est fait.', 'good'); } }
      else if (b.dmg) { b.dmg = Math.max(0, b.dmg - w); if (!b.dmg) log(s, DEF[b.k].name + ' : réparation terminée.'); } else { b.todo = Math.max(0, b.todo - w); if (!b.todo) { if (free(s) && DEF[b.k].max) b.w = 1; log(s, DEF[b.k].name + ' : construction terminée' + (b.w ? ', une personne s’y met.' : '.'), 'good'); if (b.k === 'vigie') for (const n of near(b.i, 5)) reveal(s, n); } } }
    if (!s.intro) tidy(s);
    for (const b of s.b) if (b.k === 'vigie' && works(b)) falcons(s, b); // même sans personne, pour que le faucon rentre
    // production
    for (const b of s.b) {
      const d = DEF[b.k]; if (!b.w || !works(b) || HUT[b.k] || b.k === 'wreck') continue; // les cabanes travaillent dans move()
      if (d.use && (R.water <= 0 || blocked(s, b))) continue;
      const f = flow(s, b);
      for (const k in f) if (f[k] < 0) take(s, k, -f[k] * dt); else { const n = STORE[b.k] === k ? Math.min(f[k] * dt, capOf(b) - (b.st || 0)) : 0; if (n > 0) { b.st = (b.st || 0) + n; R[k] += n; } }
    }
    // alerte, une seule fois, quand un bâtiment s'arrête
    for (const b of s.b) { const r = stalled(s, b); if (r && !b.dry && r !== 'réserve pleine') log(s, DEF[b.k].name + ' à l’arrêt : ' + r + '.' + (b.w ? ' ' + b.w + (b.w > 1 ? ' personnes n’ont' : ' personne n’a') + ' plus rien à y faire.' : ''), 'bad'); b.dry = r ? 1 : 0; }
    // besoins
    const meal = s.p.length * CFG.need.food * dt, hungry = R.food < meal - 1e-9; take(s, 'food', meal);
    { const B = berries(s); for (const k in B) B[k] = Math.min(CFG.berry.max, B[k] + CFG.berry.max * CFG.berry.grow * dt); }
    const drink = s.p.length * CFG.need.water * dt, dry = R.water < drink - 1e-9; take(s, 'water', drink);
   
    const ex = s.exposed && s.tick <= s.stormEnd ? s.exposed : null, wet = p => !!ex && ex.ids.includes(p.id);
    for (const p of s.p) if (wet(p)) p.hp -= ex.dmg ? ex.dmg[p.id] : ex.per; // dehors sous la tempête : on perd de la santé et on ne guérit pas
    for (const p of s.p) p.hp += dt * ((hungry ? -CFG.starve : 0) + (dry ? -CFG.thirst : 0) || (wet(p) ? 0 : CFG.heal));
    for (const p of s.p) p.hp = Math.min(100, p.hp);
    // forêt
    if (s.tick % CFG.ticksPerDay === 0) for (const i of [...s.stump]) if (!at(s, i) && rnd(s) < CFG.regrow) { s.t[i] = T.FOREST; s.q[i] = CFG.treeWood; s.stump = s.stump.filter(z => z !== i); }
    // tempête
    if (nextStorm(s) <= 0) storm(s);
    beasts(s); if (!s.intro && nextRaid(s) <= 0) raid(s);
    if (s.offer) { land(s, s.offer); s.offer = 0; } // ancienne partie où la question attendait une réponse
    if (s.tick === s.offerAt) { land(s, CFG.arrive.base + (s.b.some(b => b.k === 'vigie' && works(b)) ? CFG.arrive.vigie : 0)); s.offerAt = -1; }
    bury(s, p => p.bit === s.tick ? 'beast' : wet(p) ? 'storm' : dry ? 'thirst' : 'hunger');
  }
  // chance de mourir dehors pour quelqu'un qui a hp points de santé au début de la tempête
  const doom = hp => Math.max(0, Math.min(1, (CFG.stormHurt + CFG.stormHurtRand - hp) / CFG.stormHurtRand));
  function storm(s) {
    const n = s.storms + 1, in0 = lodge(s), hit = in0.out, out = hit.length; let broken = 0; // les places sont prises avant la casse : un abri abîmé protège jusqu'à la fin
    for (const b of s.b) if (rnd(s) < breakRisk(s, b)) { b.dmg = CFG.repairWork; b.w = 0; broken++; }
    s.lodged = Object.fromEntries(Object.entries(in0.by).map(([id, l]) => [id, l.map(p => p.id)]));
    s.exposed = { ids: hit.map(p => p.id), dmg: Object.fromEntries(hit.map(p => [p.id, (CFG.stormHurt + rnd(s) * CFG.stormHurtRand) / CFG.stormHours])) }; // les dégâts tombent heure par heure, voir step
    { const keep = 1 - Math.min(.5, CFG.stormSpoil * n); s.res.food *= keep; for (const b of s.b) if (STORE[b.k] === 'food' && b.st) b.st *= keep; } store(s, 'water', 6); for (const i of ponds(s)) s.q[i] = Math.min(CFG.pondMax, s.q[i] + CFG.pondMax * CFG.pondRain);
    s.storms++; s.stormEnd = s.tick + CFG.stormHours; s.offerAt = s.stormEnd + 5;
    log(s, 'Tempête de force ' + n + ' : ' + broken + (broken > 1 ? ' bâtiments abîmés, ' : ' bâtiment abîmé, ') + out + (out > 1 ? ' personnes' : ' personne') + ' sans abri' + '.', 'bad');
    if (hit.length) log(s, 'Dehors sous la tempête : ' + (hit.length > 4 ? hit.length + ' personnes' : hit.map(p => p.n).join(', ')) + '. Au moins une chance sur deux de mourir.', 'bad');
  }
  function bury(s, cause) {
    const d = s.p.filter(p => p.hp <= 0); if (!d.length) return;
    s.p = s.p.filter(p => p.hp > 0); s.dead += d.length;
    const w = s.why = s.why || {};
    for (const p of d) { const c = cause(p); w[c] = (w[c] || 0) + 1; log(s, c === 'beast' ? 'Un sanglier tue ' + p.n + '.' : c === 'storm' ? 'La tempête tue ' + p.n + '.' : p.n + (c === 'thirst' ? ' meurt de soif.' : ' meurt de faim.'), 'bad'); }
    let over = -free(s); for (const b of [...s.b].reverse()) { const k = Math.min(b.w, Math.max(0, over)); b.w -= k; over -= k; }
    if (!s.p.length) s.over = { win: false, saved: 0, left: 0, day: day(s) };
  }
  const boatDone = s => s.sections >= CFG.boat.length;
  function canSail(s) { const n = s.p.length, need = n * CFG.provisions; return { n, need, ok: boatDone(s) && n > 0 && s.res.food >= need && s.res.water >= need }; }
  function sail(s) { const c = canSail(s); if (!c.ok || s.over) return false; s.over = { win: true, saved: c.n, left: s.p.length - c.n, day: day(s) }; return true; }

  root.Sim = { N, T, CFG, DEF, create, step, build, why, can, assign, upgrade, raze, remove, land, free, HUT, STORE, age, unlocked, full, room, larder, unmet, goals, upWork, upLocked, canUp, canLaunch, launch, prioritize, maxOf, bedsOf, speedOf, upCost, isBush, berries, nearestBush, forageRate, huts, inCamp, capacity, blocked, fish, ponds, nearest, hold, skipIntro, migrate, costOf, field, tripHours, capOf, loadOf, post, here, inStorm, stalled, doom, eta, lodge, eff, nextRaid, warned, herd, soldiers, isSoldier,  beds, works, flow, rates, day, near, at, dist, force, nextStorm, breakRisk, treesNear, boatDone, canSail, sail, X, Y, pending };
})(typeof window === 'undefined' ? globalThis : window);
