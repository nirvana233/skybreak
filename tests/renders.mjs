import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('pageerror', e => console.error(e))
page.on('console', m => console.log(m.text().slice(0, 1400)))
await page.addInitScript(() => localStorage.setItem('skybreak-v1', JSON.stringify({ quality: 2 })))
try {
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
  for (const scene of process.argv.slice(2)) {
    const [map, hero, z, yaw, pitch, training, frames, x] = scene.split(',').map(Number)
    await page.evaluate(
      async options => {
        const { map, hero, z, yaw, pitch, training, frames, x } = options
        const { Renderer } = await import('/src/render.js')
        const { create, step } = await import('/src/sim.js')
        const { profile } = await import('/src/ui.js')
        profile.quality = 2
        document.querySelector('#game').hidden = false
        document.querySelector('#lobby').hidden = true
        const s = create({
          users: [{ id: 0, name: 'test', hero, team: 0 }],
          map,
          mode: training === 2 ? 1 : 0,
          training: training === 1
        })
        const r = new Renderer(document.querySelector('#world'), s)
        await r.ready()
        Object.assign(s.players[0], { x: x || 0, z, yaw, pitch })
        for (let n = 0; n < frames; n++) step(s)
        r.render(s, s.players[0], 0.2, false, 0)
        console.log('size', r.gl.domElement.width, r.gl.domElement.height)
        window.renderer = r
      },
      { map, hero, z, yaw, pitch, training, frames, x }
    )
    await page.screenshot({ path: '/tmp/render' + hero + '.jpg', quality: 95, timeout: 40000 })
    await page.evaluate(() => window.renderer.dispose())
  }
} finally {
  await browser.close()
}
