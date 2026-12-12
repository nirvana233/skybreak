import * as T from 'three'
import { PI, TAU, group, mesh, Parts, rng } from './mesh.js'
import { solarSurfaces } from './city-solar-surfaces.js'

const ivory = 0xffedcc,
  limewash = 0xffdfaf,
  sand = 0xe99e6c,
  red = 0xc45a36
const umber = 0x88432f,
  copper = 0xbe7039,
  bronze = 0x714336,
  gold = 0xffb84e
const jade = 0x0d808f,
  deep = 0x184051,
  ink = 0x283746,
  ocean = 0x195c85
const sun = 0xffe49b,
  ends = [0, PI],
  sides = [PI / 2, -PI / 2],
  faces = [...ends, ...sides]

// Local wall space. +U goes right when viewing the wall, +V goes up,
// and depth projects outward from the collider. Y remains in world units.
function facade(B, paint, b, yaw) {
  const { x, z, w, d } = b,
    S = Math.sin(yaw),
    C = Math.cos(yaw),
    alongZ = Math.abs(S) > 0.5
  const span = alongZ ? d : w,
    depth = (alongZ ? w : d) * 0.5
  const X = (u, f) => x + u * C + S * (depth + f)
  const Z = (u, f) => z - u * S + C * (depth + f)
  function block(c, u, y, f, width, height, thick, tilt = 0, mode = 'base') {
    B.box(c, X(u, f), y, Z(u, f), width, height, thick, 0, -tilt, yaw, 0, mode)
  }
  function tile(i, u, y, f, width, height, tilt = 0) {
    paint.panel(i, X(u, f), y, Z(u, f), width, height, yaw, tilt)
  }
  function shade(id, y, width, reach) {
    // Double-sided canvas, visible folded hem, and copper supports.
    const base = id === 2 ? 0xad2933 : 0x006778
    const seam = (u, t) => [X(u, t * reach), y - 0.43 * t - 0.21 * Math.sin(t * PI), Z(u, t * reach)]
    const left = -width / 2,
      right = width / 2
    for (const [r, t] of [
      [0, 0.5],
      [0.5, 1]
    ]) {
      paint.quad(id, seam(left, t), seam(right, t), seam(right, r), seam(left, r), 1 - t, 1 - r)
      paint.quad(id, seam(right, t), seam(left, t), seam(left, r), seam(right, r), 1 - t, 1 - r)
    }
    block(base, 0, y - 0.46, reach, width, 0.12, 0.05)
    block(gold, 0, y - 0.413, reach, width + 0.08, 0.042, 0.08)
    const count = Math.round(width / 0.33)
    for (let i = 0; i < count; i++) {
      const a = left + (i * width) / count,
        b = a + width / count
      const tip = u => [X(u, reach + 0.036), y - 0.68, Z(u, reach + 0.036)]
      const edge = u => [X(u, reach + 0.036), y - 0.435, Z(u, reach + 0.036)]
      paint.quad(id, tip(a + 0.043), tip(b - 0.043), edge(b), edge(a), 0.063, 0.84)
    }
    for (const s of [-1, 1]) {
      const u = s * (width / 2 - 0.04)
      block(bronze, u, y - 0.83, reach / 2, 0.055, Math.hypot(0.78, reach), 0.055, -Math.atan2(reach, 0.78))
      block(copper, u, y - 1.19, 0.045, 0.14, 0.37, 0.12)
      B.orb(gold, X(u, reach), y - 0.455, Z(u, reach), 0.082, 0.082, 0.082, 7)
    }
  }
  function solar(y, width, height, projection, tilt) {
    const off = 0.057
    block(ink, 0, y, projection, width, height, 0.1, tilt)
    tile(
      4,
      0,
      y + Math.sin(tilt) * off,
      projection + Math.cos(tilt) * off,
      width - 0.025,
      height - 0.03,
      tilt
    )
  }
  return { span, X, Z, block, tile, shade, solar }
}

