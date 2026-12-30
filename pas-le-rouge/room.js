// Le salon, tenu par l'hôte : qui est là, quelle bombe, et la partie en cours. Ni affichage ni réseau.
(function (root) {
  const S = root.Sim, ALL = Object.keys(S.GEAR), GEAR = ALL.filter(g => S.GEAR[g].perso), PERSO = ['pince', 'choix', 'aucun'], BOTS = ['Bambou', 'Filou', 'Chipie', 'Réglisse', 'Tambouille'];
  const clean = n => (typeof n === 'string' ? n : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14);
  // Chaque joueur a son panda (0 à 4), qui le suit même si les places bougent
  const freeLook = r => [0, 1, 2, 3, 4].find(k => !r.seats.some(s => s.look === k));
  const freeGear = r => GEAR.find(g => !r.seats.some(s => s.gear === g));
  const uniq = (r, n) => { n = clean(n) || 'Joueur'; let k = 2, m = n; while (r.seats.some(s => s.name === m)) m = n.slice(0, 11) + ' ' + k++; return m };

  const create = (code, token, name) => { const r = { v: 2, code, opts: { perso: 'pince', box: ['etiquette', 'radio', 'stetho', 'fusible'] }, phase: 'lobby', level: 0, seats: [], done: [], s: null }; hello(r, token, name); return r };
  // Renvoie la place, ou -1 si le salon est plein ou la partie commencée
  function hello(r, token, name) {
    if (typeof token !== 'string' || token.length < 8 || token.length > 64) return -1;
    const i = r.seats.findIndex(s => s.id === token);
    if (i >= 0) { r.seats[i].on = true; r.seats[i].sub = false; return i }
    if (r.phase !== 'lobby' || r.seats.length >= S.MAXP) return -1;
    return r.seats.push({ id: token, name: uniq(r, name), bot: false, sub: false, on: true, gear: freeGear(r), look: freeLook(r) }) - 1;
  }
  // Un joueur absent (ou remplacé par un robot) laisse sa place à qui la demande : utile pour changer d'appareil
  const openSeats = r => r.phase === 'lobby' ? [] : r.seats.map((s, i) => ({ i, name: s.name })).filter(o => !r.seats[o.i].on && !r.seats[o.i].bot);
  function take(r, token, i) { if (typeof token !== 'string' || token.length < 8 || token.length > 64 || r.seats.some(s => s.id === token) || !openSeats(r).some(o => o.i === i)) return -1; r.seats[i].id = token; return hello(r, token) }
  const gone = (r, token) => { const s = r.seats.find(s => s.id === token); if (s) s.on = false };
  function bye(r, token) { const i = r.seats.findIndex(s => s.id === token); if (i > 0) r.phase === 'lobby' ? r.seats.splice(i, 1) : gone(r, token) }
  function gear(r, i, g) {
    const me = r.seats[i]; if (r.phase !== 'lobby' || !me || !GEAR.includes(g) || me.gear === g) return;
    const o = r.seats.find(s => s.gear === g); if (o && !o.bot) return; if (o) o.gear = me.gear; me.gear = g;
  }
  // Réglages de l'hôte. perso : pince double pour tous, au choix, ou aucun outil ; box : les outils à débloquer dans la caisse commune
  function opt(r, k, v) {
    if (r.phase !== 'lobby') return; const o = r.opts;
    if (k === 'perso' && PERSO.includes(v)) o.perso = v;
    if (k === 'box') o.box = v === 'tout' ? ALL.slice() : v === 'rien' ? [] : ALL.filter(g => o.box.includes(g) !== (g === v));
  }
  // Un salon enregistré peut dater d'une version où il y avait d'autres outils, ou des fils verts : on les retire
  function clear(r) {
    const ok = g => !g || !!S.GEAR[g], s = r.s; r.opts.box = r.opts.box.filter(ok);
    r.seats.forEach(p => { if (!ok(p.gear)) { p.gear = null; p.gear = freeGear(r) } });
    if (s) { s.box = s.box.filter(b => ok(b.g)); s.gear.forEach((g, i) => { if (!ok(g)) { s.gear[i] = null; s.used[i] = true } }); const old = e => e && (!ok(e.g) || e.open?.some(g => !ok(g))); s.log = s.log.filter(e => !old(e)); if (old(s.ev)) s.ev = s.log[s.log.length - 1] || null }
    if (s?.racks.some(k => k.w.some(w => w.k === 'g'))) { s.racks.forEach(k => { k.w = k.w.filter(w => w.k !== 'g'); k.links = [] }); s.log = []; s.ev = null } // les rangs ont bougé
    return r;
  }
  const toolOf = (r, s) => r.opts.perso === 'choix' ? s.gear : r.opts.perso === 'pince' ? 'pince' : null;
  function addBot(r) { if (r.phase === 'lobby' && r.seats.length < S.MAXP) r.seats.push({ id: null, name: uniq(r, BOTS.find(b => !r.seats.some(s => s.name === b))), bot: true, sub: false, on: true, gear: freeGear(r), look: freeLook(r) }) }
  const kick = (r, i) => { if (r.phase === 'lobby' && i > 0) r.seats.splice(i, 1) };
  const sub = (r, i) => { const s = r.seats[i]; if (r.phase === 'play' && s && !s.on) s.sub = true };
  function start(r, level, seed) { if (r.seats.length < S.MINP || !S.LEVELS[level]) return; r.level = level; r.s = S.create(seed, level, r.seats.map(s => toolOf(r, s)), r.opts.box.filter(g => g !== 'pile' || r.opts.perso !== 'aucun')); r.phase = 'play' }
  function lobby(r) { r.phase = 'lobby'; r.s = null; r.seats = r.seats.filter((s, i) => !i || s.bot || s.on) }
  function act(r, i, a) { if (r.phase !== 'play') return 'La partie n’est pas en cours.'; const e = S.act(r.s, i, a); if (r.s.phase === 'won' && !r.done.includes(r.level)) r.done.push(r.level); return e }
  // Le prochain robot qui doit agir, ou -1
  function botUp(r) { const s = r.s; if (r.phase !== 'play') return -1; const is = i => r.seats[i].bot || r.seats[i].sub; return s.phase === 'hint' ? s.hinted.findIndex((h, i) => !h && is(i)) : s.phase === 'play' && is(s.turn) ? s.turn : -1 }
  const view = (r, i) => ({ code: r.code, phase: r.phase, you: i, level: r.level, done: r.done, opts: r.opts, seats: r.seats.map(s => ({ name: s.name, bot: s.bot, sub: s.sub, on: s.on, gear: s.gear, tool: toolOf(r, s), look: s.look })), g: r.s ? S.view(r.s, i) : null });

  root.Room = { create, hello, take, openSeats, gone, bye, gear, opt, addBot, kick, sub, start, lobby, act, botUp, view, clean, clear };
})(typeof window === 'undefined' ? globalThis : window);
