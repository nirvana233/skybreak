import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const html = await readFile('release/Skybreak.html', 'utf8')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const errors = []
page.on('console', m => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', e => errors.push(String(e)))
const origin = 'http://127.0.0.1:34567/'
await page.route('**/*', route => {
  const url = route.request().url()
  if (url === origin) return route.fulfill({ body: html, contentType: 'text/html;charset=utf-8' })
  if (!/^(data:|blob:)/.test(url)) errors.push('External request ' + url.slice(0, 120))
  return route.abort()
})
try {
  await page.goto(origin, { waitUntil: 'load' })
  await page.context().setOffline(true)
  await page.waitForSelector('.launch', { timeout: 8000 })
  const click = action =>
    page
      .locator(':is(#lobby:not([inert]),#layer) button[data-action="' + action + '"]:visible')
      .first()
      .click()
  const shot = async name => {
    await page.waitForTimeout(440)
    await page.screenshot({ path: '/tmp/' + name + '.jpg', quality: 93 })
  }
  await shot('newLobby')
  assert.equal(
    await page.evaluate(async () => {
      const art = Object.values(window.skyArt)
      await Promise.all(
        art.map(src => {
          const im = new Image()
          im.src = src
          return im.decode()
        })
      )
      return art.length
    }),
    9
  )
  await click('settings')
  await click('quality:0')
  await click('close')
  await click('play')
  await shot('newPlay')
  assert.equal(await page.locator('[data-action="room"]').count(), 0)
  await click('close')
  await click('train')
  await page.waitForSelector('#train-kills', { timeout: 25000 })
  await shot('offgame')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.pause-actions')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.pause-actions', { state: 'hidden' })
  await page.waitForTimeout(400)
  assert.equal(await page.isVisible('.pause-actions'), false)
  await page.keyboard.press('Escape')
  await click('home')
  for (const [i, title] of ['浮空港', '极光站', '赤砂城'].entries()) {
    await click('play')
    await click('map:' + i)
    await click('hero:' + (i + 3))
    await click('mode:' + (i % 2))
    await click('solo')
    await page.waitForSelector('#timer', { timeout: 45000 })
    await page.waitForFunction(() => document.querySelector('#timer').textContent !== '03:00')
    assert.equal(await page.locator('#health small').innerText(), ['弦月', '凛冬', '鸣律'][i])
    await page.keyboard.press('Escape')
    await click('home')
    assert.equal(await page.locator('.map-label strong').innerText(), title)
    console.log('Offline match verified', title)
  }
  assert.deepEqual(errors, [])
  console.log('Offline lobby, match setup, training, Escape and three matches passed')
} finally {
  await browser.close()
  console.log(errors)
}
