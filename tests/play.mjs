// End-to-end tests use only the public game UI. Run against a development or preview server:
// BASE_URL=http://localhost:3000 node tests/play.mjs
// --menu, --keys, --mixed, --touch and --match run focused suites. --full also finishes a bot match.
// SHOTS=1 saves checkpoints in /tmp.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = process.env.BASE_URL || 'http://localhost:3000'
const shots = process.env.SHOTS === '1'
const prefix = '/tmp/skybreak-play-' + process.pid
const errors = []
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows'
  ]
})
let stage = 'boot'
let page
const checkpoint = async name => {
  stage = name
  console.log('•', name)
  if (shots) await page.screenshot({ path: prefix + '-' + name + '.jpg', quality: 92 })
}
const makePage = async touch => {
  const p = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 960, height: 600 },
    hasTouch: touch
  })
  p.on('pageerror', error => errors.push(String(error)))
  p.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  p.on('response', res => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  p.setDefaultTimeout(60000)
  await p.goto(url, { waitUntil: 'networkidle' })
  return p
}
const text = sel => page.locator(sel).first().innerText()
const visible = sel => page.locator(sel).first().waitFor({ state: 'visible' })
const hidden = sel => page.locator(sel).first().waitFor({ state: 'hidden' })
const button = (name, area = '#layer') => page.locator(area + ' [data-action="' + name + '"]:visible').first()
const click = name => button(name).click()
const home = name => button(name, '#home').click()
const press = key => page.keyboard.press(key)
const match = (selector, expected) =>
  page.waitForFunction(
    ([sel, value]) => {
      const node = document.querySelector(sel)
      return node && node.textContent.trim() === value
    },
    [selector, expected]
  )
const active = async () => {
  await visible('#viewport')
  await hidden('#layer')
  assert.equal(await page.locator('canvas#viewport').count(), 1)
}
const lobby = async () => {
  await hidden('#layer')
  await visible('#home')
  assert.equal(await page.locator('#viewport').count(), 0)
}
const pause = async () => {
  await press('Escape')
  await visible('.pause-actions')
}
const leave = async () => {
  await pause()
  await click('home')
  await lobby()
}
const names = ['飞翎', '磐岳', '青禾', '弦月', '凛冬', '鸣律']
const arenas = [
  { name: '浮空港', code: 'AEROPORT', mode: 0 },
  { name: '极光站', code: 'AURORA', mode: 1 },
  { name: '赤砂城', code: 'SOLARIS', mode: 0 }
]

async function menus() {
  await lobby()
  await checkpoint('lobby')
  await home('settings')
  await page.locator('#name').fill('巡航09')
  await press('Enter')
  await page.locator('[data-setting="sens"]').press('ArrowRight')
  const sens = await page.locator('[data-setting="sens"]').inputValue()
  await click('quality:0')
  await click('shake:0')
  await click('help')
  await visible('.controls')
  await press('Escape')
  await visible('#name')
  await click('close')
  await page.reload({ waitUntil: 'networkidle' })
  await match('.card-name b', '巡航09')
  await home('settings')
  assert.equal(await page.locator('[data-setting="sens"]').inputValue(), sens)
  await visible('[data-action="quality:0"].selected')
  await visible('[data-action="shake:0"].selected')
  await press('Escape')
  await lobby()
  await home('archive')
  for (const [id, name] of names.entries()) {
    await click('hero:' + id)
    await match('.hero-art strong', name)
    assert.equal(await page.locator('.skills .skill').count(), 4)
  }
  await checkpoint('archive')
  await click('close')
  await press('ArrowRight')
  await match('.hero-name strong', names[0])
  await home('maps')
  await click('map:1')
  await match('.map-label strong', '极光站')
  await home('cycle:-1')
  await match('.map-label strong', '浮空港')
  await home('cycle:-1')
  await match('.map-label strong', arenas.at(-1).name)
  await home('cycle:1')
  await match('.map-label strong', arenas[0].name)
  await home('play')
  for (const [map, arena] of arenas.entries()) {
    await click('map:' + map)
    await visible('[data-action="map:' + map + '"].selected')
    assert.match(await button('map:' + map).innerText(), new RegExp(arena.name))
  }
  await click('map:0')
  await click('mode:1')
  assert.match(await text('.rules'), /核心/)
  await click('difficulty:0')
  await click('mode:0')
  assert.match(await text('.rules'), /占领/)
  await checkpoint('match-setup')
  await click('close')
  await lobby()
  assert.deepEqual(errors, [])
}

