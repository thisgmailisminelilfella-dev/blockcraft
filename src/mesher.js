import { CHUNK_SIZE, WORLD_HEIGHT, BLOCK, BLOCK_TILES } from './blocks.js';
import { TILE_UV } from './textures.js';

// Each face has an origin and two tangents where a x b equals the outward normal.
// a is horizontal and b is vertical on side faces, so textures stay upright.
const FACES = [
  { n: [1, 0, 0], o: [1, 0, 1], a: [0, 0, -1], b: [0, 1, 0] },
  { n: [-1, 0, 0], o: [0, 0, 0], a: [0, 0, 1], b: [0, 1, 0] },
  { n: [0, 1, 0], o: [0, 1, 0], a: [0, 0, 1], b: [1, 0, 0] },
  { n: [0, -1, 0], o: [0, 0, 0], a: [1, 0, 0], b: [0, 0, 1] },
  { n: [0, 0, 1], o: [0, 0, 1], a: [1, 0, 0], b: [0, 1, 0] },
  { n: [0, 0, -1], o: [1, 0, 0], a: [-1, 0, 0], b: [0, 1, 0] },
];

const FACE_SHADE = [0.86, 0.86, 1, 0.52, 0.92, 0.92];
const AO_CURVE = [0.42, 0.62, 0.82, 1];

const pack = (target) =>
  target.indices.length
    ? {
        positions: new Float32Array(target.positions),
        uvs: new Float32Array(target.uvs),
        colors: new Float32Array(target.colors),
        indices: target.indices,
      }
    : null;

export function buildChunkGeometry(chunk, world) {
  const { cx, cz, data } = chunk;
  const neighbors = new Array(9).fill(null);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const neighbor = world.getChunk(cx + dx, cz + dz);
      if (neighbor) neighbors[(dz + 1) * 3 + (dx + 1)] = neighbor.data;
    }
  }

  const get = (x, y, z) => {
    if (y < 0 || y >= WORLD_HEIGHT) return 0;
    let dx = 0;
    let dz = 0;
    let lx = x;
    let lz = z;
    if (x < 0) {
      dx = -1;
      lx = x + CHUNK_SIZE;
    } else if (x >= CHUNK_SIZE) {
      dx = 1;
      lx = x - CHUNK_SIZE;
    }
    if (z < 0) {
      dz = -1;
      lz = z + CHUNK_SIZE;
    } else if (z >= CHUNK_SIZE) {
      dz = 1;
      lz = z - CHUNK_SIZE;
    }
    const d = neighbors[(dz + 1) * 3 + (dx + 1)];
    if (!d) return 0;
    return d[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
  };

  const opaque = { positions: [], uvs: [], colors: [], indices: [] };
  const water = { positions: [], uvs: [], colors: [], indices: [] };
  const ox = cx * CHUNK_SIZE;
  const oz = cz * CHUNK_SIZE;
  const yMax = Math.min(chunk.maxY + 1, WORLD_HEIGHT - 1);

  for (let y = 0; y <= yMax; y++) {
    for (let z = 0; z < CHUNK_SIZE; z++) {
      for (let x = 0; x < CHUNK_SIZE; x++) {
        const id = data[(y * CHUNK_SIZE + z) * CHUNK_SIZE + x];
        if (id === 0) continue;
        const isWater = id === BLOCK.WATER;
        const target = isWater ? water : opaque;
        const tiles = BLOCK_TILES[id];

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.n[0];
          const ny = y + face.n[1];
          const nz = z + face.n[2];
          const neighbor = get(nx, ny, nz);
          if (isWater) {
            if (neighbor !== 0) continue;
          } else if (neighbor !== 0 && neighbor !== BLOCK.WATER) {
            continue;
          }

          const uv = TILE_UV[tiles[f]];

          for (let c = 0; c < 4; c++) {
            const ci = c === 1 || c === 2 ? 1 : 0;
            const cj = c >= 2 ? 1 : 0;

            target.positions.push(
              ox + x + face.o[0] + face.a[0] * ci + face.b[0] * cj,
              y + face.o[1] + face.a[1] * ci + face.b[1] * cj,
              oz + z + face.o[2] + face.a[2] * ci + face.b[2] * cj
            );
            target.uvs.push(uv[0] + ci * (uv[2] - uv[0]), uv[1] + cj * (uv[3] - uv[1]));

            let shade = FACE_SHADE[f];
            if (!isWater) {
              const sa = ci ? 1 : -1;
              const sb = cj ? 1 : -1;
              const ax = nx + face.a[0] * sa;
              const ay = ny + face.a[1] * sa;
              const az = nz + face.a[2] * sa;
              const bx = nx + face.b[0] * sb;
              const by = ny + face.b[1] * sb;
              const bz = nz + face.b[2] * sb;
              const o1 = isOccluder(get(ax, ay, az));
              const o2 = isOccluder(get(bx, by, bz));
              const o3 = isOccluder(get(ax + face.b[0] * sb, ay + face.b[1] * sb, az + face.b[2] * sb));
              const ao = o1 && o2 ? 0 : 3 - o1 - o2 - o3;
              shade *= AO_CURVE[ao];
            }

            const linear = Math.pow(shade, 2.2);
            target.colors.push(linear, linear, linear);
          }

          const base = target.positions.length / 3 - 4;
          target.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  return { opaque: pack(opaque), water: pack(water) };
}

const isOccluder = (id) => (id !== 0 && id !== BLOCK.WATER ? 1 : 0);
