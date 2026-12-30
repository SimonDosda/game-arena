require('../sim.js'); const S = Sim, A = require('assert'), G = Object.keys(S.GEAR).filter(g => S.GEAR[g].perso), BOX = Object.keys(S.GEAR), clone = o => JSON.parse(JSON.stringify(o));
const play = (seed, level, n, each, gear) => { const s = S.create(seed, level, (gear || G).slice(0, n), seed % 3 ? BOX : []); let k = 0; while (s.phase === 'hint' || s.phase === 'play') { const p = s.phase === 'hint' ? s.hinted.indexOf(false) : s.turn; each?.(s, p); if (s.phase !== 'hint' && s.phase !== 'play') break; if (s.phase === 'play' && s.turn !== p) continue; A.equal(S.act(s, p, S.bot(S.view(s, p))), ''); A(++k < 400) } return s };
// petit état sur mesure : râteliers écrits à la main, 'r' suivi de leur rang
const make = (level, gear, ...racks) => { const s = S.create(1, level, gear); s.phase = 'play'; s.turn = 0; s.racks = racks.map(([p, ...w]) => ({ p, links: [], w: w.map(x => typeof x === 'number' ? { k: 'b', v: x, cut: false, tag: null } : { k: x[0], v: +x.slice(1), cut: false, tag: null }) })); return s };

