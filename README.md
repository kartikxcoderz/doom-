# DOOM 3D — Retro Sci-Fi Maze Explorer

A browser-based first-person sci-fi exploration prototype built with Three.js and Vite. The environment is generated locally with procedural geometry and canvas textures; it does not require remote model or texture downloads.

## Requirements
- Node.js 20 or newer
- npm
- A browser with WebGL 2 support

## Run locally
```bash
npm install
npm run dev
```

## Production build
```bash
npm run build
npm run preview
```

The Vite production output is written to `dist/`. Vercel is configured to run `npm run build` and publish `dist/`.

## Controls
- WASD: move
- Mouse: look around (click the game canvas to capture the pointer)
- Shift: sprint
- Space: jump
- C: crouch
- E: interact with nearby objects and doors
- G: activate the generator when near it
- Escape: pause / release pointer

## Loading and asset behaviour
The current prototype uses procedural, locally generated textures and geometry. No remote asset URLs are required for the initial level. A failed WebGL initialization or level setup displays an error instead of leaving the loading overlay indefinitely.

## Deployment
Import this repository into Vercel. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
