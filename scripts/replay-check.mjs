import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const film = process.argv.includes('--frames')
const bicycle = process.argv.includes('--bicycle')
const prefix = bicycle ? 'bicycle' : 'replay'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1152, height: 648 } })
const errors = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
const press = (k) => page.keyboard.press(k)
const step = (ms) => page.evaluate((n) => window.advanceTime(n), ms)
const snap = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
const shot = (name) => page.screenshot({ path: 'artifacts/' + prefix + '-' + name + '.png' })
const stills = new Map([
  [106, 'pass'],
  [169, 'skill'],
  [237, 'chase'],
  [312, 'line'],
])
const dir = '.assets/' + prefix
mkdirSync(dir, { recursive: true })
try {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa')
  await page.locator('[data-act="mode-0"]').click()
  await page.locator('[data-act="start"]').click()
  await step(1400)
  await page.evaluate(() => {
    const m = window.qaMatch
    m.kickoff(0)
    m.phase = 'playing'
    m.elapsed = 41
    m.all.forEach((v, i) => {
      if (v.i) Object.assign(v, { x: -25 + i * 1.6, z: 24 })
    })
    const p = m.all[7],
      q = m.all[8]
    Object.assign(p, { x: 39, z: 18 })
    Object.assign(q, { x: 22, z: 0 })
    Object.assign(m.all[9], { x: 16, z: -16 })
    Object.assign(m.all[12], { x: 32, z: -14 })
    Object.assign(m.all[13], { x: 39, z: -8 })
    Object.assign(m.all[14], { x: 19, z: 4 })
    Object.assign(m.all[15], { x: 26, z: 19 })
    m.give(p)
    Math.random = () => 0.36
  })
  await step(10)
  await step(240)
  await shot('wing')
  let last = '',
    completed = false
  const views = new Set()
  for (let i = 0; i < 370; i++) {
    if (i === 14) await press('v')
    if (i === 24) {
      await page.keyboard.down('ArrowUp')
      if (bicycle) await page.keyboard.down('ArrowLeft')
      await press('v')
    }
    if (i === 25) {
      await page.keyboard.up('ArrowUp')
      if (bicycle) await page.keyboard.up('ArrowLeft')
    }
    if (i === 89) await press('r')
    await step(1000 / 24)
    const { phase, score, replay, finish, receiver, fantasy, fantasyQueued, selected } = await snap()
    const desc = [phase, score, replay?.angle, finish, receiver, fantasy, fantasyQueued, selected.name].join(
      ' ',
    )
    if (desc !== last) {
      console.log(i, desc)
      last = desc
    }
    if (replay) views.add(replay.angle)
    if (stills.has(i)) await shot(stills.get(i))
    if (film) await page.screenshot({ path: dir + '/' + String(i).padStart(3, '0') + '.jpg', quality: 94 })
    if (i === 90) assert.equal(replay?.move, bicycle ? 'Bicycle kick' : 'Scorpion')
    if (i > 90 && !replay) {
      assert.deepEqual(score, [1, 0])
      assert.equal(phase, 'ready')
      completed = true
      break
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual([...views], ['Build-up', 'Skill cam', 'Chase cam', 'Goal line'])
  assert.ok(completed)
} finally {
  await browser.close()
}
