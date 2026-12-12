import { create, step, swapHero, canSwap, STEP } from './sim.js'
import { Renderer } from './render.js'
import { Input } from './input.js'
import { Hud, summary } from './hud.js'
import { Highlights, Playback } from './replay.js'
import { maps, clamp } from './data.js'
import { sound } from './audio.js'
import { profile as config, save, $, panel, primary, secondary, notify } from './ui.js'
export class Game {
  constructor(hooks) {
    this.hooks = hooks
    this.network = hooks.network
    this.training = hooks.training
    this.id = this.network?.id ?? 0
    this.s = create(
      this.network?.options ?? {
        map: config.map,
        mode: config.mode,
        training: this.training,
        difficulty: config.difficulty,
        users: [{ name: config.name, id: 0, team: 0, hero: config.hero }]
      }
    )
    this.highlights = this.training ? null : new Highlights(this.id)
    this.renderer = new Renderer($('#world'), this.s)
    this.input = new Input(this)
    this.hud = new Hud(this.s, this.player, this.input.touch)
    this.frame = now => this.tick(now)
    this.acc = 0
    this.stepTime = 0
    this.nextSignal = 0
    this.paused = true
    this.ended = false
    this.onResize = () => this.renderer.resize()
    window.addEventListener('resize', this.onResize)
  }
  get player() {
    return this.s.players[this.id]
  }
  async ready() {
    await this.renderer.ready()
    const p = this.player
    this.renderer.render(this.s, p, 1 / 60, false, 0)
    this.hud.update(this.s, p, this.renderer.camera, 0, false, false)
  }
  configure() {
    this.renderer.resize()
  }
  start() {
    this.configure()
    this.last = performance.now()
    this.paused = false
    this.input.lock()
    this.input.canvas.focus()
    if (this.network) this.network.run(this)
    this.frameId = requestAnimationFrame(this.frame)
    sound('start')
  }
  canSwap() {
    return canSwap(this.s, this.player)
  }
  switchHero(n) {
    if (!this.canSwap()) return notify('已离开出生区，无法换英雄')
    if (this.network) this.network.swap(n)
    else swapHero(this.s, this.player, n)
    config.hero = n
    save()
  }
  pausePanel() {
    return panel(
      this.network ? '对战菜单' : this.training ? '训练暂停' : '对战暂停',
      maps[this.s.map].en,
      `
    ${this.network ? '<p>联机房间 ' + this.network.code + ' · 对局仍在继续</p>' : ''}
    <div class="pause-actions">
    ${primary('resume', '继续游戏')}${this.canSwap() ? secondary('change', '切换英雄') : ''}
    ${secondary('settings', '设置')}${secondary('help', '操作指南')}${secondary('home', '退出至大厅')}</div>`
    )
  }
  pause() {
    if (this.ended) return
    this.paused = true
    this.input.clear()
    this.input.unlock()
    this.network?.input({})
  }
  resume() {
    if (this.ended) return
    this.paused = false
    this.last = performance.now()
    this.input.lock()
  }
  ping(kind) {
    const p = this.player
    if (this.paused || this.ended || p.dead || this.s.clock < this.nextSignal) return
    this.nextSignal = this.s.clock + 1.5
    if (this.network) return this.network.ping(kind)
    const { x, y, z, charge, id } = p
    p.signal = { kind, until: this.s.clock + 4, x, z }
    this.handle({ type: 'ping', kind, id, x, y, z, charge })
  }
  handle(e) {
    const p = this.player,
      q = this.s.players[e.id]
    const me = e.id === p.id
    const xx = q ? q.x - p.x : 0,
      zz = q ? q.z - p.z : 0
    const d = Math.hypot(xx, zz)
    const vol = me ? 1 : clamp(5 / (d + 5), 0.03, 0.51)
    const pan = d > 0 ? clamp((xx * Math.cos(p.yaw) - zz * Math.sin(p.yaw)) / d, -1, 1) : 0
    if (e.type === 'ping') {
      if (q?.team === p.team) {
        this.hud.event(e, this.s, p)
        sound('ping', me ? 0.55 : 0.85, pan)
      }
      return
    }
    if (q) this.renderer.event(e, ['kill', 'heal'].includes(e.type) ? this.s.players[e.to] : q, p)
    this.hud.event(e, this.s, p)
    switch (e.type) {
      case 'shot':
        sound('shot' + q.hero, vol, pan)
        break
      case 'hit':
        if (me) sound(e.crit ? 'crit' : 'hit')
        if (e.to === p.id) sound('hurt')
        break
      case 'kill':
        if (me) sound('kill')
        if (e.to === p.id) {
          sound('down')
          this.input.clear()
        }
        break
      case 'heal':
        if (e.to === p.id || me) sound('heal', 0.72)
        break
      case 'ability':
        if (e.k === 3) sound(q.hero === 5 ? 'revive' : 'ultimate', vol, pan)
        else if (e.k === 1) sound(q.hero === 5 ? 'speed' : q.hero % 3 === 1 ? 'shield' : 'dash', vol, pan)
        break
      case 'point':
        sound('point')
        break
      case 'frost':
      case 'mark':
      case 'rain':
      case 'meteor':
      case 'blast':
        sound(e.type, vol, pan)
        break
      case 'spawn':
      case 'swap':
        if (me) {
          this.input.yaw = p.yaw
          this.input.pitch = p.pitch
          this.input.clear()
          sound('select')
        }
        break
      default:
        if (me) sound(e.type)
    }
  }
  tick(now) {
    if (this.ended) return
    this.frameId = requestAnimationFrame(this.frame)
    const dt = clamp((now - this.last) * 0.001, 0, 0.34)
    this.last = now
    if (this.paused && !this.network) return
    const { s, input } = this
    if (this.network) {
      if (!this.paused) this.network.input(input.read())
      this.network.consume(s)
      if (!this.player.dead) {
        this.player.yaw = input.yaw
        this.player.pitch = input.pitch
      }
    } else {
      this.acc += dt
      while (this.acc >= STEP) {
        step(s, { [this.id]: input.read() })
        this.acc -= STEP
      }
    }
    const p = this.player
    this.highlights?.record(s)
    for (const e of s.events) this.handle(e)
    s.events.length = 0
    if (this.paused && s.winner === null) return
    if (p.moving && p.grounded && !p.dead && s.clock > this.stepTime) {
      this.stepTime = s.clock + 2.4 / p.moving
      sound('foot', 0.7)
    }
    this.renderer.adapt(dt)
    this.renderer.render(s, p, Math.min(0.15, dt), input.zoom, input.turn)
    input.turn = 0
    this.hud.update(
      s,
      p,
      this.renderer.camera,
      dt,
      input.board,
      !input.touch && !input.locked && s.clock > 1.2,
      input.keys.F1
    )
    if (s.winner !== null) this.end()
  }
  end() {
    const p = this.player,
      s = this.s
    this.ended = true
    this.input.clear()
    this.input.unlock()
    cancelAnimationFrame(this.frameId)
    const won = p.team === s.winner,
      draw = s.winner === -1
    const xp = 100 + (won ? 150 : 0) + p.kills * 10 + p.assists * 5
    config.stats.unshift({
      hero: p.hero,
      map: s.map,
      mode: s.mode,
      kills: p.kills,
      deaths: p.deaths,
      best: p.best,
      time: s.clock,
      won,
      draw
    })
    config.xp += xp
    save()
    sound(won ? 'win' : 'lose')
    this.network?.close()
    this.result = summary(s, p, xp, !!this.network, !!this.highlights.clip)
    this.hooks.done(this.result)
  }
  replay() {
    const playback = (this.playback = new Playback(this.highlights.clip, this.s.arena))
    this.renderer.clearEffects()
    $('#hud').hidden = true
    let last = performance.now()
    const update = now => {
      if (!this.playback) return
      const dt = clamp((now - last) / 1000, 0, 0.15)
      last = now
      if (!playback.stopped || playback.repaint) {
        const events = playback.sample(dt)
        const s = playback.state,
          local = s.players[playback.clip.id]
        for (const e of events) {
          const q = s.players[['kill', 'heal'].includes(e.type) ? e.to : e.id]
          if (q) this.renderer.event(e, q, local)
          if (e.id === local.id) {
            if (e.type === 'shot') sound('shot' + local.hero, 0.7)
            if (e.type === 'hit' || e.type === 'kill') sound(e.type)
            if (e.type === 'ability') sound(e.k === 3 ? 'ultimate' : 'dash')
          }
        }
        this.renderer.render(s, local, dt * playback.rate, false, 0)
        playback.repaint = false
        $('#timeline').value = Math.round(playback.progress * 1000)
        $('#replayToggle').textContent = playback.stopped
          ? playback.progress >= 1
            ? '重播'
            : '继续'
          : '暂停'
      }
      this.frameId = requestAnimationFrame(update)
    }
    this.frameId = requestAnimationFrame(update)
  }
  seek(ratio) {
    this.playback.jump(ratio)
    this.playback.repaint = true
    this.renderer.clearEffects()
  }
  stopReplay() {
    this.playback = null
    cancelAnimationFrame(this.frameId)
    $('#hud').hidden = false
    this.renderer.clearEffects()
    this.renderer.render(this.s, this.player, 0.1, false, 0)
  }
  dispose() {
    this.ended = true
    this.input.dispose()
    this.network?.close()
    cancelAnimationFrame(this.frameId)
    window.removeEventListener('resize', this.onResize)
    this.renderer.dispose()
    $('#hud').hidden = false
    $('#hud').innerHTML = ''
  }
}
