// Run the two browsers against an isolated server, or supply BASE_URL to test
// the actual preview build. The room number is never printed to test logs.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const server = process.env.BASE_URL
  ? null
  : await createServer({
      server: { port: 0, host: '127.0.0.1', watch: null, hmr: false },
      logLevel: 'error'
    })
if (server) await server.listen()
const url = process.env.BASE_URL || 'http://127.0.0.1:' + server.httpServer.address().port
const duel = process.argv.includes('--duel')
const logs = []
let browser
const make = async (name, hero) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } })
  page.on('console', m => {
    if (m.type() === 'error') logs.push(m.text())
  })
  page.on('pageerror', e => logs.push(String(e)))
  page.setDefaultTimeout(90000)
  await page.addInitScript(
    ({ name, hero }) => {
      const OriginalSocket = window.WebSocket
      window.WebSocket = class TestSocket extends OriginalSocket {
        constructor(url, ...rest) {
          super(url, ...rest)
          if (new URL(url).pathname.endsWith('/arena')) window.testArena = this
        }
      }
      localStorage.setItem('skybreak-v1', JSON.stringify({ name, hero, quality: 0, muted: true }))
    },
    { name, hero }
  )
  await page.goto(url, { waitUntil: 'networkidle' })
  return page
}
const click = (page, action) =>
  page
    .locator(':is(#lobby:not([inert]),#layer) [data-action="' + action + '"]:visible')
    .first()
    .click()
const shot = (page, name) => page.screenshot({ path: '/tmp/' + name + '.jpg', quality: 90, timeout: 45000 })
const watch = page => {
  const frames = new Map()
  page.on('websocket', ws => {
    if (!ws.url().endsWith('/arena')) return
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'loading' || m.type === 'resumed' || m.type === 'start')
        console.log('Session', m.type, m.ready ?? '')
      if (m.type === 'state') frames.set(m.data.clock, m.data)
    })
  })
  return frames
}
try {
  browser = await chromium.launch({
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
  const [a, b] = await Promise.all([make('海风', 4), make('月光', 3)])
  const framesA = watch(a),
    framesB = watch(b)
  await click(a, 'play')
  await click(a, 'map:2')
  await click(a, 'mode:1')
  await click(a, 'room')
  if (duel) {
    await click(a, 'format:1')
    await shot(a, 'duel-create')
  }
  await click(a, 'create')
  const code = await a.locator('.copy strong').textContent({ timeout: 9000 })
  assert.match(code, /^[0-9]{6}$/)
  if (duel) {
    assert.equal(await a.locator('[data-action="begin"]').count(), 0)
    assert.equal(await a.locator('.room-list > div').count(), 2)
    assert.doesNotMatch(await a.locator('.teams').textContent(), /AI/)
  }
  await click(b, 'play')
  await click(b, 'room')
  await b.fill('#code', code)
  await click(b, 'join')
  await b.waitForSelector('.copy strong')
  await click(b, 'roomHero:5')
  if (duel) {
    assert.match(await b.locator('.room-head').textContent(), /1V1/)
    assert.equal(await b.locator('[data-action="team"]').count(), 0)
    await a.waitForSelector('.room-list:last-child .face')
  } else {
    await click(b, 'team')
    await a.waitForFunction(() => document.querySelectorAll('.room-list:first-child .face').length === 2)
    await click(b, 'team')
    await a.waitForFunction(() => document.querySelectorAll('.room-list:last-child .face').length === 1)
  }
  assert.match(await b.locator('.room-head').textContent(), /核心推进/)
  assert.match(await b.locator('.room-head').textContent(), /赤砂城/)
  await shot(a, duel ? 'duel-room' : 'room')
  console.log('Two players ready for', duel ? '1V1' : '3V3')
  await click(a, 'begin')
  await Promise.all([a.waitForSelector('#timer'), b.waitForSelector('#timer')])
  console.log('Both clients loaded their match HUD')
  await a.waitForFunction(() => document.querySelector('#timer').textContent !== '03:00')
  await a.keyboard.press('g')
  await a.waitForSelector('#calls-log .group')
  assert.equal(await b.locator('#calls-log .group').count(), 0)
  console.log('Team-only signal appeared on the correct client')
  await a.keyboard.down('w')
  // The local HUD predicts movement before either browser receives the authoritative position.
  const moveDeadline = Date.now() + 10000
  while (Date.now() < moveDeadline && ![...framesB.values()].some(s => s.players[0].z < 21.6))
    await a.waitForTimeout(50)
  await a.waitForFunction(() => document.querySelector('#objective b').textContent !== '22 m')
  await a.keyboard.up('w')
  await shot(b, duel ? 'duel-online' : 'online')
  const common = [...framesB.keys()].filter(k => framesA.has(k))
  assert.ok(common.length >= 16, 'No shared snapshots')
  const sample = common.at(-1)
  assert.deepEqual(framesA.get(sample), framesB.get(sample))
  assert.equal(framesA.get(sample).players[0].hero, 4)
  assert.equal(framesA.get(sample).players[duel ? 1 : 3].hero, 5)
  assert.ok(
    common.some(t => framesA.get(t).players[0].z < 21.6),
    'Server did not receive movement'
  )
  console.log('Server state matched on both clients at tick', Math.round(sample * 60))
  // Simulate a transport drop without closing the tab, then a deliberate exit.
  const lostAt = [...framesA.keys()].at(-1)
  const resumed =
    duel &&
    b
      .waitForEvent('websocket', ws => ws.url().endsWith('/arena'))
      .then(ws =>
        ws.waitForEvent('framereceived', {
          predicate: frame => JSON.parse(frame.payload).type === 'state',
          timeout: 16000
        })
      )
  await b.evaluate(() => window.testArena.close(4000))
  if (duel) {
    await resumed
    assert.ok([...framesB.keys()].at(-1) > lostAt)
    for (const state of framesA.values())
      assert.deepEqual(
        state.players.map(p => p.bot),
        [false, false]
      )
    await b.keyboard.press('Escape')
    await click(b, 'home')
    await a.waitForSelector('#lobby:not([hidden])')
    assert.deepEqual(logs, [])
    console.log('Duel stayed human-only and returned to lobby on quit')
  } else {
    const deadline = Date.now() + 16000
    let dropped, rejoined
    while (Date.now() < deadline) {
      dropped = [...framesA].find(([t, m]) => t > lostAt && m.players[3].bot)
      if (dropped) rejoined = [...framesA].find(([t, m]) => t > dropped[0] && !m.players[3].bot)
      if (rejoined) break
      await a.waitForTimeout(100)
    }
    assert.ok(rejoined, 'Failed to restore the original seat after a transient drop')
    console.log('Browser rejoined its prior slot after a simulated network interruption')
    await b.close()
    const before = await a.locator('#timer').textContent()
    await a.waitForFunction(last => document.querySelector('#timer').textContent !== last, before)
    assert.ok(
      [...framesA].some(([t, m]) => t > rejoined[0] && m.players[3].bot),
      'Missing bot takeover'
    )
    assert.deepEqual(logs, [])
    console.log('Disconnected slot taken over by AI, match continued')
  }
} finally {
  if (logs.length) console.error(logs)
  await browser?.close()
  await server?.close()
}
