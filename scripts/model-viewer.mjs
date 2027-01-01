import { build } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
mkdirSync('artifacts', { recursive: true })
const bundle = await build({
  configFile: false,
  build: { write: false, target: 'es2022', rollupOptions: { input: 'scripts/studio.js' } },
})
const font = readFileSync(
  'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2',
).toString('base64')
writeFileSync(
  'artifacts/Player-Studio.html',
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Matchday XI · Player Studio</title>
<style>
@font-face{font-family:Barlow;src:url(data:font/woff2;base64,${font})}
*{box-sizing:border-box}body{margin:0;overflow:hidden;font:600 14px system-ui;color:white;background:radial-gradient(ellipse at 50% 33%,#225079,#0a1a34 65%,#060f22)}
header,footer{width:100%;position:absolute;display:flex;flex-direction:column;align-items:center;gap:12px;left:0;pointer-events:none}
header{top:4%}footer{bottom:4%}strong{font:italic clamp(32px,5vh,68px)/1 Barlow;text-transform:uppercase;display:flex;gap:.22em}
#number{color:#caff38}nav{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;pointer-events:auto}
select,button{cursor:pointer;font:inherit;background:#0e1e36;color:white;border:1px solid #456183;padding:9px 13px;border-radius:9px}
select:hover,button:hover{border-color:#caff38}button:first-of-type{background:#caff38;color:#0b1730;border-color:transparent;min-width:76px}
#stats{display:flex;gap:14px;color:#c4d6e5;font:600 11px system-ui}
#stats b{font:italic 20px Barlow;margin-right:3px;color:#caff38}
@media(min-width:840px) and (min-height:576px){#stats{position:fixed;left:8%;top:33%;flex-direction:column;font-size:15px}#stats b{font-size:27px}}
@media(max-width:839px){#stats{gap:7px} #stats b{display:block;text-align:center}header,footer{gap:7px}}
@media(max-height:575px){#stats{flex-direction:column;gap:5px}#stats b{display:inline}}
@media(max-width:405px){select,button{padding:8px;font-size:13px}}
small{font-size:12px;color:#c4d6e5}
@media(max-height:575px){header,footer{width:auto;top:8%;bottom:auto}header{left:3%}footer{right:3%;left:auto}nav{flex-direction:column}small{display:none}}
</style>
<header><strong><span id=number></span><span id=name></span></strong>
<nav><select id=team aria-label="Club"></select><select id=player aria-label="Player"></select></nav><div id=stats></div></header>
<footer><nav><select id=motion aria-label="Motion"><option>Wave</option><option>Rest</option><option>Run</option><option>Celebrate</option><option>Header</option><option>Volley</option><option>Flying header</option><option>Scorpion</option><option>Rabona</option><option>Bicycle kick</option></select>
<button id=play>Pause</button><button id=reset>Reset view</button></nav>
<small>Drag to rotate · Pinch or scroll to zoom</small></footer>
<script type=module>${bundle.output[0].code.replace(/<\/script/gi, '<\\/script')}</script></html>`,
)
