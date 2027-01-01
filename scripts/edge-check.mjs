import { chromium } from '@playwright/test'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1250, height: 670 } })
try {
  await page.goto('http://127.0.0.1:4188/?qa')
  await page.locator('[data-act="mode-0"]').click()
  await page.locator('[data-act="start"]').click()
  await page.keyboard.down('Shift')
  await page.keyboard.down('ArrowDown')
  await page.evaluate(() => window.advanceTime(4480))
  await page.screenshot({ path: 'artifacts/edge.png' })
  await page.keyboard.up('ArrowDown')
  await page.keyboard.press('c')
  await page.screenshot({ path: 'artifacts/edge-wide.png' })
  await page.evaluate(() => window.advanceTime(19500))
  await page.keyboard.press('c')
  await page.screenshot({ path: 'artifacts/edge-close.png' })
} finally {
  await browser.close()
}
