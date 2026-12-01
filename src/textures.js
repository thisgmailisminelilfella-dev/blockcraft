import * as THREE from 'three';

export const ATLAS_COLS = 4;
export const TILE_SIZE = 16;
export const TILE_PAD = 4;
export const CELL = TILE_SIZE + TILE_PAD * 2;

const ATLAS_SIZE = CELL * ATLAS_COLS;

// Each tile is [u0, v0, u1, v1] with v flipped for the texture's origin.
export const TILE_UV = (() => {
  const out = [];
  for (let t = 0; t < 16; t++) {
    const col = t % ATLAS_COLS;
    const row = Math.floor(t / ATLAS_COLS);
    const x0 = (col * CELL + TILE_PAD) / ATLAS_SIZE;
    const x1 = (col * CELL + TILE_PAD + TILE_SIZE) / ATLAS_SIZE;
    const yTop = (row * CELL + TILE_PAD) / ATLAS_SIZE;
    const yBottom = (row * CELL + TILE_PAD + TILE_SIZE) / ATLAS_SIZE;
    out.push([x0, 1 - yBottom, x1, 1 - yTop]);
  }
  return out;
})();

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

function px(rnd, r, g, b, spread) {
  const d = (rnd() - 0.5) * spread;
  return `rgb(${clamp255(r + d)},${clamp255(g + d)},${clamp255(b + d)})`;
}

function grassTop(rnd) {
  return (x, y) => {
    if (rnd() < 0.1) return px(rnd, 70, 118, 48, 18);
    if ((x * 7 + y * 13) % 29 === 0) return px(rnd, 108, 162, 70, 10);
    return px(rnd, 88, 142, 62, 26);
  };
}

function grassSide(rnd) {
  return (x, y) => {
    const edge = 3 + (rnd() < 0.45 ? 1 : 0) + (rnd() < 0.2 ? 1 : 0);
    if (y < edge) return px(rnd, 92, 144, 64, 22);
    return px(rnd, 134, 96, 67, 24);
  };
}

function dirt(rnd) {
  return () => px(rnd, 134, 96, 67, 28);
}

function stone(rnd) {
  return () => {
    if (rnd() < 0.08) return px(rnd, 96, 96, 100, 12);
    return px(rnd, 128, 128, 132, 22);
  };
}

function sand(rnd) {
  return () => px(rnd, 219, 206, 150, 18);
}

function logSide(rnd) {
  return (x) => {
    if (x % 5 === 0) return px(rnd, 88, 64, 38, 10);
    if (x % 5 === 2) return px(rnd, 120, 90, 55, 10);
    return px(rnd, 104, 78, 48, 16);
  };
}

function logTop(rnd) {
  return (x, y) => {
    const d = Math.abs(x - 7.5) + Math.abs(y - 7.5);
    return d % 4 < 2 ? px(rnd, 152, 118, 74, 12) : px(rnd, 118, 88, 54, 12);
  };
}

function leaves(rnd) {
  return () => {
    if (rnd() < 0.16) return px(rnd, 42, 82, 32, 12);
    return px(rnd, 62, 112, 44, 24);
  };
}

function water(rnd) {
  return () => px(rnd, 58, 108, 176, 20);
}

function snow(rnd) {
  return () => px(rnd, 240, 246, 252, 10);
}

function snowSide(rnd) {
  return (x, y) => {
    if (y < 4) return px(rnd, 240, 246, 252, 10);
    return px(rnd, 128, 128, 132, 20);
  };
}

function planks(rnd) {
  return (x, y) => {
    if (y % 4 === 3) return px(rnd, 118, 88, 52, 8);
    if (x % 8 === (y < 8 ? 3 : 6)) return px(rnd, 124, 92, 55, 6);
    return px(rnd, 168, 130, 80, 16);
  };
}

