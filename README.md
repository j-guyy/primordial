# Primordial

A realistic, scientifically grounded game about life on Earth, from the Cambrian to the present day. It runs in a web browser.

The first level is the Burgess Shale sea floor, about 505 million years ago. So far there is one playable animal, the trilobite *Olenoides*, which walks, digs and swims on a small patch of sea floor.

- `game/`: the game (Three.js with WebGPU, TypeScript, Vite)
- `reference/prototype/`: the original browser prototype, kept for reference only

## Run it

Needs Node 22.18 or later.

```sh
cd game
npm install
npm run dev      # play while editing
npm run build    # type-check and build into game/dist
npm test         # leg geometry tests
```

Where WebGPU is missing, the game falls back to WebGL 2. Add `?webgl` to the address to force that, or `?quality=low` or `?quality=high` to pick the graphics level.

`game/tools/shot.cjs` saves pictures of fixed moments, and `game/tools/play.cjs` plays the built game through its controls. Both need Playwright and a build.

## Science

One unit in the game is one centimetre. The facts behind *Olenoides*, with sources and how sure we are of each, are in `game/src/data/olenoides.ts`.

Still to be checked against the original papers: the number of leg pairs under the head and tail, and the sizes and shapes of the sponges and the filament tufts (*Vauxia*, *Choia* and *Marpolia*). Colours, sounds, speeds and the walking rhythm are guesses.
