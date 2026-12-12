import { heroes, clamp, botNames } from './data.js'
import { arena, visible, move, flow, trace, R } from './arena.js'
export const STEP = 1 / 60,
  LENGTH = 180,
  END = 16.6
const timers = [
  'cool',
  'cd1',
  'cd2',
  'buff',
  'immune',
  'shieldTime',
  'flash',
  'pad',
  'dash',
  'jumpWait',
  'recent',
  'stun',
  'mark',
  'frozen',
  'ice',
  'slow',
  'speedUp',
  'windup'
]
const countDown = (time, dt) => (time <= dt + 1e-8 ? 0 : time - dt)
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const alt = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export const eye = p => p.y + (p.hero % 3 === 1 ? 1.73 : 1.58)
export const facing = (yaw, pitch) => [
  -Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
  -Math.cos(yaw) * Math.cos(pitch)
]
export const canSwap = (s, p) => s.training || p.dead > 0 || (p.team ? -p.z : p.z) > 19
export function speedFor(p, zoom = false) {
  if (p.dead || p.stun || p.dash || p.frozen || p.ice) return 0
  return (
    heroes[p.hero].speed *
    (p.speedUp ? 1.4 : 1) *
    (p.slow ? 0.59 : 1) *
    (p.hero === 0 && p.buff ? 1.4 : 1) *
    (p.bot ? 0.84 : 1) *
    (zoom ? 0.68 : 1)
  )
}
function sphere(x, y, z, dx, dy, dz, r) {
  const b = x * dx + y * dy + z * dz,
    delta = b * b - x * x - y * y - z * z + r * r
  if (delta < 0 || b < 0) return 1e3
  return Math.max(0, b - Math.sqrt(delta))
}
export function cast(s, p, heal = false, assist = 0) {
  const [dx, dy, dz] = facing(p.yaw, p.pitch),
    y = eye(p)
  let d = trace(s.arena, p.x, y, p.z, dx, dy, dz, p.hero === 4 ? 15 : 90),
    target = null,
    crit = false
  for (const q of s.players) {
    if (q === p || q.dead || (q.team === p.team && (!heal || q.hp >= heroes[q.hero].hp))) continue
    const x = q.x - p.x,
      z = q.z - p.z,
      heavy = q.hero % 3 === 1,
      r = (heavy ? 0.54 : 0.44) + assist
    const top = sphere(x, eye(q) - y, z, dx, dy, dz, (heavy ? 0.33 : 0.29) + assist * 0.45)
    const body = Math.min(
      ...[0.38, 0.79, heavy ? 1.25 : 1.12].map(k => sphere(x, q.y + k - y, z, dx, dy, dz, r))
    )
    if (Math.min(top, body) < d) {
      d = Math.min(top, body)
      target = q
      crit = top < body + assist * 0.55
    }
  }
  return { target, crit, x: p.x + d * dx, y: y + d * dy, z: p.z + d * dz }
}
export function create({
  map = 0,
  mode = 0,
  difficulty = 1,
  training = false,
  users = [],
  teamSize = 3
} = {}) {
  const a = arena(map, training)
  const s = {
    map,
    mode: training ? 0 : mode,
    core: 0,
    areas: [],
    difficulty,
    teamSize,
    training,
    arena: a,
    nav: flow(a),
    players: [],
    events: [],
    clock: 0,
    remaining: LENGTH,
    progress: [0, 0],
    capture: 0,
    owner: -1,
    point: [0, 0],
    winner: null,
    overtime: 0,
    unlock: 5
  }
  const taken = [[], []]
  const humanSides = new Set(users.map(u => u.team))
  for (const u of users) taken[u.team].push(u.hero % 3)
  for (let id = 0; id < teamSize * 2; id++) {
    const team = id < teamSize ? 0 : 1,
      u = users.find(u => u.id === id)
    const role = [0, 1, 2].find(h => !taken[team].includes(h)) ?? id % 3
    const hero = u?.hero ?? role + (!training && Math.random() < 0.46 ? 3 : 0)
    if (!u) taken[team].push(role)
    const p = {
      id,
      team,
      hero,
      name: u?.name || botNames[id],
      bot: !u,
      kills: 0,
      assists: 0,
      deaths: 0,
      damage: 0,
      healing: 0,
      best: 0,
      streak: 0,
      shots: 0,
      hits: 0,
      objective: 0,
      lastHit: {},
      charge: training ? 100 : 0,
      dead: 0,
      killer: -1,
      level: humanSides.size === 1 && humanSides.has(team) ? 1 : difficulty
    }
    s.players.push(p)
    spawn(s, p)
    if (training && p.bot) p.name = team ? '训练机 ' + (id - 2) : '友方 ' + id
  }
  return s
}
function resetHero(s, p) {
  const h = heroes[p.hero]
  p.signal = null
  p.ai = {
    next: 0,
    side: (p.team ? -1 : 1) * (Math.random() < 0.5 ? -1 : 1),
    flank: null,
    nextJump: 0,
    pack: null
  }
  for (const t of timers) p[t] = 0
  Object.assign(p, {
    shield: 0,
    hp: h.hp,
    ammo: h.ammo,
    reload: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    moving: 0,
    grounded: true,
    dead: 0,
    lastHit: {},
    immune: s.training ? 0 : 1.5,
    killer: -1
  })
}
function spawn(s, p) {
  const sign = p.team ? -1 : 1
  Object.assign(p, {
    x: [0, -2.8, 2.8][p.id % s.teamSize] * sign,
    y: 0,
    z: sign * 22,
    yaw: p.team ? Math.PI : 0,
    pitch: 0
  })
  if (s.training) {
    p.x = [0, -7.3, 7.3, 0, -5, 5][p.id]
    p.z = [13, 8, 8, 0, -5, 4][p.id]
  }
  resetHero(s, p)
}
export function swapHero(s, p, n) {
  if (!canSwap(s, p) || !Number.isInteger(n) || !heroes[n] || p.hero === n || s.winner !== null) return
  p.hero = n
  p.charge = s.training ? 100 : 0
  if (!p.dead) {
    if (s.training) resetHero(s, p)
    else spawn(s, p)
  }
  s.events.push({ type: 'swap', id: p.id })
}
function charge(s, p, n) {
  if (p.buff || p.charge >= 100) return
  p.charge = Math.min(100, p.charge + n)
  if (p.charge === 100) s.events.push({ type: 'ready', id: p.id })
}
function heal(s, p, q, hp, passive = false) {
  if (q.dead) return
  const amount = Math.max(0, Math.min(hp, heroes[q.hero].hp - q.hp))
  q.hp += amount
  if (!passive && amount > 0.001) {
    p.healing += amount
    charge(s, p, amount * 0.043)
    if (amount >= 4) s.events.push({ type: 'heal', id: p.id, to: q.id, amount })
  }
}
function hit(s, p, q, power, crit = false) {
  if (q.immune || q.dead || power <= 0) return
  if (q.mark) power *= 1.3
  const amount = Math.min(q.hp + q.shield, power)
  const blocked = Math.min(q.shield, power)
  q.shield -= blocked
  q.hp = Math.max(0, q.hp - power + blocked)
  q.recent = 5
  q.lastHit[p.id] = s.clock
  p.damage += amount
  charge(s, p, amount * 0.061)
  s.events.push({ type: 'hit', id: p.id, to: q.id, amount, crit })
  if (q.hp <= 0) {
    q.deaths++
    q.streak = 0
    q.dead = s.training ? 2.4 : 5
    q.killer = p.id
    for (const key of timers) q[key] = 0
    q.moving = 0
    q.reload = 0
    p.kills++
    p.streak++
    p.best = Math.max(p.best, p.streak)
    const assists = []
    for (const k of Object.keys(q.lastHit))
      if (+k !== p.id && s.clock - q.lastHit[k] < 6) {
        s.players[k].assists++
        assists.push(+k)
      }
    s.events.push({ type: 'kill', id: p.id, to: q.id, assists, crit })
  }
}
function blast(s, p, center, radius, amount, push = 0) {
  const { x, y, z } = center
  s.events.push({ type: 'blast', id: p.id, x, y, z, radius })
  for (const q of s.players) {
    if (q.dead || q.team === p.team) continue
    const d = Math.hypot(q.x - x, q.y + 1 - y, q.z - z)
    if (d > radius || !visible(s.arena, x, y, z, q.x, q.y + 1, q.z)) continue
    hit(s, p, q, amount * (push ? 1 : 1 - (0.6 * d) / radius))
    if (push && !q.immune && !q.dead) {
      q.vx = ((q.x - x) * push) / (d || 1)
      q.vz = ((q.z - z) * push) / (d || 1)
      q.vy = 6
      q.stun = 0.18
    }
  }
}
function nearby(s, p, center, radius, friend = false) {
  const { x, y, z } = center
  return s.players.filter(
    q =>
      !q.dead &&
      (q.team === p.team) === friend &&
      Math.hypot(q.x - x, q.y + 1 - y, q.z - z) < radius &&
      (friend || visible(s.arena, x, y, z, q.x, q.y + 1, q.z))
  )
}
function pointAt(s, p) {
  const { x, y, z } = cast(s, p),
    [dx, dy, dz] = facing(p.yaw, p.pitch)
  return { x: x - dx * 0.1, y: y - dy * 0.1, z: z - dz * 0.1 }
}
function freeze(s, p, pos, radius, duration, power) {
  for (const q of nearby(s, p, pos, radius)) {
    if (q.immune) continue
    hit(s, p, q, power)
    if (!q.dead) q.frozen = Math.max(duration, q.frozen)
  }
  s.events.push({ type: 'frost', id: p.id, ...pos, radius })
}
function ability(s, p, k, mx, mz) {
  const h = heroes[p.hero]
  if (k === 3) {
    if (p.charge < 100 || p.buff) return
    p.charge = 0
    p.buff = [7, 8, 8, 4, 0.8, 1.2][p.hero]
    if (p.hero === 3) {
      const pos = pointAt(s, p)
      s.areas.push({ ...pos, id: p.id, left: 5, delay: 0.52 })
      s.events.push({ type: 'meteor', id: p.id, ...pos, radius: 6 })
    }
    if (p.hero === 4) freeze(s, p, { x: p.x, y: p.y + 1, z: p.z }, 9, 2.3, 110)
    if (p.hero === 5) {
      for (const q of s.players) {
        if (q.team !== p.team || alt(p, q) > 16) continue
        if (!q.dead) heal(s, p, q, 150)
        else {
          resetHero(s, q)
          q.x = p.x
          q.z = p.z
          q.y = p.y
          q.yaw = p.yaw
          q.pitch = 0
          q.immune = 1
          s.events.push({ type: 'spawn', id: q.id })
        }
      }
    }
    if (p.hero === 0) {
      p.ammo = h.ammo
      p.reload = 0
    }
    if (p.hero === 1)
      for (const q of s.players)
        if (!q.dead && q.team === p.team && alt(p, q) < 12) {
          q.shield = 250
          q.shieldTime = 8
        }
  } else {
    if (p['cd' + k]) return
    p['cd' + k] = h.skills[k][3]
    if (k === 1) {
      if (p.hero === 3) {
        p.vx = 15 * Math.sin(p.yaw)
        p.vz = 15 * Math.cos(p.yaw)
        p.vy = 10.4
        p.immune = Math.max(p.immune, 0.35)
      } else if (p.hero === 4) {
        p.ice = 2
        p.immune = 2
        p.vx = p.vz = 0
      } else if (p.hero === 5) {
        for (const q of s.players) if (!q.dead && p.team === q.team && alt(p, q) < 10) q.speedUp = 4
      } else if (p.hero === 1) {
        p.shield = Math.max(p.shield, 200)
        p.shieldTime = Math.max(4, p.shieldTime)
      } else {
        if (Math.hypot(mx, mz) < 0.2) {
          mx = -Math.sin(p.yaw)
          mz = -Math.cos(p.yaw)
        }
        const f = 1 / Math.hypot(mx, mz)
        if (p.hero === 0) {
          p.vx = mx * f * 33
          p.vz = mz * f * 33
          p.dash = 0.21
          p.immune = Math.max(p.immune, 0.24)
          p.vy = 0
        } else {
          p.vx = mx * f * 13
          p.vz = mz * f * 13
          p.vy = 12
          heal(s, p, p, 50)
        }
      }
    } else if (p.hero === 3) {
      const pos = pointAt(s, p)
      for (const q of nearby(s, p, pos, 5)) if (!q.immune) q.mark = 4
      s.events.push({ type: 'mark', id: p.id, ...pos, radius: 5 })
    } else if (p.hero === 4) {
      freeze(s, p, pointAt(s, p), 4, 1.2, 45)
    } else if (p.hero === 5) {
      const health = q => q.hp / heroes[q.hero].hp
      const target = s.players
        .filter(q => !q.dead && q !== p && p.team === q.team && alt(q, p) < 18)
        .sort((a, b) => health(a) - health(b))[0]
      if (target) heal(s, p, target, 115)
      heal(s, p, p, 115)
    } else if (p.hero === 0) {
      const { x, y, z } = cast(s, p),
        [dx, dy, dz] = facing(p.yaw, p.pitch)
      blast(s, p, { x: x - dx * 0.06, y: y - dy * 0.06, z: z - dz * 0.06 }, 5, 108)
    } else if (p.hero === 1) blast(s, p, { x: p.x, y: p.y + 1, z: p.z }, 7, 90, 19)
    else for (const q of s.players) if (q.team === p.team && alt(p, q) <= 9) heal(s, p, q, 100)
  }
  s.events.push({ type: 'ability', id: p.id, k })
}
function beginReload(s, p) {
  const h = heroes[p.hero]
  if (!p.reload && p.ammo < h.ammo && !(p.hero === 0 && p.buff)) {
    p.reload = h.reload
    s.events.push({ type: 'reload', id: p.id })
  }
}
function shoot(s, p, aimAssist, charging, carry) {
  const h = heroes[p.hero],
    boost = p.hero === 0 && p.buff
  if (p.cool || p.reload || p.ammo <= 0 || p.dash) return
  if (p.hero === 3 && !charging) {
    p.windup = Math.max(0, 0.28 - carry)
    return
  }
  if (p.windup > 0) return
  p.cool = Math.max(0, (h.interval - (p.hero === 3 ? 0.28 : 0)) * (boost ? 0.59 : 1) - carry)
  if (!boost) p.ammo--
  p.shots++
  p.flash = 0.11
  const { x, y, z, target, crit } = cast(s, p, p.hero === 2, aimAssist + (p.hero === 4 ? 0.16 : 0))
  const healing = target && target.team === p.team
  s.events.push({ type: 'shot', id: p.id, x, y, z, healing: !!healing, target: target?.id ?? -1 })
  if (target) {
    p.hits++
    if (healing) heal(s, p, target, 32)
    else {
      if (p.hero === 4 && !target.immune) target.slow = 0.5
      hit(s, p, target, h.power * (crit && p.hero !== 4 ? 1.55 : 1))
      if (p.hero === 5 && !target.immune)
        for (const q of s.players) if (q.team === p.team && alt(q, p) < 8) heal(s, p, q, 9)
    }
  }
  if (p.ammo === 0) beginReload(s, p)
}
// Tactics are planned at human reaction intervals. Movement and turning still
// use the same fixed step and collisions as the local player.
function destination(s, p) {
  const ai = p.ai,
    sign = p.team ? -1 : 1,
    role = p.hero % 3,
    t = s.clock
  const homeDist = (p.z - s.core) * sign,
    d = Math.hypot(p.x, homeDist)
  const allies = s.players.filter(q => q !== p && q.team === p.team && !q.dead)
  const holding = allies.some(q => Math.hypot(q.x, q.z - s.core) < R)
  const urgent = s.overtime > 0 || s.remaining < 10 || s.progress[1 - p.team] > 93
  const ratio = p.hp / heroes[p.hero].hp

  if (ai.flank === null) {
    // Split the opening lane. Each respawn can choose a different entrance.
    ai.flank = homeDist > 13 && Math.random() < [0.84, 0.08, 0.3][role]
  }
  if (urgent || (Math.abs(p.x) > 5.3 && homeDist < 12) || homeDist < 8) ai.flank = false

  // A wounded player near a supply route can duck out briefly. Leave the
  // objective only when someone else is holding it.
  if (urgent || ratio > 0.72 || ai.pack?.timer || ai.until < t) ai.pack = null
  if (!urgent && !ai.pack && ratio < 0.43 && (holding || d > 7) && (ai.seekAfter || 0) < t) {
    const packs = s.arena.packs.filter(k => !k.timer && !k.y && dist(k, p) < 10)
    ai.pack = packs.sort((a, b) => dist(a, p) - dist(b, p))[0]
    ai.until = t + 3
    ai.seekAfter = t + 5
  }
  if (ai.pack) return [ai.pack.x, ai.pack.z]
  // A teammate's call lasts four seconds. Do not abandon a contested
  // objective or leave it empty at the end of a round.
  if (!urgent && (holding || d > R)) {
    const call = allies
      .filter(q => q.signal?.until > t)
      .sort((a, b) => b.signal.until - a.signal.until)
      .find(q => q.signal.kind === 'group' || (role === 2 && requestedHeal(q, t)))
    if (call) {
      const point = call.signal.kind === 'group' ? call.signal : call
      const x = point.x + ai.side * (role === 1 ? 1.65 : 1.32),
        z = point.z + sign * (role === 1 ? -1.32 : 1.55)
      if (s.nav.free(x, z)) return [x, z]
      if (s.nav.free(point.x, point.z)) return [point.x, point.z]
    }
  }
  if (ai.flank) {
    const right = ai.side === sign
    const x = s.map ? (right ? 6.96 : 5.7) : right ? 5.75 : 6.26
    return [x * ai.side, (s.map ? 10.65 : 9.5) * sign]
  }

  // Front line pressures the far edge, support trails the objective, and
  // offensive players skirmish across the opposing sightline.
  const phase = t * 0.68 + (p.id % 3) * 2.4
  let x, z
  if (role === 1) {
    x = sign * Math.sin(phase) * 1.9
    z = s.core - sign * (s.mode ? 1.3 : 2.15)
  } else if (role === 2) {
    x = -ai.side * (1.65 + Math.sin(phase) * 1.6)
    z = s.core + sign * (holding && !urgent ? 4.15 : 2.83)
  } else {
    x = ai.side * (holding && !urgent ? 4.3 : 3.22)
    z = s.core + sign * (Math.sin(phase) * 2.18 + (p.hero === 3 ? 1.08 : 0))
  }
  // If the chosen location is inside a moving lane obstacle, close in.
  if (!s.nav.free(x, z)) {
    x *= 0.54
    z = s.core + (z - s.core) * 0.6
  }
  return [x, z]
}