function cobble(rnd) {
  const cells = [];
  for (let i = 0; i < 8; i++) cells.push(rnd());
  return (x, y) => {
    const cx = Math.floor(x / 4) + (Math.floor(y / 4) % 2) * 2;
    const cy = Math.floor(y / 4);
    const key = cells[(cy * 3 + cx) % cells.length];
    if (key < 0.35) return px(rnd, 96, 96, 100, 10);
    return px(rnd, 124, 124, 128, 18);
  };
}

function gravel(rnd) {
  return () => {
    const r = rnd();
    if (r < 0.3) return px(rnd, 92, 88, 84, 12);
    if (r < 0.6) return px(rnd, 140, 134, 124, 14);
    return px(rnd, 112, 106, 100, 14);
  };
}

function brick(rnd) {
  return (x, y) => {
    const row = Math.floor(y / 4);
    const offset = row % 2 === 0 ? 0 : 4;
    if (y % 4 === 0) return px(rnd, 198, 190, 178, 6);
    if ((x + offset) % 8 === 0) return px(rnd, 198, 190, 178, 6);
    return px(rnd, 156, 74, 58, 16);
  };
}

function bedrock(rnd) {
  return () => {
    if (rnd() < 0.25) return px(rnd, 48, 48, 52, 8);
    return px(rnd, 78, 78, 82, 22);
  };
}

const PAINTERS = [];
PAINTERS[0] = grassTop;
PAINTERS[1] = grassSide;
PAINTERS[2] = dirt;
PAINTERS[3] = stone;
PAINTERS[4] = sand;
PAINTERS[5] = logSide;
PAINTERS[6] = logTop;
PAINTERS[7] = leaves;
PAINTERS[8] = water;
PAINTERS[9] = snow;
PAINTERS[10] = planks;
PAINTERS[11] = cobble;
PAINTERS[12] = gravel;
PAINTERS[13] = brick;
PAINTERS[14] = bedrock;
PAINTERS[15] = snowSide;

export function createBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let tile = 0; tile < 16; tile++) {
    const col = tile % ATLAS_COLS;
    const row = Math.floor(tile / ATLAS_COLS);
    const ox = col * CELL + TILE_PAD;
    const oy = row * CELL + TILE_PAD;
    const rnd = mulberry32(0x5eed + tile * 7919);
    const paint = PAINTERS[tile](rnd);
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        ctx.fillStyle = paint(x, y);
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
    // Repeat the tile edges into the padding so mipmaps do not bleed between tiles.
    ctx.drawImage(canvas, ox, oy, 1, TILE_SIZE, ox - TILE_PAD, oy, TILE_PAD, TILE_SIZE);
    ctx.drawImage(canvas, ox + TILE_SIZE - 1, oy, 1, TILE_SIZE, ox + TILE_SIZE, oy, TILE_PAD, TILE_SIZE);
    ctx.drawImage(canvas, ox, oy, TILE_SIZE, 1, ox, oy - TILE_PAD, TILE_SIZE, TILE_PAD);
    ctx.drawImage(canvas, ox, oy + TILE_SIZE - 1, TILE_SIZE, 1, ox, oy + TILE_SIZE, TILE_SIZE, TILE_PAD);
    ctx.drawImage(canvas, ox, oy, 1, 1, ox - TILE_PAD, oy - TILE_PAD, TILE_PAD, TILE_PAD);
    ctx.drawImage(canvas, ox + TILE_SIZE - 1, oy, 1, 1, ox + TILE_SIZE, oy - TILE_PAD, TILE_PAD, TILE_PAD);
    ctx.drawImage(canvas, ox, oy + TILE_SIZE - 1, 1, 1, ox - TILE_PAD, oy + TILE_SIZE, TILE_PAD, TILE_PAD);
    ctx.drawImage(
      canvas,
      ox + TILE_SIZE - 1,
      oy + TILE_SIZE - 1,
      1,
      1,
      ox + TILE_SIZE,
      oy + TILE_SIZE,
      TILE_PAD,
      TILE_PAD
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  return { canvas, texture };
}
