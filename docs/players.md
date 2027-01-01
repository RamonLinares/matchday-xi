# Matchday XI players

[Player Studio](../artifacts/Player-Studio.html) runs offline. Choose a club and player to see their five skill ratings. Pick a motion to preview a header, flying header, volley, scorpion kick, bicycle kick or rabona in slow motion. Drag to turn the view and scroll or pinch to zoom. **Reset view** resets the camera. The studio shows the away kits, including the alternate shorts and goalkeeper colours.

[Player skills](../src/skills.ts) combine a position profile, a club style and a fixed variation per player. Ratings stay the same on either side of the pitch. The [pass calculation](../src/passing.ts) iterates the receiver's predicted position and flight time, then uses the game's drag and bounce calculations to set the launch speed. The receiver tracks the planned point, while passing accuracy affects the actual flight. An interception cancels a queued shot.

The [figure](../src/figure.ts) uses rounded geometry, four hairstyles and five illustrated expressions. The body and head move independently. Each two-part arm bends towards the hand target for the wave, cheer and cup catch. The [kit](../src/kit.ts) assigns the same appearance to each squad member throughout the match. The [live renderer](../src/view.ts) groups repeated parts across 22 players. The [celebration camera](../src/celebration.ts) uses the same design with more detailed curves and a moving focus plane.

## Rebuild and review

Run `npm ci` once from the project root. Then run `npm run build` for the game and `node scripts/model-viewer.mjs` for the viewer. Both work without external model files. With Chrome installed, run `node scripts/inspect-player.mjs` for the studio and `node scripts/celebration-check.mjs` for in-game camera checks.

To generate the goal and trophy videos locally, run `node scripts/celebration-check.mjs --frames` and `node scripts/celebration-check.mjs --cup-video` separately. Then use `sh scripts/goal-film.sh` to synchronize the game effects with the time-stepped frames using FFmpeg.

## Previous model archive

The repository includes the [credits](previous-player-credits.txt) and conversion scripts for the retired realistic player. The original source assets, model binaries and older viewer are excluded. The following instructions apply only to regenerating the older GLB and Blender project.

## Regenerate the player

The scripts were run with Blender 5.1.2, Python 3.11, NumPy 2.4.6, SciPy 1.17.1 and FFmpeg. Use the existing local `.assets` folder or prepare these inputs in a fresh checkout.

1. Extract the [PropShop download](https://www.fab.com/listings/49664d36-acb5-4187-b14c-19db96ec4859) under `.assets/prop/` with `source/Cri.fbx` and the PNG in `textures/`. The garment selection and texture coordinates depend on this specific mesh.
2. Extract [MPFB 2.0.18](https://github.com/makehumancommunity/mpfb2/releases/tag/v2.0.18) from its source archive to `.assets/mpfb2-2.0.18/`. The script reads `src/mpfb/data/`. Extract the [MakeHuman CC0 system assets](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) into `.assets/system/` so that `eyes/`, `skins/`, `hair/`, `eyebrows/`, `teeth/` and `clothes/` are its direct children.
3. Use the following files from the [CMU MotionBuilder BVH archive](https://github.com/una-dinosauria/cmu-mocap/tree/master/data).

| Archive path | Local file | Action |
| --- | --- | --- |
| 009/09_01.bvh | .assets/run.bvh | Run |
| 079/79_69.bvh | .assets/happy.bvh | Celebrate |
| 142/142_09.bvh | .assets/joy.bvh | Joy |
| 080/80_43.bvh | .assets/cheer.bvh | Applause |

With the dependencies on your path and the Python environment active, run these commands from the project root. They replace the generated files.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/import-kit.py
python3 scripts/athlete.py
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/pack-player.py
```