// A single extruded arch, with a matching inner reveal on each face.
// Haunches are confined to the upper corners of the existing gate.
function arch(B, paint, b) {
  const { w, d, b: base, h, top, x, z } = b,
    market = w < 5
  const drop = market ? 0.61 : 0.83
  const profile = new T.Shape()
  profile.moveTo(-w / 2, base - drop)
  profile.bezierCurveTo(-w * 0.45, base - 0.19, -w * 0.19, base - 0.035, 0, base)
  profile.bezierCurveTo(w * 0.19, base - 0.035, w * 0.45, base - 0.19, w / 2, base - drop)
  profile.lineTo(w / 2, top - 0.1)
  profile.lineTo(-w / 2, top - 0.1)
  profile.closePath()
  const geo = new T.ExtrudeGeometry(profile, { bevelEnabled: false, depth: d, curveSegments: 8 })
  B.part(geo, market ? red : ivory, x, 0, z - d / 2)
  const border = []
  for (let i = -8; i <= 8; i++) {
    const t = Math.abs(i) / 8,
      k = 1 - t
    const u = w * Math.sign(i) * (3 * t * k * k * 0.19 + 3 * t * t * k * 0.45 + t * t * t * 0.5)
    const y = base - (3 * t * k * k * 0.035 + 3 * t * t * k * 0.19 + t * t * t * drop)
    border.push([u, y])
  }
  const trim = new T.Shape()
  trim.moveTo(border[0][0], border[0][1] - 0.03)
  for (const [u, y] of border.slice(1)) trim.lineTo(u, y - 0.03)
  for (const [u, y] of [...border].reverse()) trim.lineTo(u, y + 0.11)
  trim.closePath()
  for (const sign of [-1, 1]) {
    const lip = new T.ExtrudeGeometry(trim, { bevelEnabled: false, depth: 0.09 })
    B.part(lip, gold, x, 0, z + sign * (d / 2 + 0.035) - 0.045)
  }
  B.box(gold, x, top - 0.136, z, w + 0.08, 0.09, d + 0.08)
  B.box(market ? ivory : deep, x, top - 0.035, z, w + 0.12, 0.14, d + 0.16)
  for (const yaw of ends) {
    const { block, tile, shade } = facade(B, paint, b, yaw)
    if (market) {
      tile(7, 0, top - 0.42, 0.008, w - 0.08, 0.43)
      if (Math.sign(Math.cos(yaw)) === Math.sign(z)) shade(b.side > 0 ? 2 : 3, top - 0.06, w + 0.02, 1.11)
    } else {
      const width = Math.min(4.2, w * 0.59)
      block(bronze, 0, base + h * 0.5, 0.026, width + 0.14, 0.94, 0.13)
      tile(6, 0, base + h * 0.5, 0.099, width, 0.86)
      for (const s of [-1, 1]) {
        const u = (s * (w + width)) / 4
        tile(7, u, base + h * 0.5, 0.009, (w - width) * 0.5 - 0.38, 0.39)
        block(gold, u, base + 0.23, 0.045, (w - width) * 0.5 - 0.34, 0.054, 0.07)
      }
    }
  }
}

function piers(B, paint, b) {
  const { x, z, w, d, h, type, side } = b,
    market = type === 'post'
  B.box(market ? limewash : ivory, x, h / 2, z, w, h, d, 0.1)
  B.box(red, x, 0.49, z, w + 0.025, 0.7, d + 0.025)
  B.box(bronze, x, 0.13, z, w + 0.13, 0.26, d + 0.13)
  B.box(gold, x, 0.838, z, w + 0.07, 0.07, d + 0.07)
  B.box(market ? red : deep, x, h - 0.48, z, w + 0.04, 0.86, d + 0.04)
  B.box(ivory, x, h - 0.055, z, w + 0.17, 0.19, d + 0.17)
  B.box(gold, x, h - 0.905, z, w + 0.16, 0.13, d + 0.16)
  for (const yaw of ends) {
    const { block, tile } = facade(B, paint, b, yaw)
    const height = h - 2.38
    block(copper, 0, h / 2, 0.033, w * 0.735, height + 0.14, 0.074)
    tile(market ? 5 : 10 + (side < 0 ? 1 : 0), 0, h / 2, 0.078, w * 0.68, height)
    tile(market ? 1 : 14, 0, h - 0.51, 0.05, w * 0.58, 0.46)
    for (const s of [-1, 1]) {
      block(bronze, s * w * 0.422, h / 2, 0.027, 0.058, h - 1.8, 0.09)
      block(sun, s * w * 0.422, h / 2 + 0.3, 0.08, 0.032, 1.07, 0.03, 0, 'lit')
    }
  }
  for (const yaw of sides) {
    const { tile, block } = facade(B, paint, b, yaw)
    tile(0, 0, h * 0.58, 0.012, d * 0.76, h * 0.38)
    tile(7, 0, h - 0.47, 0.037, d * 0.91, 0.34)
    block(sand, 0, h * 0.377, 0.035, d * 0.76, 0.096, 0.11)
  }
  if (!market) {
    B.cyl(deep, x, h + 0.13, z, w * 0.42, 0.27, w * 0.42, 10)
    B.cyl(gold, x, h + 0.328, z, w * 0.47, 0.16, w * 0.37, 10)
    B.cyl(ocean, x, h + 0.64, z, w * 0.37, 0.49, w * 0.27, 10, 0, 0, 'glass')
    B.cyl(ivory, x, h + 1.02, z, w * 0.42, 0.32, w * 0.09, 10)
    B.cyl(gold, x, h + 1.44, z, 0.075, 0.63, 0.024, 8)
  }
}

