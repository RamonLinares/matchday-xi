import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
mkdirSync('.assets', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 500, height: 640 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message.slice(0, 160)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160))
    if (m.type() === 'warning') console.warn(m.text().slice(0, 160))
  })
  await page.goto(pathToFileURL('artifacts/Player-Studio.html').href)
  await page.waitForFunction(() => window.pose !== undefined, null, { timeout: 5000 })
  await page.screenshot({ path: 'artifacts/studio.png' })
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByLabel('Club').selectOption('0')
  await page.getByLabel('Player').selectOption('10')
  assert.equal(await page.locator('#name').textContent(), 'Costa')
  await page.getByLabel('Motion').selectOption('Run')
  await page.getByRole('button', { name: 'Play' }).click()
  await page.getByRole('button', { name: 'Reset view' }).click()
  await page.addStyleTag({ content: 'header,footer{display:none}' })
  let i = 0
  const captures = new Set()
  for (const args of [
    ['Rest', 0, 0],
    ['Rest', 0, 1.57],
    ['Rest', 0, 3.14],
    ['Run', 0.15, 0],
    ['Run', 0.3, 1.57],
    ['Run', 0.55, 0],
    ['Celebrate', 1.25, 0],
    ['Celebrate', 2.04, 0],
    ['Wave', 1.9, 0],
    ['Wave', 1.1, 0],
    ['Header', 0.82, 1.05],
    ['Volley', 0.82, 1.05],
    ['Flying header', 0.82, 1.05],
    ['Scorpion', 0.82, 1.05],
    ['Rabona', 0.82, -0.62],
    ['Bicycle kick', 0.44, -1.24],
    ['Bicycle kick', 0.82, -1.24],
    ['Bicycle kick', 1.48, -1.24],
  ]) {
    await page.evaluate((a) => window.pose(a), args)
    const image = await page.screenshot({ path: '.assets/rig' + i++ + '.png' })
    captures.add(image.toString('base64'))
  }
  assert.equal(captures.size, i, 'Expected a distinct image for every pose')
  assert.deepEqual(errors, [])
  console.log('Player Studio passed for', i, 'poses')
} finally {
  await browser.close()
}
