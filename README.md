# 3D-Craft

**Browser-first voxel modelling for 3D printing — with game-like controls.**

3D-Craft is a modelling tool disguised as a game. You build inside a block volume dressed in mechanics anyone who has played a sandbox game already knows: look where you want, left-click to mine, right-click to place, hold the button to keep going. Everything else — moving around the model, panning, zooming — is the familiar first-person feel, not a wall of menus.

That ease of use is the point: the whole goal of the app is to **create files for 3D printing**. When the model is done, hit **Export STL** and you get a watertight mesh, at a scale you choose in millimetres per block — ready to drop into PrusaSlicer, Cura, or whatever you print with.

## Features

- **Runs in the browser** — nothing to install, no plugins, any desktop OS
- **Game-like controls** — WASD + mouse look, click to break/place, hold to repeat
- **Live block picking** — the block under the crosshair is outlined, so you always see what you are about to cut
- **STL export** — surface faces only (no internal walls), binary STL, millimetres per block
- **Local-first** — models stay on your machine; free, no accounts
- **Open source** — GPL-3.0-or-later (server side AGPL-3.0-or-later)

## Controls

| Input | Action |
|---|---|
| Click the canvas | Capture the mouse (mouse look) |
| `Esc` | Release the mouse |
| `W` `A` `S` `D` | Move |
| Mouse | Look around |
| `Space` / `Shift` | Rise / descend (the camera flies; no gravity) |
| Left click | Break the block under the crosshair (hold to repeat) |
| Right click | Place a block on the face you are looking at (hold to repeat) |
| **Export STL** (top right) | Download the current model as `3d-craft.stl` |

"mm / block" in the export panel sets the print scale of one block (default 2 mm).

## Getting started

Requires Node 20+.

```bash
npm install
npm run dev      # development server with hot reload
npm run build    # production build into dist/
```

Deploying: upload the contents of `dist/` (an `index.html` and an `assets/` folder) to the web root of any static host. The build uses absolute `/assets/...` paths, so it must sit at the **root of a domain or subdomain**, not a subfolder (or add `vite.config.ts` with `export default { base: './' }` and rebuild). Serve over `http(s)://`, never `file://`.

## Project structure

```
src/
  main.ts              app wiring: scene, loop, click actions, export
  camera/firstPerson.ts  first-person camera with collision
  world/chunk.ts       the block volume (placeholder flat store for now)
  world/collision.ts   axis-separated AABB-vs-voxel movement
  world/raycast.ts     DDA voxel raycast for crosshair picking
  export/stl.ts        binary STL writer (surface faces only)
index.html             canvas, HUD, crosshair, export panel
```

## Roadmap

- **M0 — done**: navigation, collision, crosshair picking, block highlight, break/place, hold-to-repeat, STL export
- **M1 — next**: chunked 64³ volume (sparse chunks, region-based remeshing, integer block store)
- Later: block types and a picker, 8×8×8 sub-voxel refinement ("zoom"), OBJ / GLB / 3MF / .vox export, save and share
- Paid tier, when it comes, covers **cloud services only** (save, sync, share links, collaboration) — never export, never a client paywall

## Licence

GPL-3.0-or-later. Every piece of work on the project must be open source; anything server side is AGPL-3.0-or-later.