function buildings(B, paint, b) {
  const { x, z, w, d, h } = b,
    large = b.type === 'tower'
  const body = large ? limewash : ivory
  const mid = large ? 3.49 : 3.26
  // Heavy masonry plinth, recessed strip of glass, upper limewashed story.
  B.box(body, x, h * 0.5, z, w, h, d, 0.145)
  B.box(red, x, 0.693, z, w + 0.055, 1.26, d + 0.055)
  B.box(bronze, x, 0.17, z, w + 0.13, 0.34, d + 0.13)
  B.box(gold, x, 1.345, z, w + 0.09, 0.082, d + 0.09)
  B.box(large ? sand : red, x, mid, z, w + 0.1, 0.35, d + 0.1)
  B.box(ivory, x, mid + 0.18, z, w + 0.25, 0.135, d + 0.25)
  B.box(deep, x, h - 0.55, z, w + 0.034, 0.73, d + 0.034)
  B.box(gold, x, h - 0.94, z, w + 0.13, 0.1, d + 0.13)
  B.box(copper, x, h - 0.19, z, w + 0.25, 0.11, d + 0.25)
  B.box(ivory, x, h - 0.055, z, w + 0.39, 0.15, d + 0.39)
  for (const yaw of faces) {
    const { span, block, tile, shade } = facade(B, paint, b, yaw)
    const n = large ? Math.floor(span / 1.48) : 2
    const step = (span - 0.37) / n
    const central = Math.abs(yaw + (Math.sign(x) * PI) / 2) < 0.1
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * step
      tile(0, u, (h + mid - 0.72) * 0.5, 0.008, step * 0.95, h - mid - 1.43)
      block(copper, u, mid + 0.32, 0.05, step * 0.92, 0.09, 0.19)
      tile(i % 2 ? 1 : 15, u, 2.34, 0.01, step * 0.79, 1.45)
    }
    const bands = large ? 3 : 1
    for (let j = 0; j < bands; j++) {
      const unit = (span - 0.44) / bands,
        u = unit * (j - (bands - 1) / 2)
      tile(9, u, 0.84, 0.038, unit, 0.91)
      tile(7, u, h - 0.553, 0.026, unit, 0.52)
    }
    for (const side of [-1, 1]) {
      block(large ? ivory : sand, side * (span / 2 - 0.17), 2.18, 0.029, 0.22, 2.28, 0.145)
      block(copper, side * (span / 2 - 0.17), mid + 0.12, 0.065, 0.31, 0.3, 0.18)
    }
    if (central) {
      shade(x < 0 ? 2 : 3, mid + 0.19, span - 0.29, large ? 1.04 : 1.17)
      block(umber, 0, 1.474, 0.064, span - 0.21, 0.142, 0.22)
      block(ivory, 0, 1.539, 0.085, span - 0.16, 0.074, 0.244)
      if (!large) {
        // A small pierced copper lamp hangs inside the recessed stall.
        const u = span * 0.26,
          v = 2.7,
          off = 0.27
        const lamp = facade(B, paint, b, yaw)
        const X = lamp.X(u, off),
          Z = lamp.Z(u, off)
        B.cyl(bronze, X, v + 0.269, Z, 0.018, 0.53, 0.018, 5)
        B.cyl(copper, X, v + 0.114, Z, 0.106, 0.101, 0.027, 7)
        B.cyl(sun, X, v - 0.054, Z, 0.084, 0.244, 0.093, 7, 0, 0, 'lit')
        B.cyl(bronze, X, v - 0.199, Z, 0.038, 0.067, 0.116, 7)
      }
    }
  }
  if (!large) return
  // Tilted rooftop panels face toward the playable plaza.
  const yaw = -Math.sign(z) * PI * 0.5 + PI * 0.5
  for (const s of [-1, 1]) {
    const u = x + s * w * 0.225
    B.box(deep, u, h + 0.29, z, w * 0.33, 0.54, 0.38)
    B.box(gold, u, h + 0.64, z, w * 0.39, 0.19, 0.13)
    const { solar } = facade(B, paint, { ...b, x: u }, yaw + PI)
    solar(h + 0.95, w * 0.425, 2.08, -d / 2, 0.82)
  }
  for (const s of [-1, 1]) {
    const u = x + s * (w / 2 - 0.58),
      v = z + Math.sign(z) * (d / 2 - 0.74)
    B.cyl(red, u, h + 0.45, v, 0.42, 0.89, 0.37, 8)
    B.cyl(ivory, u, h + 0.97, v, 0.47, 0.23, 0.47, 8)
    B.cyl(jade, u, h + 1.34, v, 0.36, 0.55, 0.26, 8, 0, 0, 'glass')
    B.cyl(gold, u, h + 1.74, v, 0.43, 0.29, 0.06, 8)
    B.cyl(copper, u, h + 2.1, v, 0.039, 0.58, 0.018, 8)
  }
}

