require('../sim.js'); require('../room.js'); const R = Room, A = require('assert'), T = n => 'jeton-' + n + '-xxxx';
const r = R.create('ABCD', T(0), 'Ana'); A.equal(R.hello(r, T(1), '  Ana  '), 1); A.equal(r.seats[1].name, 'Ana 2'); A.equal(R.hello(r, T(1), 'Zoé'), 1); A.equal(r.seats.length, 2);
A.equal(R.hello(r, 42, 'x'), -1); A.equal(R.hello(r, T(2), { a: 1 }), 2); A.equal(r.seats[2].name, 'Joueur'); R.addBot(r); R.addBot(r); R.addBot(r); A.equal(r.seats.length, 5); A.equal(R.hello(r, T(9), 'Trop'), -1);
A.equal(new Set(r.seats.map(s => s.gear)).size, 5); A.equal(new Set(r.seats.map(s => s.look)).size, 5); A.equal(new Set(r.seats.map(s => s.name)).size, 5); const g3 = r.seats[3].gear, g0 = r.seats[0].gear; R.gear(r, 0, r.seats[1].gear); A.equal(r.seats[0].gear, g0); R.gear(r, 0, g3); A.equal(r.seats[0].gear, g3); A.equal(r.seats[3].gear, g0); R.gear(r, 0, '__proto__'); A.equal(r.seats[0].gear, g3);
{ const o = r.opts; A.equal(R.view(r, 0).seats[0].tool, 'pince'); R.opt(r, 'perso', 'choix'); A.equal(R.view(r, 0).seats[0].tool, r.seats[0].gear); R.opt(r, 'perso', '__proto__'); A.equal(o.perso, 'choix'); R.opt(r, 'box', 'rien'); R.opt(r, 'box', 'gants'); R.opt(r, 'box', 'zzz'); A.deepEqual(o.box, ['gants']); R.opt(r, 'box', 'gants'); A.deepEqual(o.box, []); R.opt(r, 'box', 'tout'); A.equal(o.box.length, 8);
  const q = JSON.parse(JSON.stringify(r)); R.opt(q, 'perso', 'aucun'); R.start(q, 0, 3); A(q.s.gear.every(g => g === null)); A.equal(q.s.box.length, 7); R.opt(q, 'box', 'rien'); A.equal(q.opts.box.length, 8) }
R.kick(r, 0); A.equal(r.seats.length, 5); R.bye(r, T(2)); A.equal(r.seats.length, 4); A(R.act(r, 0, { t: 'hint' }));
R.start(r, 3, 5); A.equal(R.hello(r, T(9), 'Tard'), -1); A(!JSON.stringify(R.view(r, 1)).includes('jeton')); A.equal(R.take(r, T(9), 1), -1);
R.gone(r, T(1)); A.deepEqual(R.openSeats(r), [{ i: 1, name: 'Ana 2' }]); R.sub(r, 0); A(!r.seats[0].sub); R.sub(r, 1); A(r.seats[1].sub);
let k = 0; while (['hint', 'play'].includes(r.s.phase)) { let i = R.botUp(r); if (i < 0) i = 0; A.equal(R.act(r, i, Sim.bot(Sim.view(r.s, i))), ''); A(++k < 300); A(JSON.stringify(R.view(r, 0)).length < 14000) }
A.equal(R.hello(r, T(1), ''), 1); A(!r.seats[1].sub && r.seats[1].on); R.gone(r, T(1)); A.equal(R.take(r, T(8), 1), 1); A.equal(R.hello(r, T(1), 'Ancien'), -1);
R.gone(r, T(8)); R.lobby(r); A.equal(r.seats.length, 3); A.equal(r.s, null); 
// Un salon enregistré avant le retrait d'un outil se reprend sans lui
{ const o = R.create('ABCD', T(0), 'Ana'); R.addBot(o); R.addBot(o); R.start(o, 0, 3); A.equal(o.phase, 'lobby'); R.addBot(o); R.start(o, 0, 3); A.equal(o.phase, 'play'); // quatre au minimum
  o.opts.box.push('thermo'); o.seats[1].gear = 'thermo'; o.s.gear[1] = 'thermo'; o.s.box.push({ g: 'thermo', v: 4, open: true, used: false }); o.s.ev = { id: 1, t: 'gear', g: 'thermo', by: 1 }; o.s.log = [o.s.ev];
  o.s.racks[0].w.splice(2, 0, { k: 'g', v: 3, cut: false, tag: null }); // un fil vert d'une ancienne partie
  const q = R.clear(JSON.parse(JSON.stringify(o))); A(!JSON.stringify(R.view(q, 0)).includes('thermo')); A(Sim.GEAR[q.seats[1].gear]); A.equal(new Set(q.seats.map(s => s.gear)).size, 4); A.equal(q.s.ev, null); A(!q.s.racks.some(k => k.w.some(w => w.k === 'g')));
  let n = 0; while (['hint', 'play'].includes(q.s.phase)) { const i = Math.max(0, R.botUp(q)); A.equal(R.act(q, i, Sim.bot(Sim.view(q.s, i))), ''); A(++n < 300) } }
console.log('salon ok');
