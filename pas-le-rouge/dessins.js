// Tous les personnages, en SVG, sans rien toucher à la page.
// La bombe a cinq humeurs (calme, peur, panique, ouf, suie) ; les pandas aussi (malin, joue, oups, joie, suie), et chacun son accessoire.
(function (root) {
  const K = '#2a1a3e'; let n = 0;
  const cord = (d, c, w) => `<g fill="none" stroke-linecap="round"><path d="${d}" stroke="${K}" stroke-width="${w + 8}"/><path d="${d}" stroke="${c}" stroke-width="${w}"/></g>`;
  const eye = (x, y, dx, dy, p = 13, r = 29) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="#fff" stroke="${K}" stroke-width="7"/><circle cx="${x + dx}" cy="${y + dy}" r="${p}" fill="${K}"/><circle cx="${x + dx + 4}" cy="${y + dy - 5}" r="${p / 3}" fill="#fff"/>`;
  const brow = d => `<path fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round" d="${d}"/>`;
  const drop = (x, y, s = 1) => `<path class="goutte" transform="translate(${x} ${y}) scale(${s})" fill="#7fdcf5" stroke="${K}" stroke-width="5" stroke-linejoin="round" d="M0-20c9 13 13 18 13 25a13 13 0 0 1-26 0c0-7 4-12 13-25z"/>`;
  const star = (x, y, R, r, k, c) => `<path fill="${c}" stroke="${K}" stroke-width="6" stroke-linejoin="round" d="M${Array.from({ length: k * 2 }, (_, i) => { const a = i * Math.PI / k - Math.PI / 2, q = i % 2 ? r : R; return (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1) }).join('L')}z"/>`;
  const teeth = `<path fill="#fff" stroke="${K}" stroke-width="7" stroke-linejoin="round" d="M112 206c24-9 56-9 80 0 5 13 3 23-4 30-24 8-48 8-72 0-7-7-9-17-4-30z"/><path fill="none" stroke="${K}" stroke-width="4.500" d="M132 202v38M152 200v42M172 202v38M110 221h84"/>`;
  const cheeks = `<g fill="#ff8fb8" opacity=".85"><circle cx="70" cy="196" r="12"/><circle cx="234" cy="196" r="12"/></g>`;
  const FACE = {
    calme: brow('M86 116c8-9 20-13 32-11M186 105c12-2 24 2 32 11') + eye(116, 156, 5, 4) + eye(188, 156, 5, 4) + cheeks + `<path fill="none" stroke="${K}" stroke-width="8" stroke-linecap="round" d="M126 210c16 14 36 14 52 0"/>`,
    peur: brow('M84 118c8-9 20-13 32-12M190 106c12 0 24 5 31 14') + eye(116, 154, 12, 8) + eye(188, 154, 12, 8) + teeth + drop(60, 124, 1.1),
    panique: brow('M80 112c10-12 22-18 36-17M188 95c14 0 26 6 36 17') + eye(114, 154, 2, 2, 7, 34) + eye(190, 154, -2, 2, 7, 34) + `<path fill="${K}" d="M112 216c0-20 80-20 80 0 0 34-18 42-40 42s-40-8-40-42z"/><path fill="#fff" d="M122 212c10-8 50-8 60 0v7h-60z"/><path fill="#ff7a8a" d="M128 246c12-12 36-12 48 0-12 9-36 9-48 0z"/>` + drop(56, 124, 1.15) + drop(246, 116, 1.15) + drop(38, 166, .8),
    ouf: brow('M86 112c8-10 20-14 32-10M186 102c12-4 24 0 32 10') + `<path fill="none" stroke="${K}" stroke-width="10" stroke-linecap="round" d="M90 162c8-22 42-22 50 0M164 162c8-22 42-22 50 0"/>` + cheeks + `<path fill="${K}" stroke="${K}" stroke-width="7" stroke-linejoin="round" d="M104 192c30 9 66 9 96 0-2 36-22 52-48 52s-46-16-48-52z"/><path fill="#fff" d="M112 197c26 6 54 6 80 0l-3 12c-22 5-52 5-74 0z"/><path fill="#ff7a8a" d="M126 232c14-14 38-14 52 0-14 10-38 10-52 0z"/>`,
    suie: brow('M84 118l36 12M220 118l-36 12') + `<g fill="#fff" stroke="${K}" stroke-width="7"><ellipse cx="116" cy="156" rx="29" ry="33"/><ellipse cx="188" cy="156" rx="29" ry="33"/></g><path fill="#5a4b70" stroke="${K}" stroke-width="7" stroke-linejoin="round" d="M87 154c0-44 58-44 58 0zM159 154c0-44 58-44 58 0z"/><circle cx="118" cy="164" r="9" fill="${K}"/><circle cx="186" cy="164" r="9" fill="${K}"/><path fill="none" stroke="#fff4d6" stroke-width="8" stroke-linecap="round" d="M126 222c14-14 38-14 52 0"/>`
  };
  function body(m) {
    const id = 'bombe' + ++n, S = m === 'suie';
    const fuse = S ? cord('M152 26C152 8 160 2 158-10', '#8b7f9c', 9) + `<g class="fumee" fill="#fff" stroke="${K}" stroke-width="6"><circle cx="164" cy="-30" r="13"/><circle cx="184" cy="-52" r="18"/></g>`
      : cord('M152 26C152-26 202-40 236-14', '#fff0c9', 11) + `<g class="etincelle">${star(246, -14, m === 'panique' ? 46 : 36, 17, 8, m === 'ouf' ? '#fff' : '#ffe066')}</g>`;
    // Une seule couleur, la mèche et les yeux font le reste : violette, rose de panique, noire de suie. [corps, ombre, reflet]
    const c = S ? ['#5a4b70', '#43355a', '#7b6b91'] : m === 'panique' ? ['#f27aa8', '#d4508a', '#ffc0d8'] : ['#9a83f2', '#7459d6', '#c9bbff'];
    const foot = x => `<ellipse cx="${x}" cy="279" rx="31" ry="15" fill="${S ? '#8b7f9c' : '#ffc22e'}" stroke="${K}" stroke-width="8"/>`;
    return `<g class="corps">${fuse}${foot(106)}${foot(198)}<circle cx="152" cy="166" r="116" fill="${c[0]}"/>
<clipPath id="${id}"><circle cx="152" cy="166" r="116"/></clipPath><g clip-path="url(#${id})"><path fill="${c[1]}" d="M226 40c36 84 4 196-134 206l-20 60h230V40z"/><path fill="none" stroke="${c[2]}" stroke-width="9" stroke-linecap="round" opacity=".55" d="M176 266c36-8 62-30 76-62"/><path fill="none" stroke="${c[2]}" stroke-width="17" stroke-linecap="round" d="M60 126c7-20 18-34 33-45"/><circle cx="52" cy="152" r="8" fill="${c[2]}"/></g><circle cx="152" cy="166" r="116" fill="none" stroke="${K}" stroke-width="9"/>
<path fill="${S ? '#8b7f9c' : '#ffc22e'}" stroke="${K}" stroke-width="8" stroke-linejoin="round" d="${S ? 'M108 30l18-8 14 9 16-10 18 9 22-6v36c-26 8-62 8-88 0z' : 'M108 24c26-7 62-7 88 0v36c-26 8-62 8-88 0z'}"/>${S ? '' : '<path fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75" d="M122 34v12"/>'}${FACE[m] || FACE.calme}</g>`;
  }
  const plier = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><g class="pince">${cord('M-5-8C-20-30-22-55-16-84', '#ffc22e', 13)}${cord('M5-8C20-30 22-55 16-84', '#ffc22e', 13)}<g fill="#c9d4ee" stroke="${K}" stroke-width="6" stroke-linejoin="round"><path d="M-12-12C-30 6-28 30-10 46-10 30-6 18 6 6L10-10z"/><path d="M12-12C30 6 28 30 10 46 10 30 6 18-6 6L-10-10z"/><circle cy="-4" r="8" fill="#ffc22e"/></g></g></g>`;
  const svg = (m, label) => `<svg class="bombe ${m}" viewBox="-6 -76 316 368" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body(m)}</svg>`;

  /* ---------- Pandas : tête centrée sur 0,0, environ 100 de large ---------- */
  const LOOKS = [
    { c: '#e8352b', on: `<path fill="#e8352b" stroke="${K}" stroke-width="4.500" stroke-linejoin="round" d="M-46-20c26-13 66-13 92 0l-3-13c-24-13-62-13-86 0z"/><g stroke="${K}" stroke-width="4.500"><circle cx="-15" cy="-34" r="13" fill="#ffe066"/><circle cx="15" cy="-34" r="13" fill="#ffe066"/></g><path stroke="#fff" stroke-width="4" stroke-linecap="round" d="m-20-35 5-5M10-35l5-5"/>` },
    { c: '#19a7a8', on: `<path fill="#19a7a8" stroke="${K}" stroke-width="4.500" stroke-linejoin="round" d="M-47-14C-40-52 40-52 47-14 20-28-20-28-47-14zM45-20l22-10-3 15 9 11-25-4z"/><g fill="#fff"><circle cx="-22" cy="-29" r="3.500"/><circle cx="0" cy="-35" r="3.500"/><circle cx="22" cy="-29" r="3.500"/></g>` },
    { c: '#6cc644', on: `<path fill="none" stroke="${K}" stroke-width="10" stroke-linecap="round" d="M0-40c0-10 1-16 4-22"/><path fill="none" stroke="#4fae3a" stroke-width="4" stroke-linecap="round" d="M0-40c0-10 1-16 4-22"/><path fill="#6cc644" stroke="${K}" stroke-width="4.500" stroke-linejoin="round" d="M4-58c4-18 20-22 34-18-4 15-18 24-34 18zM2-54c-6-14-20-16-31-10 5 12 18 18 31 10z"/>` },
    { c: '#8a5bd6', on: `<path fill="#8a5bd6" stroke="${K}" stroke-width="4.500" stroke-linejoin="round" d="M-42-22C-40-66 40-66 42-22z"/><path fill="#c9b0f5" stroke="${K}" stroke-width="4.500" stroke-linejoin="round" d="M-47-14c0-8 2-13 6-15 26-9 56-9 82 0 4 2 6 7 6 15-30-9-64-9-94 0z"/><circle cy="-62" r="10" fill="#c9b0f5" stroke="${K}" stroke-width="4.500"/>` },
    { c: '#ff7ab0', on: `<g transform="translate(27 -38) rotate(16)" fill="#ff7ab0" stroke="${K}" stroke-width="4.500" stroke-linejoin="round"><path d="M0 0c-10-16-24-16-26-8s0 18 4 20S-6 8 0 0zM0 0c10-16 24-16 26-8s0 18-4 20S6 8 0 0z"/><circle r="6.500" fill="#ffd0e4"/></g>` }
  ];
  const pe = (x, dx, dy, r = 5) => `<circle cx="${x}" cy="0" r="10.500" fill="#fff"/><circle cx="${x + dx}" cy="${dy}" r="${r}" fill="${K}"/><circle cx="${x + dx + 1.800}" cy="${dy - 2}" r="1.700" fill="#fff"/>`;
  const line = (d, w = 4) => `<path fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`, arc = d => `<path fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" d="${d}"/>`;
  const lid = (x, a) => `<path transform="rotate(${a} ${x} 0)" fill="${K}" d="M${x - 13}-13h26v9h-26z"/>`;
  const MUG = { // yeux, puis bouche
    malin: [pe(-20, 4, 1) + pe(20, 4, 1) + lid(-20, 14) + lid(20, -14), `<g transform="rotate(-10 10 27)"><path fill="#ff7a8a" stroke="${K}" stroke-width="3.500" stroke-linejoin="round" d="M1 26h17v9a8.500 8.500 0 0 1-17 0z"/><path stroke="${K}" stroke-width="2" stroke-linecap="round" opacity=".55" d="M9.500 28v7"/></g>` + line('M-13 23c10 7 25 6 34-4')],
    joue: [pe(-20, 4, 4, 5.5) + pe(20, -4, 4, 5.5) + lid(-20, 9) + lid(20, -9), line('M-6 28c4 2 9 2 13-1M10 23c2 1 3 3 3 5') + `<path fill="#7fdcf5" stroke="${K}" stroke-width="3" stroke-linejoin="round" d="M45-14c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z"/>`],
    oups: [pe(-20, 0, 0, 3) + pe(20, 0, 0, 3), `<path fill="#fff" stroke="${K}" stroke-width="4" stroke-linejoin="round" d="M-15 25c8-4 22-4 30 0 2 4 1 8-2 11-8 2-18 2-26 0-3-3-4-7-2-11z"/>` + line('M-5 23v13M5 23v13M-15 30h30', 2.500)],
    joie: [arc('M-29 3c3-10 15-10 18 0') + arc('M11 3c3-10 15-10 18 0'), `<path fill="${K}" stroke="${K}" stroke-width="4" stroke-linejoin="round" d="M-15 22c10 3 20 3 30 0 0 12-6 18-15 18s-15-6-15-18z"/><path fill="#ff7a8a" d="M-8 34c5-5 11-5 16 0-4 4-12 4-16 0z"/>`],
    suie: [pe(-20, 0, 3, 4) + pe(20, 0, 3, 4) + `<path fill="${K}" d="M-32-12h24v11h-24zM8-12h24v11H8z"/>`, line('M-10 29c6-6 14-6 20 0')]
  };
  function head(look, m = 'malin') {
    const L = LOOKS[look] || LOOKS[0], S = m === 'suie', f = MUG[m] || MUG.malin, skin = S ? '#8b7f9c' : '#fff';
    return `<g class="tete"><g stroke="${K}" stroke-width="5"><circle cx="-38" cy="-33" r="17" fill="${K}"/><circle cx="38" cy="-33" r="17" fill="${K}"/></g><circle cx="-38" cy="-33" r="8" fill="${L.c}"/><circle cx="38" cy="-33" r="8" fill="${L.c}"/>
<path fill="${skin}" stroke="${K}" stroke-width="5" d="M0-46c34 0 54 20 54 47S34 46 0 46-54 28-54 1s20-47 54-47z"/><g fill="${K}"><ellipse cx="-21" cy="2" rx="16" ry="19" transform="rotate(28 -21 2)"/><ellipse cx="21" cy="2" rx="16" ry="19" transform="rotate(-28 21 2)"/></g>${f[0]}
<path fill="${K}" d="M-7 13c4-3 10-3 14 0 1 4-4 8-7 8s-8-4-7-8z"/>${f[1]}${S ? '' : `<g fill="#ff9fb2" opacity=".8"><circle cx="-40" cy="21" r="6.500"/><circle cx="40" cy="21" r="6.500"/></g>`}${L.on}${S ? `<g class="fumee" fill="#fff" stroke="${K}" stroke-width="4"><circle cx="-10" cy="-62" r="6"/><circle cx="2" cy="-74" r="8"/></g>` : ''}</g>`;
  }
  // Autour de la caméra : les oreilles derrière, le contour et l'accessoire devant
  const cadre = look => { const L = LOOKS[look] || LOOKS[0], v = 'viewBox="-66 -80 142 130" aria-hidden="true"'; return [`<svg ${v}><circle cx="-38" cy="-33" r="19.500" fill="${K}"/><circle cx="38" cy="-33" r="19.500" fill="${K}"/><circle cx="-38" cy="-33" r="8" fill="${L.c}"/><circle cx="38" cy="-33" r="8" fill="${L.c}"/></svg>`, `<svg ${v}><ellipse class="bord" rx="54" ry="46" fill="none" stroke="${K}" stroke-width="5"/><g transform="translate(0 -5)">${L.on}</g></svg>`] };
  const panda = (look, m) => `<svg class="panda ${m}" viewBox="-66 -80 142 130" aria-hidden="true">${head(look, m)}</svg>`;
  const pads = '<g fill="#ffb3c4"><ellipse cy="5" rx="9.500" ry="7.500"/><circle cx="-11" cy="-6" r="4"/><circle cy="-10.500" r="4"/><circle cx="11" cy="-6" r="4"/></g>';
  const paw = (x, y, a, s = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><ellipse rx="22" ry="20" fill="${K}"/>${pads}</g>`;
  const arm = (d, w = 40) => `<path fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" d="${d}"/>`;
  /* Corps assis, tout rond : le cou est en 0,0, les pieds vers 195. */
  const EGG = 'M0-14C44-14 60 14 74 52 90 98 88 186 0 186S-90 98-74 52C-60 14-44-14 0-14z';
  function belly(x, y, c) {
    const id = 'panda' + ++n;
    return `<g transform="translate(${x} ${y})"><clipPath id="${id}"><path d="${EGG}"/></clipPath><path fill="#fff" d="${EGG}"/><g clip-path="url(#${id})"><path fill="${K}" d="M-100-30h200v92C52 34-52 34-100 62z"/><path fill="${K}" opacity=".1" d="M44 30c34 60 20 130-40 160h100V30z"/></g><path fill="none" stroke="${K}" stroke-width="8" d="${EGG}"/><path fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round" d="M-5 122c3 4 7 4 10 0"/>
<path fill="${c}" stroke="${K}" stroke-width="6" stroke-linejoin="round" d="M-46 6C-20 24 20 24 46 6l4 15C20 41-20 41-50 21z"/></g>`;
  }
  const feet = (x, y) => `<g class="pieds">${paw(x - 50, y + 172, -14, 1.35)}${paw(x + 50, y + 172, 14, 1.35)}</g>`;
  const face = (x, y, a, s, look, m) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${head(look, m)}</g>`;
  // Un panda en entier : bras en l'air quand il est content, le long du corps sinon
  function full(look, m = 'malin') {
    const L = LOOKS[look] || LOOKS[0], up = m === 'joie';
    return `<svg class="panda entier ${m}" viewBox="-104 -152 208 360" aria-hidden="true">${up ? arm('M-58 34C-82 20-90-6-88-34') + arm('M58 34C82 20 90-6 88-34') + paw(-88, -40, -8, .95) + paw(88, -40, 8, .95) : ''}${belly(0, 0, L.c)}${up ? '' : arm('M-60 38C-80 60-76 88-56 104', 34) + arm('M60 38C80 60 76 88 56 104', 34)}${feet(0, 0)}${face(0, -48, 0, 1.3, look, m)}</svg>`;
  }

  // La grande scène du logo : la bombe, ses fils, un panda à la pince et un autre qui tire sur un fil
  const inner = () => belly(-78, 146, LOOKS[2].c) + belly(478, 146, LOOKS[0].c) + feet(-78, 146) + feet(478, 146) +
    cord('M62 198C20 190-6 268-60 258S-230 236-320 250', '#19a7a8', 15) + cord('M72 286C36 306-10 318-80 300S-230 296-320 288', '#ffe066', 15) + cord('M242 236C282 262 300 226 340 240S420 306 510 294 610 262 690 276', '#e8352b', 17) +
    `<g transform="translate(26 80) scale(.86)">${body('peur')}</g>` + arm('M-126 186C-140 214-116 250-76 256', 34) + paw(-66, 257, 60) + plier(326, 216, 40) + arm('M430 192C412 190 394 176 386 160', 38) + paw(383, 150, -30) + arm('M536 186C556 210 552 236 534 250', 34) +
    face(-78, 92, -8, 1.3, 2, 'joie') + face(478, 90, 7, 1.35, 0, 'malin');
  const scene = () => `<svg class="bombe scene" viewBox="-180 -2 760 356" aria-hidden="true">${inner()}</svg>`;
  // Vignette pour la page d'accueil de Game Arena
  const card = () => `<svg viewBox="-180 -36 760 403.750" aria-hidden="true"><path fill="#ff9d2e" d="M-180-36h760v404h-760z"/><g fill="#ffb14d">${Array.from({ length: 12 }, (_, i) => { const p = a => `${Math.round(200 + 700 * Math.cos(a))} ${Math.round(170 + 700 * Math.sin(a))}`, t = i * Math.PI / 6; return `<path d="M200 170L${p(t)} ${p(t + Math.PI / 12)}z"/>` }).join('')}</g>${inner()}</svg>`;
  root.Bombe = { svg, scene, card, HUMEURS: Object.keys(FACE) };
  root.Panda = { svg: panda, full, cadre, LOOKS: LOOKS.length, HUMEURS: Object.keys(MUG) };
})(typeof window === 'undefined' ? globalThis : window);