function equipment(B, paint, b, agave) {
  const { x, z, b: base, w, h, d, type, top } = b,
    y = base + h * 0.5
  if (type === 'crate') {
    B.box(copper, x, y, z, w, h, d, 0.14)
    for (const v of [base + 0.11, top - 0.11]) B.box(ink, x, v, z, w + 0.022, 0.19, d + 0.022)
    for (const yaw of faces) {
      const { tile, span, block } = facade(B, paint, b, yaw)
      tile(8, 0, y, 0.014, span - 0.19, h - 0.31)
      for (const s of [-1, 1]) {
        block(gold, s * (span * 0.5 - 0.097), y, 0.014, 0.095, h - 0.21, 0.069)
        block(deep, s * (span * 0.5 - 0.16), top - 0.156, 0.05, 0.22, 0.294, 0.08)
      }
    }
    paint.panel(14, x, top + 0.011, z, w - 0.3, d - 0.3, 0, PI / 2)
  } else if (type === 'planter') {
    B.box(sand, x, y, z, w, h, d, 0.135)
    B.box(bronze, x, base + 0.131, z, w + 0.036, 0.265, d + 0.036)
    B.box(red, x, top - 0.254, z, w + 0.058, 0.348, d + 0.058)
    B.box(ivory, x, top - 0.069, z, w + 0.18, 0.14, d + 0.18)
    B.box(0x6b4734, x, top + 0.012, z, w - 0.22, 0.04, d - 0.22)
    for (const yaw of faces) {
      const { tile, span } = facade(B, paint, b, yaw)
      tile(7, 0, y, 0.008, span - 0.16, h * 0.31)
    }
    const random = rng(x > 0 ? 384 : 811)
    for (let row = -1; row <= 1; row++)
      for (let i = -2; i <= 2; i++) {
        const px = x + ((i + random() * 0.38 - 0.19) * (w - 0.67)) / 4
        const pz = z + ((row + random() * 0.36 - 0.18) * (d - 0.68)) / 2
        const size = 0.51 + random() * 0.47
        agave(px, top + 0.025, pz, size, size * 0.36)
        B.orb(random() < 0.6 ? 0x994c39 : 0xbb7861, px - 0.12, top + 0.041, pz + 0.042, 0.13, 0.047, 0.083, 6)
      }
  } else if (type === 'cover') {
    B.box(base ? red : jade, x, y, z, w, h, d, 0.1)
    B.box(umber, x, base + 0.088, z, w + 0.045, 0.176, d + 0.045)
    B.box(gold, x, top - 0.16, z, w + 0.04, 0.14, d + 0.04)
    B.box(ivory, x, top - 0.046, z, w + 0.11, 0.105, d + 0.11)
    for (const yaw of w > d ? ends : sides) {
      const { span, tile, block } = facade(B, paint, b, yaw)
      tile(7, 0, y, 0.014, span - 0.45, h * 0.37)
      for (const s of [-1, 1]) block(bronze, s * (span / 2 - 0.147), y, 0.026, 0.102, h - 0.19, 0.078)
    }
  } else if (type === 'deck') {
    B.box(red, x, y, z, w, h, d, 0.076)
    B.box(umber, x, 0.15, z, w + 0.04, 0.3, d + 0.04)
    B.box(gold, x, h - 0.39, z, w + 0.067, 0.075, d + 0.067)
    B.box(deep, x, h - 0.23, z, w + 0.09, 0.27, d + 0.09)
    B.box(limewash, x, h - 0.069, z, w + 0.085, 0.138, d + 0.085)
    for (const s of [-1, 1]) {
      B.box(copper, x + s * (w / 2 - 0.23), top + 0.003, z, 0.06, 0.017, d - 0.3)
      B.box(copper, x, top + 0.004, z + s * (d / 2 - 0.23), w - 0.3, 0.017, 0.06)
    }
    for (const yaw of faces) {
      const { span, tile, block } = facade(B, paint, b, yaw)
      const n = 3,
        unit = (span - 0.36) / n
      for (let i = -1; i <= 1; i++) {
        tile(i === 0 ? 14 : 9, i * unit, h / 2 - 0.037, 0.01, unit - 0.08, h - 0.84)
        block(0xbdf9f5, i * unit, h - 0.235, 0.05, unit * 0.48, 0.056, 0.022, 0, 'lit')
      }
      for (const side of [-1, 1])
        for (const offset of [0.5, 1.5]) {
          block(sand, side * unit * offset, h / 2 - 0.04, 0.026, 0.154, h - 0.52, 0.12)
        }
    }
  } else if (type === 'edge' || type === 'end') {
    const yaw = type === 'edge' ? (-Math.sign(x) * PI) / 2 : z > 0 ? PI : 0
    const { span, block, tile } = facade(B, paint, b, yaw)
    B.box(sand, x, y, z, w, h, d)
    B.box(red, x, top - 0.3, z, w + 0.03, 0.28, d + 0.03)
    B.box(ivory, x, top - 0.074, z, w + 0.065, 0.148, d + 0.065)
    const n = Math.round(span / 5),
      unit = span / n
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * unit
      block(umber, u - unit / 2, y, 0.025, 0.11, h - 0.02, 0.085)
      tile(9, u, 0.31, 0.01, unit - 0.12, 0.54)
      block(gold, u, h - 0.248, 0.03, unit * 0.48, 0.067, 0.037)
    }
  }
}

