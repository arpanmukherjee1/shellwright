// Portraits, painted ahead of time by tools/bake-portraits.mjs from tools/portraits-src.js, so no device has to draw them live.
const ALIAS = { wrenadair: 'wren', odilemarr: 'odile', marshalcorvane: 'corvane', marshal: 'corvane', theabacus: 'abacus', machine: 'abacus', player: 'wren', you: 'wren' };
export const NAMES = { wren: 'Wren Adair', odile: 'Odile Marr', corvane: 'Marshal Corvane', pip: 'Pip', brasso: 'Brasso', moss: 'Moss', vesper: 'Vesper', abacus: 'The Abacus' };
const KEYS = Object.keys(NAMES);
export const who = (v) => { const k = String(v ?? '').toLowerCase().replace(/[^a-z]/g, ''); return KEYS.includes(k) ? k : ALIAS[k] || KEYS.find((q) => k.includes(q)) || null; };
/** URL for an <img>. bg:true has a studio backdrop, otherwise the bust is cut out. */
export const portraitURL = (name, { bg = true } = {}) => new URL(`./art/${who(name) || 'wren'}${bg ? '' : '-cut'}.webp`, import.meta.url).href;
export const portrait = (name, opt = {}) => `<img class="pt" alt="${opt.alt ?? ''}" draggable="false" decoding="sync" src="${portraitURL(name, opt)}">`;
/** Fetch and decode every portrait once, so no screen has to open with an empty frame. */
const kept = []; export const preload = () => { if (!kept.length) for (const k of KEYS) for (const bg of [true, false]) { const i = new Image(); i.src = portraitURL(k, { bg }); kept.push(i); i.decode?.().catch(() => {}); } };
