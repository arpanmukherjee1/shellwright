// Lettering, region vignettes and the seabed chart. All vector, all original.
const f1 = (v) => +v.toFixed(1);

export function wordmark() {
  const L = {
    S: [63, 'M56 27V20Q56 7 43 7H20Q7 7 7 20V34Q7 47 20 47H43Q56 47 56 60V80Q56 93 43 93H20Q7 93 7 80V73'], H: [63, 'M7 0V100M56 0V100M7 48H56'], E: [52, 'M52 7H7V93H52M7 48H44'], L: [50, 'M7 0V93H50'],
    W: [92, 'M7 0V80Q7 93 20 93H33Q46 93 46 80V10M46 80Q46 93 59 93H72Q85 93 85 80V0'], R: [63, 'M7 100V7H43Q56 7 56 20V37Q56 50 43 50H7M33 50L55 100'], G: [63, 'M56 27V20Q56 7 43 7H20Q7 7 7 20V80Q7 93 20 93H43Q56 93 56 80V52H33'], T: [60, 'M0 7H60M30 7V100'],
  };
  let x = 0, out = '', fine = '', tip = 0; const gap = 17;
  for (const c of 'SHELLWRIGHT') {
    if (c === 'I') { out += `<g transform="translate(${x} 0)"><path d="M0 100V88H22V100ZM0 83V38C0 20 6 7 11-4C16 7 22 20 22 38V83Z" fill="#ff5a36" stroke="none"/><path d="M5 80V38C5 24 8 14 11 8" fill="none" stroke="#ffc2a8" stroke-width="2.500" opacity=".8"/></g>`; tip = x + 11; x += 22 + gap; continue; }
    const [w, d] = L[c]; out += `<path transform="translate(${x} 0)" d="${d}"/>`; fine += `<path transform="translate(${x} 0)" d="${d}"/>`; x += w + gap;
  }
  x -= gap; const ticks = Array.from({ length: 61 }, (_, i) => `M${f1((x * i) / 60)} 122v${i % 10 ? (i % 5 ? 5 : 8) : 13}`).join('');
  return `<svg class="wm" viewBox="-3 -8 ${x + 6} 148" role="img" aria-label="Shellwright"><defs><linearGradient id="wg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop stop-color="#fff1cf"/><stop offset=".46" stop-color="#dcb06a"/><stop offset=".5" stop-color="#a87738"/><stop offset="1" stop-color="#e0b877"/></linearGradient></defs>
  <g fill="none" stroke="url(#wg)" stroke-width="14">${out}</g><g fill="none" stroke="#2a1c0e" stroke-width="1.600" opacity=".6">${fine}</g>
  <path d="${ticks}" stroke="#dcb06a" stroke-width="1.400" opacity=".75"/><path d="M${tip} 117l-6-9h12z" fill="#ff5a36"/></svg>`;
}