// Each band follows the same broken outcrop silhouette so that the seam
// between two strata is watertight. The radial offsets carve overhangs.
function mesa(B, random, x, z, r, h, ratio) {
  const n = B.fast ? 9 : 15
  const rim = Array.from({ length: n }, (_, i) => {
    const t = ((i + random() * 0.37) * TAU) / n
    const q = r * (0.82 + random() * 0.24)
    return [q * Math.sin(t), random() * 0.67, q * Math.cos(t) * ratio]
  })
  const layers = [
    [-12, 1.36, 0xa44735],
    [-0.7, 1, 0xb95638],
    [0.05 * h, 0.89, 0xc96140],
    [0.26 * h, 0.87, 0xe27b4d],
    [0.29 * h, 0.81, 0xb44b34],
    [0.34 * h, 0.72, 0xa74837],
    [0.6 * h, 0.72, 0xc05e43],
    [0.63 * h, 0.75, 0xdb7248],
    [0.79 * h, 0.746, 0xc96541],
    [0.806 * h, 0.77, 0xf4894e],
    [0.93 * h, 0.78, 0xd56f41],
    [h, 0.695, 0xffb166]
  ]
  let prior
  for (const [y, radius, c] of layers) {
    const row = rim.map(([u, v, w]) => [u * radius, y + v, w * radius])
    if (prior) {
      const points = []
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n
        points.push(...prior[i], ...prior[k], ...row[k], ...prior[i], ...row[k], ...row[i])
        if (y === h) points.push(0, h + 0.38, 0, ...row[i], ...row[k])
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      B.part(geometry, c, x, 0, z, 0, 0, 0, 'base', null, 0.13)
    }
    prior = row
  }
}