async function training() {
  await home('train')
  await active()
  await visible('#train-kills')
  await match('#health small', names[0])
  await checkpoint('training')
  const ammunition = Number(await text('.energy strong'))
  assert.ok(ammunition > 0)
  await page.mouse.down()
  try {
    await page.waitForFunction(() => Number(document.querySelector('#train-kills')?.textContent) > 0)
  } finally {
    await page.mouse.up()
  }
  assert.ok(parseInt(await text('#accuracy')) > 0)
  assert.ok(Number(await text('.energy strong')) < ammunition)
  await press('r')
  await match('.energy strong', String(ammunition))
  await checkpoint('target-hit-reloaded')

  // The middle training target stays still. After it respawns its marker
  // must shift left as we strafe right, then return when we strafe left.
  const target = '#markers .tag.red'
  await visible(target)
  const before = await page
    .locator(target)
    .first()
    .evaluate(el => parseFloat(el.style.left))
  await page.keyboard.down('d')
  await page.waitForFunction(
    ([s, start]) => parseFloat(document.querySelector(s).style.left) < start - 2,
    [target, before]
  )
  await page.keyboard.up('d')
  await page.keyboard.down('a')
  await page.waitForFunction(
    ([s, start]) => parseFloat(document.querySelector(s).style.left) > start - 1,
    [target, before]
  )
  await page.keyboard.up('a')
  await press('Space')
  await page.keyboard.down('Tab')
  await visible('#scores .cols.self')
  assert.equal(await page.locator('#scores .squad .cols').count(), 6)
  assert.match(await text('#scores .self'), /巡航09/)
  await page.keyboard.up('Tab')
  await hidden('#scores')
  await checkpoint('movement-scoreboard')

  for (const [id, name] of names.entries()) {
    if (id) {
      await press('h')
      await visible('.catalog')
      await click('swap:' + id)
      await click('confirmSwap')
      await active()
      await match('#health small', name)
      const before = Number(await text('.energy strong'))
      await page.mouse.down()
      await page.mouse.up()
      // Delayed attacks (Luna) may finish several frames after releasing the button.
      await page.waitForFunction(
        ammo => Number(document.querySelector('.energy strong').textContent) < ammo,
        before
      )
    }
    await visible('#ult.charged')
    await press('q')
    await hidden('#ult.charged')
    await press('e')
    await visible('#cd2.off')
    await press('ShiftLeft')
    await visible('#cd1.off')
    await checkpoint('abilities-' + id)
  }

  await pause()
  await click('settings')
  await visible('[data-setting="fov"]')
  assert.equal(await page.locator('#name').count(), 0)
  await page.locator('[data-setting="fov"]').press('ArrowLeft')
  await click('close')
  await visible('.pause-actions')
  await click('resume')
  await active()
  await leave()
  await home('career')
  assert.equal(await page.locator('.history .record').count(), 0)
  await click('close')
  await checkpoint('training-complete')
}

async function versus(map) {
  const { name, code, mode } = arenas[map]
  await home('play')
  await click('map:' + map)
  await click('mode:' + mode)
  await click('hero:' + mode)
  await click('solo')
  await active()
  await match('#health small', names[mode])
  await match('#point b', mode === 0 ? 'A' : '◆')
  await page.waitForFunction(() => document.querySelector('#timer')?.textContent.startsWith('02:'))
  await checkpoint('versus-' + map)
  await pause()
  assert.equal(await text('#layer .heading small'), code)
  await click('resume')
  await active()
  await leave()
  await match('.map-label strong', name)
}

async function keys() {
  await home('settings')
  await click('quality:0')
  await click('close')
  await home('train')
  await active()
  await pause()
  await checkpoint('pause-key')
  await press('Escape')
  assert.ok(await page.locator('#layer').isHidden(), 'Escape should dismiss the pause menu')
  await press('h')
  await visible('.catalog')
  await press('Escape')
  assert.ok(await page.locator('#layer').isHidden(), 'Escape should cancel the hero picker')
  await leave()
}