const requestedHeal = (p, t) =>
  p.signal?.kind === 'heal' && p.signal.until > t && p.hp < heroes[p.hero].hp - 1
function plan(s, p) {
  const ai = p.ai,
    t = s.clock,
    lvl = p.level
  ai.next = t + 0.11 + Math.random() * 0.09
  let best = Infinity,
    target
  for (const q of s.players) {
    if (q === p || q.dead) continue
    const friend = q.team === p.team
    if (friend && (p.hero !== 2 || (q.hp > heroes[q.hero].hp * 0.78 && !requestedHeal(q, t)))) continue
    const d = alt(p, q)
    if (d > 32 || !visible(s.arena, p.x, eye(p), p.z, q.x, q.y + 1.25, q.z)) continue
    // A support heals injured allies before looking for a new opponent.
    const weight =
      d +
      (q.id === ai.target ? -4 : 0) +
      q.hp * 0.011 +
      (friend ? (requestedHeal(q, t) ? -17 : -11) : q.immune ? 10 : q.bot ? 0 : [3.6, 1.5, 0][lvl])
    if (weight < best) {
      best = weight
      target = q
    }
  }
  if (target?.id !== ai.target) ai.react = t + [0.54, 0.4, 0.27][lvl]
  ai.target = target?.id
  ai.aimX = (Math.random() - 0.5) * 2
  ai.aimY = (Math.random() - 0.5) * 2
  const [x, z] = destination(s, p)
  const [tx, tz] = s.nav(p.x, p.z, x, z, p.y)
  ai.tx = p.x + tx
  ai.tz = p.z + tz
  ai.waypoint = Math.hypot(ai.tx - x, ai.tz - z) > 0.1
  const moved = Math.hypot(ai.lastX - p.x, ai.lastZ - p.z)
  ai.stuck =
    !p.frozen && !p.ice && !p.stun && moved < 0.14 && Math.hypot(tx, tz) > 0.45 ? (ai.stuck || 0) + 1 : 0
  ai.lastX = p.x
  ai.lastZ = p.z
  if (ai.stuck >= 4) {
    ai.side *= -1
    ai.flank = false
    ai.pack = null
    ai.stuck = 0
    ai.tx = p.x - 0.9 * Math.sign(p.x)
    ai.tz = p.z - 0.8 * Math.sign(p.z)
    ai.escape = true
  }
}