// Use curved cutout ribbons for fronds. All leaves in the valley share
// the atlas and one draw, including the agaves on the playable terraces.
function garden(B, paint) {
  const random = rng(236)
  function agave(x, y, z, w, h) {
    const offset = random() * PI
    for (let i = 0; i < 3; i++) paint.panel(13, x, y + h * 0.48, z, w, h, offset + (i * PI) / 3)
  }
  function palm(x, y, z, height, lean) {
    const m = B.fast ? 7 : 11,
      r = height * 0.04
    const angle = random() * TAU,
      S = Math.sin(angle),
      C = Math.cos(angle)
    const point = t => [x + S * lean * t * t, y + height * t, z + C * lean * t * t]
    for (let i = 0; i < m; i++) {
      const t = (i + 0.5) / m
      const width = r * (1 - 0.48 * t)
      const [u, v, w] = point(t),
        tilt = Math.atan2(2 * t * lean, height)
      B.part(
        new T.CylinderGeometry(width * 0.96, width * 1.17, height / m / Math.cos(tilt) + 0.05, 7),
        i % 2 ? 0x874c33 : 0x995639,
        u,
        v,
        w,
        tilt,
        angle
      )
    }
    const [u, v, w] = point(1)
    B.orb(0x775034, u, v - 0.1, w, r * 1.35, r * 1.66, r * 1.36, 8)
    const n = B.fast ? 12 : 18,
      steps = B.fast ? 3 : 5
    for (let j = 0; j < n; j++) {
      const t = j * 2.4 + random() * 0.33,
        dx = Math.cos(t),
        dz = Math.sin(t)
      const length = height * (0.33 + random() * 0.16)
      const width = length * (0.23 + random() * 0.14)
      const lift = (j / n) * 1.45 - 0.49
      const p = (f, side) => {
        const reach = f * length * (1 - Math.max(0, lift) * 0.43)
        return [
          u + dx * reach + dz * side * width * 0.5,
          v + length * (f * lift + 1.33 * f * (1 - f)) + side * 0.07 * f,
          w + dz * reach - dx * side * width * 0.5
        ]
      }
      for (let i = 0; i < steps; i++) {
        const a = i / steps,
          b = (i + 1) / steps
        paint.quad(12, p(a, -1), p(a, 1), p(b, 1), p(b, -1), a, b)
      }
    }
  }
  return { palm, agave }
}

