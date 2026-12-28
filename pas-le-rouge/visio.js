// Micro et caméra. Chacun envoie son image et sa voix directement aux autres joueurs assis dans le salon ; l'hôte dit seulement qui est là.
// Un envoi = un appel à sens unique. Allumer ou couper quelque chose refait les appels : simple, et une panne ici ne touche jamais la partie.
(function (root) {
  const RETRY = 5000, SLOW = 15000;
  let link = null, me = -1, seats = [], tell = () => { }, warn = () => { }, ctx = () => null, ver = 0, busy = false, beat = 0, blocked = false;
  const mine = { mic: null, cam: null, video: null, an: null, loud: 0 }, out = new Map(), inn = new Map(), wait = new Map();
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none'; box.setAttribute('aria-hidden', 'true'); document.body.append(box);

  function media(tag, stream, muted) {
    const m = document.createElement(tag); m.autoplay = true; m.playsInline = true; m.setAttribute('playsinline', ''); m.muted = muted; m.srcObject = stream; box.append(m);
    m.play().catch(e => { if (e.name === 'NotAllowedError' && !muted && !blocked) { blocked = true; warn('Touche l’écran pour entendre les autres.') } }); return m;
  }
  const wipe = m => { if (m) { m.srcObject = null; m.remove() } };
  // Volume : sert à montrer qui parle
  function ear(stream) { const c = ctx(); if (!c || !stream.getAudioTracks().length) return null; try { const s = c.createMediaStreamSource(stream), a = c.createAnalyser(); a.fftSize = 512; s.connect(a); return { a, s, d: new Uint8Array(a.fftSize) } } catch { return null } }
  function level(e) { if (!e) return 0; e.a.getByteTimeDomainData(e.d); let q = 0; for (const v of e.d) q += (v - 128) * (v - 128); return Math.sqrt(q / e.d.length) }

  /* ---------- Envoyer ---------- */
  const tracks = () => [mine.mic, mine.cam].filter(Boolean);
  function hang(pid) { const o = out.get(pid); if (!o) return; out.delete(pid); try { o.mc.close() } catch { } }
  function ring(pid, tries) {
    let mc; try { mc = link.call(pid, new MediaStream(tracks())) } catch { } if (!mc) return;
    const o = { mc, ver, born: Date.now(), ok: false, tries }; out.set(pid, o);
    mc.on('error', () => { o.dead = true }); mc.on('close', () => { o.dead = true });
  }
  function slim(o) { // petites images : à cinq, chaque téléphone envoie quatre fois la sienne
    for (const s of o.mc.peerConnection?.getSenders?.() || []) if (s.track?.kind === 'video') try { const p = s.getParameters(); if (p.encodings?.length) { p.encodings[0].maxBitrate = 160000; s.setParameters(p).catch(() => { }) } } catch { }
  }
  function sync() {
    const on = link && tracks().length, want = new Set(on ? seats.filter((s, i) => s && s.pid && i !== me).map(s => s.pid) : []), now = Date.now();
    for (const [pid, o] of [...out]) {
      const st = o.mc.peerConnection?.connectionState; if (st === 'connected' && !o.ok) { o.ok = true; o.tries = 0; slim(o) }
      if (!want.has(pid) || o.ver !== ver) hang(pid);
      else if ((o.dead || st === 'failed' || st === 'closed' || (!o.ok && now - o.born > SLOW)) && now - o.born > RETRY * Math.min(6, o.tries + 1)) { const k = o.tries + 1; hang(pid); ring(pid, k) }
    }
    for (const pid of want) if (!out.has(pid)) ring(pid, 0);
    const from = pid => seats.find((s, i) => s && s.pid === pid && i !== me && (s.mic || s.cam));
    for (const pid of [...inn.keys()]) if (!from(pid)) drop(pid);
    for (const [mc, t] of [...wait]) if (from(mc.peer)) { wait.delete(mc); pick(mc) } else if (now - t > 10000) { wait.delete(mc); try { mc.close() } catch { } }
  }

  /* ---------- Recevoir : seulement de quelqu'un que l'hôte a fait asseoir ---------- */
  function onCall(mc) { if (wait.size > 12) return mc.close(); wait.set(mc, Date.now()); mc.on('close', () => wait.delete(mc)); mc.on('error', () => { }); sync() }
  function pick(mc) {
    drop(mc.peer); const r = { mc, video: null, audio: null, an: null, loud: 0, live: false }; inn.set(mc.peer, r);
    const over = () => { if (inn.get(mc.peer) === r) { drop(mc.peer); tell() } };
    mc.on('close', over); mc.on('error', over);
    mc.on('stream', s => { if (inn.get(mc.peer) !== r) return;
      if (s.getVideoTracks().length && !r.video) { r.video = media('video', new MediaStream(s.getVideoTracks()), true); r.video.addEventListener('playing', () => { r.live = true; tell() }) }
      if (s.getAudioTracks().length && !r.audio) { r.audio = media('audio', new MediaStream(s.getAudioTracks()), false); r.sound = r.audio.srcObject; tell() } });
    try { mc.answer() } catch { over() }
  }
  function drop(pid) { const r = inn.get(pid); if (!r) return; inn.delete(pid); wipe(r.video); wipe(r.audio); try { r.an?.s.disconnect() } catch { } try { r.mc.close() } catch { } }

  /* ---------- Mon micro, ma caméra ---------- */
  const WHY = { NotAllowedError: k => `Accès refusé. Autorise ${k === 'mic' ? 'le micro' : 'la caméra'} pour ce site dans les réglages du navigateur.`, NotFoundError: k => k === 'mic' ? 'Aucun micro trouvé.' : 'Aucune caméra trouvée.', NotReadableError: k => `${k === 'mic' ? 'Le micro est utilisé' : 'La caméra est utilisée'} par une autre application.` };
  function off(k) { const t = mine[k]; mine[k] = null; if (t) { t.onended = null; t.stop() } if (k === 'cam') { wipe(mine.video); mine.video = null } else { try { mine.an?.s.disconnect() } catch { } mine.an = null } }
  async function toggle(k) {
    if (busy || (k !== 'mic' && k !== 'cam')) return false;
    if (mine[k]) off(k);
    else {
      if (!navigator.mediaDevices?.getUserMedia) { warn('Ce navigateur ne donne pas accès au micro ni à la caméra ici.'); return false }
      busy = true; const was = link; let s;
      try { s = await navigator.mediaDevices.getUserMedia(k === 'mic' ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } } : { video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15, max: 20 }, facingMode: 'user' } }) }
      catch (e) { warn((WHY[e.name] || (() => 'Impossible d’allumer ' + (k === 'mic' ? 'le micro.' : 'la caméra.')))(k)); return false } finally { busy = false }
      const t = s.getTracks()[0]; if (!link || link !== was) { t.stop(); return false } // parti pendant la demande d'autorisation
      mine[k] = t; t.onended = () => { off(k); ver++; sync(); tell(true) };
      if (k === 'cam') { mine.video = media('video', s, true); mine.video.addEventListener('playing', () => tell()) } else mine.stream = s;
    }
    ver++; sync(); tell(true); return true;
  }

  /* ---------- Affichage : les vidéos vivent hors de la page, on les recopie dans les ronds ---------- */
  const vid = i => i === me ? mine.video : inn.get(seats[i]?.pid)?.video;
  function paint() {
    for (const c of document.querySelectorAll('canvas[data-cam]')) { const i = +c.dataset.cam, v = vid(i); if (!v || v.readyState < 2) continue; const g = c.getContext('2d'), W = c.width, H = c.height, z = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * z, h = v.videoHeight * z;
      g.save(); if (i === me) { g.translate(W, 0); g.scale(-1, 1) } g.drawImage(v, (W - w) / 2, (H - h) / 2, w, h); g.restore() }
  }
  function voices() {
    if (mine.mic && !mine.an) mine.an = ear(mine.stream); for (const r of inn.values()) if (r.sound && !r.an) r.an = ear(r.sound);
    const now = Date.now(); if (level(mine.an) > 5) mine.loud = now; for (const r of inn.values()) if (level(r.an) > 5) r.loud = now;
    for (const e of document.querySelectorAll('[data-vis]')) { const i = +e.dataset.vis, l = i === me ? mine.loud : inn.get(seats[i]?.pid)?.loud; e.classList.toggle('parle', !!l && now - l < 450) }
  }
  let last = 0, n = 0; function loop(t) { if (!link) { beat = 0; return } if (t - last > 60) { last = t; paint(); if (++n % 2) voices() } beat = requestAnimationFrame(loop) }
  addEventListener('pointerdown', () => { blocked = false; for (const r of inn.values()) for (const m of [r.audio, r.video]) if (m?.paused) m.play().catch(() => { }) });
  setInterval(() => { if (link) sync() }, 1500);

  root.Visio = {
    init(o) { tell = o.tell; warn = o.warn; ctx = o.ctx }, onCall, toggle, paint,
    // La liste vient de l'hôte : pour chaque place, { pid, mic, cam } ou null
    seat(l, i, list) { link = l; me = i; seats = (Array.isArray(list) ? list : []).slice(0, 8).map(s => s && typeof s.pid === 'string' ? { pid: s.pid, mic: !!s.mic, cam: !!s.cam } : null); if (!beat) beat = requestAnimationFrame(loop); sync() },
    stop() { off('mic'); off('cam'); for (const p of [...out.keys()]) hang(p); for (const p of [...inn.keys()]) drop(p); for (const mc of wait.keys()) try { mc.close() } catch { } wait.clear(); link = null; seats = []; me = -1; mine.loud = 0 },
    get on() { return { mic: !!mine.mic, cam: !!mine.cam } },
    // Pour une place : micro allumé, image prête, et liaison en attente
    look(i) { const s = seats[i], r = s && inn.get(s.pid); if (i === me) return { mic: !!mine.mic, cam: !!mine.video && mine.video.readyState > 1, wait: false }; return { mic: !!s?.mic, cam: !!(s?.cam && r?.live), wait: !!s && ((s.cam && !r?.live) || (s.mic && !r?.audio)) } },
    get debug() { return { out: [...out].map(([p, o]) => ({ p, st: o.mc.peerConnection?.connectionState })), inn: [...inn].map(([p, r]) => ({ p, live: r.live, audio: !!r.audio, st: r.mc.peerConnection?.connectionState })), wait: wait.size, pcs: [...inn.values()].map(r => r.mc.peerConnection) } }
  };
})(window);
