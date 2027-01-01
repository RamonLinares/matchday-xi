// Take matching offline title, match, celebration and trophy shots of exported versions.
// With --film, also record the same staged celebration in each requested build.
import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const root = 'artifacts/story'
const selection = process.argv.slice(2).filter((s) => !s.startsWith('--'))
const film = process.argv.includes('--film')
const files = readdirSync(root)
  .filter((s) => /^\d\d-.*\.html$/.test(s))
  .sort()
const targets = selection.length
  ? selection.map((id) => {
      const file = files.find((f) => f.startsWith(id + '-'))
      if (!file) throw Error('Missing version ' + id + '. Export the build first.')
      return file
    })
  : files
assert(targets.length, 'Run node scripts/story-versions.mjs first.')
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const file of targets) {
    const id = file.slice(0, 2)
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, offline: true })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => raf(() => cb(0))
    })
    await page.goto(pathToFileURL(root + '/' + file).href + '?qa')
    await page.waitForSelector('[data-act="mode-0"]', { timeout: 9000 })
    await page.evaluate(() => document.fonts.ready)
    const step = (ms) => page.evaluate((n) => window.advanceTime(n), ms)
    const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
    const frame = (label) => page.screenshot({ path: root + '/' + id + '-' + label + '.png' })
    await frame('title')
    await page.locator('[data-act="mode-0"]').click()
    await frame('setup')
    await page.locator('[data-act="start"]').click()
    await step(1900)
    await frame('match')
    // Call the normal goal event with the same scorer. This is a staged
    // camera comparison, independent of how each edition's AI plays.
    await page.evaluate(() => {
      const m = window.qaMatch
      m.last = m.sides[1][6]
      m.owner = undefined
      m.goal(1)
    })
    await step(490)
    const goal = await state()
    assert.equal(goal.celebration.hero, 'Parks')
    assert.equal(goal.camera, 'Cinematic')
    if (film) {
      const dir = '.assets/story-shots/' + id
      mkdirSync(dir, { recursive: true })
      for (let i = 0; i < 114; i++) {
        if (i) await step(1000 / 24)
        await page.screenshot({ path: dir + '/' + String(i).padStart(3, '0') + '.jpg', quality: 94 })
        if (i === 56) await frame('goal')
      }
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-framerate',
        '24',
        '-i',
        dir + '/%03d.jpg',
        '-frames:v',
        '114',
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '17',
        '-movflags',
        '+faststart',
        root + '/' + id + '-staged.mp4',
      ])
    } else {
      await step((1000 * 56) / 24)
      await frame('goal')
    }
    await page.keyboard.press('Space')
    await step(100)
    assert.equal((await state()).score[1], 1)
    await page.evaluate(() => window.qaMatch.victory(1, 'Cup'))
    await step(2450)
    assert.equal((await state()).celebration.kind, 'trophy')
    await frame('cup')
    assert.deepEqual(errors, [])
    console.log(file, 'offline •', goal.celebration.hero, '•', goal.camera, '• trophy')
    await page.close()
  }
} finally {
  await browser.close()
}