// A solar receiver on a split pylon. The inner copper crown turns slowly
// with the sun. Its moving mesh is independent of the static skyline.
function receiver(root, B, mats, x, z, y) {
  const yaw = Math.atan2(-x, -z),
    sn = Math.sin(yaw),
    cs = Math.cos(yaw)
  const base = y - 4.08
  B.cyl(red, x, base * 0.5 - 3, z, 3.45, base + 6, 2.36, 16)
  B.cyl(umber, x, 1.43, z, 3.04, 0.18, 3.04, 16)
  B.cyl(gold, x, 1.73, z, 2.98, 0.39, 2.95, 16)
  B.cyl(limewash, x, 2.02, z, 3.03, 0.24, 2.94, 16)
  B.cyl(deep, x, base - 1.33, z, 2.61, 2.4, 2.47, 16)
  B.cyl(ivory, x, base - 2.64, z, 2.81, 0.32, 2.77, 16)
  B.cyl(gold, x, base - 0.45, z, 2.53, 0.086, 2.53, 16)
  for (let j = 0; j < 12; j++) {
    const a = (j * PI) / 6
    const u = Math.sin(a),
      v = Math.cos(a)
    B.box(copper, x + u * 2.67, 3.9, z + v * 2.67, 0.23, 3.59, 0.37, 0, -0.077, a)
    B.box(ivory, x + u * 2.52, base - 1.33, z + v * 2.52, 0.105, 2.32, 0.17, 0, -0.062, a)
  }
  B.cyl(gold, x, base, z, 2.53, 0.38, 2.53, 10)
  B.cyl(deep, x, base + 0.3, z, 2.4, 0.34, 2.4, 10)
  B.cyl(ivory, x, base + 0.59, z, 2.34, 0.52, 1.78, 10)
  for (const s of [-1, 1]) {
    const U = d => x + s * d * cs,
      V = d => z - s * d * sn
    B.box(ivory, U(2.15), y - 1.82, V(2.15), 0.7, 5.24, 1.1, 0, 0, yaw, -s * 0.474)
    B.box(
      gold,
      U(2.15) + sn * 0.568,
      y - 1.82,
      V(2.15) + cs * 0.568,
      0.24,
      5.24,
      0.071,
      0,
      0,
      yaw,
      -s * 0.474
    )
    B.cyl(copper, U(3.1), y + 0.1, V(3.1), 0.53, 0.48, 0.53, 10)
    B.cyl(ivory, U(3.1), y + 1.51, V(3.1), 0.4, 2.79, 0.04, 10)
    B.cyl(gold, U(3.1), y + 3.02, V(3.1), 0.068, 0.64, 0.017, 8)
  }
  B.box(deep, x, y, z, 6.31, 0.2, 0.2, 0, 0, yaw)
  B.ring(ivory, x, y, z, 2.71, 0.147, 0, yaw, 0, 'base', 44)
  B.ring(gold, x, y, z, 2.56, 0.087, 0, yaw, 0, 'base', 44)
  B.ring(0x72fcff, x, y, z, 2.47, 0.033, 0, yaw, 0, 'lit', 40)
  const anchor = group(root, x, y, z)
  anchor.rotation.y = yaw
  const rotor = group(anchor),
    C = new Parts(rotor, { ...mats, world: false })
  C.ring(gold, 0, 0, 0.11, 1.44, 0.12, 0, 0, 0, 'base', 32)
  C.ring(0xffe5a4, 0, 0, 0.12, 1.31, 0.065, 0, 0, 0, 'lit', 30)
  C.orb(0x1a99ab, 0, 0, 0.12, 1.28, 1.28, 0.42, 18, 0, 0, 'glass')
  C.orb(0xaafcff, 0, 0, 0.33, 0.72, 0.72, 0.287, 14, 0, 0, 'lit')
  for (let j = 0; j < 16; j++) {
    const a = (j * PI) / 8,
      r = j % 2 ? 1.8 : 1.945
    C.cyl(
      j % 2 ? ivory : gold,
      Math.cos(a) * r,
      Math.sin(a) * r,
      0.124,
      0.215,
      j % 2 ? 0.64 : 1,
      0.016,
      5,
      0,
      a - PI / 2
    )
  }
  C.finish(false)
  return rotor
}

function outskirts(root, B, paint, mats, plants) {
  const random = rng(419),
    rotors = []
  for (const s of [-1, 1]) {
    // Keep the southwestern view open for the setting sun and the
    // opposing vista open for the city on the rim in the panorama.
    for (const [x, z, r, h, d] of [
      [23.2, -13, 3.8, 2.24, 1.52],
      [23.8, 15.9, 4, 3.94, 1.41],
      [24.1, 22.8, 4.4, 6.34, 1.15],
      [29, 24, 4, 11, 1.19],
      [28, -22, 5.85, 8.53, 1.2],
      [31, -18, 3.37, 11, 1.16],
      [29, -1, 3.4, 5.1, 1.08],
      [20.9, 1, 2.18, 1.1, 1.66],
      [15, 31.1, 3.56, 4.8, 1],
      [8.3, 30.27, 3.42, 2.6, 1.14],
      [-13, 31, 4.2, 3.56, 0.96],
      [-15, 36, 4.1, 9.76, 1.13]
    ])
      mesa(B, random, x * s, z * s, r, h, d)
    for (const [x, y, z, h, lean] of [
      [20.3, 1.17, 1.14, 4.14, 0.48],
      [21.35, 1.17, -0.16, 5.44, 0.86],
      [21.15, 2.33, -12.84, 5.13, 0.62],
      [22.95, 2.33, -10.07, 3.93, 0.47],
      [21.87, 3.88, 16.41, 5.27, 0.49],
      [-11.9, 3.4, 29.4, 4.18, 0.46],
      [6.87, 2.41, 30.1, 5.44, 0.61],
      [8.1, 2.42, 28.72, 3.71, 0.35]
    ]) {
      plants.palm(x * s, y - 0.35, z * s, h, lean)
      for (let i = 0; i < 4; i++)
        plants.agave(x * s + random() * 1.2 - 0.6, y + 0.31, z * s + random() - 0.5, 1.23, 0.77)
    }
    rotors.push(receiver(root, B, mats, s * 25.7, s * 11.28, 12.26))
    // Low arrays of photovoltaic glass along the western canyon ledge.
    for (let j = 0; j < 4; j++) {
      const x = s * 24,
        z = s * (-3.74 - j * 2.27)
      const { solar } = facade(B, paint, { x, z, w: 2, d: 2 }, -s * PI * 0.5)
      B.cyl(copper, x, -1.8, z, 0.26, 8.76, 0.18, 7)
      B.box(ivory, x + s * 0.17, 2.607, z, 0.46, 0.34, 1.59)
      solar(2.95, 2.18, 2.86, -1, 0.98)
    }
    for (const y of [0.45, 1.02]) B.box(y > 1 ? ivory : umber, 24 * s, y, -7 * s, 1.66, 0.44, 10.52)
  }
  return rotors
}