async function mixed() {
  await home('settings')
  await click('quality:0')
  await click('shake:0')
  await click('close')
  await home('train')
  await active()
  await visible('#train-kills')
  await hidden('#cheat-sheet')
  await page.keyboard.down('F1')
  await visible('#cheat-sheet')
  await match('#cheat-sheet h2', names[0])
  assert.equal(await page.locator('#cheat-sheet .skill').count(), 4)
  await checkpoint('guide')
  await page.keyboard.up('F1')
  await hidden('#cheat-sheet')

  // The right target moves horizontally at a fixed depth. Its marker rises
  // as the field of view narrows, independent of where it is along the track.
  const marker = '#markers .tag.red:last-child'
  await visible(marker)
  const base = await page.locator(marker).evaluate(el => parseFloat(el.style.top))
  const aim = zoom =>
    page.waitForFunction(
      ([selector, rest, zoom]) => {
        const el = document.querySelector(selector)
        const delta = rest - parseFloat(el.style.top)
        return !el.hidden && (zoom ? delta > 1.1 : Math.abs(delta) < 0.35)
      },
      [marker, base, zoom],
      { timeout: 15000 }
    )
  const ammo = async () => Number(await text('.energy strong'))
  const capacity = await ammo()
  const fired = count =>
    page.waitForFunction(
      start => Number(document.querySelector('.energy strong').textContent) < start,
      count,
      { timeout: 15000 }
    )
  const stopped = async () => {
    // Require the remaining charge to settle for longer than two shot intervals.
    const still = await page.evaluate(async () => {
      const start = performance.now()
      const value = () => document.querySelector('.energy strong').textContent
      const before = value()
      let frames = 0
      while (frames < 3 || performance.now() - start < 260) {
        await new Promise(requestAnimationFrame)
        if (value() !== before) return false
        frames++
      }
      return true
    })
    assert.ok(still, 'Fire remained active after releasing the left button')
  }
  const down = button => page.mouse.down({ button })
  const up = button => page.mouse.up({ button })

  await down('right')
  await aim(true)
  assert.equal(await ammo(), capacity)
  await down('left')
  await fired(capacity)
  await up('left')
  await stopped()
  await aim(true)
  await up('right')
  await aim(false)
  await checkpoint('aim-first')

  await press('r')
  await match('.energy strong', String(capacity))
  await down('left')
  await fired(capacity)
  await down('right')
  await aim(true)
  await up('right')
  await aim(false)
  await fired(await ammo())
  await up('left')
  await stopped()
  await aim(false)
  await checkpoint('fire-first')
  await leave()
}

async function touch() {
  await button('settings', '#home').tap()
  await button('quality:0').tap()
  await button('close').tap()
  await button('train', '#home').tap()
  await active()
  await visible('#stick')
  await checkpoint('touch')
  const ammo = Number(await text('.energy strong'))
  const fire = page.locator('.touch-fire')
  await fire.tap()
  await page.waitForFunction(n => Number(document.querySelector('.energy strong').textContent) < n, ammo)
  await page.locator('#cd2').tap()
  await visible('#cd2.off')
  await page.locator('#ult').tap()
  await hidden('#ult.charged')
  await page.locator('.touch-menu').tap()
  await visible('.pause-actions')
  await button('home').tap()
  await lobby()
}

async function fullMatch() {
  await home('play')
  await click('hero:1')
  await click('map:0')
  await click('mode:0')
  await click('difficulty:0')
  await click('solo')
  await active()
  await checkpoint('full-start')
  // Move toward the center once, then let the unmodified battle clock run.
  await page.keyboard.down('w')
  await page.waitForFunction(() => document.querySelector('#objective').hidden)
  await page.keyboard.up('w')
  const ticker = setInterval(async () => {
    const time = await page
      .locator('#timer')
      .textContent({ timeout: 3000 })
      .catch(() => null)
    if (time) console.log('Match clock', time)
  }, 30000)
  try {
    await page.locator('.results').waitFor({ state: 'visible', timeout: 660000 })
  } finally {
    clearInterval(ticker)
  }
  await checkpoint('full-result')
  assert.equal(await page.locator('.results .squad .cols').count(), 6)
  assert.match(await text('.results .metrics'), /经验/)
  if (await button('replay').isVisible()) {
    await click('replay')
    await visible('#timeline')
    await page.waitForFunction(() => Number(document.querySelector('#timeline').value) > 0)
    await click('rate')
    assert.equal(await text('#speed'), '0.5×')
    await page.locator('#timeline').press('End')
    await match('#replayToggle', '重播')
    await click('toggleReplay')
    await page.waitForFunction(() => Number(document.querySelector('#timeline').value) < 1000)
    await checkpoint('replay')
    await click('close')
    await visible('.results')
  }
  await click('home')
  await lobby()
  await page.reload({ waitUntil: 'networkidle' })
  await home('career')
  assert.equal(await page.locator('.record').count(), 1)
  await checkpoint('career')
  await click('close')
}

try {
  page = await makePage(process.argv.includes('--touch'))
  if (process.argv.includes('--keys')) await keys()
  else if (process.argv.includes('--mixed')) await mixed()
  else if (process.argv.includes('--touch')) await touch()
  else if (process.argv.includes('--match')) {
    await home('settings')
    await click('quality:0')
    await click('close')
    await fullMatch()
  } else {
    await menus()
    if (!process.argv.includes('--menu')) {
      await training()
      for (const map of arenas.keys()) await versus(map)
      if (process.argv.includes('--full')) await fullMatch()
    }
  }
  assert.deepEqual(errors, [])
  console.log('Passed', url, shots ? prefix : '')
} catch (error) {
  console.error('Failure following', stage, errors)
  if (page && !page.isClosed()) {
    console.error(
      await page
        .locator('body')
        .innerText({ timeout: 3000 })
        .catch(() => 'No page contents')
    )
    const path = prefix + '-failure.jpg'
    await page
      .screenshot({ path, quality: 92, timeout: 10000 })
      .then(() => console.error(path))
      .catch(() => {})
  }
  throw error
} finally {
  await browser.close()
}
