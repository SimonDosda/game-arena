// Liaison entre appareils : pair à pair (WebRTC) avec PeerJS. Le serveur public de PeerJS sert seulement à se trouver.
// Pour passer à une base de données, il suffit de refaire Net.host et Net.join avec les mêmes fonctions.
(function (root) {
  const PRE = 'game-arena-pas-le-rouge-', PING = 4000, DEAD = 15000, opts = () => ({ debug: 0, ...root.PEER_OPTS });

  // Les deux rendent aussi id() et call(id, flux) pour la visio, et préviennent d'un appel avec on.call(appel).
  // on.up() salon ouvert · on.down() injoignable · on.taken() code déjà pris · on.msg(c, m) · on.gone(c)
  function host(code, on) {
    let peer, stop = false, timer = 0; const all = new Set();
    const again = f => { clearTimeout(timer); if (!stop) timer = setTimeout(f, 2000) };
    const drop = c => { if (all.delete(c)) { try { c.raw.close() } catch { } on.gone(c) } };
    function boot() {
      const me = peer = new root.Peer(PRE + code, opts());
      me.on('open', () => me === peer && on.up());
      me.on('call', mc => me === peer && on.call?.(mc));
      me.on('connection', raw => { const c = { raw, last: Date.now(), send: m => { try { if (raw.open) raw.send(m) } catch { } }, close: () => setTimeout(() => drop(c), 300) };
        raw.on('open', () => all.add(c)); raw.on('close', () => drop(c)); raw.on('error', () => drop(c));
        raw.on('data', m => { c.last = Date.now(); if (all.has(c) && m && typeof m === 'object' && m.t !== 'ping') on.msg(c, m) }) });
      me.on('error', e => { if (me !== peer || stop) return; if (e.type === 'unavailable-id' && on.taken() === false) return api.close(); if (me.destroyed || !me.id || !me.open) { on.down(); again(fix) } });
      me.on('disconnected', () => { if (me === peer && !stop) { on.down(); again(fix) } });
    }
    // Les parties continuent même sans le serveur de rencontre : on garde les liaisons ouvertes si possible
    function fix() { if (stop || (peer.open && !peer.disconnected)) return; if (peer.destroyed || !all.size) { peer.destroy(); boot() } else try { peer.reconnect(); again(fix) } catch { boot() } }
    const beat = setInterval(() => { for (const c of [...all]) if (Date.now() - c.last > DEAD) drop(c); else c.send({ t: 'ping' }) }, PING);
    const wake = () => { if (!document.hidden) { for (const c of all) c.last = Math.max(c.last, Date.now() - DEAD / 2); fix() } };
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
    const api = { id: () => peer?.id || PRE + code, call: (id, s) => peer.call(id, s), close() { stop = true; clearInterval(beat); clearTimeout(timer); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); setTimeout(() => peer.destroy(), 300) } };
    boot(); return api;
  }

  // on.up() relié · on.down() liaison perdue, on réessaie · on.none() aucun salon à ce code · on.msg(m)
  function join(code, on) {
    let peer, raw, up = false, stop = false, last = 0, born = 0, timer = 0;
    const again = ms => { clearTimeout(timer); if (!stop) timer = setTimeout(boot, ms) };
    const lost = () => { if (stop) return; if (up) { up = false; on.down() } again(1500) };
    function boot() {
      clearTimeout(timer); const old = peer; peer = null; old?.destroy(); if (stop) return;
      const me = peer = new root.Peer(opts()); born = Date.now();
      me.on('call', mc => me === peer && on.call?.(mc));
      me.on('open', () => { if (me !== peer || raw?.peerRef === me) return; const c = raw = me.connect(PRE + code, { reliable: true, serialization: 'json' }); c.peerRef = me;
        c.on('open', () => { if (me !== peer) return; up = true; last = Date.now(); on.up() });
        c.on('data', m => { if (me !== peer) return; last = Date.now(); if (m && typeof m === 'object' && m.t !== 'ping') on.msg(m) });
        c.on('close', () => me === peer && lost()) });
      me.on('error', e => { if (me !== peer || stop) return; if (e.type === 'peer-unavailable') on.none(); if (!up) again(3000) });
    }
    const check = () => { if (stop) return; const now = Date.now(); if (up) { if (now - last > DEAD) { lost(); boot() } else api.send({ t: 'ping' }) } else if (now - born > 15000) boot() };
    const beat = setInterval(check, PING), wake = () => { if (!document.hidden && !up) boot(); else check() };
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
    const api = { id: () => peer?.id || '', call: (id, s) => peer.call(id, s), send(m) { try { if (raw?.open) { raw.send(m); return true } } catch { } return false }, close() { stop = true; clearInterval(beat); clearTimeout(timer); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); setTimeout(() => peer?.destroy(), 300) } };
    boot(); return api;
  }
  root.Net = { host, join };
})(window);
