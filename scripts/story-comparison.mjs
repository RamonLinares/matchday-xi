// Edit the two surviving pairs of original recordings. No re-simulation.
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, accessSync } from 'node:fs'

const output = 'artifacts/story'
const file = output + '/players-before-after.mp4'
const clips = ['goal-celebration', 'trophy-lift'].flatMap((name) => [
  'artifacts/previous/' + name + '.mp4',
  'artifacts/' + name + '.mp4',
])
clips.forEach((clip) => accessSync(clip))
mkdirSync(output, { recursive: true })
const font = readFileSync('node_modules/@fontsource/barlow/files/barlow-latin-900-italic.woff2', 'base64')
const brand = readFileSync('src/art.ts', 'utf8').match(
  /export const brand = .(<div class="brand">.*<\/div>)/,
)[1]
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1920, height: 1080 } })
  await page.setContent(`<!doctype html>
 <style>
 @font-face{font-family:Barlow;src:url('data:font/woff2;base64,${font}')}
 body{margin:0;--lagoon:#006b79;background:repeating-conic-gradient(at 95% 100%, #ffffff06 0 6deg, transparent 6deg 12deg),linear-gradient(115deg,#003946,var(--lagoon));color:#fff8df;font:900 italic 46px Barlow}
 header{display:flex;align-items:center;justify-content:space-between;margin:81px 48px 0}
 .brand{display:flex;align-items:center;letter-spacing:-.04em}
 .brand svg{width:82px;margin-right:12px}
 span,svg{color:#ffda46}
 h1{font-size:92px;text-shadow:0 6px #00394c;margin:0;text-transform:uppercase;letter-spacing:-.04em}
 section{position:absolute;top:252px;width:908px;height:516px;background:#fff8df;box-shadow:0 10px 0 #00394c;border-radius:4px}
 section div{position:absolute;top:580px;font-size:72px;letter-spacing:-.02em;text-transform:uppercase}
 section span{display:inline-block;margin-right:22px;border-radius:8px;transform:skewX(-6deg);background:#ffda46;color:#00394c;font-size:51px;vertical-align:6px;padding:6px 21px 10px;box-shadow:0 6px 0 #ff7045}
 footer{position:fixed;inset:auto 0 0;height:32px;background:linear-gradient(110deg,#ffda46 51%,#ff7045 51% 76%,#fff8df 76%)}
 </style>
 <header><h1>Which player would <span>you</span> keep?</h1>${brand}</header>
 <section style="left:42px"><div><span>01</span>Detailed</div></section>
 <section style="right:42px"><div><span>02</span>Rounded</div></section>
 <footer></footer>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: output + '/comparison-board.png' })
} finally {
  await browser.close()
}

// The player camera starts 54 frames into the goal. Both teams reset at frame 169.
// Keep only one crowd track so the two copies don't double in volume.
const filter =
  [0, 1]
    .map(
      (i) => `
 [${i}:v]trim=start_frame=54:end_frame=169,setpts=PTS-STARTPTS[goal${i}];
 [${i + 2}:v]setpts=PTS-STARTPTS[cup${i}];
 [goal${i}][cup${i}]concat=n=2:v=1:a=0,scale=896:504,setsar=1[view${i}];`,
    )
    .join('') +
  `
 [4:v][view0]overlay=48:258:shortest=1[before];
 [before][view1]overlay=976:258:shortest=1[video];
 [0:a]atrim=start=2.25:end=7.0416667,asetpts=PTS-STARTPTS,afade=in:d=0.1,afade=out:st=4.63:d=0.16[a];
 [2:a]atrim=end=5.333333,asetpts=PTS-STARTPTS,afade=in:d=0.12[b];
 [a][b]concat=n=2:v=0:a=1[audio]`
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    ...clips.flatMap((path) => ['-i', path]),
    '-loop',
    '1',
    '-framerate',
    '24',
    '-i',
    output + '/comparison-board.png',
    '-filter_complex',
    filter,
    '-map',
    '[video]',
    '-map',
    '[audio]',
    '-t',
    '10.125',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '17',
    '-movflags',
    '+faststart',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-metadata',
    'comment=' + readFileSync('docs/previous-player-credits.txt', 'utf8'),
    file,
  ],
  { stdio: 'inherit' },
)
execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'null', '-'], { stdio: 'inherit' })
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-ss',
  '2.3',
  '-i',
  file,
  '-frames:v',
  '1',
  output + '/comparison.png',
])
console.log(file)
