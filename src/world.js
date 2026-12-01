import { CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL, BLOCK } from './blocks.js';
import { fbm2, hash2i } from './noise.js';

export function terrainHeight(wx, wz) {
  const continent = fbm2(wx * 0.0055, wz * 0.0055, 3, 101);
  const hills = fbm2(wx * 0.021, wz * 0.021, 4, 211);
  const ridge = fbm2(wx * 0.009, wz * 0.009, 3, 311);
  let height = SEA_LEVEL + 2 + (continent - 0.5) * 22 + (hills - 0.5) * 12;
  const mountain = Math.max(0, ridge - 0.6);
  height += mountain * mountain * 170;
  return Math.round(height);
}

const KEY = (cx, cz) => cx + ',' + cz;

export class World {
  constructor(seed = 1337) {
    this.seed = seed;
    this.chunks = new Map();
  }

  getChunk(cx, cz) {
    return this.chunks.get(KEY(cx, cz));
  }

  createChunk(cx, cz) {
    const { data, maxY } = this.generateData(cx, cz);
    const chunk = { cx, cz, data, maxY, dirty: true, mesh: null, waterMesh: null };
    this.chunks.set(KEY(cx, cz), chunk);
    return chunk;
  }

  generateData(cx, cz) {
    const { seed } = this;
    const data = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * WORLD_HEIGHT);
    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;
    const span = CHUNK_SIZE + 6;
    const heights = new Int16Array(span * span);

    for (let z = -3; z < CHUNK_SIZE + 3; z++) {
      for (let x = -3; x < CHUNK_SIZE + 3; x++) {
        heights[(z + 3) * span + (x + 3)] = terrainHeight(ox + x, oz + z);
      }
    }

    const set = (lx, y, lz, id) => {
      if (y < 0 || y >= WORLD_HEIGHT) return;
      data[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = id;
    };

    let maxY = SEA_LEVEL;

    for (let z = 0; z < CHUNK_SIZE; z++) {
      for (let x = 0; x < CHUNK_SIZE; x++) {
        const h = heights[(z + 3) * span + (x + 3)];
        const sandy = h <= SEA_LEVEL + 2;
        const snowy = h >= 58;
        for (let y = 0; y <= h; y++) {
          let id;
          if (y === 0) id = BLOCK.BEDROCK;
          else if (y === h) id = snowy ? BLOCK.SNOW : sandy ? BLOCK.SAND : BLOCK.GRASS;
          else if (y > h - 4) id = sandy ? BLOCK.SAND : BLOCK.DIRT;
          else id = BLOCK.STONE;
          set(x, y, z, id);
        }
        for (let y = h + 1; y <= SEA_LEVEL; y++) set(x, y, z, BLOCK.WATER);
        if (h > maxY) maxY = h;
      }
    }

    for (let z = -3; z < CHUNK_SIZE + 3; z++) {
      for (let x = -3; x < CHUNK_SIZE + 3; x++) {
        const wx = ox + x;
        const wz = oz + z;
        const h = heights[(z + 3) * span + (x + 3)];
        if (h <= SEA_LEVEL + 2 || h >= 56) continue;
        if (hash2i(wx, wz, seed + 77) > 0.014) continue;

        const trunk = 4 + Math.floor(hash2i(wx, wz, seed + 177) * 3);
        const top = h + trunk;

        for (let ly = top - 2; ly <= top + 1; ly++) {
          const radius = ly >= top ? 1 : 2;
          for (let dz = -radius; dz <= radius; dz++) {
            for (let dx = -radius; dx <= radius; dx++) {
              if (dx === 0 && dz === 0 && ly <= top - 1) continue;
              if (Math.abs(dx) === radius && Math.abs(dz) === radius && ly >= top) continue;
              const lx = x + dx;
              const lz = z + dz;
              if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) continue;
              if (ly < 0 || ly >= WORLD_HEIGHT) continue;
              if (data[(ly * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] !== BLOCK.AIR) continue;
              set(lx, ly, lz, BLOCK.LEAVES);
            }
          }
        }

        if (x < 0 || x >= CHUNK_SIZE || z < 0 || z >= CHUNK_SIZE) continue;
        for (let ly = h + 1; ly <= top - 1; ly++) set(x, ly, z, BLOCK.LOG);
        if (top + 1 > maxY) maxY = top + 1;
      }
    }

    return { data, maxY };
  }

  getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= WORLD_HEIGHT) return BLOCK.AIR;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(KEY(cx, cz));
    if (!chunk) return BLOCK.AIR;
    const lx = wx - cx * CHUNK_SIZE;
    const lz = wz - cz * CHUNK_SIZE;
    return chunk.data[(wy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
  }

  setBlock(wx, wy, wz, id) {
    if (wy < 0 || wy >= WORLD_HEIGHT) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(KEY(cx, cz));
    if (!chunk) return false;
    const lx = wx - cx * CHUNK_SIZE;
    const lz = wz - cz * CHUNK_SIZE;
    const index = (wy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
    if (chunk.data[index] === id) return false;
    chunk.data[index] = id;
    chunk.dirty = true;
    if (wy > chunk.maxY) chunk.maxY = wy;
    return true;
  }
}
