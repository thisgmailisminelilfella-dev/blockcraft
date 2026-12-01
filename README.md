# Blockcraft

A voxel sandbox that runs in the browser. The world is generated procedurally and streamed in
chunks around the player, so it loads fast and stays responsive while you explore.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Controls

| Action | Input |
| --- | --- |
| Move | `W` `A` `S` `D` |
| Jump | `Space` |
| Sprint | `Shift` |
| Mine block | Left click |
| Place block | Right click |
| Choose block | `1` to `9` or scroll |
| Toggle flight | `F` |
| Release the cursor | `Esc` |

## How it works

- `src/world.js` builds each 16x16 chunk from layered value noise, fills oceans to sea level and
  plants trees deterministically, including trees that cross chunk borders.
- `src/mesher.js` emits only the faces that touch air or water, bakes face shading and per-vertex
  ambient occlusion into vertex colors, and writes one vertex buffer per chunk.
- `src/main.js` generates and meshes a few chunks per frame under a time budget, unloads chunks
  behind the player, and raycasts against the voxel grid for mining and placing.
- `src/player.js` handles gravity, swimming, flight and AABB collision against the block grid.
- `src/textures.js` paints the block atlas on a canvas at startup, with padded tile edges so
  mipmaps do not bleed between blocks.
