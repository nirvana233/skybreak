// Compressed in-memory match history. Keep only a rolling window and the best clip.
const LIMIT = 8,
  PERIOD = 1 / 24
const keys =
  'hero x y z yaw pitch hp shield shieldTime buff dead killer moving grounded vy immune flash dash ice frozen mark windup ammo reload cool speedUp'.split(
    ' '
  )
const mix = ['x', 'y', 'z', 'pitch', 'vy', 'moving', 'reload', 'flash']
function frame(s, events) {
  return {
    t: s.clock,
    core: s.core,
    owner: s.owner,
    events,
    kits: s.arena.packs.map(p => p.timer),
    players: s.players.map(p => {
      const out = { id: p.id, team: p.team, name: p.name }
      for (const key of keys) out[key] = p[key]
      return out
    })
  }
}
export class Highlights {
  constructor(id) {
    this.id = id
    this.buffer = []
    this.pending = []
    this.last = -1
    this.rating = 0
    this.clip = null
    this.stop = 0
  }
  record(s) {
    this.pending.push(...s.events)
    if (s.winner === null && s.clock - this.last < PERIOD - 0.0001) return
    const entry = frame(s, this.pending)
    this.pending = []
    this.last = entry.t
    this.buffer.push(entry)
    while (this.buffer.length && s.clock - this.buffer[0].t > LIMIT) this.buffer.shift()
    if (this.clip && entry.t <= this.stop) this.clip.frames.push(entry)
    for (const e of entry.events) {
      if (e.type !== 'kill') continue
      const source = s.players[e.id]
      if (source.dead) continue
      const recent = this.buffer.filter(f => entry.t - f.t < 3.1)
      const chain = recent.reduce(
        (n, f) => n + f.events.filter(v => v.type === 'kill' && v.id === e.id).length,
        0
      )
      const ultimate = recent.some(f =>
        f.events.some(v => v.id === e.id && v.type === 'ability' && v.k === 3)
      )
      const score =
        chain * 3 +
        (e.crit ? 1 : 0) +
        (ultimate ? 2 : 0) +
        (e.id === this.id ? 7 : e.assists.includes(this.id) ? 2 : 0) +
        Math.min(entry.t, 6) * 0.15
      if (score <= this.rating) continue
      this.rating = score
      this.stop = entry.t + 1.35
      this.clip = {
        id: e.id,
        hero: source.hero,
        chain,
        impact: entry.t,
        frames: this.buffer.filter(f => entry.t - f.t <= 4.9)
      }
    }
  }
}
export class Playback {
  constructor(clip, arena) {
    this.clip = clip
    this.start = clip.frames[0].t
    this.end = clip.frames.at(-1).t
    this.state = {
      arena: { ...arena, packs: arena.packs.map(p => ({ ...p })) },
      players: [],
      clock: this.start
    }
    this.index = -1
    this.time = this.start
    this.rate = 1
    this.stopped = false
  }
  jump(ratio) {
    this.time = this.start + (this.end - this.start) * Math.max(0, Math.min(1, ratio))
    this.index = this.clip.frames.findLastIndex(f => f.t <= this.time)
  }
  sample(dt) {
    if (!this.stopped) this.time = Math.min(this.end, this.time + dt * this.rate)
    const { frames } = this.clip,
      s = this.state,
      events = []
    while (this.index + 1 < frames.length && frames[this.index + 1].t <= this.time) {
      this.index++
      events.push(...frames[this.index].events)
    }
    const a = frames[this.index],
      b = frames[this.index + 1] || a,
      f = a === b ? 0 : (this.time - a.t) / (b.t - a.t)
    s.clock = this.time
    s.owner = a.owner
    s.core = a.core + (b.core - a.core) * f
    s.arena.packs.forEach((p, j) => (p.timer = a.kits[j]))
    for (let j = 0; j < a.players.length; j++) {
      const u = a.players[j],
        v = b.players[j],
        p = (s.players[j] ??= {})
      Object.assign(p, u)
      if (u.dead || v.dead || u.hero !== v.hero) continue
      for (const k of mix) p[k] = u[k] + (v[k] - u[k]) * f
      p.yaw = u.yaw + Math.atan2(Math.sin(v.yaw - u.yaw), Math.cos(v.yaw - u.yaw)) * f
    }
    this.progress = (this.time - this.start) / (this.end - this.start || 1)
    if (this.time >= this.end) this.stopped = true
    return events
  }
}
