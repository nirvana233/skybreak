import { move } from './arena.js'
import { speedFor } from './sim.js'

const signals = new Set(['group', 'heal', 'ult'])
const pulses = ['one', 'two', 'ult', 'reload', 'jump']
const important = new Set(['swap', 'spawn', 'kill', 'ready', 'point'])
const FRAME = 1 / 20
const lerp = (a, b, t) => a + (b - a) * t
const angle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t

function copyState(s, data) {
  const { players, packs, events, ...values } = data
  Object.assign(s, values)
  players.forEach((p, j) => Object.assign(s.players[j], p))
  packs.forEach((timer, j) => {
    s.arena.packs[j].timer = timer
  })
}

// Render other players one snapshot behind, without delaying health, events,
// timers, camera input or the authoritative end of a match.
function interpolate(s, previous, current, age, local) {
  const interval = current.clock - previous.clock
  if (interval <= 0 || interval > 0.2 || age >= FRAME) return
  const f = Math.max(0, 1 - (FRAME - age) / interval)
  for (const q of s.players) {
    const p = previous.players[q.id]
    if (
      q.id === local ||
      q.dead ||
      p.dead ||
      q.hero !== p.hero ||
      Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > 3
    )
      continue
    q.x = lerp(p.x, q.x, f)
    q.y = lerp(p.y, q.y, f)
    q.z = lerp(p.z, q.z, f)
    q.yaw = angle(p.yaw, q.yaw, f)
    q.pitch = lerp(p.pitch, q.pitch, f)
  }
  if (s.mode) s.core = lerp(previous.core, current.core, f)
}

