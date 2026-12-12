import * as T from 'three'
import { garden } from './city-garden.js'
import { panels } from './city-graphics.js'
import { observatory } from './city-observatory.js'
import { solaris } from './city-solaris.js'
import { PI, TAU, mesh, group, Parts, texture, basic, rng } from './mesh.js'

const dark = 0x263b59,
  navy = 0x3d5373,
  steel = 0x7e96af,
  light = 0xdae5ef,
  white = 0xfffbef,
  orange = 0xff7923
const cyan = 0x72faff
function sign(text, ink, bg = '', aspect = 3) {
  const map = texture(512, 512 / aspect, (c, w, h) => {
    c.fillStyle = bg || 'transparent'
    c.fillRect(0, 0, w, h)
    c.fillStyle = ink
    c.font = 'italic 900 ' + Math.min(h * 0.86, (w / text.length) * 1.38) + 'px Orbitron,Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, w / 2, h * 0.53, w * 0.94)
  })
  return basic(0xffffff, {
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  })
}
function banner(color) {
  const map = texture(256, 768, (c, w, h) => {
    c.fillStyle = color
    c.fillRect(0, 0, w, h)
    const grad = c.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, '#00032552')
    grad.addColorStop(0.44, '#ffffff11')
    grad.addColorStop(0.83, '#40102833')
    grad.addColorStop(1, '#fff2')
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#fff'
    c.lineWidth = 5
    c.strokeRect(16, -6, 224, 750)
    c.translate(128, 267)
    c.scale(1.92, 1.92)
    c.translate(-54, -44)
    c.fillStyle = '#fff'
    c.fill(
      new Path2D(
        'M54 1 77 41 63 41 54 25 44 42 30 42Z M0 17 28 23 50 57 42 69 19 40 11 38ZM108 17 80 23 58 57 66 69 89 40 97 38ZM16 50 33 56 44 75 54 60 64 75 75 56 92 50 67 86 54 79 41 86Z'
      )
    )
    c.fillRect(52, 107, 4, 70)
  })
  return new T.MeshLambertMaterial({ map, side: T.DoubleSide })
}
function plane(parent, mat, x, y, z, w, h, yaw = 0) {
  const o = mesh(parent, new T.PlaneGeometry(w, h), mat, x, y, z)
  o.rotation.y = yaw
  return o
}
export function city(scene, a, mats) {
  if (a.map === 2) return solaris(scene, a, mats)
  const night = !!a.map,
    rand = rng(54),
    outer = group(scene)
  const enamel = night ? 0xbbc9da : 0xf7f1df
  const accent = night ? 0x7863da : orange,
    glow = night ? 0x70ffff : 0xf9f5dc
  const glass = night ? 0x273558 : 0x246992
  const terminal = sign(a.training ? 'SKYBREAK' : night ? 'AURORA' : 'AEROPORT', '#eefeff', undefined, 6)
  const flag = [banner(night ? '#754ef6' : '#f66719'), banner(night ? '#008ab9' : '#0077ba')]
  const flags = []
  function pennant(x, y, z, w, h, rot, k) {
    const geo = new T.PlaneGeometry(w, h, 8, 12)
    const obj = mesh(outer, geo, flag[k], x, y - h / 2, z)
    obj.rotation.y = rot
    flags.push({ obj, source: geo.attributes.position.array.slice(), w, h })
  }
  const B = new Parts(outer, mats, 0.26)
  const pane = (x, y, z, w, h, d, c = glass) => B.box(c, x, y, z, w, h, d, 0, 0, 0, 0, 'glass')
  const lamp = (x, y, z, w, h, d, c = glow) => B.box(c, x, y, z, w, h, d, 0, 0, 0, 0, 'lit')
  const plants = garden(outer, B, night)
  const { tree, shrub } = plants
  const graphics = panels(outer, night, !!a.mode)
  const polar = night ? observatory(outer, B, mats) : null
  function dome(x, y, z, r) {
    B.cyl(white, x, y, z, r, 0.4, r, 28)
    B.cyl(navy, x, y + 0.24, z, r * 1.04, 0.13, r * 1.04, 28)
    B.orb(0x1984bb, x, y + 0.17, z, r, 0.91 * r, r, 24, 0, 0, 'glass')
    for (let k = 0; k < 6; k++)
      B.ring(light, x, y + 0.21, z, r * 0.963, 0.036, 0, (PI * k) / 6, 0, 'base', 28, PI)
    B.cyl(accent, x, y + 0.94 * r, z, r * 0.155, 0.42, r * 0.08, 12)
    B.cyl(white, x, y + 1.26 * r, z, 0.06, 0.6 * r, 0.03, 8)
  }
  function roof(x, y, z, w, d) {
    B.box(navy, x, y - 0.27, z, w + 0.14, 0.23, d + 0.14)
    B.box(white, x, y - 0.06, z, w + 0.29, 0.22, d + 0.29, 0.06)
    B.box(steel, x, y + 0.065, z, w + 0.16, 0.05, d + 0.16)
    lamp(x, y - 0.24, z, w + 0.17, 0.047, d + 0.17, night ? cyan : 0xffe2a1)
  }
  function tower(x, y, z, h, r) {
    // Tapered blades echo the silhouette of the distant floating city.
    B.cyl(enamel, x, y + h * 0.245, z, r, h * 0.49, r * 0.94, 16)
    B.cyl(glass, x, y + h * 0.61, z, r * 0.91, h * 0.37, r * 0.58, 16, 0, 0, 'glass')
    B.cyl(0x1f77a5, x, y + h * 0.866, z, r * 0.58, h * 0.176, 0.04, 16, 0, 0, 'glass')
    for (const l of [0.41, 0.5, 0.585, 0.674, 0.77]) {
      const w = r * (1.01 - (l - 0.41) * 0.99)
      B.cyl(light, x, y + h * l, z, w, 0.13, w, 16)
      B.cyl(0x97ecff, x, y + h * l + 0.092, z, w * 0.994, 0.06, w * 0.994, 16, 0, 0, 'lit')
    }
    const geometry = new T.BufferGeometry(),
      positions = [],
      triangles = []
    const sections = [
      [0.385, 0.81, 0.21, 0.102],
      [0.53, 0.948, 0.19, 0.14],
      [0.665, 0.79, 0.129, 0.118],
      [0.81, 0.65, 0.106, 0.113],
      [0.9, 0.49, 0.089, 0.082],
      [1.008, 0.142, 0.018, 0.013]
    ]
    for (const [elevation, offset, s, t] of sections) {
      const i = positions.length / 3
      for (const [u, v] of [
        [-1, 0],
        [-0.68, 0.8],
        [0.68, 0.8],
        [1, 0],
        [0.68, -0.8],
        [-0.68, -0.8]
      ])
        positions.push(u * s * r, elevation * h, (offset + v * t) * r)
      if (!i) continue
      for (let j = 0; j < 6; j++) {
        const a = i + j,
          b = i + ((j + 1) % 6)
        triangles.push(a - 6, b - 6, b, a - 6, b, a)
      }
    }
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setIndex(triangles)
    geometry.computeVertexNormals()
    for (let k = 0; k < 8; k++) {
      const t = (TAU * k) / 8
      B.part(geometry, white, x, y, z, 0, t, 0, 'base', [1, k % 2 === 0 ? 1 : 0.91, 1])
    }
    B.cyl(orange, x, y + h * 0.97, z, r * 0.15, h * 0.055, r * 0.09, 10)
    B.cyl(white, x, y + h * 1.024, z, 0.07, h * 0.095, 0.02, 6)
  }
  for (const b of a.boxes) {
    const { x, z, w, d, h, b: y, top, type, side } = b
    const trim = side > 0 ? 0x117dc6 : 0xde5433
    if (type === 'edge' || type === 'end') {
      B.box(steel, x, h * 0.3, z, w, h * 0.6, d)
      B.box(enamel, x, h * 0.58, z, w + 0.024, h * 0.44, d + 0.024)
      B.box(navy, x, h * 0.84, z, w + 0.05, 0.09, d + 0.05)
      B.box(light, x, h - 0.05, z, w + 0.09, 0.1, d + 0.09)
      const edge = type === 'edge'
      for (let k = -1; k <= 1; k += 0.125) {
        const X = edge ? x : k * 17.5,
          Z = edge ? k * 25.5 : z
        B.box(white, X, h * 0.48, Z, edge ? 1 : 0.32, h, 0.32 + (edge ? 0 : 0.68))
        lamp(X, h * 0.88, Z, edge ? 1.01 : 0.17, 0.08, edge ? 0.17 : 1.01, cyan)
      }
    }
    if (type === 'crate') {
      B.box(dark, x, h / 2, z, w - 0.06, h - 0.05, d - 0.06, 0.1)
      B.box(navy, x, h / 2, z, w, h * 0.76, d, 0.16)
      for (const k of [-1, 1]) {
        graphics.wall(b, 2, h * 0.5, w - 0.54, h - 0.43, 0.014, 0, k)
        graphics.wall(b, 2, h * 0.5, d - 0.54, h - 0.43, 0.014, 1, k)
        for (const l of [-1, 1]) {
          B.box(accent, x + k * (w / 2 - 0.14), h * 0.5, z + l * (d / 2 - 0.14), 0.34, h * 0.97, 0.34, 0.05)
          if (l === 1) B.box(light, x, h * 0.5 + k * (h * 0.5 - 0.12), z, w + 0.12, 0.19, d + 0.12, 0.065)
          B.box(dark, x + l * 0.48, h * 0.24, z + k * d * 0.515, 0.18, 0.12, 0.044)
        }
      }
    }
    if (type === 'cover' || type === 'planter') {
      B.box(navy, x, y + h / 2, z, w, h, d, 0.09)
      B.box(enamel, x, y + h * 0.57, z, w + 0.035, h * 0.64, d + 0.035, 0.09)
      B.box(steel, x, top - 0.055, z, w + 0.12, 0.11, d + 0.12, 0.035)
      B.box(accent, x, y + h * 0.3, z, w + 0.065, 0.078, d + 0.065)
      lamp(x, y + 0.15, z, w + 0.02, 0.045, d + 0.02)
      for (const s of [-1, 1]) {
        const axis = d > w ? 1 : 0,
          span = Math.max(w, d)
        for (let j = -1; j <= 1; j++)
          graphics.wall(b, 3, y + h * 0.621, span * 0.31, h * 0.48, 0.024, axis, s, j * span * 0.316)
      }
      if (type === 'planter') {
        plants.bed(x, top, z, w, d)
      } else {
        for (const k of [-1, 1])
          B.box(
            steel,
            x + (w > d ? 0.34 * w * k : 0),
            y + h * 0.48,
            z + (d > w ? 0.34 * d * k : 0),
            w > d ? 0.17 : w + 0.08,
            h * 0.87,
            d > w ? 0.17 : d + 0.08
          )
      }
    }
    if (type === 'deck') {
      B.box(dark, x, h / 2, z, w, h, d)
      B.box(steel, x, h * 0.47, z, w + 0.025, h * 0.74, d + 0.025)
      B.box(night ? 0x8992b5 : 0xcad6e1, x, h - 0.18, z, w + 0.03, 0.36, d + 0.03)
      for (let j = -1; j <= 1; j++) {
        pane(x + (w * 0.5 + 0.034) * -side, 1.1, z + (j * d) / 3, 0.05, 1.38, d / 3 - 0.18)
        lamp(x + (w * 0.5 + 0.07) * -side, 1.65, z + (j * d) / 3, 0.05, 0.072, d / 3 - 0.72)
        graphics.wall(b, j === 0 ? 4 : 0, 1.066, d / 3 - 0.27, 1.28, 0.071, 1, -side, (j * d) / 3)
        for (const k of [-1, 1]) {
          graphics.wall(b, 3, 1.06, w / 3 - 0.055, 1.39, 0.022, 0, k, (j * w) / 3)
        }
      }
      lamp(x, h - 0.49, z, w + 0.075, 0.08, d + 0.075, cyan)
      for (let j = -1; j <= 1; j++) B.box(navy, x + w * 0.25 * j, h + 0.011, z, 0.022, 0.022, d)
    }
    if (['tower', 'gate', 'hab', 'post'].includes(type)) {
      B.box(enamel, x, h / 2, z, w, h, d, 0.13)
      B.box(navy, x, 0.33, z, w + 0.05, 0.66, d + 0.05, 0.076)
      B.box(steel, x, 0.7, z, w + 0.125, 0.135, d + 0.125)
      B.box(light, x, 1.05, z, w + 0.07, 0.55, d + 0.07)
      B.box(steel, x, 1.34, z, w + 0.09, 0.04, d + 0.09)
      roof(x, h, z, w, d)
      polar?.polarRoof(b)
      if (type === 'gate' || type === 'post') {
        const strip = type === 'post' ? accent : trim
        B.box(strip, x, h - 0.63, z, w + 0.04, 0.38, d + 0.04)
        for (const k of [-1, 1]) {
          B.box(navy, x, h * 0.52, z + k * (d / 2 + 0.025), w * 0.75, h * 0.48, 0.08, 0.035)
          B.box(strip, x, h * 0.52, z + k * (d / 2 + 0.065), w * 0.64, h * 0.45, 0.05)
          lamp(x, h * 0.365, z + k * (d / 2 + 0.1), w * 0.45, 0.056, 0.055)
          graphics.wall(b, type === 'post' ? 8 : side > 0 ? 6 : 7, h * 0.546, w * 0.55, h * 0.32, 0.104, 0, k)
          graphics.wall(b, 3, 0.996, w * 0.818, 0.453, 0.046, 0, k)
          pane(x + k * w * 0.51, h * 0.52, z, 0.062, h * 0.48, d * 0.51, dark)
          for (const l of [-1, 1])
            lamp(
              x + k * (w * 0.51 + 0.04),
              h * 0.52,
              z + l * d * 0.212,
              0.035,
              h * 0.407,
              0.051,
              night ? 0x6deaff : 0xffc050
            )
          graphics.wall(b, 5, h * 0.55, d * 0.323, h * 0.196, w * 0.01 + 0.049, 1, k)
          graphics.wall(b, 4, h * 0.376, d * 0.336, h * 0.109, w * 0.01 + 0.049, 1, k)
          graphics.wall(b, 3, 0.996, d * 0.87, 0.453, 0.046, 1, k)
        }
        if (type === 'post' && !night) {
          B.cyl(white, x, h + 0.4, z, 0.42, 0.8, 0.31, 10)
          B.cyl(navy, x, h + 1.4, z, 0.058, 1.5, 0.035, 6)
          B.orb(0xffb02c, x, h + 2.18, z, 0.1, 0.1, 0.1, 6, 0, 0, 'lit')
        }
      } else {
        const tall = type === 'tower'
        for (const dir of [-1, 1]) {
          for (let axis = 0; axis < 2; axis++) {
            const span = axis ? d : w,
              along = axis ? w : d
            const row = (pos, Y, len, H, depth, col) => {
              const X = axis ? x + dir * (along / 2 + 0.025) : x + pos,
                Z = axis ? z + pos : z + dir * (along / 2 + 0.025)
              B.box(
                col,
                X,
                Y,
                Z,
                axis ? depth : len,
                H,
                axis ? len : depth,
                0,
                0,
                0,
                0,
                col === glass ? 'glass' : 'base'
              )
            }
            row(0, 2.56, span * 0.88, 1.74, 0.11, glass)
            graphics.wall(b, night ? 1 : 0, 2.56, span * 0.88, 1.74, 0.085, axis, dir)
            for (let j = -1; j <= 1; j++)
              graphics.wall(b, 3, 1.009, span * 0.306, 0.495, 0.043, axis, dir, j * span * 0.308)
            for (let j = -2; j <= 2; j++) {
              row(span * 0.16 * j, 2.56, 0.125, 1.85, 0.19, white)
              if (night) row(span * 0.16 * j, 2.56, 0.072, 1.63, 0.218, navy)
            }
            row(0, 1.62, span * 0.92, 0.21, 0.31, light)
            row(0, 3.53, span * 0.99, 0.22, 0.48, navy)
            row(0, 3.69, span * 1.02, 0.12, 0.63, white)
            if (!night && tall && axis === 1 && dir * x < 0) {
              B.box(light, x + dir * (w * 0.5 + 0.21), 4.59, z, 0.48, 0.2, d * 0.86)
              for (let j = -2; j <= 2; j++) shrub(x + dir * (w * 0.5 + 0.26), 4.7, z + d * j * 0.168, 0.13)
            }
            if (tall || night) {
              const l = night ? 4.62 : 5.36
              row(0, l, span * 0.92, 1.37, 0.1, glass)
              graphics.wall(b, night ? 0 : 1, l, span * 0.92, 1.37, 0.082, axis, dir)
              for (let j = -1; j <= 1; j++) row(span * 0.25 * j, l, 0.245, 1.63, 0.21, white)
              row(0, l + 0.74, span * 0.96, 0.1, 0.4, night ? navy : white)
              if (night && tall) {
                row(0, h - 0.72, span * 0.9, 0.61, 0.16, navy)
                for (let j = -1; j <= 1; j++)
                  graphics.wall(b, 4, h - 0.72, span * 0.246, 0.53, 0.115, axis, dir, j * span * 0.31)
              }
            }
          }
        }
        if (tall) {
          if (!night) dome(x, h + 0.07, z, 2.86)
          pennant(x, h - 0.4, z - side * (d / 2 + 0.36), 1.4, 4.42, side > 0 ? PI : 0, side > 0 ? 1 : 0)
          if (!night) {
            tree(x - Math.sign(x) * (w / 2 - 0.4), h, z + 1.8, 4.1)
            tree(x + Math.sign(x) * (w / 2 - 0.49), h, z - 1.65, 3.4)
          }
        } else {
          if (!night) {
            B.box(enamel, x, h + 0.36, z, 3.7, 0.66, 3.35, 0.2)
            B.box(steel, x, h + 0.72, z, 3.5, 0.1, 3.1)
            dome(x, h + 0.8, z, 1.53)
          }
          pennant(x - side * (w / 2 + 0.36), h - 0.26, z, 1.12, 3.27, (-side * PI) / 2, 0)
        }
      }
    }
    if (type === 'arch') {
      B.box(enamel, x, y + h * 0.5, z, w + 0.32, h, d, 0.18)
      B.box(navy, x, y + 0.17, z, w + 0.13, 0.29, d + 0.05)
      B.box(steel, x, top - 0.02, z, w + 0.37, 0.14, d + 0.17)
      const col = a.training ? accent : trim
      B.box(col, x, y + 0.72, z, w + 0.09, 0.72, d + 0.055)
      for (const k of [-1, 1]) {
        plane(outer, terminal, x, y + 0.7, z + k * (d / 2 + 0.045), 3.1, 0.47, k > 0 ? 0 : PI)
        for (const m of [-1, 1]) {
          lamp(x + m * 2.8, y + 0.7, z + k * (d / 2 + 0.055), 1.27, 0.046, 0.03)
          if (k === 1)
            B.box(steel, x + m * (w / 2 - 0.39), y - 0.1, z, 0.95, 0.64, d - 0.08, 0.095, 0, 0, -m * 0.73)
          B.box(
            navy,
            x + m * (w / 2 - 0.37),
            y - 0.22,
            z + k * (d / 2 - 0.037),
            0.87,
            0.3,
            0.05,
            0.017,
            0,
            0,
            -m * 0.73
          )
          B.box(
            cyan,
            x + m * (w / 2 - 0.37),
            y - 0.22,
            z + k * (d / 2 - 0.01),
            0.58,
            0.06,
            0.023,
            0.008,
            0,
            0,
            -m * 0.73,
            'lit'
          )
        }
      }
      for (let j = -2; j <= 2; j++) {
        B.box(navy, x + j * 1.48, y - 0.018, z, 1.17, 0.083, 0.67, 0.034)
        lamp(x + j * 1.48, y - 0.064, z, 0.89, 0.027, 0.34, night ? 0xffd18e : 0xfff9dd)
      }
      for (const k of [-1, 1]) {
        B.box(steel, x, y - 0.015, z + k * (d * 0.5 - 0.145), w - 0.34, 0.104, 0.19)
        lamp(x, y - 0.065, z + k * (d * 0.5 - 0.145), w - 0.59, 0.035, 0.046, night ? cyan : 0xffd080)
      }
      if (night) B.box(0xd9f2ff, x, top + 0.071, z, w + 0.34, 0.14, d + 0.21, 0.054)
    }
  }
  // Backdrop beyond the railings, with colonnades, hanging team banners and sky bridges.
  for (const s of [-1, 1]) {
    for (let j = -3; j <= 3; j++) {
      const x = s * (21.7 + rand() * 0.35),
        z = j * 8
      B.cyl(enamel, x, -3.8, z, 1.38, 13, 0.99, 14)
      B.cyl(navy, x, 2.45, z, 1.12, 0.31, 1.12, 14)
      B.cyl(white, x, 2.69, z, 1.22, 0.26, 1.22, 14)
      if (j === 0) {
        B.cyl(enamel, x, 6, z, 0.9, 7, 0.86, 14)
        B.cyl(steel, x, 9.5, z, 1, 0.22, 1, 14)
        B.cyl(accent, x, 8.79, z, 0.94, 0.65, 0.94, 14)
        B.cyl(dark, x, 10.2, z, 0.067, 2, 0.067, 6)
        pennant(x - s * 1.02, 9.35, z, 1.53, 5.3, (-s * PI) / 2, 0)
        B.box(navy, x - s, 9.4, z, 0.12, 0.15, 2)
      } else {
        tree(x, 2.8, z, 4 + rand() * 3)
        tree(x - s * 0.66, 2.8, z + 0.57, 2.5 + rand())
        shrub(x, 2.88, z - 0.55, 0.66)
      }
      if (j < 3) {
        B.ring(enamel, x, -2, z + 4, 3.94, 0.47, 0, PI / 2, 0, 'base', 20, PI)
        B.box(light, x, 2.4, z + 4, 0.96, 0.62, 8.2)
        lamp(x - s * 0.5, 2.46, z + 4, 0.07, 0.093, 7, night ? cyan : 0xffd35d)
      }
    }
    for (const k of [-1, 1]) {
      const x = s * 22.9,
        z = k * 21
      if (night) {
        polar.communications(x, -9, z, 25, 3.55)
        polar.communications(x + s * 5, -8, z + k * 7, 19, 2.44)
      } else {
        tower(x, -9, z, 25, 3.55)
        tower(x + s * 3, -8, z + k * 7, 19, 2.44)
        B.ring(white, x, 11, z, 5.5, 0.23, PI / 2, 0, 0, 'base', 50)
        B.ring(cyan, x, 11.25, z, 5.5, 0.054, PI / 2, 0, 0, 'lit', 50)
      }
      tree(s * 19.2, 0, k * 14.2, 6.36)
    }
    const x = 0,
      z = s * 37
    B.cyl(enamel, x, -4, z, 6.2, 11, 5.6, 24)
    B.cyl(glass, x, 2.45, z, 5.5, 2.2, 5.5, 24, 0, 0, 'glass')
    B.cyl(enamel, x, 3.65, z, 5.7, 0.45, 5.7, 24)
    for (let k = 0; k < 16; k++) {
      const t = (k * TAU) / 16
      B.cyl(white, x + Math.sin(t) * 5.4, 2.45, z + Math.cos(t) * 5.4, 0.19, 2.25, 0.2, 8)
    }
    if (night) polar.dish(x, 3.87, z, 5.32, -s * 0.97)
    else dome(x, 3.87, z, 4.65)
    for (const q of [-1, 1]) {
      if (night) polar.communications(9 * q, -6, s * 40, 18 + q * 2, 2.1)
      else tower(9 * q, -6, s * 40, 18 + q * 2, 2.1)
      B.box(white, 11 * q, 4, s * 33, 17, 0.7, 2)
      for (let k = 0; k < 3; k++)
        B.ring(enamel, q * (k * 6 + 6), 0.66, s * 33, 3, 0.36, 0, 0, 0, 'base', 18, PI)
    }
    for (const q of [-1, 1])
      for (let k = 0; k < 3; k++) {
        tree(q * (3.8 + k * 1.38), -0.19, s * 27.55, 2.7 + rand() * 4.2)
      }
  }
  B.finish()
  plants.finish()
  graphics.finish()
  return (s, t) => {
    polar?.animate(t)
    for (const { obj, source, h } of flags) {
      const pos = obj.geometry.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const i = j * 3,
          x = source[i],
          y = source[i + 1],
          f = 0.5 - y / h
        pos.array[i + 2] = 0.03 + f * (0.11 + 0.16 * Math.sin(t * 2.1 + y * 2 + x * 3))
        pos.array[i] = x + f * f * 0.12 * Math.sin(t * 1.8 + y * 2)
      }
      pos.needsUpdate = true
    }
  }
}
