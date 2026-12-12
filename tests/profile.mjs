import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('console', m => console.log(m.text().slice(0, 1800)))
try {
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
  await page.evaluate(async () => {
    const { Renderer } = await import('/src/render.js'),
      { create, step } = await import('/src/sim.js'),
      { profile } = await import('/src/ui.js')
    document.querySelector('#game').hidden = false
    document.querySelector('#lobby').hidden = true
    let start = performance.now()
    const s = create({ users: [{ id: 0, name: 'p', hero: 0, team: 0 }] })
    const r = new Renderer(document.querySelector('#world'), s)
    await r.ready()
    console.log('load', performance.now() - start, r.software)
    r.gl.info.autoReset = false
    const gl = r.gl.getContext(),
      px = new Uint8Array(4)
    const render = () => {
      step(s)
      const st = performance.now()
      r.gl.info.reset()
      r.render(s, s.players[0], 0.016, false, 0)
      const dt = performance.now() - st
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      return [
        Math.round(dt),
        Math.round(performance.now() - st),
        r.gl.info.render.triangles,
        r.gl.info.render.calls
      ]
    }
    console.log('warm', JSON.stringify(render()))
    for (const mode of [1, 0, 3, 4, 5]) {
      if (mode < 3) {
        profile.quality = mode
        r.resize()
      }
      if (mode === 3) r.gl.setSize(480, 270, false)
      if (mode === 4)
        r.scene.children.forEach(o => {
          if (o.isGroup && o.children.length > 15) o.visible = false
        })
      if (mode === 5) r.scene.visible = false
      console.log(mode, JSON.stringify([render(), render(), render()]))
    }
    r.dispose()
  })
} finally {
  await browser.close()
}