export class Room {
  constructor(profile, code, onLobby, onStart, onError, teamSize = 3) {
    this.queue = []
    this.seq = 0
    this.last = 0
    this.pending = []
    this.rtt = 0
    this.url = (location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/arena'
    const fail = message => {
      if (this.closed) return
      this.close()
      onError(message)
    }
    this.fail = fail
    this.timer = setTimeout(() => fail('连接超时，请检查房间服务'), 9000)
    this.onPacket = message => {
      if (this.closed) return
      let m
      try {
        m = JSON.parse(message.data)
      } catch {
        return fail('房间服务响应异常')
      }
      switch (m.type) {
        case 'lobby':
          clearTimeout(this.timer)
          this.lobby = m
          this.code = m.code
          onLobby()
          break
        case 'start':
          this.id = m.id
          this.options = m.options
          this.initial = m.initial
          this.ticket = m.ticket
          onStart(this)
          break
        case 'resumed':
          this.reconnecting = false
          this.attempt = 0
          this.received = performance.now()
          this.previous = null
          this.latest = null
          this.queue.length = 0
          this.pending.length = 0
          this.controls = {}
          this.rtt = 0
          this.previousPaint = 0
          this.restored = true
          if (this.game) {
            this.game.input.clear()
            this.send('ready')
          }
          break
        case 'loading':
          // Paused duels send no snapshots. Restart the watchdog when play resumes.
          if (m.waiting || this.loading?.waiting) this.received = performance.now()
          this.loading = m
          this.showLoading()
          break
        case 'cancelled':
          fail(m.message)
          break
        case 'ping': {
          const { kind, id, x, y, z, charge } = m
          if (!this.finished && signals.has(kind))
            this.game?.handle({ type: 'ping', kind, id, x, y, z, charge })
          break
        }
        case 'state':
          this.receive(m)
          break
        case 'error':
          if (this.lobby && !this.reconnecting) onError(m.message, true)
          else fail(m.message)
          break
      }
    }
    this.connect(() =>
      this.send(code ? 'join' : 'create', {
        code,
        teamSize,
        map: profile.map,
        mode: profile.mode,
        difficulty: profile.difficulty,
        name: profile.name,
        hero: profile.hero
      })
    )
  }
  connect(open) {
    const ws = (this.socket = new WebSocket(this.url))
    ws.onopen = open
    ws.onmessage = this.onPacket
    ws.onclose = () => this.recover()
  }
  recover() {
    if (this.closed || this.finished) return
    if (!this.ticket || !this.game) return this.fail('与房间服务的连接已断开')
    this.reconnecting = true
    this.attempt = (this.attempt || 0) + 1
    if (this.attempt > 4) return this.fail('重连失败，已返回大厅')
    this.status('网络中断，正在重连　' + this.attempt + ' / 4')
    // Ignore late messages from a timed-out transport. The ticket is only held
    // in this page's memory; leaving intentionally never invokes recovery.
    this.socket.onopen = this.socket.onclose = this.socket.onmessage = null
    this.socket.close()
    clearTimeout(this.retry)
    this.retryAt = performance.now() + 3000
    this.retry = setTimeout(() => {
      if (this.closed) return
      try {
        this.connect(() => this.send('resume', { code: this.code, ticket: this.ticket }))
      } catch {
        this.recover()
      }
    }, this.attempt * 320)
  }
  status(message) {
    if (!this.game || typeof document === 'undefined') return
    if (!message) {
      this.banner?.remove()
      this.banner = null
      return
    }
    if (!this.banner) {
      this.banner = document.createElement('div')
      this.banner.setAttribute('role', 'status')
      this.banner.style.cssText =
        'position:absolute;top:27%;left:50%;transform:translateX(-50%);background:#0a1b38d9;border-bottom:2px solid #48dbff;color:white;padding:.4rem 1.25rem;font-weight:bold;white-space:nowrap'
      document.getElementById('hud')?.append(this.banner)
    }
    this.banner.textContent = message
  }
  showLoading() {
    if (this.loading?.waiting) {
      this.status('对手断线，已暂停 · 等待重连')
    } else if (this.loading && this.loading.ready < this.loading.total) {
      this.status('等待玩家载入　' + this.loading.ready + ' / ' + this.loading.total)
    } else this.status('')
  }
  run(game) {
    this.game = game
    if (this.socket.readyState !== WebSocket.OPEN) throw new Error('Disconnected')
    if (this.initial) copyState(game.s, this.initial)
    this.showLoading()
    this.send('ready')
    this.started = performance.now()
    this.lastWatch = this.started
    this.watchdog = setInterval(() => {
      if (this.finished || this.closed) return
      const now = performance.now(),
        elapsed = now - (this.received ?? this.started)
      // Let buffered messages arrive first after a suspended tab or long paint.
      const delayed = now - this.lastWatch > 2500
      this.lastWatch = now
      if (delayed) return
      if (this.reconnecting) {
        if (performance.now() > this.retryAt) this.recover()
        return
      }
      if (this.loading?.waiting && elapsed < 20000) return
      if (elapsed > (this.received ? 6500 : 36000)) this.recover()
      else if (this.received && elapsed > 2000) this.status('等待服务器同步…')
    }, 1000)
  }
  send(type, data = {}) {
    if (!this.closed && this.socket.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify({ type, ...data }))
  }
  input(input) {
    if (this.closed || this.finished || this.reconnecting || this.loading?.waiting) return
    const now = performance.now(),
      prev = this.controls
    this.controls = input
    // Never throttle the start/end of movement, a short click or an ability.
    const changed =
      !prev ||
      prev.fire !== input.fire ||
      prev.zoom !== input.zoom ||
      Math.abs(prev.mx - input.mx) > 0.45 ||
      Math.abs(prev.mz - input.mz) > 0.45 ||
      pulses.some(k => input[k])
    if (now - this.last < 1000 / 36 && !changed && input.yaw !== undefined) return
    this.last = now
    const seq = ++this.seq
    this.send('input', { input, seq })
    this.pending.push({ at: now, seq })
    if (this.pending.length > 32) this.pending.shift()
  }
  receive({ data, ack }) {
    if (this.finished || (this.latest && data.clock <= this.latest.clock)) return
    const now = performance.now()
    this.received = now
    this.loading = null
    this.previous = this.latest
    this.latest = data
    if (data.winner != null) this.finished = true
    this.status('')
    const seq = ack?.[this.id]
    if (seq >= 0 && this.pending.length) {
      let applied
      while (this.pending.length && this.pending[0].seq <= seq) applied = this.pending.shift()
      if (applied) {
        const delay = Math.min(250, now - applied.at)
        this.rtt = this.rtt ? lerp(this.rtt, delay, 0.16) : delay
      }
    }
    // A throttled browser tab must not accumulate an entire match of effects.
    this.queue.push(...data.events)
    if (this.queue.length > 100)
      this.queue = this.queue
        .slice(0, -48)
        .filter(e => important.has(e.type))
        .slice(-24)
        .concat(this.queue.slice(-48))
  }
  predict(s, age) {
    const p = s.players[this.id],
      input = this.controls
    if (!input || p.dead || this.game?.paused || age > 0.24) return
    const projected = { ...p }
    // Keep prediction bounded. Re-use the game's actual speed modifiers and
    // static collision. Health, hits, ability use and scoring remain server-only.
    const lead = Math.min(0.145, age + this.rtt * 0.0005)
    const speed = speedFor(p, input.zoom)
    const mx = input.mx || 0,
      mz = input.mz || 0
    const dt = lead / Math.max(1, Math.hypot(mx, mz))
    const impulse = Math.min(lead, 0.05)
    move(
      s.arena,
      projected,
      mx * speed * dt + p.vx * impulse,
      mz * speed * dt + p.vz * impulse,
      Math.min(age, 0.065)
    )
    p.x = projected.x
    p.y = projected.y
    p.z = projected.z
  }
  consume(s) {
    if (!this.latest) return
    const now = performance.now(),
      age = (now - this.received) * 0.001
    const p = s.players[this.id]
    const old = { x: p.x, y: p.y, z: p.z }
    copyState(s, this.latest)
    s.events.push(...this.queue)
    const reset =
      this.restored || this.queue.some(e => e.id === this.id && (e.type === 'spawn' || e.type === 'swap'))
    this.queue.length = 0
    if (reset && this.game) {
      this.game.input.yaw = p.yaw
      this.game.input.pitch = p.pitch
      this.restored = false
      this.controls = {}
    }
    if (!this.finished && !this.loading?.waiting) {
      // Animate continuously between network ticks, bounded by one frame so
      // a delayed packet can never move the match clock backwards.
      s.clock += Math.min(age, FRAME)
      if (this.previous) interpolate(s, this.previous, this.latest, age, this.id)
      this.predict(s, age)
      if (
        !reset &&
        !p.dead &&
        this.previousPaint &&
        Math.hypot(p.x - old.x, p.y - old.y, p.z - old.z) < 1.5
      ) {
        const weight = 1 - Math.exp(-Math.max(1, now - this.previousPaint) / 18)
        p.x = lerp(old.x, p.x, weight)
        p.y = lerp(old.y, p.y, weight)
        p.z = lerp(old.z, p.z, weight)
      }
    }
    this.previousPaint = now
  }
  ping(kind) {
    if (signals.has(kind) && !this.reconnecting && !this.finished) this.send('ping', { kind })
  }
  swap(hero) {
    this.send('swap', { hero })
  }
  close() {
    if (this.closed) return
    if (this.game && !this.reconnecting) this.send('quit')
    this.closed = true
    clearTimeout(this.timer)
    clearTimeout(this.retry)
    clearInterval(this.watchdog)
    this.status('')
    this.socket.close()
  }
}
