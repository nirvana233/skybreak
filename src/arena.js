import { clamp } from './data.js'
export const W = 18,
  D = 26,
  R = 5.3
export function arena(map = 0, training = false) {
  const boxes = [],
    ramps = [],
    packs = [],
    pads = []
  const box = (type, x, z, w, d, h, b = 0, side = 1) => {
    boxes.push({
      type,
      x,
      z,
      w,
      d,
      h,
      b,
      side,
      x0: x - w / 2,
      x1: x + w / 2,
      z0: z - d / 2,
      z1: z + d / 2,
      top: b + h
    })
  }
  const ramp = (x, z, w, d, h, sign) => ramps.push({ x, z, w, d, h, sign })
  for (const s of [1, -1]) {
    box('end', 0, s * 26.4, 36.8, 0.8, 1.3)
    box('edge', s * 18.4, 0, 0.8, 52, 1)
    if (training) {
      for (const q of [-1, 1]) box('tower', s * 14.6, q * 11, 5, 6, 6.4, 0, q)
      box('planter', s * 6, 16, 3.6, 1.6, 1.05)
      box('crate', s * 9, -6, 2, 2, 1.85)
      box('deck', s * 13, 0, 7, 12, 2.8)
      ramp(s * 13, 7, 5, 2, 2.8, 1)
      pads.push({ x: s * 8, z: 2 })
      box('gate', s * 8, -17, 2.8, 2.8, 7, 0, s)
      continue
    }
    // Rotational symmetry keeps travel times identical for the two teams.
    const add = (t, x, z, w, d, h, b = 0) => box(t, s * x, s * z, w, d, h, b, s)
    for (const l of [-1, 1]) {
      add('tower', l * 10.8, 20.8, 6.4, 8, 7.1)
      add('gate', l * 4.9, 17.2, 1.65, 2.2, 5.65)
    }
    add('arch', 0, 17.2, 8.3, 2, 1.35, 4.38)
    if (map === 0) {
      add('planter', -3.45, 11.75, 4.1, 2.25, 1.12)
      add('crate', 3.65, 9.3, 2.35, 2.35, 2.12)
      add('hab', 9.45, 9.25, 5.6, 5.8, 4.65)
      add('post', -7.4, 6.7, 2.7, 3.1, 4.35)
      add('deck', 14.4, 0, 7.2, 9, 2.65)
      for (const q of [-1, 1]) ramp(s * 15, q * 7.8, 5.8, 6.6, 2.65, q)
      add('cover', 11.1, 2.35, 0.7, 3.75, 1.1, 2.65)
      add('cover', -5.6, 1.9, 1.1, 3, 1.38)
      add('crate', -9.9, 12.8, 2.2, 2.2, 2.1)
      pads.push({ x: s * 9.35, z: -s * 2.5 })
      packs.push({ x: s * 14.8, y: 2.65, z: 0, timer: 0 }, { x: s * 4.9, y: 0, z: s * 13.9, timer: 0 })
    } else if (map === 2) {
      // Solaris. The two terraces face across a sunken crossing. The ramp
      // approaches leave a continuous outer path for players who stay low.
      add('deck', 12.6, 3.2, 6.2, 5.4, 3.45)
      add('cover', 10.04, 3.15, 0.92, 2.55, 0.99, 3.45)
      ramp(13 * s, 9.25 * s, 3.8, 6.7, 3.45, s)
      box('deck', -12.6 * s, 7.65 * s, 6, 4.8, 2.15, 0, -s)
      add('cover', -10.15, 7.4, 0.92, 2.4, 1.02, 2.15)
      ramp(-12.6 * s, 12.25 * s, 4, 4.4, 2.15, s)
      pads.push({ x: 12.2 * s, z: -2.25 * s })
      packs.push({ x: 12.6 * s, y: 3.45, z: 3.5 * s, timer: 0 }, { x: -6.25 * s, y: 0, z: 8.3 * s, timer: 0 })

      // The arcade frames a narrower entrance than the route through spawn.
      for (const x of [3.6, 8.5]) add('post', x, 7.8, 1.6, 1.8, 5.26)
      add('arch', 6.05, 7.8, 3.5, 1.6, 1.08, 4.18)
      box('hab', -7 * s, 3.025 * s, 3.2, 2.8, 6.7, 0, -s)
      add('planter', -2.85, 10.1, 2.5, 2, 1.14)
      add('crate', 4.8, 13.1, 2, 2, 2.16)
      add('cover', 4.7, -1.075, 2.3, 1.1, 1.22)
    } else {
      add('hab', -9.1, 11.9, 5.3, 5.4, 6.1)
      add('deck', 11.9, 6.4, 8.4, 6.6, 3.2)
      add('cover', 8.2, 7.4, 1, 4.4, 1.1, 3.2)
      ramp(12.4 * s, 12.85 * s, 5.3, 6.3, 3.2, s)
      add('post', 15, 0, 4.5, 4, 6)
      add('crate', 5.3, 12.6, 2.45, 2.45, 2)
      add('planter', -3.9, 8.1, 3.3, 1.6, 1.25)
      add('crate', -8.5, 3.4, 2, 2, 2.1)
      add('cover', 4.4, 4, 3, 1.35, 1.5)
      add('post', -6.9, -0.7, 1.55, 1.55, 3.9)
      pads.push({ x: 9.9 * s, z: 1.65 * s }, { x: 6.5 * s, z: 8.65 * s })
      packs.push({ x: 12 * s, y: 3.2, z: 6.2 * s, timer: 0 }, { x: -12.95 * s, y: 0, z: 10 * s, timer: 0 })
    }
  }
  if (training) {
    box('arch', 0, -17, 14, 2.8, 1.5, 5.5)
    packs.push({ x: 0, y: 0, z: 21, timer: 0 })
  }
  return { boxes, ramps, packs, pads, map, training }
}
export function rampHeight(a, x, z, r = 0) {
  let y = 0
  for (const l of a.ramps)
    if (Math.abs(l.x - x) < l.w * 0.5 + r && Math.abs(l.z - z) < l.d * 0.5 + r)
      y = Math.max(y, l.h * clamp(0.5 - ((z - l.z) * l.sign) / l.d, 0, 1))
  return y
}
export function ground(a, x, z, y, r = 0.36) {
  let floor = rampHeight(a, x, z, r)
  for (const b of a.boxes) {
    if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.top <= y + 0.38)
      floor = Math.max(floor, b.top)
  }
  return floor
}
export function move(a, p, dx, dz, dt) {
  const r = 0.4,
    ht = 1.88
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.24))
  for (let k = 0; k < count; k++) {
    for (let axis = 0; axis < 2; axis++) {
      const x = p.x + (axis ? 0 : dx / count),
        z = p.z + (axis ? dz / count : 0)
      if (Math.abs(x) > W - r || Math.abs(z) > D - r) continue
      const level = Math.max(p.y, rampHeight(a, x, z, r))
      if (level > p.y + 0.38) continue
      if (
        !a.boxes.some(
          b =>
            x > b.x0 - r &&
            x < b.x1 + r &&
            z > b.z0 - r &&
            z < b.z1 + r &&
            b.top > level + 0.38 &&
            b.b < level + ht
        )
      ) {
        p.x = x
        p.z = z
        if (level > p.y) p.y = level
      }
    }
  }
  const floor = ground(a, p.x, p.z, p.y, r)
  p.vy -= 23 * dt
  const next = p.y + p.vy * dt
  if (p.vy > 0) {
    for (const b of a.boxes)
      if (
        p.x > b.x0 - r &&
        p.x < b.x1 + r &&
        p.z > b.z0 - r &&
        p.z < b.z1 + r &&
        b.b >= p.y + ht &&
        next + ht > b.b
      ) {
        p.vy = 0
        p.y = b.b - ht
        return
      }
  }
  p.grounded = next <= floor + 0.001 || (p.grounded && p.vy <= 0 && p.y - floor <= 0.38)
  if (p.grounded) {
    p.vy = 0
    p.y = floor
  } else p.y = next
}
// Ray distances for collision and line of sight are shared by the renderer and server.
export function trace(a, x, y, z, dx, dy, dz, limit = 90) {
  const ix = 1 / (dx || 1e-10),
    iy = 1 / (dy || 1e-10),
    iz = 1 / (dz || 1e-10)
  let t = dy < 0 ? Math.min(limit, -y * iy) : limit
  for (const b of a.boxes) {
    const lx = (b.x0 - x) * ix,
      hx = (b.x1 - x) * ix
    const lz = (b.z0 - z) * iz,
      hz = (b.z1 - z) * iz
    const ly = (b.b - y) * iy,
      hy = (b.top - y) * iy
    const enter = Math.max(Math.min(lx, hx), Math.min(lz, hz), Math.min(ly, hy), 0)
    if (enter < t && Math.min(Math.max(lx, hx), Math.max(lz, hz), Math.max(ly, hy)) >= enter) t = enter
  }
  for (const r of a.ramps) {
    const slope = (r.h * r.sign) / r.d
    const dist = (r.h * 0.5 - (z - r.z) * slope - y) / (dy + dz * slope)
    if (
      dist >= 0 &&
      dist < t &&
      Math.abs(x + dx * dist - r.x) <= r.w / 2 &&
      Math.abs(z + dz * dist - r.z) <= r.d / 2
    )
      t = dist
  }
  return t
}
export function visible(a, x, y, z, tx, ty, tz) {
  const dx = tx - x,
    dy = ty - y,
    dz = tz - z,
    d = Math.hypot(dx, dy, dz)
  return d < 0.01 || trace(a, x, y, z, dx / d, dy / d, dz / d, d) >= d - 0.035
}
// A visibility graph around solid corners. Only its endpoints change when the
// core advances, or when an agent decides to visit a pack or take a side lane.
const graphs = new WeakMap()
export function flow(a) {
  if (graphs.has(a)) return graphs.get(a)
  const padding = 0.43
  // Decks can be reached by a jump pad or knockback. Route their occupants
  // around the raised railing before switching back to the ground network.
  const decks = a.boxes.filter(b => b.type === 'deck')
  const railing = a.boxes.filter(b => b.type === 'cover' && b.b > 0)
  const upstairs = railing.length ? flow({ boxes: railing.map(b => ({ ...b, b: 0 })), ramps: [] }) : null
  const bounds = (x, z, w, d) => ({
    left: x - w / 2 - padding,
    right: x + w / 2 + padding,
    near: z - d / 2 - padding,
    far: z + d / 2 + padding
  })
  const blocks = a.boxes
    .filter(b => b.b < 2 && b.type !== 'edge' && b.type !== 'end')
    .map(b => bounds(b.x, b.z, b.w, b.d))
  for (const r of a.ramps) blocks.push(bounds(r.x, r.z, r.w, r.d))
  const free = (x, z) =>
    Math.abs(x) <= W - padding &&
    Math.abs(z) <= D - padding &&
    !blocks.some(b => x > b.left && x < b.right && z > b.near && z < b.far)
  function clear(x, z, tx, tz) {
    const sx = 1 / (tx - x || 1e-9),
      sz = 1 / (tz - z || 1e-9)
    for (const b of blocks) {
      const left = (b.left - x) * sx,
        right = (b.right - x) * sx,
        near = (b.near - z) * sz,
        far = (b.far - z) * sz
      const enter = Math.max(0, Math.min(left, right), Math.min(near, far))
      const exit = Math.min(1, Math.max(left, right), Math.max(near, far))
      if (enter < exit) return false
    }
    return true
  }
  const nodes = []
  for (const b of blocks)
    for (const x of [b.left - 0.2, b.right + 0.2]) {
      for (const z of [b.near - 0.2, b.far + 0.2]) if (free(x, z)) nodes.push({ x, z })
    }
  const n = nodes.length
  const costs = nodes.map((a, i) =>
    Float32Array.from(nodes, (b, j) =>
      i === j ? 0 : clear(a.x, a.z, b.x, b.z) ? Math.hypot(b.x - a.x, b.z - a.z) : Infinity
    )
  )
  for (let k = 0; k < n; k++)
    for (const dist of costs) {
      const row = costs[k],
        d = dist[k]
      if (!Number.isFinite(d)) continue
      for (let j = 0; j < n; j++) if (d + row[j] < dist[j]) dist[j] = d + row[j]
    }
  // Recover from knockbacks close to walls; intended goals can also drift
  // inside cover as the escort route advances.
  function project(x, z) {
    x = clamp(x, -W + 0.54, W - 0.54)
    z = clamp(z, -D + 0.54, D - 0.54)
    if (free(x, z)) return { x, z }
    let best = Infinity,
      result
    function consider(cx, cz) {
      const d = (cx - x) ** 2 + (cz - z) ** 2
      if (d < best && free(cx, cz)) {
        best = d
        result = { x: cx, z: cz }
      }
    }
    for (const b of blocks) {
      if (x <= b.left || x >= b.right || z <= b.near || z >= b.far) continue
      consider(b.left - 0.09, z)
      consider(b.right + 0.09, z)
      consider(x, b.near - 0.09)
      consider(x, b.far + 0.09)
    }
    if (!result) for (const node of nodes) consider(node.x, node.z)
    return result || { x: 0, z: 0 }
  }
  const from = new Float32Array(n),
    to = new Float32Array(n)
  function route(x, z, gx, gz, y) {
    if (
      upstairs &&
      decks.some(
        d =>
          x > d.x0 - 0.4 &&
          x < d.x1 + 0.4 &&
          z > d.z0 - 0.4 &&
          z < d.z1 + 0.4 &&
          (y == null || y >= d.top - 0.38)
      )
    ) {
      return upstairs(x, z, gx, gz)
    }
    if (!free(x, z)) {
      const start = project(x, z)
      return [start.x - x, start.z - z]
    }
    const goal = project(gx, gz)
    if (clear(x, z, goal.x, goal.z)) return [goal.x - x, goal.z - z]
    for (let i = 0; i < n; i++) {
      const p = nodes[i]
      from[i] = clear(x, z, p.x, p.z) ? Math.hypot(x - p.x, z - p.z) : Infinity
      to[i] = clear(goal.x, goal.z, p.x, p.z) ? Math.hypot(goal.x - p.x, goal.z - p.z) : Infinity
    }
    let best = Infinity,
      next = goal
    for (let i = 0; i < n; i++) {
      if (from[i] < 0.04 || from[i] > best) continue
      const row = costs[i]
      for (let j = 0; j < n; j++) {
        const d = from[i] + row[j] + to[j]
        if (d < best) {
          best = d
          next = nodes[i]
        }
      }
    }
    return [next.x - x, next.z - z]
  }
  route.clear = clear
  route.free = free
  graphs.set(a, route)
  return route
}
