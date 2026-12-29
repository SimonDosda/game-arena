// Règles pures : aucune référence à l'affichage ni au réseau. L'état est du JSON simple.
// L'hôte garde l'état complet ; chaque joueur ne reçoit que view(s, place), sans les fils cachés des autres.
(function (root) {
  const COPIES = 4, MAXP = 5;

  // Une bombe : n = fils numérotés de 1 à n (4 de chaque), red = [fils rouges posés, emplacements possibles],
  // green = fils verts, fuse = ratés permis, moves = tours de marge (voir movesFor),
  // dark = pas d'indice au départ, blur = les étiquettes ne disent que pair ou impair.
  const LEVELS = [
    { name: 'Le pétard mouillé', n: 12, red: [1, 1], fuse: 2, tip: 'Un seul fil rouge, et on sait où il est rangé.' },
    { name: 'Le serpentin', n: 12, red: [1, 2], green: 1, fuse: 2, tip: 'Un fil rouge pour deux emplacements, et un fil vert qui rend un fusible.' },
    { name: 'La chandelle romaine', n: 12, red: [2, 2], green: 1, fuse: 2, tip: 'Deux fils rouges, à des endroits connus.' },
    { name: 'Le soleil tournant', n: 12, red: [2, 3], green: 2, fuse: 2, tip: 'Deux fils rouges pour trois emplacements.' },
    { name: 'La nuit noire', n: 12, red: [2, 3], green: 1, fuse: 3, dark: true, tip: 'Personne ne donne d’indice au départ.' },
    { name: 'La fontaine d’argent', n: 12, red: [3, 3], green: 2, fuse: 2, tip: 'Trois fils rouges, à des endroits connus.' },
    { name: 'La mèche courte', n: 12, red: [2, 3], green: 1, fuse: 2, moves: 2, tip: 'Le nombre de tours est compté.' },
    { name: 'L’encre qui bave', n: 12, red: [2, 3], green: 1, fuse: 3, blur: true, tip: 'Les étiquettes disent seulement « pair » ou « impair ».' },
    { name: 'Le chrysanthème', n: 12, red: [3, 5], green: 2, fuse: 2, tip: 'Trois fils rouges pour cinq emplacements.' },
    { name: 'Le bouquet final', n: 12, red: [4, 6], green: 3, fuse: 2, moves: 4, tip: 'Quatre fils rouges, six emplacements, et les tours sont comptés.' }
  ];

  // Outils, à utiliser pendant son tour, sans le terminer. perso : peut être l'outil personnel d'un joueur.
  // Les autres (et ceux-là aussi) vont dans la caisse commune : chacun est rangé sous un numéro et se débloque à la première paire coupée.
  // bref : l'effet en quelques mots, sous le nom ; does : la phrase complète.
  const GEAR = {
    pince: { perso: true, name: 'Pince double', bref: '2 fils au lieu d’un', does: 'Vise deux fils voisins d’un coup : il suffit que l’un des deux ait le bon numéro.' },
    gants: { perso: true, name: 'Gants isolants', bref: 'coupe sans risque', does: 'Protège ta prochaine coupe : si elle est ratée, ni fusible perdu, ni explosion.' },
    etiquette: { perso: true, name: 'Étiquette', bref: 'montre un de tes fils', does: 'Montre à tous le numéro d’un de tes fils.' },
    radio: { perso: true, name: 'Radio', bref: 'qui a ce numéro ?', does: 'Choisis un numéro : chacun dit combien il en a encore.' },
    stetho: { perso: true, name: 'Stéthoscope', bref: 'pareils ou pas ?', does: 'Dit à tous si deux fils voisins sont pareils ou différents.' },
    lampe: { perso: true, name: 'Lampe', bref: 'combien de rouges ?', does: 'Dit à tous combien de fils rouges a un joueur.' },
    thermo: { perso: true, name: 'Thermomètre', bref: '1 à 6, ou 7 à 12 ?', does: 'Dit à tous si un fil caché est entre 1 et 6, ou entre 7 et 12. Il peut quand même être rouge.' },
    fusible: { name: 'Fusible de secours', bref: 'un raté de plus permis', does: 'Un fusible de plus : l’équipe a le droit de rater une fois de plus.' },
    pile: { name: 'Pile neuve', bref: 'recharge un outil', does: 'Recharge l’outil personnel d’un joueur : il peut resservir une fois.' }
  };

  function rnd(s) { // mulberry32
    let t = (s.rng = (s.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const shuffle = (s, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // Rang sur le râtelier : 5, puis vert « après 5 », puis rouge « entre 5 et 6 »
  const rank = w => w.v + (w.k === 'g' ? .25 : w.k === 'r' ? .5 : 0);

  // gear : l'outil personnel de chaque joueur (ou null) ; box : les outils mis dans la caisse commune
  function create(seed, level, gear, box = []) {
    const L = LEVELS[level], n = gear.length;
    if (!L || n < 2 || n > MAXP) throw Error('partie impossible');
    const s = { v: 1, rng: seed | 0, level, n, racks: [], phase: L.dark ? 'play' : 'hint', turn: 0, fuse: fuseFor(level, n), moves: null, reds: [], gear: gear.slice(), used: gear.map(g => !g), box: [], armed: null, hinted: gear.map(() => false), know: gear.map(() => ({})), redCount: gear.map(() => null), ev: null, log: [], tick: 0, why: null };
    const pool = [];
    for (const v of range(1, L.n)) for (let c = 0; c < COPIES; c++) pool.push({ k: 'b', v });
    if (L.red) { s.reds = shuffle(s, range(1, L.n - 1)).slice(0, L.red[1]); s.reds.slice(0, L.red[0]).forEach(v => pool.push({ k: 'r', v })); s.reds.sort((a, b) => a - b) }
    shuffle(s, range(1, L.n)).slice(0, L.green || 0).forEach(v => pool.push({ k: 'g', v })); // jamais deux verts au même rang
    shuffle(s, pool);
    // À deux, chacun tient deux râteliers : sinon chacun déduirait tout le jeu de l'autre.
    const R = n === 2 ? 4 : n, first = Math.floor(rnd(s) * R);
    for (let r = 0; r < R; r++) s.racks.push({ p: r % n, w: [], links: [] });
    pool.forEach((w, i) => s.racks[(first + i) % R].w.push({ ...w, cut: false, tag: null }));
    s.racks.forEach(r => r.w.sort((a, b) => rank(a) - rank(b)));
    s.turn = Math.floor(rnd(s) * n);
    const spots = shuffle(s, range(1, L.n)); s.box = box.slice(0, L.n).map((g, i) => ({ g, v: spots[i], open: false, used: false })).sort((a, b) => a.v - b.v);
    if (L.moves) s.moves = movesFor(level, n);
    settle(s);
    return s;
  }
  // Il faut au plus deux coupes réussies par numéro : la marge couvre les ratés. À 4 ou 5, chacun en sait moins, donc un ou deux fusibles de plus.
  const movesFor = (level, n) => LEVELS[level].n * 2 + LEVELS[level].moves + (n < 4 ? 0 : 2);
  const fuseFor = (level, n) => LEVELS[level].fuse + Math.max(0, n - 3);

  const mine = (s, p) => s.racks.flatMap((r, ri) => r.p === p ? r.w.map((w, i) => ({ w, r: ri, i })) : []);
  const live = (s, p) => mine(s, p).filter(o => !o.w.cut);
  const blues = (s, p) => live(s, p).filter(o => o.w.k === 'b');
  const left = (s, v) => s.racks.reduce((a, r) => a + r.w.filter(w => w.k === 'b' && w.v === v && !w.cut).length, 0);
  const nextLive = (rack, i) => { for (let j = i + 1; j < rack.w.length; j++) if (!rack.w[j].cut) return j; return -1 };
  const soloOf = (s, p) => [...new Set(blues(s, p).map(o => o.w.v))].filter(v => blues(s, p).filter(o => o.w.v === v).length === left(s, v));
  const tagOf = (s, w) => w.k !== 'b' ? w.k : LEVELS[s.level].blur ? (w.v % 2 ? 'impair' : 'pair') : w.v;

  // Celui qui n'a plus de fil numéroté montre ce qui lui reste et ne joue plus.
  function settle(s) { for (let p = 0; p < s.n; p++) if (!blues(s, p).length) live(s, p).forEach(o => o.w.tag = o.w.k) }
  // Une première paire coupée ouvre l'outil rangé sous ce numéro
  function unlock(s, e) { const o = s.box.filter(b => !b.open && left(s, b.v) <= COPIES - 2); if (o.length) { o.forEach(b => b.open = true); e.open = o.map(b => b.g) } return e }
  function emit(s, e) { s.ev = { ...e, id: ++s.tick }; s.log.push(s.ev); if (s.log.length > 60) s.log.shift() }
  function cutWire(s, r, i) {
    const w = s.racks[r].w[i], k = s.know[s.racks[r].p]; w.cut = true;
    if (w.k === 'b' && k[w.v]) { k[w.v].n--; if (k[w.v].n <= 0 && !k[w.v].exact) delete k[w.v] }
    if (w.k === 'b' && !left(s, w.v)) s.know.forEach(q => delete q[w.v]);
  }
  function lose(s, why) { s.phase = 'lost'; s.why = why }
  function endTurn(s) {
    s.armed = null; settle(s);
    if (s.phase !== 'play') return;
    if (!s.racks.some(r => r.w.some(w => w.k === 'b' && !w.cut))) { s.phase = 'won'; return }
    if (s.moves != null && --s.moves <= 0) return lose(s, 'moves');
    do s.turn = (s.turn + 1) % s.n; while (!blues(s, s.turn).length);
  }
  function miss(s, r, i, safe) { // renvoie vrai si la partie continue
    const w = s.racks[r].w[i];
    if (w.k === 'r' && !safe) { w.tag = 'r'; lose(s, 'red'); return }
    if (w.k === 'g') w.cut = true; // le fil vert est gâché
    w.tag = tagOf(s, w);
    if (safe) return;
    if (s.fuse <= 0) lose(s, 'fuse'); else s.fuse--;
  }

  // Renvoie '' si l'action est faite, sinon la raison du refus. Tout vient du réseau : tout est vérifié.
  function act(s, p, a) {
    if (!a || typeof a !== 'object') return 'Action inconnue.';
    const L = LEVELS[s.level], rack = Number.isInteger(a.r) ? s.racks[a.r] : null, w = rack && Number.isInteger(a.i) ? rack.w[a.i] : null;
    if (a.t === 'hint') {
      if (s.phase !== 'hint' || s.hinted[p]) return 'Ton indice est déjà donné.';
      if (!w || rack.p !== p || w.k !== 'b') return 'Choisis un de tes fils numérotés.';
      w.tag = tagOf(s, w); s.hinted[p] = true; emit(s, { t: 'hint', by: p, r: a.r, i: a.i, tag: w.tag });
      if (s.hinted.every(Boolean)) s.phase = 'play';
      return '';
    }
    if (s.phase !== 'play') return 'La partie n’est pas en cours.';
    if (s.turn !== p) return 'Ce n’est pas ton tour.';

    if (a.t === 'solo') {
      if (!soloOf(s, p).includes(a.v)) return 'Il en reste chez quelqu’un d’autre.';
      const o = blues(s, p).filter(o => o.w.v === a.v); o.forEach(x => cutWire(s, x.r, x.i));
      emit(s, unlock(s, { t: 'solo', by: p, v: a.v, at: o.map(x => [x.r, x.i]) })); endTurn(s); return '';
    }
    if (a.t === 'cut' || a.t === 'green') {
      if (!w || rack.p === p) return 'Choisis le fil d’un coéquipier.';
      if (w.cut) return 'Ce fil est déjà coupé.';
      if (w.tag === 'r') return 'Ce fil est rouge, n’y touche pas !';
      const green = a.t === 'green';
      if (green && !L.green) return 'Il n’y a pas de fil vert ici.';
      const own = green ? null : blues(s, p).filter(o => o.w.v === a.v);
      if (own && !own.length) return 'Tu dois avoir ce numéro toi aussi.';
      const known = t => t != null && (green ? t !== 'g' : t === 'g' || t === 'r' || (typeof t === 'number' && t !== a.v) || (t === 'pair' && a.v % 2) || (t === 'impair' && !(a.v % 2)));
      const idx = [a.i];
      if (s.armed === 'pince') { const j = nextLive(rack, a.i); if (j < 0) return 'Il faut un fil voisin à droite.'; idx.push(j) }
      if (idx.every(i => known(rack.w[i].tag))) return 'L’étiquette dit autre chose.';
      const hit = idx.find(i => green ? rack.w[i].k === 'g' : rack.w[i].k === 'b' && rack.w[i].v === a.v), safe = s.armed === 'gants';
      const e = { t: a.t, by: p, r: a.r, i: a.i, i2: idx[1] ?? null, v: green ? null : a.v, ok: hit != null, safe, tool: s.armed };
      if (hit != null) {
        cutWire(s, a.r, hit); e.at = [[a.r, hit]];
        if (green) s.fuse++;
        else { const m = own.find(o => o.w.tag == null) || own[0]; cutWire(s, m.r, m.i); e.at.push([m.r, m.i]) } // garde le fil étiqueté : il reste utile aux autres
      } else {
        if (!green) { const k = s.know[p][a.v]; if (!k) s.know[p][a.v] = { n: 1, exact: false } }
        // à la pince, on touche d'abord un fil qui n'est pas rouge
        const i = idx.find(i => rack.w[i].k !== 'r' && rack.w[i].tag == null) ?? idx.find(i => rack.w[i].k !== 'r') ?? a.i;
        miss(s, a.r, i, safe); e.at = [[a.r, i]]; e.tag = rack.w[i].tag;
      }
      emit(s, unlock(s, e)); endTurn(s); return '';
    }
    if (a.t === 'gear') {
      const b = a.b == null ? null : Number.isInteger(a.b) ? s.box[a.b] : undefined; if (b === undefined) return 'Outil inconnu.';
      if (b ? b.used : s.used[p]) return 'Cet outil a déjà servi.'; if (b && !b.open) return `Il faut d’abord couper une paire de ${b.v}.`;
      const g = b ? b.g : s.gear[p], e = { t: 'gear', g, by: p, box: !!b };
      if (g === 'gants' || g === 'pince') { if (s.armed) return 'Coupe d’abord un fil avec l’outil en main.'; s.armed = g }
      else if (g === 'fusible') s.fuse++;
      else if (g === 'pile') {
        if (!Number.isInteger(a.p) || !s.gear[a.p] || !s.used[a.p]) return 'Choisis un joueur dont l’outil a déjà servi.';
        s.used[a.p] = false; e.p = a.p;
      } else if (g === 'thermo') {
        if (!w || rack.p === p || w.cut || w.th || w.tag != null) return 'Choisis un fil encore inconnu chez un coéquipier.';
        w.th = w.v <= L.n / 2 ? 'bas' : 'haut'; Object.assign(e, { r: a.r, i: a.i, th: w.th, at: [[a.r, a.i]] });
      }
      else if (g === 'etiquette') {
        if (!w || rack.p !== p || w.cut || w.k !== 'b') return 'Choisis un de tes fils numérotés.';
        if (w.tag === w.v) return 'Ce fil a déjà son étiquette.';
        w.tag = w.v; Object.assign(e, { r: a.r, i: a.i, tag: w.v, at: [[a.r, a.i]] });
      } else if (g === 'radio') {
        if (!Number.isInteger(a.v) || a.v < 1 || a.v > L.n || !left(s, a.v)) return 'Choisis un numéro encore en jeu.';
        e.v = a.v; e.n = s.know.map((k, q) => { const n = blues(s, q).filter(o => o.w.v === a.v).length; k[a.v] = { n, exact: true }; return n });
      } else if (g === 'stetho') {
        const j = w && !w.cut ? nextLive(rack, a.i) : -1; if (j < 0) return 'Choisis un fil qui a un voisin à droite.';
        const x = rack.w[j], same = x.k === w.k && (w.k !== 'b' || x.v === w.v);
        rack.links.push({ a: a.i, b: j, same }); Object.assign(e, { r: a.r, i: a.i, i2: j, same, at: [[a.r, a.i], [a.r, j]] });
      } else if (g === 'lampe') {
        if (!Number.isInteger(a.p) || a.p < 0 || a.p >= s.n || a.p === p) return 'Choisis un coéquipier.';
        e.p = a.p; e.n = s.redCount[a.p] = live(s, a.p).filter(o => o.w.k === 'r').length;
      } else return 'Outil inconnu.';
      if (b) b.used = true; else s.used[p] = true; emit(s, e); return '';
    }
    return 'Action inconnue.';
  }

  // Ce que la place p a le droit de savoir. Rien d'autre ne quitte l'appareil de l'hôte.
  function view(s, p) {
    const over = s.phase === 'won' || s.phase === 'lost', L = LEVELS[s.level];
    return {
      you: p, level: s.level, n: s.n, phase: s.phase, turn: s.turn, fuse: s.fuse, moves: s.moves, reds: s.reds, gear: s.gear, used: s.used, box: s.box, armed: s.armed, hinted: s.hinted, know: s.know, redCount: s.redCount, ev: s.ev, log: s.log.slice(-25), why: s.why,
      left: range(1, L.n).map(v => left(s, v)), solo: s.phase === 'play' ? soloOf(s, p) : [],
      racks: s.racks.map(r => ({ p: r.p, links: r.links, w: r.w.map(w => r.p === p || over || w.cut ? { k: w.k, v: w.k === 'b' ? w.v : null, cut: w.cut, tag: w.tag, th: w.th } : { k: null, v: null, cut: false, tag: w.tag, th: w.th }) }))
    };
  }

  /* ---------- Robot : ne lit que sa vue, comme un joueur ---------- */
  const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r };
  // Chances de chaque fil caché : compte les râteliers triés compatibles avec ce qui est visible.
  function odds(v) {
    const L = LEVELS[v.level], cats = [];
    for (const x of range(1, L.n)) { cats.push({ k: 'b', v: x, pool: COPIES }); if (L.green) cats.push({ k: 'g', v: x, pool: 0 }); if (v.reds.includes(x)) cats.push({ k: 'r', v: x, pool: 1 }) }
    const known = w => w.k ? w : typeof w.tag === 'number' ? { k: 'b', v: w.tag } : null;
    let reds = L.red ? L.red[0] : 0, greens = L.green || 0;
    for (const r of v.racks) for (const w of r.w) {
      const q = known(w); if (q?.k === 'b') cats.find(c => c.k === 'b' && c.v === q.v).pool--;
      if (q?.k === 'r' || (!q && w.tag === 'r')) reds--; if (q?.k === 'g' || (!q && w.tag === 'g')) greens--;
    }
    const wR = reds > 0 ? reds / v.reds.length : 0, wG = greens > 0 ? greens / L.n : 0;
    const ways = (c, u) => c.k === 'b' ? C(c.pool, u) : u === 0 ? 1 : u === 1 ? (c.k === 'r' ? wR : wG) : 0;
    const fits = (w, c) => { if (w.th && (c.v <= L.n / 2 ? 'bas' : 'haut') !== w.th) return false; const q = known(w); if (q) return q.k === c.k && (q.v == null || q.v === c.v); if (w.tag === 'r' || w.tag === 'g') return c.k === w.tag; if (w.tag === 'pair' || w.tag === 'impair') return c.k === 'b' && (c.v % 2 ? 'impair' : 'pair') === w.tag; return true };
    const fixed = w => !!known(w) || w.tag === 'r' || w.tag === 'g';
    return v.racks.map(r => {
      if (r.p === v.you) return null;
      const n = r.w.length, one = v.racks.filter(x => x.p === r.p).length === 1, K = cats.length;
      const run = (c, i, m) => { let u = 0, alive = 0; for (let j = i; j < i + m; j++) { if (!fits(r.w[j], c)) return 0; if (!fixed(r.w[j])) u++; if (!r.w[j].cut) alive++ } const q = one && c.k === 'b' && v.know[r.p][c.v]; if (q && (q.exact ? alive !== q.n : alive < q.n)) return 0; return ways(c, u) };
      const F = Array.from({ length: K + 1 }, () => new Array(n + 1).fill(0)), B = F.map(a => a.slice()); F[0][0] = 1; B[K][n] = 1;
      const lim = c => c.k === 'b' ? COPIES : 2;
      for (let k = 0; k < K; k++) for (let i = 0; i <= n; i++) if (F[k][i]) for (let m = 0; m <= lim(cats[k]) && i + m <= n; m++) F[k + 1][i + m] += F[k][i] * run(cats[k], i, m);
      for (let k = K - 1; k >= 0; k--) for (let i = 0; i <= n; i++) for (let m = 0; m <= lim(cats[k]) && i + m <= n; m++) if (B[k + 1][i + m]) B[k][i] += B[k + 1][i + m] * run(cats[k], i, m);
      const Z = F[K][n], out = r.w.map(() => ({ r: 0, g: 0, b: {} }));
      if (Z > 0) for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) if (F[k][i]) for (let m = 1; m <= lim(cats[k]) && i + m <= n; m++) {
        const q = F[k][i] * run(cats[k], i, m) * B[k + 1][i + m] / Z; if (!q) continue;
        for (let j = i; j < i + m; j++) if (cats[k].k === 'b') out[j].b[cats[k].v] = (out[j].b[cats[k].v] || 0) + q; else out[j][cats[k].k] += q;
      }
      return out;
    });
  }
  function bot(v) {
    const p = v.you, own = []; v.racks.forEach((r, ri) => r.p === p && r.w.forEach((w, i) => !w.cut && w.k === 'b' && own.push({ r: ri, i, v: w.v, tag: w.tag })));
    const count = x => own.filter(o => o.v === x).length;
    if (v.phase === 'hint') { const o = own.slice().sort((a, b) => count(b.v) - count(a.v) || Math.abs(b.v - v.left.length / 2) - Math.abs(a.v - v.left.length / 2))[0]; return { t: 'hint', r: o.r, i: o.i } }
    if (v.solo.length) return { t: 'solo', v: v.solo[0] };
    // Ses outils sous la main : le sien, et ceux de la caisse déjà débloqués
    const tools = [...(v.used[p] ? [] : [{ g: v.gear[p], a: { t: 'gear' } }]), ...v.box.flatMap((b, i) => b.open && !b.used ? [{ g: b.g, a: { t: 'gear', b: i } }] : [])], has = g => tools.find(o => o.g === g)?.a, free = own.filter(o => typeof o.tag !== 'number');
    if (has('fusible')) return has('fusible');
    const tired = v.gear.findIndex((g, q) => g && v.used[q]); if (has('pile') && tired >= 0) return { ...has('pile'), p: tired };
    if (has('etiquette') && free.length) { const o = free.sort((a, b) => count(b.v) - count(a.v))[0]; return { ...has('etiquette'), r: o.r, i: o.i } }
    const O = odds(v), vals = [...new Set(own.map(o => o.v))], pincer = v.armed === 'pince', safe = v.armed === 'gants', best = double => {
      let top = null;
      O.forEach((o, r) => o && o.forEach((q, i) => {
        const w = v.racks[r].w[i]; if (w.cut || w.tag === 'r') return;
        const j = double ? nextLive(v.racks[r], i) : -1; if (double && j < 0) return;
        for (const x of vals) {
          const a = q.b[x] || 0, b = j >= 0 ? o[j].b[x] || 0 : 0, P = Math.min(1, a + b); if (!P) continue;
          const risk = double ? q.r * o[j].r : q.r, score = P - (safe ? 0 : risk * 4);
          if (!top || score > top.score) top = { score, P, risk, a: { t: 'cut', r, i, v: x } };
        }
        if (q.g > .9 && (!top || top.score < .8)) top = { score: .8, P: q.g, risk: 0, a: { t: 'green', r, i } };
      }));
      return top;
    };
    const m = best(pincer) || best(false);
    if (!m) { // ne devrait pas arriver : plutôt un coup au hasard qu'une partie bloquée
      for (const [r, k] of v.racks.entries()) if (k.p !== p) for (const [i, w] of k.w.entries()) if (!w.cut && w.tag !== 'r' && (!pincer || nextLive(k, i) >= 0)) for (const x of vals) if (w.tag == null || w.tag === x || w.tag === (x % 2 ? 'impair' : 'pair')) return { t: 'cut', r, i, v: x };
      return { t: 'green', ...v.racks.flatMap((k, r) => k.p === p ? [] : k.w.map((w, i) => ({ r, i, w })).filter(o => !o.w.cut && o.w.tag !== 'r').map(({ r, i }) => ({ r, i })))[0] };
    }
    if (m.P < .6 && !v.armed) {
      if (has('radio') && m.a.v && !v.know.some(k => k[m.a.v]?.exact)) return { ...has('radio'), v: m.a.v };
      if (has('thermo')) { // le fil dont on sait le moins de quelle moitié il est
        let t = null; O.forEach((o, r) => o && o.forEach((q, i) => { const w = v.racks[r].w[i]; if (w.cut || w.th || w.tag != null) return; let low = 0; for (const x in q.b) if (+x <= v.left.length / 2) low += q.b[x]; const d = Math.abs(low - .5); if (!t || d < t.d) t = { d, r, i } }));
        if (t && t.d < .35) return { ...has('thermo'), r: t.r, i: t.i };
      }
      if (has('pince') && best(true)) return has('pince'); if (has('gants')) return has('gants');
    }
    return m.a;
  }

  root.Sim = { COPIES, MAXP, LEVELS, GEAR, create, act, view, bot, odds, left, movesFor, fuseFor, nextLive };
})(typeof window === 'undefined' ? globalThis : window);
