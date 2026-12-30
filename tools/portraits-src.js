// Original painted busts, built as SVG and handed out as <img> data URLs so the browser
// rasterises each once. Key light is always from the left, a cool rim comes from the right.
const n = (v) => +v.toFixed(1);

function head({ cx = 200, hw = 70, jw = 50, cw = 18, top = 92, cy = 306, turn = -8 }) {
  const t = cx + turn;
  return `M${cx - hw} 182C${cx - hw} 118 ${cx - 42} ${top} ${cx} ${top}C${cx + 46} ${top} ${cx + hw} 118 ${cx + hw} 184C${cx + hw} 222 ${cx + jw + 8} 252 ${cx + jw - 2} 268C${cx + jw - 14} 288 ${t + cw + 10} ${cy} ${t} ${cy}C${t - cw - 8} ${cy} ${t - jw + 8} 288 ${cx - jw - 4} 264C${cx - hw + 3} 240 ${cx - hw} 216 ${cx - hw} 182Z`;
}

// One eye. x,y centre; w half width; o openness; look -1..1; tilt of the lid line.
function eye(x, y, w, o, iris, { look = 0, tilt = 0, lid = '#3a2019', bag = 0, white = '#d9cdbd', dir = 1 } = {}) {
  const l = x - w, r = x + w, a = y - tilt * dir, b = y + tilt * dir, ix = x + look * w * 0.35, R = w * 0.46;
  const shape = `M${l} ${a}Q${x - w * 0.2} ${y - o * 1.5} ${r} ${b}Q${x + w * 0.1} ${y + o * 0.95} ${l} ${a}Z`, id = `e${Math.round(x)}${Math.round(y)}`;
  return `<clipPath id="${id}"><path d="${shape}"/></clipPath><g clip-path="url(#${id})"><path d="${shape}" fill="${white}"/>
  <ellipse cx="${ix}" cy="${y - 0.5}" rx="${n(R)}" ry="${n(R * 1.05)}" fill="${iris}"/><circle cx="${ix}" cy="${y - 0.5}" r="${n(R * 0.5)}" fill="#120b0a"/>
  <ellipse cx="${ix - R * 0.1}" cy="${y + R * 0.55}" rx="${n(R * 0.6)}" ry="${n(R * 0.3)}" fill="#fff" opacity=".18"/>
  <path d="M${l} ${a}Q${x - w * 0.2} ${y - o * 1.5} ${r} ${b}l0 ${o * 0.35}Q${x} ${y - o * 0.9} ${l} ${a + o * 0.5}Z" fill="#1c0f0d" opacity=".55"/></g>
  <circle cx="${n(ix - R * 0.4)}" cy="${n(y - R * 0.5)}" r="${n(w * 0.11)}" fill="#fff8e6"/>
  <path d="M${l - 1.5} ${a + 1}Q${x - w * 0.2} ${y - o * 1.55} ${r + 2} ${b}Q${x} ${y - o * 1.02} ${l - 1.5} ${a + 1}Z" fill="${lid}" stroke="${lid}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M${l + 3} ${a - o * 0.85 - 2}Q${x} ${y - o * 1.75 - 3} ${r + 1} ${b - o * 0.5 - 3}" fill="none" stroke="${lid}" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>
  <path d="M${l + 3} ${a + o * 0.5}Q${x + 1} ${y + o * 1.02 + 1.5} ${r - 1} ${b + 1}" fill="none" stroke="${lid}" stroke-width="1.1" opacity=".55"/>
  ${bag ? `<path d="M${l + 1} ${a + o + 2}Q${x} ${y + o + 5 + bag * 5} ${r - 1} ${b + o + 1}" fill="none" stroke="${lid}" stroke-width="${1 + bag}" opacity="${0.25 + bag * 0.15}" stroke-linecap="round"/>` : ''}`;
}

const brow = (x, y, w, h, tilt, c, arch = 5) => `<path d="M${x - w} ${y + tilt + h * 0.5}Q${x - w * 0.1} ${y - arch - h} ${x + w} ${y - tilt - 1}Q${x} ${y - arch + h * 0.7} ${x - w} ${y + tilt + h * 1.5}Z" fill="${c}"/>`;