function bot(s, p, dt) {
  const ai = p.ai,
    t = s.clock,
    id = p.id
  if (s.training) {
    if (!p.team) {
      p.hp = Math.max(40, p.hp - dt * 10)
      p.recent = 4
    }
    const x0 = [0, -7.3, 7.3, 0, -5, 5][id],
      amp = [0, 0, 0, 0, 3, 2.6][id]
    return {
      mx: clamp((x0 + Math.sin(t * 1.24 + id) * amp - p.x) * 2, -0.6, 0.6),
      mz: 0,
      yaw: p.yaw,
      pitch: 0
    }
  }
  const lvl = p.level,
    d0 = Math.hypot(p.x, p.z - s.core)
  const next = ai.next <= t
  if (next) plan(s, p)
  const q = s.players[ai.target]
  let mx = ai.tx - p.x,
    mz = ai.tz - p.z
  const l = Math.hypot(mx, mz)
  // Shorter strides keep agents from overshooting obstacle corners between plans.
  const norm = Math.max(l, 0.27)
  mx /= norm
  mz /= norm
  if (l < (ai.waypoint ? 0.055 : 0.21)) mx = mz = 0
  const out = { mx, mz, reload: !q && p.ammo < heroes[p.hero].ammo * 0.55 }
  let yaw = l > 0.2 ? Math.atan2(-mx, -mz) : p.yaw,
    pitch = 0
  if (q && !q.dead) {
    const dx = q.x - p.x,
      dz = q.z - p.z,
      d = Math.hypot(dx, dz)
    const friendly = q.team === p.team
    const spread = (friendly ? 0.021 : [0.133, 0.093, 0.064][lvl]) * Math.min(2, 12 / Math.max(4, d))
    yaw = Math.atan2(-dx, -dz) + ai.aimX * spread
    pitch = Math.atan2(q.y + 1.24 - eye(p), d) + ai.aimY * spread * 0.74
    const ready = t > ai.react && Math.abs(Math.sin((yaw - p.yaw) / 2)) < 0.13
    out.fire =
      ready &&
      (friendly || (!q.immune && Math.sin(t * 3.2 + (id % 3)) > [-0.43, -0.66, -0.83][lvl])) &&
      (p.hero !== 4 || d < 15.3)
    if (!friendly && out.fire && next) {
      if (p.hero === 0) {
        out.ult = d < 20
        out.two = d < 22
        out.one = d0 > 10 && d0 < 15 && l > 7 && !ai.pack
      } else if (p.hero === 1) {
        out.ult = d < 12 && p.shield < 60
        out.two = d < 6.5
        out.one = d < 14 && p.shield < 60 && p.charge < 100
      } else if (p.hero === 3) {
        out.one = d < 3 && d0 < 4
        out.two = d < 25
        out.ult = d < 20
      } else if (p.hero === 4) {
        out.one = p.hp < 140 && p.charge < 100
        out.ult = d < 8
        out.two = !out.one && !(out.ult && p.charge >= 100) && d < 14 && !q.frozen
      }
      if (t > ai.nextJump && p.grounded && !ai.waypoint && d < 13 && Math.random() < 0.09) {
        out.jump = true
        ai.nextJump = t + 3.4 + Math.random() * 2
      }
    }
    if (d0 < R + 0.5 && !ai.waypoint && !ai.pack) {
      const side = Math.sin(t * 2.5 + (id % 3)) * 0.52
      out.mx = mx * 0.62 + side * Math.cos(yaw)
      out.mz = mz * 0.62 - side * Math.sin(yaw)
    }
  }
  if (next && p.hero === 2) {
    const injured = s.players.filter(
      f => !f.dead && f.team === p.team && alt(f, p) < 9 && f.hp < heroes[f.hero].hp * 0.63
    )
    out.one = p.hp < 90 && p.grounded
    out.two =
      injured.length > 0 ||
      s.players.some(q => q.team === p.team && !q.dead && alt(p, q) < 9 && requestedHeal(q, t))
    out.ult = injured.length >= 2 || (!!injured.length && d0 < 8)
  }
  if (next && p.hero === 5) {
    out.one = d0 > 12
    out.two = s.players.some(
      q =>
        q.team === p.team &&
        !q.dead &&
        alt(p, q) < 17 &&
        (q.hp < heroes[q.hero].hp * 0.62 || requestedHeal(q, t))
    )
    out.ult = s.players.some(q => q.team === p.team && q.dead > 1 && alt(p, q) < 15)
  }
  if (ai.escape) {
    out.jump = true
    ai.escape = false
  }
  out.yaw = p.yaw + clamp(Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)), -dt * 8, dt * 8)
  out.pitch = p.pitch + clamp(pitch - p.pitch, -dt * 6, dt * 6)
  return out
}
function update(s, p, input, dt) {
  if (p.dead) {
    p.dead = countDown(p.dead, dt)
    if (!p.dead) {
      spawn(s, p)
      s.events.push({ type: 'spawn', id: p.id })
    }
    return
  }
  const h = heroes[p.hero]
  const dashing = p.dash > 0,
    charging = p.windup > 0
  // Preserve fractional cooldowns during sustained fire so, for example,
  // a 102 ms interval does not become 117 ms at a 60 Hz simulation rate.
  const phase = p.cool || p.windup
  const carry = phase > 0 ? Math.max(0, dt - phase) : 0
  for (const key of timers) if (p[key] > 0) p[key] = countDown(p[key], dt)
  if (dashing && !p.dash) p.vx = p.vz = 0
  if (!p.shieldTime) p.shield = 0
  if (p.reload) {
    p.reload = countDown(p.reload, dt)
    if (!p.reload) {
      p.ammo = h.ammo
      s.events.push({ type: 'loaded', id: p.id })
    }
  }
  p.yaw = input.yaw ?? p.yaw
  p.pitch = clamp(input.pitch ?? p.pitch, -1.5, 1.5)
  let mx = input.mx || 0,
    mz = input.mz || 0,
    len = Math.max(1, Math.hypot(mx, mz))
  mx /= len
  mz /= len
  if (input.one && !p.stun && !p.ice && !p.frozen) ability(s, p, 1, mx, mz)
  if (p.ice) heal(s, p, p, 80 * dt)
  if (!p.stun && !p.ice && !p.frozen) {
    if (input.ult) ability(s, p, 3, mx, mz)
    if (input.two) ability(s, p, 2, mx, mz)
    if (input.reload) beginReload(s, p)
    if (input.fire || charging) shoot(s, p, input.touch ? 0.08 : 0, charging, carry)
    if (input.jump && p.grounded && !p.jumpWait && !p.dash && p.vy <= 0) {
      p.vy = 8.4
      p.jumpWait = 0.3
      s.events.push({ type: 'jump', id: p.id })
    }
  }
  if (p.buff && p.hero === 2) {
    for (const q of s.players) if (q.team === p.team && alt(q, p) < 12) heal(s, p, q, 75 * dt)
  }
  const v = speedFor(p, input.zoom)
  p.moving = Math.hypot(mx, mz) * v
  move(s.arena, p, (mx * v + p.vx) * dt, (mz * v + p.vz) * dt, dt)
  if (!p.dash) {
    const decay = Math.exp(-dt * (p.grounded ? 13 : 4))
    p.vx *= decay
    p.vz *= decay
  }
  if (!p.pad && p.y < 0.25 && s.arena.pads.some(k => dist(k, p) < 1.08)) {
    p.vy = 15
    p.pad = 1.5
    s.events.push({ type: 'jump', id: p.id })
  }
  for (const pack of s.arena.packs)
    if (!pack.timer && alt(pack, p) < 1.35 && p.hp < h.hp) {
      pack.timer = 10
      heal(s, p, p, 120, true)
      s.events.push({ type: 'heal', id: p.id, to: p.id, amount: 120 })
    }
  if (!p.recent && !p.ice) heal(s, p, p, dt * 26, true)
  charge(s, p, dt * (s.training ? 7 : 1.22))
}
function objective(s, dt) {
  if (s.training) return
  s.unlock = Math.max(0, 5 - s.clock)
  s.remaining = Math.max(0, LENGTH - s.clock)
  if (s.unlock) return
  const count = [0, 0]
  for (const p of s.players) {
    if (!p.dead && Math.hypot(p.x, p.z - s.core) <= R && p.y < 3) {
      count[p.team]++
      p.objective += dt
      charge(s, p, 0.55 * dt)
    }
  }
  s.point = count
  const contest = count[0] && count[1]
  if (s.mode) {
    s.owner = contest ? -1 : count[0] ? 0 : count[1] ? 1 : -1
    if (s.owner >= 0) {
      const dir = s.owner === 0 ? -1 : 1
      s.core = clamp(s.core + dir * dt * (1.18 + 0.34 * count[s.owner]), -END, END)
      s.progress[s.owner] = Math.max(s.progress[s.owner], (100 * dir * s.core) / END)
      if (Math.abs(s.core) >= END) s.winner = s.owner
    }
    s.capture = -s.core / END
  } else if (!contest) {
    const team = count[0] ? 0 : count[1] ? 1 : -1
    if (team !== -1) {
      const dir = team === 0 ? 1 : -1
      s.capture = clamp(s.capture + (dir * dt * (count[team] + 2)) / 7, -1, 1)
      if (Math.abs(s.capture) === 1 && s.owner !== team) {
        s.owner = team
        s.events.push({ type: 'point', team })
      }
    } else {
      const target = [1, -1][s.owner] || 0
      s.capture += clamp(target - s.capture, -dt * 0.25, dt * 0.25)
    }
  }
  const owner = s.owner
  if (!s.mode && owner >= 0) {
    const held = s.progress[owner],
      challenged = count[1 - owner] > 0
    if (challenged && held + dt * 1.25 >= 99.99) s.overtime = 1.6
    s.progress[owner] = Math.max(held, Math.min(challenged || s.overtime > 0 ? 99.99 : 100, held + dt * 1.25))
    if (s.progress[owner] >= 100) s.winner = owner
  }
  if (s.remaining <= 0 && s.winner === null) {
    const leader = s.progress[0] > s.progress[1] ? 0 : s.progress[1] > s.progress[0] ? 1 : -1
    const challenging = leader === -1 ? count[0] + count[1] > 0 : count[1 - leader] > 0
    if (challenging && s.clock < LENGTH + 45) s.overtime = 1.6
    else if (s.overtime <= 0 || s.clock >= LENGTH + 45) s.winner = leader
  }
  if (s.overtime > 0) s.overtime = countDown(s.overtime, dt)
}
export function step(s, inputs = {}, dt = STEP) {
  if (s.winner !== null || !Number.isFinite(dt) || dt <= 0) return
  s.clock += dt
  for (const k of s.arena.packs) k.timer = countDown(k.timer, dt)
  // Alternate the first team in the update order.
  const count = s.players.length
  const first = (Math.round(s.clock / STEP) % 2) * s.teamSize
  for (let n = 0; n < count; n++) {
    const p = s.players[(n + first) % count]
    update(s, p, p.bot && !p.dead ? bot(s, p, dt) : inputs[p.id] || {}, dt)
  }
  // Gentle separation prevents teammates piling on the same spot.
  for (let i = 0; i < count; i++)
    for (let j = 0; j < i; j++) {
      const p = s.players[i],
        q = s.players[j]
      if (p.dead || q.dead || Math.abs(p.y - q.y) > 1.75) continue
      const d = dist(p, q)
      if (d < 0.88) {
        const f = 0.33 * (0.88 - d)
        // Revived allies can initially occupy exactly the same position.
        const x = d > 0.0001 ? ((p.x - q.x) * f) / d : Math.cos(i + j) * f
        const z = d > 0.0001 ? ((p.z - q.z) * f) / d : Math.sin(i + j) * f
        move(s.arena, p, x, z, 0)
        move(s.arena, q, -x, -z, 0)
      }
    }
  for (const area of s.areas) {
    area.delay -= dt
    if (area.delay <= 0 && area.left > 0) {
      const p = s.players[area.id]
      for (const q of nearby(s, p, area, 6)) hit(s, p, q, 58)
      s.events.push({ type: 'rain', x: area.x, y: area.y, z: area.z, id: p.id, radius: 6 })
      area.left--
      area.delay = 0.75
    }
  }
  s.areas = s.areas.filter(x => x.left > 0)
  objective(s, dt)
}