{ // distribution : 4 de chaque, trié, réparti à un fil près
  for (let level = 0; level < S.LEVELS.length; level++) for (let n = 2; n <= 5; n++) for (let seed = 1; seed <= 20; seed++) {
    const L = S.LEVELS[level], s = S.create(seed, level, G.slice(0, n)), all = s.racks.flatMap(r => r.w), z = s.racks.map(r => r.w.length);
    for (let v = 1; v <= L.n; v++) A.equal(S.left(s, v), 4); A.equal(all.filter(w => w.k === 'r').length, L.red?.[0] || 0); A(all.every(w => w.k === 'b' || w.k === 'r'));
    A(Math.max(...z) - Math.min(...z) <= 1); s.racks.forEach(r => r.w.reduce((a, b) => (A(a.v <= b.v), b))); A.equal(s.racks.length, n === 2 ? 4 : n);
  }
  console.log('distribution ok');
}
{ // aucune fuite : deux états qui ne diffèrent que par des fils cachés donnent exactement la même vue
  let n = 0; for (let seed = 1; seed <= 40; seed++) play(seed, seed % 10, 2 + seed % 4, s => {
    for (let p = 0; p < s.n; p++) {
      const t = clone(s); t.rng = 0; t.racks.forEach(r => r.p !== p && r.w.forEach(w => { if (!w.cut) { w.k = 'secret'; w.v = 777 } }));
      const a = S.view(s, p), b = S.view(t, p); delete a.left; delete b.left; a.solo = b.solo = 0; // « left » et « solo » ne dépendent que des fils coupés et des siens
      A.deepEqual(a, b); A(!JSON.stringify(b).match(/secret|777|rng|seed/)); n++;
      A.deepEqual(S.view(s, p).left, S.view(s, p).left.map((_, i) => 4 - s.racks.flatMap(r => r.w).filter(w => w.cut && w.k === 'b' && w.v === i + 1).length));
    }
  }); console.log('vues sans fuite', n);
}
{ // jamais bloqué : quel que soit l'état, le joueur dont c'est le tour a un coup gagnant
  for (let seed = 1; seed <= 60; seed++) play(seed, seed % 10, 2 + seed % 4, (s, p) => {
    if (s.phase !== 'play') return; const own = s.racks.filter(r => r.p === p).flatMap(r => r.w).filter(w => w.k === 'b' && !w.cut); A(own.length);
    for (let v = 1; v <= S.LEVELS[s.level].n; v++) A(S.left(s, v) % 2 === 0);
    A(S.view(s, p).solo.length || s.racks.some(r => r.p !== p && r.w.some(w => !w.cut && w.k === 'b' && own.some(o => o.v === w.v))));
  }); console.log('jamais bloqué');
}
{ // le fil montré au début garde sa marque chez tout le monde, même coupé
  for (let seed = 1; seed <= 20; seed++) play(seed, seed % 10, 4 + seed % 2, s => {
    if (s.phase !== 'play' || S.LEVELS[s.level].dark) return;
    for (let p = 0; p < s.n; p++) for (let q = 0; q < s.n; q++) A.equal(S.view(s, p).racks.filter(r => r.p === q).flatMap(r => r.w).filter(w => w.first).length, 1);
  }); console.log('fil du début ok');
}
{ // coupe réussie, ratée, rouge
  const mk = (g = 'gants') => make(3, [g, 'pince', 'radio'], [0, 1, 1, 2, 5], [1, 1, 2, 'r2', 5], [2, 1, 2, 2, 5, 5]);
  let s = mk(), f = s.fuse; A.equal(S.act(s, 0, { t: 'cut', r: 1, i: 0, v: 1 }), ''); A(s.racks[1].w[0].cut && s.racks[0].w[0].cut && !s.racks[0].w[1].cut); A.equal(s.fuse, f); A.equal(s.turn, 1);
  s = mk(); S.act(s, 0, { t: 'cut', r: 1, i: 1, v: 1 }); A.equal(s.fuse, f - 1); A.equal(s.racks[1].w[1].tag, 2); A(!s.racks[1].w[1].cut); A.deepEqual(s.know[0][1], { n: 1, exact: false });
  s = mk(); S.act(s, 0, { t: 'cut', r: 1, i: 2, v: 2 }); A.equal(s.phase, 'lost'); A.equal(s.why, 'red');
  s = mk(); S.act(s, 0, { t: 'gear' }); S.act(s, 0, { t: 'cut', r: 1, i: 2, v: 2 }); A.equal(s.phase, 'play'); A.equal(s.fuse, f); A.equal(s.racks[1].w[2].tag, 'r'); A.equal(s.armed, null);
  s.turn = 0; A(S.act(s, 0, { t: 'cut', r: 1, i: 2, v: 2 }));
  s = mk(); s.fuse = 2; S.act(s, 0, { t: 'cut', r: 1, i: 1, v: 1 }); A.equal(s.phase, 'play'); A.equal(s.fuse, 1);
  s = mk(); s.fuse = 1; S.act(s, 0, { t: 'cut', r: 1, i: 1, v: 1 }); A.equal(s.why, 'fuse'); A.equal(s.fuse, 0);
  for (const n of [2, 3, 4, 5]) S.LEVELS.forEach((_, l) => A.equal(S.create(1, l, Array(n).fill('pince'), []).fuse, n)); // une vie par joueur
  s = mk('pince'); S.act(s, 0, { t: 'gear' }); S.act(s, 0, { t: 'cut', r: 1, i: 0, v: 2 }); A(s.racks[1].w[1].cut && !s.racks[1].w[0].cut);
  s = mk('pince'); S.act(s, 0, { t: 'gear' }); S.act(s, 0, { t: 'cut', r: 1, i: 1, v: 5 }); A.equal(s.phase, 'play'); A.equal(s.fuse, f - 1); A.equal(s.racks[1].w[1].tag, 2);
  s = mk('radio'); S.act(s, 0, { t: 'gear', v: 5 }); A.deepEqual(s.know.map(k => k[5].n), [1, 1, 2]); A.equal(s.turn, 0); S.act(s, 0, { t: 'cut', r: 2, i: 3, v: 5 }); A.deepEqual(s.know.map(k => k[5].n), [0, 1, 1]);
  s = mk('stetho'); S.act(s, 0, { t: 'gear', r: 2, i: 1 }); A.deepEqual(s.racks[2].links, [{ a: 1, b: 2, same: true }]);
  { // stéthoscope : le voisin collé, à gauche ou à droite, même coupé
    const t = (r, i, v, cut) => { const s = mk('stetho'); cut.forEach(i => s.racks[r].w[i].cut = true); const err = S.act(s, 0, { t: 'gear', r, i, v }); return err ? 'non' : s.racks[r].links[0] };
    A.deepEqual(t(2, 2, -1, [1]), { a: 1, b: 2, same: true }); A.deepEqual(t(2, 2, 1, [3, 4]), { a: 2, b: 3, same: false }); A.deepEqual(t(1, 2, -1, [1]), { a: 1, b: 2, same: false });
    A.equal(t(2, 4, 1, []), 'non'); A.equal(t(2, 0, -1, []), 'non'); A.equal(t(2, 1, 1, [1]), 'non');
  }
  s = mk('lampe'); S.act(s, 0, { t: 'gear', p: 1 }); A.equal(s.redCount[1], 1); A(S.act(s, 0, { t: 'gear', p: 2 }));
  s = mk('etiquette'); S.act(s, 0, { t: 'gear', r: 0, i: 0 }); A.equal(s.racks[0].w[0].tag, 1); S.act(s, 0, { t: 'cut', r: 1, i: 0, v: 1 }); A(!s.racks[0].w[0].cut && s.racks[0].w[1].cut);
  s = make(3, ['gants', 'pince'], [0, 5, 5], [1, 3, 'r4', 5, 5], [0, 3, 3], [1, 3]); A.deepEqual(S.view(s, 0).solo, []); A(S.act(s, 0, { t: 'solo', v: 5 })); A.equal(S.act(s, 0, { t: 'cut', r: 1, i: 2, v: 5 }), ''); s.turn = 0; S.act(s, 0, { t: 'cut', r: 1, i: 3, v: 5 }); s.turn = 0; S.act(s, 0, { t: 'cut', r: 1, i: 0, v: 3 });
  A.equal(s.turn, 1); S.act(s, 1, { t: 'cut', r: 2, i: 1, v: 3 }); A.equal(s.phase, 'won'); A.equal(s.racks[1].w[1].tag, 'r'); console.log('coupes et outils ok');
}
{ // caisse commune : fermée au départ, ouverte à la première paire, une seule fois, par n'importe qui
  const mk = b => { const s = make(3, ['pince', null], [0, 1, 1, 2, 8], [1, 1, 1, 2, 'r7', 9]); s.box = b.map(g => ({ g, v: 1, open: false, used: false })); return s };
  let s = mk(['fusible', 'radio']), f = s.fuse; A(S.act(s, 0, { t: 'gear', b: 0 })); A.equal(S.act(s, 0, { t: 'cut', r: 1, i: 0, v: 1 }), ''); A.deepEqual(s.ev.open, ['fusible', 'radio']);
  A.equal(s.turn, 1); A(S.act(s, 1, { t: 'gear' })); A.equal(S.act(s, 1, { t: 'gear', b: 0 }), ''); A.equal(s.fuse, f + 1); A(S.act(s, 1, { t: 'gear', b: 0 })); A.equal(s.turn, 1);
  A.equal(S.act(s, 1, { t: 'gear', b: 1, v: 2 }), ''); for (const b of [2, -1, 1.5, '0', {}]) A(S.act(s, 1, { t: 'gear', b }));
  s = mk(['pile', 'gants']); s.box.forEach(b => b.open = true); A(S.act(s, 0, { t: 'gear', b: 0, p: 0 })); S.act(s, 0, { t: 'gear' }); A(S.act(s, 0, { t: 'gear', b: 1 })); A(s.used[0] && !s.box[1].used); A(S.act(s, 0, { t: 'gear', b: 0, p: 1 })); A.equal(S.act(s, 0, { t: 'gear', b: 0, p: 0 }), ''); A(!s.used[0]);
  const c = S.create(4, 0, ['pince', 'pince'], BOX); A.equal(new Set(c.box.map(b => b.v)).size, BOX.length); A(c.box.every(b => !b.open)); console.log('caisse à outils ok');
}
{ // tout vient du réseau : une action absurde est refusée sans rien changer
  const junk = [undefined, null, -1, 0, 1, 2, 3, 99, 1.5, NaN, '1', '__proto__', {}, []]; let no = 0, yes = 0;
  for (let seed = 1; seed <= 3000; seed++) { const s = S.create(seed, seed % 10, G.slice(seed % 2, 2 + seed % 2 + seed % 4), BOX), q = x => junk[(seed * x + (seed >> 3)) % junk.length];
    for (let k = 0; k < 12; k++) { const p = k % s.n, a = { t: ['hint', 'cut', 'vert', 'solo', 'gear', 'x', '__proto__'][(seed + k) % 7], r: q(3 + k), i: q(5 + k), v: q(7 + k), p: q(11 + k), b: q(13 + k) }, b = JSON.stringify(s), err = S.act(s, p, a); if (err) { A.equal(JSON.stringify(s), b); no++ } else yes++ } }
  for (const a of [null, undefined, 3, 'x', []]) A(S.act(S.create(1, 0, G.slice(0, 2)), 0, a)); console.log('actions refusées', no, '| acceptées', yes);
}
