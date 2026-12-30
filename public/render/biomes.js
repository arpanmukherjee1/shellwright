// Look of each region. Colours are sRGB hex and are converted to linear on use.
export const BIOME = {
  salt: {
    zen: '#33548c', mid: '#8f93ad', haze: '#d3b5a0', hazeSun: '#ffd6a4', sun: '#ffd9a0', sunSize: .55, sunVis: [-0.36, 0.115, -0.92],
    key: '#ffd9b4', keyI: 4.3, keyDir: [-0.74, 0.36, 0.50], env: 0.95, bounce: '#7d6a5c',
    fog: 0.0030, fogH: 0.022, clouds: [0.50, 0.9, '#f2b48c', '#8c6a78'], ridge: { kind: 0, h: 0.050, col: '#7a4a3c' },
    a: '#dcd3c6', b: '#b3a18d', rock: '#8d725e', strata: ['#d8cab6', '#a07a5e', '#7a5a48', '#564238'], soil: '#6d5644', dust: '#c9b196',
    tile: 0.105, nk: 0.85, rockAt: 0.16, strataK: 0.55, wet: 0, rough: 0.86, relief: 5, water: ['#4a6058', '#1d2b2c'], weather: 'dust',
    grade: { exp: 0.92, sat: 1.06, con: 1.06, lift: [0.012, 0.004, 0.014], gain: [1.02, 1.0, 0.97] },
  },
  rust: {
    zen: '#28619f', mid: '#6fa3cc', haze: '#d3bda8', hazeSun: '#ffe9c8', sun: '#fff4dc', sunSize: 0.6, sunVis: [-0.5, 0.62, -0.6],
    key: '#ffecd0', keyI: 4.9, keyDir: [-0.60, 0.68, 0.42], env: 0.85, bounce: '#8f4a2c',
    fog: 0.0021, fogH: 0.018, clouds: [0.60, 0.8, '#fff6ea', '#b9a7a0'], ridge: { kind: 1, h: 0.085, col: '#96503a' },
    a: '#b8724c', b: '#935036', rock: '#a2502f', strata: ['#bd7a52', '#93492f', '#cf9d74', '#6b3324'], soil: '#6e331f', dust: '#bd7549',
    tile: 0.12, nk: 0.9, rockAt: 0.20, strataK: 0.85, wet: 0, rough: 0.92, relief: 8, water: ['#5d4a38', '#2a1c18'], weather: 'dust',
    grade: { exp: 0.86, sat: 1.05, con: 1.08, lift: [0.004, 0.004, 0.012], gain: [1.03, 1.0, 0.97] },
  },
  rime: {
    zen: '#2f5c92', mid: '#8db2d0', haze: '#c4d8e6', hazeSun: '#ffeeda', sun: '#fff1dc', sunSize: 0.35, sunVis: [-0.42, 0.16, -0.9],
    key: '#ffe6c8', keyI: 3.7, keyDir: [-0.76, 0.36, 0.50], env: 0.8, bounce: '#9fb6ca',
    fog: 0.0030, fogH: 0.02, clouds: [0.52, 0.7, '#ffffff', '#9db4c8'], ridge: { kind: 2, h: 0.095, col: '#5f7c9a' },
    a: '#dfe8f0', b: '#b4c9da', rock: '#5c6b7a', strata: ['#b9cfde', '#7f9db4', '#566c7e', '#3a4752'], soil: '#7d8d99', dust: '#dfe9f1',
    tile: 0.07, nk: 0.6, rockAt: 0.27, strataK: 0.6, wet: 0, rough: 0.7, relief: 7, water: ['#1f5266', '#0a2432'], weather: 'snow',
    grade: { exp: 0.74, sat: 1.05, con: 1.08, lift: [0.0, 0.006, 0.018], gain: [1.0, 1.0, 1.03] },
  },
  drown: {
    zen: '#1e2a2e', mid: '#4d5f63', haze: '#7f9290', hazeSun: '#a9b7ac', sun: '#c8d4c8', sunSize: 0, sunVis: [-0.3, 0.25, -0.9],
    key: '#d4e2e2', keyI: 3.1, keyDir: [-0.62, 0.52, 0.55], env: 1.5, bounce: '#3a4038',
    fog: 0.0036, fogH: 0.02, clouds: [0.28, 1.0, '#7d8e90', '#2a363a'], ridge: { kind: 0, h: 0.055, col: '#3c4b4b' },
    a: '#8f8370', b: '#665f50', rock: '#6b6356', strata: ['#8f8369', '#5f5545', '#756b5a', '#403b34'], soil: '#3a342a', dust: '#6d6757',
    tile: 0.12, nk: 0.9, rockAt: 0.17, strataK: 0.5, wet: 0.42, rough: 0.7, relief: 5, water: ['#38504c', '#111d1e'], weather: 'rain',
    grade: { exp: 1.12, sat: 0.92, con: 1.1, lift: [0.0, 0.008, 0.010], gain: [1.0, 1.0, 0.99] },
  },
  caul: {
    zen: '#0b0f1e', mid: '#1f1a2a', haze: '#2c222c', hazeSun: '#7c3a20', sun: '#ff7a30', sunSize: 0, sunVis: [0.34, 0.03, -0.94],
    key: '#cdd6f0', keyI: 3.2, keyDir: [-0.66, 0.52, 0.52], env: 1.7, bounce: '#5a2414',
    fog: 0.0036, fogH: 0.02, clouds: [0.36, 0.95, '#5e2c22', '#120d14'], ridge: { kind: 3, h: 0.10, col: '#1d1216' },
    a: '#6a625e', b: '#474142', rock: '#524a49', strata: ['#54403a', '#2c2426', '#6d3526', '#1e191b'], soil: '#241d1d', dust: '#5a4a45',
    tile: 0.115, nk: 1.0, rockAt: 0.16, strataK: 0.6, wet: 0, rough: 0.8, relief: 7, water: ['#ff5a14', '#a01c04'], weather: 'ember', lava: 1,
    grade: { exp: 1.35, sat: 1.04, con: 1.08, lift: [0.004, 0.003, 0.014], gain: [1.03, 0.99, 0.98] },
  },
};