// Fabric festival streamers over the two market approaches. The cable
// and sockets are static, while the small fabric batch moves in the wind.
function streamers(root, B, a) {
  const positions = [],
    colors = [],
    indices = [],
    wind = []
  const palette = [0xf05b35, 0xffbb3e, 0x14b1b0, 0xffefc5]
  for (const s of [-1, 1]) {
    const left = a.boxes.find(b => b.type === 'hab' && b.z * s > 0)
    const right = a.boxes.find(b => b.type === 'post' && b.z * s > 0)
    if (!left || !right) continue
    const u = left.x + s * (left.w / 2 - 0.24),
      v = left.z + s * (left.d / 2 - 0.24)
    const dx = right.x - u,
      dz = right.z - v,
      L = Math.hypot(dx, dz)
    const point = t => [
      u + dx * t,
      left.top + 0.46 + (right.top - left.top) * t - 2.8 * t * (1 - t),
      v + dz * t
    ]
    for (const t of [0, 1]) {
      const [x, y, z] = point(t)
      B.cyl(bronze, x, y - 0.19, z, 0.063, 0.58, 0.047, 8)
      B.orb(gold, x, y + 0.12, z, 0.114, 0.114, 0.114, 7)
    }
    const count = 14
    for (let i = 0; i < count; i++) {
      const t = i / count,
        k = (i + 1) / count
      const [x, y, z] = point(t),
        [xx, yy, zz] = point(k)
      B.box(
        umber,
        (x + xx) / 2,
        (y + yy) / 2,
        (z + zz) / 2,
        L / count + 0.028,
        0.026,
        0.026,
        0,
        0,
        Math.atan2(-dz, dx),
        Math.atan2(yy - y, L / count)
      )
      if (i === 0 || i === count - 1) continue
      const base = positions.length / 3
      const col = new T.Color(palette[i % 4])
      for (const [j, r] of [
        [0.1, 0],
        [0.9, 0],
        [0.66, 1],
        [0.34, 1]
      ]) {
        const [ax, ay, az] = point((i + j) / count)
        positions.push(ax, ay - r * (i % 2 ? 0.62 : 0.48), az)
        colors.push(col.r, col.g, col.b)
        wind.push(r)
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  }
  if (!indices.length) return
  const g = new T.BufferGeometry()
  const attribute = new T.Float32BufferAttribute(positions, 3)
  attribute.setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', attribute)
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  mesh(root, g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  return t => {
    for (let i = 0; i < wind.length; i++) {
      if (!wind[i]) continue
      const z = positions[3 * i + 2],
        phase = positions[3 * i] * 1.68 + t * 2.42
      attribute.setZ(i, z + 0.072 + 0.085 * Math.sin(phase) + 0.033 * Math.sin(phase * 2.31))
    }
    attribute.needsUpdate = true
  }
}

export function solaris(scene, a, mats) {
  const root = group(scene),
    B = new Parts(root, mats, 0.24)
  const landscape = new Parts(root, { ...mats, world: false }, 0.24)
  const paint = solarSurfaces(root, !!a.mode, B.fast)
  const plants = garden(landscape, paint)
  for (const b of a.boxes) {
    if (b.type === 'tower' || b.type === 'hab') buildings(B, paint, b)
    else if (b.type === 'gate' || b.type === 'post') piers(B, paint, b)
    else if (b.type === 'arch') arch(B, paint, b)
    else equipment(B, paint, b, plants.agave)
  }
  const rotors = outskirts(root, landscape, paint, mats, plants)
  const breeze = streamers(root, B, a)
  B.finish()
  landscape.finish(false)
  paint.finish()
  return (s, t) => {
    for (const rotor of rotors) rotor.rotation.z = t * 0.065
    breeze?.(t)
  }
}
