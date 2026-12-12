// Switch the quality setting both ways within the same training session.
// Sample the presented pixels too, so a cleared or lost context cannot pass.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const page = await browser.newPage({ viewport: { width: 760, height: 456 } })
const errors = []
page.on('console', m => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', e => errors.push(String(e)))
page.setDefaultTimeout(45000)
const click = id =>
  page
    .locator(':is(#lobby:not([inert]),#layer) button[data-action="' + id + '"]:visible')
    .first()
    .click()
await page.addInitScript(() =>
  localStorage.setItem('skybreak-v1', JSON.stringify({ quality: 0, muted: true, map: 2 }))
)
try {
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:3000/', { waitUntil: 'networkidle' })
  await click('train')
  await page.waitForSelector('#train-kills')
  await page.mouse.click(380, 228)
  await page.waitForFunction(() => document.querySelector('.energy strong')?.textContent === '31')
  await page.evaluate(() => (window.originalCanvas = document.getElementById('viewport')))
  for (const level of [2, 1, 0, 2, 0]) {
    await page.keyboard.press('Escape')
    await click('settings')
    await click('quality:' + level)
    await click('close')
    await click('resume')
    await page.waitForSelector('.pause-actions', { state: 'hidden' })
    const frame = await page.evaluate(async () => {
      const canvas = document.getElementById('viewport')
      const context = canvas.getContext('webgl2')
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const pixels = new Uint8Array(8 * 8 * 4)
      context.readPixels(35, 38, 8, 8, context.RGBA, context.UNSIGNED_BYTE, pixels)
      return {
        width: canvas.width,
        height: canvas.height,
        sameCanvas: canvas === window.originalCanvas,
        lost: context.isContextLost(),
        error: context.getError(),
        total: pixels.reduce((s, v, i) => s + (i % 4 === 3 ? 0 : v), 0)
      }
    })
    console.log('Quality', level, frame)
    assert.equal(frame.sameCanvas, true)
    assert.equal(frame.lost, false)
    assert.equal(frame.error, 0)
    assert.ok(frame.total > 0)
    assert.equal(await page.locator('.energy strong').textContent(), '31')
  }
  await page.keyboard.press('Escape')
  await click('home')
  assert.equal(await page.locator('#viewport').count(), 0)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (errors.length) console.error(errors)
}