const PAL = {
  salt: ['#e9a45c', '#8a4a3c', '#c98a5c', '#8a5a44', '#3d2a26', '#ffe2a8'], rust: ['#e8b48c', '#b55a38', '#b4553a', '#7c3323', '#3b1712', '#fff0d0'], rime: ['#d6e6ee', '#6f93ad', '#a9c4d4', '#6d8ea4', '#294050', '#ffffff'],
  drown: ['#7f918c', '#33444a', '#4f625f', '#34444a', '#131d20', '#c8d8d4'], caul: ['#a8371a', '#1c1018', '#4a1d18', '#2a1114', '#0d0708', '#ffb060'],
};
const ridge = (y, a, p, step, W = 320, H = 180) => { let d = `M0 ${H}`; for (let x = 0; x <= W; x += step) d += `L${x} ${f1(y + Math.sin(x / 41 + p) * a + Math.sin(x / 17 + p * 2.3) * a * 0.4)}`; return d + `L${W} ${H}Z`; };
const coral = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-linecap="round"><path d="M0 0C-2-30 4-50 0-84" stroke-width="9"/><path d="M0-34C-20-44-26-60-24-82M0-52C16-58 26-72 24-98M-20-58C-32-64-38-74-38-88M20-74C32-80 38-88 40-100M0-80C-6-94-4-104-8-114" stroke-width="5"/></g>`;
export function regionArt(id) {
  const [s0, s1, a, b, c, sun] = PAL[id] || PAL.salt, u = 'r' + (id || 'x'); let far = '', near = '';
  if (id === 'salt') { far = `<circle cx="226" cy="84" r="19" fill="${sun}"/><circle cx="226" cy="84" r="46" fill="${sun}" opacity=".25"/><path d="${ridge(104, 5, 1, 10)}" fill="${a}"/>`; near = `<path d="M0 118H320V180H0Z" fill="#d8a878"/><path d="M0 128h320M0 143h320M0 163h320M40 118l-50 62M90 118l-34 62M140 118l-12 62M188 118l12 62M236 118l36 62M284 118l60 62" stroke="#8a5a44" stroke-width="1" opacity=".6" fill="none"/><path d="M62 124V92h4v32M54 96h20l-3-7H57z" fill="${c}"/><path d="${ridge(160, 7, 3, 8)}" fill="${c}"/>`; }
  else if (id === 'rust') { far = `<circle cx="88" cy="36" r="13" fill="${sun}"/><path d="M0 180V70h46v-14h38v26h22v98ZM196 180V84h20V50h58v18h46v112Z" fill="${a}"/><path d="M0 92h100M0 112h110M200 88h120M196 110h124" stroke="${s0}" stroke-width="3" opacity=".25"/>`; near = `<path d="M0 180v-58h30v-16h34v30h26v18h70v-10h52v-34h28v-16h40v14h40v72Z" fill="${b}"/><path d="M0 180v-22h60v10h120v-14h60v8h80v18Z" fill="${c}"/>`; }
  else if (id === 'rime') { far = `<path d="M0 180V104l40-44 26 30 34-52 44 64 40-34 52 40 36-26 48 40v58Z" fill="${a}"/><path d="M100 38l-34 52 18-8 14 12 14-16 18 12ZM40 60l-22 26 20-6 14 8ZM184 68l-26 30 24-10 20 6Z" fill="#f4fbfd"/>`; near = `<path d="${ridge(134, 8, 2, 8)}" fill="#dcebf1"/><path d="M210 146l14-34 12 12 10-26 16 48Z" fill="#9cc6da"/><path d="M224 112l12 12-6 22h-20Z" fill="#c9e6f1"/><path d="${ridge(162, 5, 5, 8)}" fill="${c}"/>`; }
  else if (id === 'drown') { far = `<path d="${ridge(112, 7, 2, 10)}" fill="${a}"/>${coral(70, 124, 0.62, b)}${coral(262, 126, 0.72, b)}${coral(176, 118, 0.42, a)}`; near = `<path d="${ridge(140, 6, 4, 8)}" fill="${b}"/>${coral(128, 172, 1.05, c)}${coral(296, 176, 1.25, c)}<path d="${ridge(164, 5, 1, 8)}" fill="${c}"/><path d="${Array.from({ length: 34 }, (_, i) => `M${(i * 47) % 330} ${(i * 31) % 160}l-7 22`).join('')}" stroke="${sun}" stroke-width="1" opacity=".28"/>`; }
  else { far = `<circle cx="196" cy="58" r="50" fill="${sun}" opacity=".22"/><path d="M60 180l86-104q14 7 28 0 10 5 24 0l98 104Z" fill="${a}"/><path d="M146 76q14 7 28 0 10 5 24 0l-6 8-9 26-6-14-8 34-9-42Z" fill="${sun}"/><path d="M150 74q-14-26 8-40-10-18 18-26 26-6 30 14 22 8 6 26 6 18-16 26Z" fill="#3a2a30" opacity=".75"/>`; near = `<path d="${ridge(146, 7, 1, 8)}" fill="${b}"/><path d="M0 164q50-10 84 2t74-3 60 4 102-5" stroke="#ff6a2a" stroke-width="3" fill="none"/><path d="M30 156l12-46h22l12 46Z" fill="${c}"/><circle cx="53" cy="122" r="4" fill="${sun}"/><path d="${ridge(168, 4, 2, 8)}" fill="${c}"/>`; }
  return `<svg class="ra" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><linearGradient id="${u}" x2="0" y2="1"><stop stop-color="${s1}"/><stop offset=".72" stop-color="${s0}"/></linearGradient><rect width="320" height="180" fill="url(#${u})"/>${far}${near}</svg>`;
}

// ---- seabed section: twelve stations going down from the shelf to the deep
export const MAPW = 1440, MAPH = 480;
const base = (x) => 178 + (x / MAPW) * 196 + Math.sin(x / 90) * 9 + Math.sin(x / 31) * 2.5 + (x > 1080 ? Math.sin(((x - 1080) / 360) * Math.PI) * 26 : 0) - (x > 230 && x < 480 ? Math.sin(((x - 230) / 250) * Math.PI) * 20 : 0);
export const station = (i) => { const x = 60 + i * 120; return { x, y: base(x) }; };
export function seabed(progress) {
  let d = `M0 ${f1(base(0))}`; for (let x = 8; x <= MAPW; x += 8) d += `L${x} ${f1(base(x))}`;
  const strata = [14, 32, 56, 86, 122, 166].map((o, i) => { let s = ''; for (let x = 0; x <= MAPW; x += 16) s += `${x ? 'L' : 'M'}${x} ${f1(base(x) + o + Math.sin(x / (60 + i * 17) + i) * (3 + i))}`; return `<path d="${s}" fill="none" stroke="#d9ab62" stroke-width="1" opacity="${f1(0.34 - i * 0.045)}"${i % 2 ? ' stroke-dasharray="9 6"' : ''}/>`; }).join('');
  const bands = [[0, 240, '#c98a4a'], [240, 240, '#b4482e'], [480, 240, '#8fb9cf'], [720, 360, '#4d706c'], [1080, 360, '#b03a1a']];
  const y = base, X = (x, h) => f1(y(x) - h);
  const feat = `<g fill="#2b2b26"><path d="M150 ${X(150, -4)}l5-58h12l5 58ZM146 ${X(150, 60)}h32l-6-12h-20ZM128 ${X(140, -4)}v-22h26v22Z"/><path d="M196 ${X(200, -4)}q14-16 30 0Z"/></g>
  <g fill="#3a1f18"><path d="M262 ${X(262, -6)}v-54h22v-16h26v28h16v46ZM372 ${X(372, -6)}v-36h16v-40h28v18h18v62Z"/></g>
  <g fill="#33505f"><path d="M508 ${X(508, -6)}l16-52 12 18 12-38 20 74ZM628 ${X(628, -6)}l14-38 10 12 14-46 16 34 10 40Z"/><path d="M524 ${X(508, 46)}l-6 26 14 2ZM666 ${X(628, 66)}l-10 40 20-6Z" fill="#a9cfde"/></g>
  ${coral(756, y(756) + 6, 0.72, '#1f2e2e')}${coral(842, y(842) + 6, 0.95, '#1f2e2e')}${coral(958, y(958) + 6, 0.8, '#1f2e2e')}${coral(1046, y(1046) + 6, 0.6, '#1f2e2e')}
  <circle cx="1268" cy="${X(1268, 96)}" r="90" fill="#ff6a2a" opacity=".16"/><path d="M1158 ${X(1158, -8)}l66-112q12 6 22 0 10 6 24 0l106 196H1158Z" fill="#331613"/><path d="M1224 ${X(1158, 104)}q12 6 22 0 10 6 24 0l-8 14-8 30-7-15-8 34-8-44Z" fill="#ff7a36"/>
  <path d="M1388 ${X(1388, -6)}l7-96h26l7 96Z" fill="#120c0c"/><circle cx="1408" cy="${X(1388, 80)}" r="7" fill="#ff5a36"/><path d="M1397 ${X(1388, 60)}h22M1396 ${X(1388, 48)}h24M1395 ${X(1388, 36)}h26" stroke="#d9ab62" stroke-width="2"/>`;
  let done = '', rest = ''; const p = Math.max(0, Math.min(11, progress));
  for (let i = 0; i < 12; i++) { const s = station(i), q = `${i ? 'L' : 'M'}${s.x} ${f1(s.y - 40)}`; if (i <= p) done += q; if (i >= p) rest += (i === p ? 'M' : 'L') + q.slice(1); }
  let wave = 'M0 44'; for (let x = 0; x < MAPW; x += 24) wave += 'q6-7 12 0t12 0';
  return `<svg viewBox="0 0 ${MAPW} ${MAPH}" preserveAspectRatio="none" aria-hidden="true"><defs>${bands.map(([, , c], i) => `<linearGradient id="bd${i}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".1"/><stop offset=".75" stop-color="${c}" stop-opacity=".62"/></linearGradient>`).join('')}<linearGradient id="gd" x2="0" y2="1"><stop stop-color="#2a2f29"/><stop offset="1" stop-color="#0d1413"/></linearGradient></defs>
  ${bands.map(([x, w], i) => `<rect x="${x}" width="${w + 0.5}" height="${MAPH}" fill="url(#bd${i})"/>`).join('')}
  <path d="${Array.from({ length: 73 }, (_, i) => `M${i * 20} 0v${i % 6 ? 6 : 14}`).join('')}" stroke="#efe6d2" stroke-width="1" opacity=".4"/><path d="${wave}" fill="none" stroke="#9fc9d2" stroke-width="1.600" opacity=".7"/>
  ${[240, 480, 720, 1080].map((x) => `<path d="M${x} 0V${MAPH}" stroke="#efe6d2" stroke-width="1" opacity=".18" stroke-dasharray="3 5"/>`).join('')}
  ${feat}<path d="${d}L${MAPW} ${MAPH}L0 ${MAPH}Z" fill="url(#gd)"/>${strata}<path d="${d}" fill="none" stroke="#efe6d2" stroke-width="2.200" opacity=".85"/>
  ${Array.from({ length: 12 }, (_, i) => { const s = station(i); return `<path d="M${s.x} ${f1(s.y - 40)}V${f1(s.y)}" stroke="#efe6d2" stroke-width="1.500" opacity=".5"/>`; }).join('')}
  <path d="${rest}" fill="none" stroke="#efe6d2" stroke-width="2" stroke-dasharray="3 8" opacity=".55"/><path d="${done}" fill="none" stroke="#d9ab62" stroke-width="3"/></svg>`;
}