// Skin, planes and features. s = {base, dark, light, blush}
function face(o) {
  const s = o.skin, hx = head(o), cx = o.cx ?? 200, m = cx + (o.turn ?? -8) - 2, ey = o.eyeY ?? 192, ny = o.noseY ?? 242, my = o.mouthY ?? 268, nw = o.noseW ?? 15, hw = o.hw ?? 70, mw = o.mouthW ?? 25;
  const e = { o: 10, look: -0.2, tilt: 0, gapL: 33, gapR: 37, wL: 15.5, wR: 17, ...o.eyes }, b = { y: -22, h: 7, tilt: 0, c: '#2a1710', arch: 5, w: 20, ...o.brow }, c = o.curve ?? 0;
  return `<clipPath id="hd"><path d="${hx}"/></clipPath>
  <path d="${hx}" fill="${s.base}"/>
  <g clip-path="url(#hd)">
    <path d="M${m + 22} 60C${m + 42} 140 ${m + 36} 190 ${m + 30} 215C${m + 46} 250 ${m + 18} 290 ${m + 20} 330H330V60Z" fill="${s.dark}" opacity=".78" filter="url(#b12)"/>
    <path d="M${cx + hw - 16} 90h60v230h-60C${cx + hw + 4} 250 ${cx + hw - 8} 170 ${cx + hw - 16} 90Z" fill="${s.deep || '#1d1016'}" opacity=".6" filter="url(#b8)"/>
    <ellipse cx="${m - 32}" cy="138" rx="34" ry="24" fill="${s.light}" opacity=".75" filter="url(#b12)"/>
    <path d="M${m - 58} ${ey + 22}Q${m - 40} ${ey + 14} ${m - 20} ${ey + 28}Q${m - 38} ${ey + 46} ${m - 54} ${ey + 38}Z" fill="${s.light}" opacity=".85" filter="url(#b5)"/>
    <ellipse cx="${m - 36}" cy="${ey + 42}" rx="17" ry="13" fill="${s.blush}" opacity="${o.blush ?? 0.4}" filter="url(#b8)"/>
    <ellipse cx="${m + 44}" cy="${ey + 42}" rx="17" ry="13" fill="${s.blush}" opacity="${(o.blush ?? 0.4) * 0.8}" filter="url(#b8)"/>
    <ellipse cx="${m - e.gapL}" cy="${ey - 5}" rx="23" ry="13" fill="${s.dark}" opacity=".62" filter="url(#b5)"/>
    <ellipse cx="${m + e.gapR}" cy="${ey - 5}" rx="25" ry="15" fill="${s.deep || s.dark}" opacity=".5" filter="url(#b5)"/>
    <path d="M${m + 2} ${ey - 16}Q${m + 9} ${ey + 15} ${m + 7} ${ny - 8}Q${m + nw + 9} ${ny} ${m + nw + 2} ${ny + 6}Q${m + 6} ${ny + 8} ${m} ${ny + 3}Q${m + 5} ${ey + 20} ${m - 2} ${ey - 14}Z" fill="${s.dark}" opacity=".85" filter="url(#b2)"/>
    <path d="M${m - nw} ${ny + 5}Q${m + 2} ${ny + 14} ${m + nw + 9} ${ny + 5}L${m + 8} ${my - 5}H${m - 6}Z" fill="${s.dark}" opacity=".5" filter="url(#b3)"/>
    <path d="M${m - mw * 0.7} ${my + 13}Q${m + 2} ${my + 24} ${m + mw} ${my + 10}L${m + mw * 0.6} ${my + 21}H${m - mw * 0.4}Z" fill="${s.dark}" opacity=".6" filter="url(#b3)"/>
    ${o.hollow ? `<path d="M${m - 56} ${ey + 46}Q${m - 36} ${ey + 58} ${m - 29} ${my + 14}Q${m - 44} ${my + 8} ${m - 58} ${ey + 60}Z" fill="${s.dark}" opacity="${o.hollow}" filter="url(#b5)"/><path d="M${m + 34} ${ey + 52}Q${m + 46} ${ey + 70} ${m + 36} ${my + 26}L${m + 66} ${ey + 62}Z" fill="${s.deep || s.dark}" opacity="${o.hollow}" filter="url(#b5)"/>` : ''}
    <ellipse cx="${m - 5}" cy="${(o.cy ?? 306) - 14}" rx="12" ry="7" fill="${s.light}" opacity=".5" filter="url(#b3)"/>
    ${o.planes || ''}
  </g>
  <path d="M${m - 3} ${ey - 8}Q${m - 1} ${ey + 20} ${m - 5} ${ny - 6}" fill="none" stroke="${s.light}" stroke-width="5" stroke-linecap="round" opacity=".8" filter="url(#b2)"/>
  <ellipse cx="${m - 4}" cy="${ny - 5}" rx="5.500" ry="4.500" fill="${s.hot || '#ffe6c4'}" opacity=".75" filter="url(#b2)"/>
  <path d="M${m - nw} ${ny - 4}Q${m - nw - 5} ${ny + 4} ${m - nw + 2} ${ny + 6}Q${m - nw + 7} ${ny + 2} ${m - 5} ${ny + 6}Q${m + 1} ${ny + 10} ${m + 7} ${ny + 6}Q${m + nw} ${ny + 2} ${m + nw + 4} ${ny + 5}Q${m + nw + 9} ${ny} ${m + nw + 3} ${ny - 6}" fill="none" stroke="${s.line}" stroke-width="2" stroke-linecap="round" opacity=".75"/>
  <path d="M${m - nw + 5} ${ny + 5}q4-4 8 1zM${m + 5} ${ny + 6}q5-5 10-1z" fill="${s.line}" opacity=".9"/>
  ${eye(m - e.gapL, ey, e.wL, e.o, e.iris || '#5b3a22', { look: e.look, tilt: e.tilt, lid: s.line, bag: e.bag, dir: 1 })}
  ${e.right === false ? '' : eye(m + e.gapR, ey, e.wR, e.oR ?? e.o, e.iris || '#5b3a22', { look: e.look, tilt: e.tilt, lid: s.line, bag: e.bag, white: '#a99a90', dir: -1 })}
  ${b.none ? '' : brow(m - e.gapL - 1, ey + b.y, b.w, b.h, -b.tilt, b.c, b.arch) + `<g transform="translate(${2 * (m + e.gapR)} 0) scale(-1 1)">${brow(m + e.gapR, ey + b.y + (b.lift || 0), b.w + 1, b.h, -b.tilt, b.cR || b.c, b.arch)}</g>`}
  ${o.noMouth ? '' : `<path d="M${m - mw} ${my + 1 - c}Q${m - mw * 0.35} ${my - 7} ${m} ${my - 4}Q${m + mw * 0.4} ${my - 7} ${m + mw + 2} ${my - c}Q${m} ${my + 5 + c * 0.6} ${m - mw} ${my + 1 - c}Z" fill="${s.lipDark || s.lip}"/>
  <path d="M${m - mw + 3} ${my + 1 - c}Q${m} ${my + 4 + c * 0.6} ${m + mw - 1} ${my - c}Q${m + 4} ${my + 15 + c * 0.4} ${m - mw + 3} ${my + 1 - c}Z" fill="${s.lip}"/>
  <path d="M${m - mw - 2} ${my - c}Q${m - mw * 0.4} ${my + 2 + c * 0.5} ${m} ${my + 1 + c * 0.6}Q${m + mw * 0.5} ${my + 2 + c * 0.4} ${m + mw + 4} ${my - 1 - c}" fill="none" stroke="${s.line}" stroke-width="2.600" stroke-linecap="round"/>
  <path d="M${m - 13} ${my + 8}Q${m - 4} ${my + 11} ${m + 5} ${my + 8}" stroke="${s.light}" stroke-width="2.600" opacity=".55" fill="none" stroke-linecap="round" filter="url(#b1)"/>`}`;
}
let HO = '';
const HC = '</g>', headScale = (k) => { HO = `<g transform="translate(${n(200 - 200 * k)} ${n(352 - 352 * k)}) scale(${k})">`; };
const ear = (x, y, s, d = 1, k = 1) => `${HO}<g transform="translate(${x} ${y}) scale(${d * k} ${k})"><path d="M0-16C-16-26-22-6-15 8C-11 20-2 24 2 16Z" fill="${d > 0 ? s.base : s.dark}"/><path d="M-3-10C-13-14-15 0-9 9" fill="none" stroke="${s.line}" stroke-width="2.500" opacity=".6"/></g>${HC}`;
const neck = (s, w = 34, y = 400) => `<clipPath id="nk"><path d="M${196 - w} 250L${190 - w} ${y}H${212 + w}L${204 + w} 250Z"/></clipPath><path d="M${196 - w} 250L${190 - w} ${y}H${212 + w}L${204 + w} 250Z" fill="${s.base}"/><g clip-path="url(#nk)"><path d="M${188 - w} 288Q200 338 ${210 + w} 270L${216 + w} ${y}H205Q222 350 ${190 - w} 318Z" fill="${s.dark}" opacity=".9" filter="url(#b5)"/></g>`;
const rim = (d, c = '#8fb6c4', w = 4, o = 0.7) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}" filter="url(#b2)"/>`;
const strands = (list, c, w = 2.4, o = 0.7) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}">${list.map((d) => `<path d="${d}"/>`).join('')}</g>`;
const goggle = (x, y, r, glass, strapless) => `<g transform="translate(${x} ${y})"><ellipse rx="${r + 6}" ry="${r + 5}" fill="#2a1d14"/><ellipse rx="${r + 4}" ry="${r + 3}" fill="#8d6533"/><path d="M${-r - 3} -3A${r + 3} ${r + 2} 0 0 1 4 ${-r - 2}" fill="none" stroke="#f3cf87" stroke-width="3" stroke-linecap="round"/><ellipse rx="${r}" ry="${r - 1}" fill="${glass}"/><path d="M${-r * 0.65} ${-r * 0.1}A${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.1} ${-r * 0.65}L${r * 0.3} ${-r * 0.5}A${r} ${r} 0 0 0 ${-r * 0.4} ${r * 0.1}Z" fill="#fff" opacity=".5"/></g>`;
const button = (x, y, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#5d4120"/><circle cx="${x - 1}" cy="${y - 1}" r="${r - 1.5}" fill="#c89a52"/><circle cx="${x - 2}" cy="${y - 2}" r="${r * 0.3}" fill="#ffe9b8"/>`;

const SK = {
  wren: { base: '#c98d68', dark: '#7b4436', light: '#f0bd8e', blush: '#c2563c', line: '#3b1d18', lip: '#a9564a', lipDark: '#7d3832', deep: '#3a2030' },
  odile: { base: '#a8785a', dark: '#5e3a33', light: '#dcae84', blush: '#96493a', line: '#301a17', lip: '#8a4d43', lipDark: '#653530', deep: '#2a1a26' },
  corvane: { base: '#d0a285', dark: '#7a4b45', light: '#f2ceab', blush: '#b0584a', line: '#3a201d', lip: '#9d5f55', lipDark: '#74403b', deep: '#33222f' },
  pip: { base: '#e0ab88', dark: '#94584a', light: '#ffd8b0', blush: '#d8664c', line: '#4a2720', lip: '#bd6a5b', lipDark: '#944a42', deep: '#4a2b3a' },
  brasso: { base: '#8d5638', dark: '#4a2620', light: '#cb8a58', blush: '#a14428', line: '#260f0d', lip: '#7c3b30', lipDark: '#552520', deep: '#241019', hot: '#ffcf96' },
  moss: { base: '#b98a68', dark: '#664436', light: '#dfb58a', blush: '#a45a3e', line: '#33201a', lip: '#93574a', lipDark: '#693a32', deep: '#22222a' },
  vesper: { base: '#c9ab9c', dark: '#66505c', light: '#f3dcc8', blush: '#a75760', line: '#2a1a26', lip: '#93303c', lipDark: '#641c2b', deep: '#251a33' },
};
const torso = (d, fill, shade, extra = '') => `<clipPath id="ts"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#ts)"><path d="M225 320C250 380 240 440 235 520H420V300Z" fill="${shade}" opacity=".85" filter="url(#b12)"/>${extra}</g>`;

const P = {
  wren() {
    const s = SK.wren;
    return `${HO}<path d="M262 150C300 170 306 214 290 262C284 292 296 306 286 326C270 318 262 300 262 270Z" fill="#43201a"/>${strands(['M272 180C290 210 284 250 280 300', 'M280 176C300 214 290 250 288 292'], '#7a3a24', 3, 0.6)}
    ${HC}${neck(s, 28)}${ear(135, 208, s)}
    ${torso('M20 520C24 430 60 388 128 366L164 340C190 366 214 366 240 336L282 362C348 384 376 430 384 520Z', '#53606a', '#1c242c', `
      <path d="M40 520C46 440 84 404 134 384" fill="none" stroke="#8fa0a6" stroke-width="16" opacity=".4" filter="url(#b8)"/>
      <path d="M108 520L122 392Q200 440 292 384L304 520Z" fill="#6d4427"/><path d="M112 470L122 392Q150 410 176 414L170 520H108Z" fill="#a46c3c" opacity=".7" filter="url(#b5)"/>
      <path d="M122 392Q200 440 292 384" fill="none" stroke="#c98f55" stroke-width="3" opacity=".7"/><path d="M130 392L150 356M284 386L262 350" stroke="#3a2417" stroke-width="13"/>${button(134, 398, 7)}${button(281, 392, 7)}
      <path d="M168 462h62l-4 58h-56z" fill="#4c2d1b"/><path d="M180 474v-26q5-14 10 0v26zM198 474v-30q5-14 10 0v30z" fill="#c9a05a"/><path d="M182 470v-22M200 470v-26" stroke="#fbe2ab" stroke-width="2"/>`)}
    <path d="M142 334C160 358 226 366 256 326C274 336 278 352 270 364C230 392 168 392 134 366C128 352 132 340 142 334Z" fill="#a8392a"/><path d="M142 336C164 362 206 366 224 356C190 384 150 372 136 358Z" fill="#d9614a" opacity=".85" filter="url(#b3)"/>${strands(['M150 350C180 372 230 370 262 340', 'M142 362C180 386 230 384 266 358'], '#6a1f1b', 2.5, 0.6)}
    ${HO}${face({ skin: s, hw: 66, jw: 46, cw: 14, cy: 297, eyes: { o: 14, iris: '#6b8a4e', look: -0.25, wL: 16, wR: 17.5 }, brow: { c: '#3d1d15', h: 6.5, tilt: -1, w: 19, arch: 6 }, curve: 1.2, mouthW: 21, mouthY: 266, noseW: 12, noseY: 238, blush: 0.55,
      planes: `<path d="M136 236q16 4 26 16q-12 4-24-2z" fill="#2c211d" opacity=".5" filter="url(#b3)"/><g fill="#8a4a34" opacity=".55"><circle cx="152" cy="224" r="1.600"/><circle cx="160" cy="229" r="1.400"/><circle cx="168" cy="223" r="1.500"/><circle cx="209" cy="226" r="1.500"/><circle cx="217" cy="222" r="1.300"/><circle cx="178" cy="221" r="1.200"/></g>` })}
    <path d="M128 200C118 150 130 92 178 78C232 62 278 100 274 170C274 192 270 204 266 214C264 180 254 150 236 134C212 142 170 146 146 138C138 158 134 178 128 200Z" fill="#4a231b"/>
    <path d="M132 178C128 134 146 100 182 88C160 108 146 124 144 142Z" fill="#a9583a" opacity=".85" filter="url(#b3)"/>
    ${strands(['M146 138C176 142 214 138 238 128', 'M150 128C180 132 214 126 240 114', 'M160 112C190 112 222 104 246 104', 'M240 136C258 156 264 184 266 206', 'M132 186C130 166 138 146 146 138'], '#8b4429', 2.6, 0.75)}
    <path d="M140 140C132 160 134 186 126 220C122 200 122 168 130 146Z" fill="#6b3222"/><path d="M168 140C160 152 162 162 154 172C152 158 156 146 162 138Z" fill="#5b2a1e"/>
    <path d="M128 132C160 116 236 108 276 128L276 144C238 124 164 130 130 148Z" fill="#2c1b14"/>
    ${goggle(166, 120, 20, '#5d8f86')}${goggle(222, 114, 21, '#2f5752')}<path d="M187 116q8-5 14-1" stroke="#8d6533" stroke-width="6" fill="none"/>
    ${rim('M268 186C268 222 256 250 246 268')}${HC}${rim('M296 372C344 392 366 426 374 500', '#7fa3b4', 6, 0.55)}`;
  },
  odile() {
    const s = SK.odile;
    return `${HO}<ellipse cx="238" cy="78" rx="42" ry="34" fill="#a7a49c"/><path d="M204 70C214 46 250 42 266 60" fill="none" stroke="#e9e4d6" stroke-width="9" opacity=".7" filter="url(#b3)"/>${strands(['M206 84C224 64 254 62 276 80', 'M210 94C232 78 256 78 274 92'], '#6d6a66', 2.5, 0.8)}
    ${HC}${neck(s, 24)}${ear(136, 210, s)}
    ${torso('M30 520C32 440 60 396 126 372L150 330Q200 372 250 322L278 366C344 390 372 436 376 520Z', '#24383a', '#0c1518', `
      <path d="M44 520C50 446 82 410 132 388" fill="none" stroke="#6f9490" stroke-width="16" opacity=".45" filter="url(#b8)"/>
      <path d="M150 330L128 374L186 520H206L200 392Z" fill="#33504f"/><path d="M250 322L280 366L224 520H204L200 392Z" fill="#172728"/><path d="M150 332L130 374L186 516" fill="none" stroke="#87a7a0" stroke-width="2.500" opacity=".7"/>
      <path d="M176 366L200 392L228 360L222 520H190Z" fill="#d8ccb2"/><path d="M200 392L228 360L222 520H203Z" fill="#8c8272" opacity=".8"/>${button(172, 452)}${button(184, 490)}${button(234, 448)}
      <path d="M92 420h44v9H92zM92 433h44v9H92z" fill="#b8894a"/><path d="M92 420h16v9H92zM120 433h16v9h-16z" fill="#a8392a"/>`)}
    <path d="M150 330Q200 376 250 322L246 346Q200 392 154 352Z" fill="#3d5b59"/><path d="M151 334Q176 360 206 358" fill="none" stroke="#a9c3b8" stroke-width="3" opacity=".7"/>
    ${HO}${face({ skin: s, hw: 64, jw: 43, cw: 13, cy: 308, hollow: 0.62, eyes: { o: 9.5, iris: '#8fa0a0', look: -0.3, bag: 0.9, tilt: -0.6 }, brow: { c: '#bdb8ab', cR: '#7e7a74', h: 5, tilt: 1.5, w: 19, arch: 6, y: -20, lift: -3 }, curve: -1, mouthW: 22, mouthY: 270, noseW: 13, noseY: 243, blush: 0.2,
      planes: strands(['M150 150C172 144 200 146 226 152', 'M154 162C176 157 200 158 222 163', 'M160 138C180 134 204 135 222 140', 'M166 248C158 258 156 268 158 278', 'M212 248C220 258 224 268 222 280', 'M130 196C136 198 140 200 144 204', 'M130 206C136 206 140 206 145 208', 'M176 288C184 293 196 293 204 287', 'M186 166v12M194 167v10'], '#4a2a22', 1.8, 0.5) })}
    <path d="M130 206C118 150 134 90 192 82C252 76 280 116 274 178C273 196 270 206 267 214C264 178 256 150 240 130C214 112 170 114 146 142C138 160 134 182 130 206Z" fill="#8f8c86"/>
    <path d="M132 186C126 136 146 98 190 88C164 106 150 122 146 142C140 156 136 170 132 186Z" fill="#efeadb" opacity=".9" filter="url(#b2)"/>
    ${strands(['M146 142C164 112 196 96 232 90', 'M156 128C176 106 204 96 240 98', 'M172 118C194 104 226 100 254 112', 'M240 130C258 150 264 178 267 206', 'M226 118C250 126 266 150 270 180'], '#5b5854', 2, 0.7)}
    <circle cx="227" cy="193" r="24" fill="#a9d0c8" opacity=".16"/><circle cx="227" cy="193" r="24" fill="none" stroke="#5d4120" stroke-width="6"/><circle cx="227" cy="193" r="24" fill="none" stroke="#d9ab62" stroke-width="3"/><path d="M207 182A24 24 0 0 1 224 169.500" fill="none" stroke="#fff0c4" stroke-width="3"/><path d="M214 205l22-24" stroke="#fff" stroke-width="4" opacity=".28"/><path d="M247 206C262 240 256 300 240 340" fill="none" stroke="#b8894a" stroke-width="1.800"/>
    ${rim('M270 180C268 222 256 250 246 270')}${HC}${rim('M292 376C340 398 360 430 368 500', '#7fa3b4', 6, 0.5)}`;
  },
  corvane() {
    const s = SK.corvane;
    return `${neck(s, 40)}${ear(130, 212, s)}
    ${torso('M0 520C0 430 40 384 118 368L146 334Q200 372 256 326L288 364C366 382 400 432 400 520Z', '#3c2226', '#130b10', `
      <path d="M14 520C20 440 60 400 122 386" fill="none" stroke="#9a5c50" stroke-width="18" opacity=".45" filter="url(#b8)"/>
      <path d="M146 334L116 372L180 520H204L198 404Z" fill="#57302f"/><path d="M256 326L290 366L226 520H202L198 404Z" fill="#22141a"/><path d="M147 338L118 373L180 516" fill="none" stroke="#d9a55a" stroke-width="4" opacity=".85"/><path d="M255 332L288 367L228 516" fill="none" stroke="#7e5a35" stroke-width="4"/>
      ${button(166, 440, 7)}${button(178, 480, 7)}${button(240, 436, 7)}${button(230, 478, 7)}`)}
    <path d="M26 408C34 376 82 366 124 376L118 404C86 396 56 402 38 424Z" fill="#c08f45"/><path d="M32 402C46 382 84 374 118 380" fill="none" stroke="#ffe0a0" stroke-width="5" opacity=".8" filter="url(#b1)"/>${strands(Array.from({ length: 11 }, (_, i) => `M${34 + i * 8} ${n(418 - Math.sin(i / 3.4) * 14)}l-3 26`), '#d9a95c', 4, 0.95)}
    <path d="M288 376C330 366 372 378 384 408L366 424C346 404 320 398 292 402Z" fill="#6d4d29"/>${strands(Array.from({ length: 11 }, (_, i) => `M${292 + i * 8} ${n(404 + i * 1.6)}l3 26`), '#5a4024', 4, 0.95)}
    <path d="M146 332Q200 380 256 324L252 356Q200 404 150 364Z" fill="#6d2c2a"/><path d="M148 338Q172 368 200 372" stroke="#d9a55a" stroke-width="3" fill="none"/>
    <g transform="translate(116 452)"><path d="M-16-26h32l-5 22h-22z" fill="#a8392a"/><path d="M-6-26h12l-2 22h-8z" fill="#e9dcc0"/><circle r="13" cy="6" fill="#8d6533"/><circle r="10" cy="5" fill="#dcae5e"/><path d="M0-3l2.500 5.500 6 .6-4.500 4 1.300 6L0 10l-5.300 3 1.300-6-4.500-4 6-.6z" fill="#7a5326"/></g>
    ${HO}${face({ skin: s, hw: 71, jw: 58, cw: 24, cy: 312, hollow: 0.45, eyes: { o: 9, iris: '#6f93a6', look: -0.1, tilt: 1.3, bag: 0.7 }, brow: { c: '#6d625c', cR: '#4a4240', h: 9, tilt: -4, w: 22, arch: 2, y: -17 }, noseW: 15, noseY: 245, mouthY: 274, mouthW: 22, curve: -2.5,
      planes: strands(['M182 172v13M191 172v12', 'M154 250C148 262 148 274 152 284', 'M220 250C230 262 232 274 230 286'], '#5a322c', 2.4, 0.5) })}
    <path d="M144 226L158 262" stroke="#f3c9ae" stroke-width="4" opacity=".8" stroke-linecap="round"/><path d="M147 226L161 262" stroke="#8a4038" stroke-width="2" stroke-linecap="round"/>
    <path d="M150 268C156 254 176 252 189 260C202 252 224 254 232 268C222 268 212 270 206 270Q190 262 174 270C166 270 158 270 150 268Z" fill="#84796f"/><path d="M152 266C160 255 176 254 188 261" stroke="#dcd2c2" stroke-width="3.500" fill="none" opacity=".8" filter="url(#b1)"/>
    <path d="M136 252C142 284 158 318 190 322C228 322 248 290 256 250C262 290 240 336 192 340C152 338 132 296 136 252Z" fill="#6d625b"/><path d="M174 284Q190 296 206 284L212 312Q190 324 168 312Z" fill="#7d726a"/><path d="M137 262C144 298 160 326 186 332" stroke="#d9cfbf" stroke-width="6" fill="none" opacity=".7" filter="url(#b3)"/>${strands(['M148 288l8 22M160 302l8 20M174 300l4 26M188 300l2 30M204 300l-2 26M220 296l-6 24M236 286l-10 22'], '#3f3734', 2, 0.6)}
    <path d="M126 196C124 176 126 160 132 148L270 144C276 160 276 180 272 200C264 188 262 176 262 166L140 168C136 178 132 188 126 196Z" fill="#5c524d"/>
    <path d="M112 118C104 72 150 40 208 40C268 40 306 66 298 112L282 136C230 118 170 120 122 142Z" fill="#40252a"/><path d="M118 120C112 80 152 52 200 48C166 66 146 92 142 128Z" fill="#8d5148" opacity=".75" filter="url(#b5)"/>
    <path d="M120 138C170 116 236 114 284 132L282 160C234 144 172 146 124 166Z" fill="#1d1216"/><path d="M121 143C170 122 236 120 283 137" stroke="#d9a55a" stroke-width="4" fill="none"/><path d="M122 160C172 141 234 139 282 154" stroke="#a87b3d" stroke-width="3" fill="none"/>
    <path d="M118 168C160 142 240 138 288 158C276 172 262 180 250 182C214 168 166 170 134 188C124 184 118 176 118 168Z" fill="#120c0f"/><path d="M124 172C160 152 206 146 240 150C200 156 160 164 134 184Z" fill="#8c8587" opacity=".55" filter="url(#b2)"/>
    <g transform="translate(196 92)"><path d="M0-26L7-9 25-9 11 3 16 21 0 10-16 21-11 3-25-9-7-9Z" fill="#7a5326"/><path d="M0-23L6-8 21-8 9 2 13 17 0 8-13 17-9 2-21-8-6-8Z" fill="#dcae5e"/><path d="M0-23L-6-8-21-8-9 2-13 17" fill="none" stroke="#ffeebc" stroke-width="2"/><circle r="5" fill="#a8392a"/></g>
    <path d="M262 190a16 20 0 1 1 4 34z" fill="#161012"/><path d="M268 226C262 262 240 282 218 284" stroke="#161012" stroke-width="4" fill="none"/><ellipse cx="216" cy="284" rx="8" ry="5" fill="#2a2022"/>
    ${rim('M298 108C294 124 288 132 282 140', '#93b7c8', 4)}${HC}${rim('M300 380C350 392 380 420 390 500', '#7fa3b4', 6, 0.5)}`;
  },
  pip() {
    const s = SK.pip;
    return `${neck(s, 25)}${ear(128, 214, s, 1, 1.35)}${ear(272, 214, s, -1, 1.2)}
    ${torso('M44 520C48 448 76 408 134 386L156 346Q198 380 244 340L266 380C330 402 354 446 358 520Z', '#7c7346', '#2c2b20', `
      <path d="M58 520C62 452 90 420 138 402" fill="none" stroke="#c9bd83" stroke-width="14" opacity=".45" filter="url(#b8)"/>
      <path d="M156 346L134 388L178 430L198 398Z" fill="#978c57"/><path d="M244 340L268 382L222 430L198 398Z" fill="#4b4730"/><path d="M198 398V520" stroke="#3a3622" stroke-width="3"/>${button(206, 440, 5)}${button(206, 480, 5)}
      <path d="M100 440h56v44h-56z" fill="#8a7f4e"/><path d="M98 436h60v14l-30 8-30-8z" fill="#a2975f"/>
      <path d="M262 430l44-10 8 50-44 8z" fill="#e3d7b8"/><path d="M268 440l32-7M270 450l32-7M272 460l20-4" stroke="#6a5b40" stroke-width="2"/>`)}
    <path d="M156 346Q198 384 244 340L238 372Q198 404 160 374Z" fill="#40557a"/><path d="M158 352Q180 374 204 374" stroke="#8aa3c4" stroke-width="4" fill="none" opacity=".8" filter="url(#b1)"/>
    ${HO}${face({ skin: s, hw: 66, jw: 47, cw: 16, cy: 298, eyes: { o: 14, iris: '#4f7691', look: 0.35, wL: 16, wR: 18, gapL: 32, gapR: 37 }, brow: { c: '#a2653a', cR: '#6e4229', h: 5, tilt: 5, w: 16, arch: 5, y: -25 }, curve: -2.4, mouthW: 16, mouthY: 266, noseW: 12, noseY: 238, blush: 0.75,
      planes: `<g fill="#a85a3a" opacity=".6">${[[146, 222], [153, 229], [160, 221], [166, 230], [173, 224], [150, 236], [206, 222], [213, 230], [221, 223], [228, 231], [236, 224], [182, 220], [196, 219], [190, 227]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.4 + (i % 3) * 0.35}"/>`).join('')}</g>` })}
    <path d="M136 170C146 158 158 176 166 160C174 176 184 158 192 162C186 176 176 184 166 180C154 186 144 184 136 170Z" fill="#c47a3e"/>
    <path d="M96 172C88 96 136 44 204 44C274 44 316 92 306 168C312 172 314 180 308 186C250 158 154 158 94 190C88 184 90 176 96 172Z" fill="#59623f"/><path d="M104 160C100 104 138 62 192 54C152 80 136 116 136 158C122 162 112 168 104 172Z" fill="#a8b074" opacity=".75" filter="url(#b5)"/><path d="M250 58C300 84 306 130 300 170L262 162C272 126 270 88 250 58Z" fill="#23291f" opacity=".7" filter="url(#b8)"/>
    <path d="M94 178C154 148 250 148 308 176L308 188C250 160 154 160 94 192Z" fill="#363d29"/><path d="M96 180C140 158 190 153 232 156" stroke="#d6dc9f" stroke-width="3" opacity=".7" fill="none"/>
    <path d="M176 92l22-8 22 8-4 26-18 12-18-12z" fill="#ded2ac" opacity=".85"/><path d="M198 84v46M178 102h40" stroke="#7a4a30" stroke-width="3" opacity=".7"/><path d="M152 78l14 10M240 120l16-6M130 126l12 4" stroke="#2f3524" stroke-width="3" opacity=".6" stroke-linecap="round"/>
    <path d="M112 186C116 240 140 296 178 316" stroke="#4a3322" stroke-width="7" fill="none"/><path d="M290 184C286 240 254 294 206 316" stroke="#2c1e16" stroke-width="7" fill="none"/><path d="M176 310h34v12h-34z" fill="#c89a52"/>
    ${rim('M306 110C312 140 310 160 306 176', '#9fc0cc', 4)}${HC}${rim('M276 386C320 404 344 440 350 505', '#8fb0ba', 5, 0.5)}`;
  },
  brasso() {
    const s = SK.brasso;
    return `<path d="M120 262L104 400H300L282 262Z" fill="${s.base}"/><path d="M130 300Q200 356 286 290L304 400H200Q240 350 120 330Z" fill="${s.dark}" filter="url(#b5)"/>${ear(122, 208, s, 1, 1.1)}
    ${torso('M-10 520C-6 424 34 376 110 356L132 344Q200 420 276 340L300 356C376 376 408 426 410 520Z', '#6b4a35', '#20130f', `
      <path d="M4 520C10 436 56 396 118 378" fill="none" stroke="#d08d5c" stroke-width="20" opacity=".45" filter="url(#b8)"/>
      <path d="M104 362L132 344Q200 420 276 340L304 362L290 520H118Z" fill="#2c2220"/><path d="M106 364Q134 440 134 520H112Z" fill="#6c5248" opacity=".8" filter="url(#b3)"/>
      <path d="M40 440q20 10 34 0M50 470q14 8 30 0" stroke="#3a2219" stroke-width="3" fill="none" opacity=".7"/><path d="M330 430c18-10 34 4 26 18s-30 6-26-18z" fill="#150c0b" opacity=".7" filter="url(#b3)"/><path d="M68 392c-14 6-20 18-14 26s22 0 14-26z" fill="#190e0c" opacity=".6" filter="url(#b3)"/>`)}
    <path d="M116 350Q200 440 292 346L294 364Q200 458 114 368Z" fill="#1e1411"/>${goggle(168, 408, 25, '#c65a2a')}${goggle(236, 406, 25, '#5a2415')}<path d="M194 408h16" stroke="#8d6533" stroke-width="8"/>
    ${HO}${face({ skin: s, hw: 78, jw: 68, cw: 34, cy: 316, top: 84, eyes: { o: 10, iris: '#4a2a16', look: -0.2, tilt: -1.2, bag: 0.5, wL: 15.5, wR: 17, gapL: 36, gapR: 40 }, brow: { c: '#241312', h: 11, tilt: -1, w: 24, arch: 5, y: -19, lift: -5 }, noseW: 20, noseY: 246, noMouth: true, blush: 0.5, eyeY: 194,
      planes: `<path d="M226 96C262 104 282 134 280 176C264 160 256 172 246 152C236 138 240 116 226 96Z" fill="#a8604a" opacity=".6" filter="url(#b2)"/>${strands(['M236 112C248 120 258 134 262 150', 'M248 112C262 124 270 140 272 158'], '#d08a6a', 2.4, 0.5)}${strands(['M146 154C168 146 200 146 220 152', 'M152 142C172 136 196 136 214 140', 'M136 200l-10-5M137 206l-11 1'], '#2f1510', 2.2, 0.5)}` })}
    <path d="M150 268Q188 300 232 266Q226 296 190 298Q156 296 150 268Z" fill="#2a0f0d"/><path d="M156 271Q188 289 226 269L222 279Q190 294 160 280Z" fill="#e9d9bb"/><path d="M176 280v8M190 282v8M205 280v7" stroke="#9a7c5a" stroke-width="1.500"/><path d="M196 281h8v8l-8 .5z" fill="#d9ab4e"/>
    <path d="M190 254C172 244 146 250 132 266C122 278 108 276 102 264C100 284 118 300 142 292C164 288 178 276 190 268C202 276 218 288 240 292C264 300 282 284 280 264C274 276 260 278 250 266C236 250 208 244 190 254Z" fill="#2b1613"/><path d="M186 256C168 249 148 256 136 270C126 281 112 281 105 272" fill="none" stroke="#a25c38" stroke-width="5" opacity=".8" filter="url(#b2)"/>${strands(['M180 262C166 260 150 270 138 282', 'M172 270C160 270 148 280 132 288', 'M200 262C216 260 232 270 244 282'], '#6b3524', 2, 0.7)}
    <ellipse cx="160" cy="116" rx="34" ry="18" fill="#ffd9a4" opacity=".5" filter="url(#b8)" transform="rotate(-24 160 116)"/><ellipse cx="152" cy="118" rx="12" ry="6" fill="#fff0cf" opacity=".6" filter="url(#b3)" transform="rotate(-30 152 118)"/>
    ${rim('M279 168C282 214 270 250 262 272', '#ff9a56', 4, 0.75)}${HC}${rim('M306 364C366 384 392 424 400 500', '#e08048', 6, 0.5)}`;
  },
  moss() {
    const s = SK.moss;
    return `${HO}<path d="M78 380C60 250 80 90 200 70C326 74 344 240 324 380Z" fill="#2b3226"/>${HC}${neck(s, 38)}
    ${torso('M-10 520C-10 420 30 366 96 344C140 384 260 390 312 338C378 362 410 420 410 520Z', '#4a5238', '#161a14', `
      <path d="M0 520C6 432 50 388 104 366" fill="none" stroke="#a9b077" stroke-width="20" opacity=".45" filter="url(#b8)"/>${strands(['M96 350C104 420 92 470 84 520', 'M150 380C154 430 146 480 148 520', 'M260 380C254 430 266 480 262 520', 'M312 344C304 420 320 470 326 520'], '#20251a', 5, 0.6)}
      <path d="M40 470q30-20 50 6q-10 26-40 18z" fill="#2b2118" opacity=".7" filter="url(#b2)"/><path d="M290 450q30-10 40 16q-20 20-42 6z" fill="#1d150f" opacity=".7" filter="url(#b2)"/>
      <path d="M176 400h48v16h-48z" fill="#5d4120"/><path d="M180 402h40v5h-40z" fill="#c89a52"/>`)}
    ${HO}${face({ skin: s, hw: 76, jw: 66, cw: 34, cy: 318, eyes: { o: 9, iris: '#6a7a46', look: 0, tilt: -1.6, bag: 1.3, gapL: 34, gapR: 38 }, brow: { c: '#4a3524', h: 9, tilt: 3, w: 23, arch: 3, y: -17 }, noseW: 19, noseY: 246, noMouth: true, blush: 0.55, eyeY: 196,
      planes: `<path d="M128 220q18-6 24 8q-6 14-22 10z" fill="#4b3a2a" opacity=".55" filter="url(#b2)"/><path d="M226 150q20 0 22 14q-14 8-24 0z" fill="#3a2c20" opacity=".55" filter="url(#b2)"/>` })}
    <path d="M124 226C126 282 144 346 196 356C250 348 276 288 276 224C266 246 250 256 230 254C214 246 202 256 190 256C176 254 164 246 150 254C138 252 130 242 124 226Z" fill="#5d4029"/>
    <path d="M126 236C130 290 150 336 184 350C164 318 154 286 154 258C142 256 132 248 126 236Z" fill="#b0824f" opacity=".85" filter="url(#b3)"/><path d="M168 272Q190 264 214 271Q192 281 168 272Z" fill="#40201c"/><path d="M170 277Q190 284 210 276" stroke="#93574a" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${strands(['M146 262C146 290 156 320 172 340', 'M160 258C160 262 156 280 164 300', 'M178 286C178 306 182 326 188 346', 'M196 286C196 306 198 328 200 348', 'M214 284C216 304 212 326 210 344', 'M230 262C234 288 230 312 222 336', 'M248 256C250 284 244 306 236 324', 'M262 246C262 268 256 288 250 304'], '#33211a', 2.4, 0.65)}${strands(['M140 262C142 284 148 302 158 318', 'M152 264C154 286 160 304 170 322'], '#dcae76', 2, 0.6)}
    <path d="M78 380C56 240 84 78 200 66C322 70 348 238 324 380C306 368 296 350 294 330C306 240 292 142 200 134C116 140 98 240 112 336C108 354 98 370 78 380Z" fill="#5b6442"/>
    <path d="M84 366C64 246 92 100 184 76C122 116 96 196 104 326C100 344 94 356 84 366Z" fill="#aeb57c" opacity=".7" filter="url(#b5)"/><path d="M112 336C98 240 116 140 200 134C292 142 306 240 294 330C300 236 278 160 200 154C130 160 106 240 112 336Z" fill="#171b14" opacity=".8" filter="url(#b2)"/>
    ${strands(['M124 118C140 96 170 82 200 80', 'M280 120C300 150 310 200 308 250'], '#2c3222', 3, 0.6)}
    <path d="M118 168C160 142 240 140 284 164L282 178C238 156 162 158 120 182Z" fill="#33261b"/><g transform="translate(196 148)"><rect x="-22" y="-18" width="44" height="34" rx="6" fill="#2a1d14"/><circle r="15" fill="#8d6533"/><circle r="12" fill="#ffe9b0"/><circle r="12" fill="#ffcf72" opacity=".6"/><circle r="26" fill="#ffd98a" opacity=".3" filter="url(#b8)"/><path d="M-9-5A10 10 0 0 1 2-9" stroke="#fff" stroke-width="3" fill="none"/></g>
    ${rim('M322 180C334 240 330 310 324 366', '#8fb6b4', 5)}${HC}${rim('M330 350C376 376 396 426 402 500', '#7fa3a4', 6, 0.45)}`;
  },
  vesper() {
    const s = SK.vesper;
    return `${HO}<path d="M130 150C108 230 116 320 100 392C140 380 150 330 150 270ZM258 150C292 230 280 310 304 384C262 380 250 330 248 270Z" fill="#191320"/>${strands(['M126 190C116 260 122 320 110 376', 'M136 220C130 280 134 320 122 370'], '#5d4a72', 3, 0.7)}
    ${HC}${neck(s, 22)}
    ${torso('M46 520C46 446 78 408 140 390L166 372Q198 392 232 368L256 388C322 404 356 446 358 520Z', '#2f2140', '#0e0a16', `
      <path d="M58 520C62 452 94 420 146 406" fill="none" stroke="#8d6fb0" stroke-width="14" opacity=".45" filter="url(#b8)"/><path d="M140 392L198 520L256 390L232 372L198 470L166 374Z" fill="#45305d"/><path d="M140 392L196 516" stroke="#b893dd" stroke-width="2.500" opacity=".7"/>`)}
    <path d="M160 300L128 396Q160 372 198 414Q236 368 270 394L238 294Q240 350 198 366Q160 352 160 300Z" fill="#3c2952"/><path d="M160 302L130 394Q152 372 178 384Q160 350 160 302Z" fill="#9776bd" opacity=".75" filter="url(#b3)"/><circle cx="198" cy="392" r="10" fill="#8d6533"/><circle cx="198" cy="391" r="8" fill="#3f8f86"/><path d="M193 388a6 6 0 0 1 6-3" stroke="#d8fff4" stroke-width="2.500" fill="none"/>
    ${HO}${face({ skin: s, hw: 61, jw: 38, cw: 9, cy: 306, hollow: 0.5, eyes: { o: 10.5, iris: '#8a66b0', look: 0.3, tilt: 2.6, wL: 17, wR: 17 }, brow: { c: '#1d1420', h: 4.5, tilt: -4, w: 20, arch: 9, y: -21, lift: -4 }, curve: 2.4, mouthW: 21, mouthY: 270, noseW: 10.5, noseY: 243, blush: 0.25,
      planes: '<path d="M120 120H290V186C240 168 170 176 120 200Z" fill="#1a1024" opacity=".55" filter="url(#b8)"/>' })}
    <circle cx="160" cy="262" r="2" fill="#2a1a26"/><path d="M137 196L128 190M139 200L129 198" stroke="#2a1a26" stroke-width="2.500" stroke-linecap="round"/>
    <path d="M144 140C132 170 142 200 134 236C124 214 122 172 132 144ZM252 138C268 170 258 200 268 240C278 214 278 170 266 140Z" fill="#231a2c"/><path d="M238 140C256 170 240 196 262 226C246 214 230 190 226 146Z" fill="#231a2c"/>
    <path d="M140 134C136 84 160 34 214 24C232 40 262 72 266 128Z" fill="#241a30"/><path d="M146 126C146 84 168 48 206 34C186 60 176 92 176 126Z" fill="#7d62a0" opacity=".75" filter="url(#b5)"/>
    <path d="M142 112Q200 92 264 108L266 130Q200 114 141 136Z" fill="#a8392a"/><path d="M143 118Q170 106 200 103" stroke="#e8745c" stroke-width="4" fill="none" opacity=".8" filter="url(#b1)"/>
    <path d="M40 176C76 128 150 116 206 118C276 120 336 138 372 122C352 170 290 160 230 150C160 144 96 160 40 176Z" fill="#1c1426"/><path d="M52 170C90 136 150 124 206 124C160 130 104 146 60 170Z" fill="#8f73b3" opacity=".8" filter="url(#b2)"/>
    <path d="M252 112C290 90 322 48 316 18C290 34 262 70 246 110Z" fill="#cfc4b2"/><path d="M252 110C276 84 300 54 314 24M262 92l-4-14M276 76l-3-16M290 58l0-16M268 88l16 0M284 70l14-2" stroke="#6d6272" stroke-width="1.800" fill="none"/>
    ${rim('M260 190C258 226 246 254 234 274', '#8fb6d4')}${HC}${rim('M270 392C324 408 346 446 350 505', '#7f93c4', 5, 0.5)}`;
  },
  abacus() {
    const rods = [214, 246, 278, 310, 342], bead = (x, y, r, c, l) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="${c}"/><ellipse cx="${x - r * 0.35}" cy="${y - r * 0.4}" rx="${r * 0.35}" ry="${r * 0.3}" fill="${l}" opacity=".9"/><path d="M${x + r * 0.2} ${y + r}a${r} ${r * 1.1} 0 0 0 ${r * 0.7} ${-r}" stroke="#ff8a4a" stroke-width="2" fill="none" opacity=".45"/>`;
    const set = [[0, 1, 5, 6, 7], [0, 3, 4, 5, 7], [1, 2, 3, 6, 7], [0, 1, 2, 4, 7], [2, 4, 5, 6, 7]];
    return `<path d="M60 520L96 180L120 96H280L306 180L342 520Z" fill="#1d1a1c"/><path d="M60 520L96 180L120 96H160L130 200L112 520Z" fill="#5b5048" opacity=".8" filter="url(#b5)"/>
    <path d="M10 520L40 330L96 300L88 520ZM390 520L362 326L306 300L316 520Z" fill="#141214"/><path d="M14 510L44 336L92 308" fill="none" stroke="#8a7560" stroke-width="6" opacity=".7" filter="url(#b2)"/>${strands([360, 400, 440, 480].flatMap((y) => [`M34 ${y}h50`, `M318 ${y}h50`]), '#4a3f38', 5, 0.8)}
    <path d="M118 188H284L300 372H104Z" fill="#0c090b"/><path d="M118 188H284L300 372H104Z" fill="none" stroke="#7a5630" stroke-width="10"/><path d="M116 192L103 372M118 186H270" stroke="#e6b86c" stroke-width="3.500" fill="none"/>
    <ellipse cx="202" cy="290" rx="84" ry="70" fill="#c2481c" opacity=".28" filter="url(#b12)"/>
    ${rods.map((y, i) => { const l = 122 - i * 3.2, w = 160 + i * 6.4; return `<path d="M${l} ${y}h${w}" stroke="#9a7340" stroke-width="3.500"/><path d="M${l} ${y - 1}h${w}" stroke="#ffdf9c" stroke-width="1" opacity=".7"/>` + set[i].map((k) => bead(n(l + 12 + (k * (w - 24)) / 7), y, 10, k === 3 || (i === 4 && k === 2) ? '#d8421e' : i % 2 ? '#8a6238' : '#a89a80', '#fff0d0')).join(''); }).join('')}
    <path d="M112 176C110 100 150 58 202 58C256 58 294 98 292 176Z" fill="#2d2829"/><path d="M118 168C118 110 146 72 192 64C160 90 148 124 146 172Z" fill="#a08a72" opacity=".75" filter="url(#b5)"/>
    <path d="M104 172H298L300 190H102Z" fill="#6b4a28"/><path d="M104 175H250" stroke="#ffdc96" stroke-width="3"/>${[116, 146, 176, 206, 236, 266, 288].map((x) => `<circle cx="${x}" cy="182" r="3.500" fill="#d9ab62"/>`).join('')}
    <circle cx="200" cy="124" r="47" fill="#17100f"/><circle cx="200" cy="124" r="44" fill="none" stroke="#a87b3d" stroke-width="6"/><path d="M158 112A44 44 0 0 1 194 80.500" fill="none" stroke="#ffeebc" stroke-width="4"/>
    ${Array.from({ length: 36 }, (_, i) => `<path d="M200 ${i % 3 ? 87 : 85}V${i % 3 ? 91 : 95}" stroke="#efe2c4" stroke-width="${i % 3 ? 1 : 2}" transform="rotate(${i * 10} 200 124)" opacity=".8"/>`).join('')}
    <circle cx="200" cy="124" r="25" fill="#5e1608"/><circle cx="200" cy="124" r="21" fill="#e8501c"/><circle cx="198" cy="121" r="13" fill="#ffb45a"/><circle cx="196" cy="119" r="6" fill="#fff3cf"/><circle cx="200" cy="124" r="44" fill="#ff7a30" opacity=".3" filter="url(#b8)"/>
    <path d="M200 124L229 101" stroke="#f4ead4" stroke-width="2.600"/><path d="M200 124l-10 8" stroke="#f4ead4" stroke-width="4"/>
    <path d="M154 100Q200 62 246 100" fill="none" stroke="#141011" stroke-width="15"/><path d="M155 96Q178 74 206 74" fill="none" stroke="#8c7a68" stroke-width="3"/>
    <path d="M202 58V24M170 64L158 36M234 64L248 38" stroke="#3a3231" stroke-width="7"/><path d="M200 56V24M168 62L156 36" stroke="#a08a72" stroke-width="2"/><circle cx="202" cy="20" r="7" fill="#d8421e"/><circle cx="157" cy="33" r="5" fill="#c89a52"/><circle cx="249" cy="35" r="5" fill="#7a5630"/>
    <path d="M100 384H304V432H98Z" fill="#241f20"/><path d="M100 386H262" stroke="#a08a72" stroke-width="3" opacity=".8"/><path d="M118 396h118v26H118z" fill="#e6dabb"/><path d="M126 405h70M126 413h96" stroke="#5a4632" stroke-width="2.500"/><path d="M236 396l14 4-4 26-10-4z" fill="#bfae8a"/><circle cx="276" cy="409" r="10" fill="#a87b3d"/><circle cx="276" cy="409" r="5" fill="#17100f"/>
    ${strands([460, 490].map((y) => `M96 ${y}H308`), '#4a3f38', 6, 0.8)}${rim('M292 130C296 150 300 172 304 190L340 500', '#ff7a3a', 5, 0.7)}`;
  },
};
const TINT = { wren: ['#5a7078', '#1b262b'], odile: ['#4f6a62', '#152220'], corvane: ['#7a4038', '#22100f'], pip: ['#3f8178', '#12251f'], brasso: ['#a35526', '#2c120a'], moss: ['#5d6b46', '#161c12'], vesper: ['#54457a', '#150f22'], abacus: ['#8a3318', '#1c0a07'] };
const FX = `<filter id="paint2"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="3" seed="5" result="g"/><feColorMatrix in="g" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 0 0 0 -.3" result="q"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="q"/></feMerge></filter><filter id="paint" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028 .05" numOctaves="2" seed="7" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="7" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".045 .2" numOctaves="3" seed="3" result="g"/><feColorMatrix in="g" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .8 0 0 0 -.42" result="gd"/><feColorMatrix in="g" values="0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .72  0 .65 0 0 -.37" result="gl"/><feComposite in="gd" in2="d" operator="in" result="gd2"/><feComposite in="gl" in2="d" operator="in" result="gl2"/><feMerge><feMergeNode in="d"/><feMergeNode in="gd2"/><feMergeNode in="gl2"/></feMerge></filter>
${[1, 2, 3, 5, 8, 12].map((b) => `<filter id="b${b}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${b}"/></filter>`).join('')}`;

const ALIAS = { wrenadair: 'wren', odilemarr: 'odile', marshalcorvane: 'corvane', marshal: 'corvane', theabacus: 'abacus', machine: 'abacus', player: 'wren', you: 'wren' };
export const who = (v) => { const k = String(v ?? '').toLowerCase().replace(/[^a-z]/g, ''); return P[k] ? k : ALIAS[k] || Object.keys(P).find((q) => k.includes(q)) || null; };
export const NAMES = { wren: 'Wren Adair', odile: 'Odile Marr', corvane: 'Marshal Corvane', pip: 'Pip', brasso: 'Brasso', moss: 'Moss', vesper: 'Vesper', abacus: 'The Abacus' };
const cache = new Map();
/** URL for an <img>. bg:true paints a studio backdrop, otherwise the bust is cut out. */
export function portraitURL(name, { bg = true } = {}) {
  const k = who(name) || 'wren', key = k + bg; if (cache.has(key)) return cache.get(key);
  const [a, b] = TINT[k];
  headScale({ wren: 1.15, odile: 1.12, corvane: 1.09, pip: 1.1, brasso: 1.06, moss: 1.17, vesper: 1.09 }[k] || 1);
  const back = bg ? `<radialGradient id="bk" cx=".3" cy=".3" r=".9"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient><g filter="url(#paint2)"><rect x="-20" y="-50" width="440" height="560" fill="url(#bk)"/><g opacity=".22" stroke="${a}" stroke-width="34" stroke-linecap="round" filter="url(#b5)"><path d="M-10 90L160 20M-20 190L120 130M260 60L420 10M300 170L430 110M320 300L430 250M-10 320L70 290"/></g></g>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bg ? '0 -24 400 500' : '-30 -24 460 500'}" width="${bg ? 600 : 690}" height="750"><defs>${FX}</defs>${back}<g filter="url(#paint)">${P[k]()}</g></svg>`;
  const url = 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/\n\s*/g, '')); cache.set(key, url); return url;
}
export const portrait = (name, opt = {}) => `<img class="pt" alt="${opt.alt ?? ''}" draggable="false" decoding="async" src="${portraitURL(name, opt)}">`;
