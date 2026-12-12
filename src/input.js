import { $, profile as config } from './ui.js'
import { clamp } from './data.js'
const buttons = {
  KeyQ: 'ult',
  KeyE: 'two',
  ShiftLeft: 'one',
  ShiftRight: 'one',
  KeyR: 'reload',
  Space: 'jump'
}
const calls = { KeyG: 'group', KeyX: 'heal', KeyZ: 'ult' }
export class Input {
  constructor(game) {
    this.game = game
    this.yaw = game.player.yaw
    this.pitch = 0
    this.turn = 0
    this.touch = matchMedia('(pointer:coarse)').matches
    this.pointers = new Map()
    this.controller = new AbortController()
    this.area = $('#game')
    this.canvas = $('#viewport')
    this.clear()
    this.on(window, 'keydown', e => this.key(e, true))
    this.on(window, 'keyup', e => this.key(e, false))
    this.on(window, 'blur', () => {
      if (!game.paused && !game.ended) game.hooks.pause()
    })
    this.on(document, 'visibilitychange', () => {
      if (document.hidden && !game.paused && !game.ended) game.hooks.pause()
    })
    this.on(document, 'pointerlockchange', () => {
      if (document.pointerLockElement === this.canvas) this.locked = true
      else if (this.locked) {
        this.locked = false
        if (!game.paused && !game.ended) game.hooks.pause()
      }
    })
    this.on(this.area, 'contextmenu', e => e.preventDefault())
    this.on(this.area, 'pointerdown', e => this.down(e))
    // Pointer events only signal the first mouse button down and the last one up.
    // Mouse events also report the second button while aiming and firing together.
    this.on(this.area, 'mousedown', e => {
      if (!game.paused && !game.ended && !this.touch && !e.target.closest('[data-action]'))
        this.buttons(e.buttons)
    })
    this.on(window, 'mouseup', e => {
      if (!this.touch) this.buttons(e.buttons)
    })
    this.on(window, 'pointermove', e => this.move(e))
    this.on(window, 'pointerup', e => this.up(e))
    this.on(window, 'pointercancel', e => this.up(e))
  }
  on(el, ev, fn) {
    el.addEventListener(ev, fn, { signal: this.controller.signal })
  }
  clear() {
    this.keys = {}
    this.presses = {}
    this.fire = false
    this.zoom = false
    this.board = false
    this.pointers.clear()
    this.joyX = 0
    this.joyY = 0
    this.turn = 0
    if ($('#stick b')) $('#stick b').style.transform = ''
    if ($('#calls-pad')) $('#calls-pad').hidden = true
  }
  key(e, on) {
    if (this.game.paused || this.game.ended || e.altKey || e.metaKey || e.ctrlKey) return
    if (e.code === 'Tab' || e.code === 'Space' || e.code === 'F1') e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape' && on) {
      this.game.hooks.pause()
      return
    }
    if (e.code === 'KeyH' && on) {
      this.game.hooks.showSwap()
      return
    }
    if (on && calls[e.code]) {
      this.game.ping(calls[e.code])
      return
    }
    if (e.code === 'Tab') this.board = on
    this.keys[e.code] = on
    if (buttons[e.code] && on) this.presses[buttons[e.code]] = true
  }
  lock() {
    if (
      this.game.paused ||
      this.game.ended ||
      this.touch ||
      document.pointerLockElement ||
      !this.canvas.requestPointerLock
    )
      return
    try {
      this.canvas.requestPointerLock()?.catch(() => {
        this.fallback = true
      })
    } catch {
      this.fallback = true
    }
  }
  unlock() {
    this.locked = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  buttons(mask) {
    if (this.game.paused || this.game.ended) return
    if (mask & 1 && !this.fire) this.presses.fire = true
    this.fire = !!(mask & 1)
    this.zoom = !!(mask & 2)
  }
  down(e) {
    if (this.game.paused || this.game.ended || e.target.closest('[data-action]')) return
    const touchscreen = e.pointerType !== 'mouse'
    if (touchscreen !== this.touch) {
      this.clear()
      this.touch = touchscreen
      if (this.touch) this.unlock()
      $('#hud').classList.toggle('touch', this.touch)
    }
    let kind = e.target.closest('[data-press]')?.dataset.press
    const pad = $('#calls-pad')
    if (kind === 'radio') {
      pad.hidden = !pad.hidden
      e.preventDefault()
      return
    }
    pad.hidden = true
    if (kind?.startsWith('ping-')) {
      this.game.ping(kind.slice(5))
      e.preventDefault()
      return
    }
    if (kind === 'board') {
      this.board = true
    } else if (kind === 'fire' || kind === 'zoom') {
      this[kind] = true
      if (kind === 'fire') this.presses.fire = true
    } else if (kind) this.presses[kind] = true
    else if (e.pointerType === 'mouse') {
      this.lock()
      this.buttons(e.buttons)
      kind = 'look'
    } else if (e.target.closest('#stick') || e.clientX < innerWidth * 0.34) kind = 'stick'
    else kind = 'look'
    const rec = { x: e.clientX, y: e.clientY, kind }
    if (kind === 'stick') {
      const rect = $('#stick').getBoundingClientRect()
      rec.x = rect.left + rect.width * 0.5
      rec.y = rect.top + rect.height * 0.5
      rec.r = rect.width * 0.38
    }
    this.pointers.set(e.pointerId, rec)
    if (e.pointerType !== 'mouse') {
      e.preventDefault()
      try {
        this.area.setPointerCapture(e.pointerId)
      } catch {}
    }
  }
  move(e) {
    if (this.game.paused || this.game.ended) return
    const rec = this.pointers.get(e.pointerId)
    if (rec?.kind === 'stick') {
      const x = (e.clientX - rec.x) / rec.r,
        y = (e.clientY - rec.y) / rec.r,
        s = Math.max(1, Math.hypot(x, y))
      this.joyX = x / s
      this.joyY = y / s
      $('#stick b').style.transform = 'translate(' + this.joyX * 71 + '%,' + this.joyY * 71 + '%)'
      return
    }
    if (!this.locked && !['look', 'fire'].includes(rec?.kind)) return
    let dx = e.movementX,
      dy = e.movementY
    if (!this.locked && rec) {
      dx = e.clientX - rec.x
      dy = e.clientY - rec.y
      rec.x = e.clientX
      rec.y = e.clientY
    }
    const factor =
      (0.00048 + config.sens * 0.000047) * (this.zoom ? 0.68 : 1) * (e.pointerType === 'touch' ? 2.48 : 1)
    this.yaw -= dx * factor
    this.turn -= dx * factor
    this.pitch = clamp(this.pitch - dy * factor, -1.5, 1.5)
  }
  up(e) {
    const rec = this.pointers.get(e.pointerId)
    if (e.pointerType === 'mouse' && !this.touch) this.buttons(e.type === 'pointercancel' ? 0 : e.buttons)
    if (!rec) return
    if (rec.kind === 'stick') {
      this.joyX = this.joyY = 0
      $('#stick b').style.transform = ''
    }
    if (['zoom', 'fire', 'board'].includes(rec.kind)) this[rec.kind] = false
    this.pointers.delete(e.pointerId)
  }
  read() {
    const k = this.keys
    const x = +!!k.KeyD - +!!k.KeyA + this.joyX,
      z = +!!k.KeyS - +!!k.KeyW + this.joyY
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    const result = {
      yaw: this.yaw,
      pitch: this.pitch,
      mx: c * x + s * z,
      mz: c * z - s * x,
      fire: this.fire,
      zoom: this.zoom,
      touch: this.touch,
      ...this.presses
    }
    this.presses = {}
    return result
  }
  dispose() {
    this.controller.abort()
    this.unlock()
  }
}
