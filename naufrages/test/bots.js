require('../sim.js'); const S = globalThis.Sim, { T } = S;
// Un bot = quelques choix stratégiques ; il réévalue la situation toutes les 6 heures.
function place(s, k) {
  if (!S.can(s, S.costOf(s, k))) return false;
  let best = -1, q = -1e9;
  for (let i = 0; i < 900; i++) if (!S.why(s, k, i)) {
    let v = -S.dist(i, s.camp) * .4 + S.treesNear(s, i) * .3;
    if (k === 'eau' || k === 'pierre') { const f = S.nearest(s, { i, k }); v -= f ? f.d * 1.5 : 40; }
    if (k === 'peche') { const f = S.nearest(s, { i, k }); v -= f ? f.d : 20; v -= 2 * s.b.filter(b => b.k === 'peche' && S.dist(b.i, i) < 6).length; }
    if (k === 'bois') v += S.near(i, 3.2).filter(n => s.t[n] === T.FOREST).length;
    if (v > q) { q = v; best = i; }
  }
  return best >= 0 && !!S.build(s, k, best);
}
function play(seed, o, max = 160) {
  const s = S.skipIntro(S.create(seed)); let g = 0;
  while (!s.over && S.day(s) < max) {
    if (s.tick % 6 === 0) think(s, o);
    S.step(s);
    for (const k in s.res) if (!(s.res[k] >= -1e-6)) throw Error('res ' + k + s.res[k]);
    if (S.free(s) < 0) throw Error('free<0');
  }
  return s;
}
function think(s, o) {
  const n = k => s.b.filter(b => b.k === k).length, P = s.p.length, busy = S.pending(s).length;
  const c = S.canSail(s); if (c.ok && true) return S.sail(s);
  { const y = s.b.find(b => b.k === 'chantier'); if (y) S.launch(s, y); }
  if (busy < 2 || s.b.filter(b => b.todo).length < 1 && S.free(s) > 4) {
    if (!n('bois')) place(s, 'bois');
    else if (!n('eau')) place(s, 'eau');
    else if (!n('peche')) place(s, 'peche');
    else if (S.beds(s) + 4 * s.b.filter(b => b.k === 'abri' && !S.works(b)).length < P * o.shelter) place(s, 'abri');
    else if (S.age(s) < 1) S.upgrade(s, s.b[0]);
    else if (o.army && S.age(s) > 0 && 2 * n('caserne') < Math.min(o.army, S.herd(s)) && (s.res.stone >= 5 || n('pierre'))) place(s, 'caserne');
    else if (o.vigie && !n('vigie')) place(s, 'vigie');
    else if (!n('pierre')) place(s, 'pierre');
    else if ((s.b.filter(b => b.k === 'peche' && S.nearest(s, b)).length * 6 + n('potager') * 7) * .8 < P * (s.sections ? 1.6 : 1.1)) (s.res.stone >= 6 && place(s, 'potager')) || (n('peche') < 5 && place(s, 'peche'));
    else if (n('eau') * 10 < P + n('potager') * 2) place(s, 'eau');
    else if (S.age(s) < 2) { const g = S.goals(s).find(g => g[1] < g[2]); if (g) (g[0] !== 'caserne' && g[0] !== 'potager' && g[0] !== 'pierre' || n(g[0]) < g[2]) && place(s, g[0]); else S.upgrade(s, s.b[0]); }
    else if (s.res.wood < 40 && S.full(s, 'wood')) place(s, 'bois');
    else if (!n('chantier')) place(s, 'chantier');
    else if (['bois', 'eau', 'peche'].some(k => { const H = s.b.filter(z => z.k === k), d = Math.min(...H.map(z => (S.nearest(s, z) || { d: 99 }).d)); return H.length < 4 && d > 6 && S.nearest(s, { i: s.camp, k }) && place(s, k); })) ;
  }
  if (o.up && !S.pending(s).length) { const b = s.b.filter(b => S.works(b) && S.upCost(b) && !S.upLocked(s, b) && ['peche', 'eau', 'bois', 'abri', 'potager'].includes(b.k) && (!S.nearest(s, b) === !S.HUT[b.k])).sort((a, c) => (a.up || 0) - (c.up || 0))[0]; if (b && S.can(s, S.upCost(b)) && s.res.stone >= S.upCost(b).stone + (n('chantier') ? 0 : S.age(s) < 2 ? 25 : 10) && s.b.reduce((a, x) => a + (x.up || 0), 0) < o.up) S.upgrade(s, b); }
  // répartition : on remet tout à zéro puis on remplit par priorité
  for (const b of s.b) b.w = 0;
  let keep = S.pending(s).length ? Math.max(1, Math.round(P * .3)) : 0;
  const put = (k, cond) => { for (const b of s.b.filter(b => b.k === k)) while (S.free(s) > keep && cond() && b.w < S.maxOf(b) && S.works(b)) { const w = b.w; S.assign(s, b, w + 1); if (b.w === w) break; } };
  const r = () => S.rates(s), goal = P * (n('chantier') ? 5 : 3);
  if (o.army && (S.warned(s) || (s.beasts || []).length)) put('caserne', () => S.soldiers(s) < Math.min(o.army, S.herd(s)));
  if (o.vigie) put('vigie', () => s.seen.some(x => !x));
  put('eau', () => r().water < (s.res.water < goal ? 1.5 : -1));
  put('potager', () => r().food < (s.res.food < goal ? 2 : -1));
  put('peche', () => r().food < (s.res.food < goal ? 2 : -1));
  put('bois', () => s.res.wood < 60 && s.b.reduce((a, b) => a + (b.k === 'bois' ? b.w : 0), 0) < o.salv + 1);
  put('pierre', () => s.res.stone < (n('chantier') ? 30 : 40));
  put('chantier', () => s.secPaid);
  put('vigie', () => s.seen.some(x => !x));
  put('bois', () => s.res.wood < 80);
}
const bots = {
  passif: null,
  'équilibré': { shelter: 1, up: 4, vigie: 1, salv: 2, last: 90, army: 5 },
  'tout améliorer': { shelter: 1, up: 20, vigie: 1, salv: 2, last: 90, army: 5 },
  'sans améliorer': { shelter: 1, up: 0, vigie: 1, salv: 2, last: 90, army: 5 },
  'sans abri': { shelter: 0, up: 1, vigie: 1, salv: 2, last: 75, army: 5 },
  'sans soldats': { shelter: 1, up: 4, vigie: 1, salv: 2, last: 90, army: 0 },
  'sans explorer': { shelter: 1, up: 1, vigie: 0, salv: 2, last: 75, army: 5 },
};
const K = +process.argv[2] || 150, med = a => a.sort((x, y) => x - y)[a.length >> 1];
for (const name in bots) {
  const r = []; for (let i = 0; i < K; i++) { if (bots[name]) r.push(play(1000 + i, bots[name])); else { const s = S.skipIntro(S.create(1000 + i)); while (!s.over && S.day(s) < 160) { S.step(s); } r.push(s); } }
  const w = r.filter(s => s.over && s.over.win);
  console.log(name.padEnd(16), 'départs', (100 * w.length / K).toFixed(0).padStart(3) + '%', '| jour', w.length ? med(w.map(s => s.over.day)) : '-', '| sauvés', (w.reduce((a, s) => a + s.over.saved, 0) / (w.length || 1)).toFixed(1), '| causes', JSON.stringify(r.reduce((a, s) => { for (const k in s.why || {}) a[k] = Math.round((a[k] || 0) + s.why[k]); return a; }, {})), '| morts', (r.reduce((a, s) => a + s.dead, 0) / K).toFixed(1), '| perdus', r.filter(s => s.over && !s.over.win).length, 'j', med(r.filter(s => s.over && !s.over.win).map(s => s.over.day)) || '-');
}
