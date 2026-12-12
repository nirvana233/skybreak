import * as T from 'three'
import { PI, rng, group, Parts } from './mesh.js'

const steel = 0x627897,
  shell = 0xd3e6ff,
  dark = 0x253959,
  ice = 0x7ac7ed,
  cyan = 0x74eeff,
  amber = 0xffb759,
  snow = 0xf2faff
// Roof-mounted science equipment gives the polar station its own skyline.
export function observatory(root, B, mats) {
  const random = rng(98),
    dishes = []
  function dish(x, y, z, r, yaw) {
    B.cyl(dark, x, y + r * 0.12, z, r * 0.59, r * 0.24, r * 0.49, 12)
    B.cyl(steel, x, y + r * 0.43, z, r * 0.34, r * 0.57, r * 0.23, 12)
    B.cyl(amber, x, y + r * 0.67, z, r * 0.244, r * 0.07, r * 0.244, 12, 0, 0, 'lit')
    const base = group(root, x, y + r * 0.85, z)
    base.rotation.y = yaw
    base.scale.setScalar(r)
    const bowl = group(base)
    bowl.rotation.x = PI * 0.21
    const receiver = new Parts(bowl, mats)
    // A concave cap with an exposed focus and a reinforced segmented rim.
    const points = []
    for (let j = 0; j <= 6; j++) {
      const u = j / 6
      points.push(new T.Vector2(u, 0.34 * u * u))
    }
    points.push(new T.Vector2(1, 0.4), new T.Vector2(0.95, 0.4))
    for (let j = 5; j >= 0; j--) {
      const u = j / 6
      points.push(new T.Vector2(0.95 * u, 0.06 + 0.34 * u * u))
    }
    receiver.part(new T.LatheGeometry(points, B.fast ? 16 : 32), shell, 0, 0, 0)
    receiver.ring(steel, 0, 0.356, 0, 0.996, 0.034, PI / 2)
    receiver.ring(cyan, 0, 0.38, 0, 1.008, 0.012, PI / 2, 0, 0, 'lit')
    receiver.ring(ice, 0, 0.25, 0, 0.68, 0.014, PI / 2)
    receiver.cyl(dark, 0, 0.056, 0, 0.27, 0.08, 0.24)
    for (let j = 0; j < 4; j++) {
      const t = (j * PI) / 2
      receiver.box(steel, Math.sin(t) * 0.39, 0.66, Math.cos(t) * 0.39, 0.026, 1.04, 0.029, 0, PI * -0.265, t)
    }
    receiver.cyl(dark, 0, 1.032, 0, 0.124, 0.27, 0.091, 8)
    receiver.orb(amber, 0, 1.16, 0, 0.083, 0.07, 0.083, 8, 0, 0, 'lit')
    receiver.finish(false)
    dishes.push({ base, yaw })
  }
  function radome(x, y, z, r) {
    B.cyl(dark, x, y + 0.16, z, r, 0.33, r * 0.95, 12)
    B.cyl(cyan, x, y + 0.315, z, r * 0.975, 0.087, r * 0.975, 12, 0, 0, 'lit')
    B.cyl(steel, x, y + 0.49, z, r * 0.933, 0.224, r * 0.91, 12)
    B.part(new T.IcosahedronGeometry(1, 1), 0x91abd4, x, y + 0.51, z, 0, 0.56, 0, 'base', [
      r * 0.88,
      r * 0.87,
      r * 0.88
    ])
    B.part(new T.IcosahedronGeometry(1, 1), snow, x, y + 0.67, z, 0, 0.56, 0, 'base', [
      r * 0.86,
      r * 0.84,
      r * 0.86
    ])
    B.ring(0x526783, x, y + 0.85, z, r * 0.86, 0.055, PI * 0.5)
    B.ring(0xf6be6b, x, y + 0.91, z, r * 0.857, 0.027, PI * 0.5, 0, 0, 'lit')
  }
  function icicles(x, y, z, w, d) {
    for (const s of [-1, 1])
      for (let j = 0; j < (B.fast ? 5 : 12); j++) {
        const t = random() - 0.5,
          h = 0.097 + random() * 0.33
        B.cyl(0xb5dffd, x + w * t, y - h * 0.45, z + s * (d * 0.5 + 0.145), 0.006, h, 0.046, 5)
        B.cyl(ice, x + s * (w * 0.5 + 0.145), y - h * 0.45, z + d * t, 0.006, h, 0.042, 5)
      }
  }
  function communications(x, y, z, h, r) {
    // Faceted elevated control room and a slender weather mast.
    const height = y + h * 0.69
    B.cyl(steel, x, y + h * 0.32, z, r * 0.86, h * 0.64, r * 0.73, 8)
    B.cyl(shell, x, y + h * 0.54, z, r * 0.86, h * 0.15, r * 1.23, 8)
    B.cyl(dark, x, height - 0.1 * h, z, r * 1.26, 0.57, r * 1.29, 8)
    B.cyl(amber, x, height - 0.085 * h, z, r * 1.3, 0.147, r * 1.3, 8, 0, 0, 'lit')
    B.cyl(0x144976, x, height, z, r * 1.22, 0.16 * h, r * 1.31, 8, 0, 0, 'glass')
    for (let j = 0; j < 8; j++) {
      const t = j * PI * 0.25
      B.box(
        shell,
        x + Math.sin(t) * r * 1.22,
        height,
        z + Math.cos(t) * r * 1.22,
        0.25,
        h * 0.17,
        0.35,
        0.02,
        0.06,
        t
      )
    }
    const cap = height + 0.09 * h
    B.cyl(snow, x, cap, z, r * 1.38, 0.39, r * 1.27, 8)
    B.cyl(cyan, x, cap - 0.27, z, r * 1.355, 0.09, r * 1.355, 8, 0, 0, 'lit')
    B.cyl(steel, x, cap + h * 0.08, z, r * 0.21, h * 0.16, r * 0.078, 8)
    B.cyl(dark, x, cap + h * 0.17, z, 0.108, h * 0.15, 0.053, 6)
    B.orb(amber, x, cap + h * 0.245, z, 0.17, 0.22, 0.17, 8, 0, 0, 'lit')
    for (let j = 0; j < 3; j++) {
      const w = h * (0.063 - j * 0.01)
      B.box(shell, x, cap + h * (0.12 + j * 0.045), z, w * 2, 0.068, 0.096)
    }
  }
  function polarRoof({ x, z, w, d, h, type, side }) {
    B.box(snow, x, h + 0.115, z, w + 0.295, 0.14, d + 0.291, 0.057)
    if (type === 'tower' || type === 'hab') icicles(x, h + 0.04, z, w, d)
    if (type === 'post') {
      const k = Math.min(w, d)
      B.box(dark, x, h + 0.22, z, k * 0.7, 0.24, k * 0.75)
      B.box(steel, x, h + 0.37, z, k * 0.76, 0.085, k * 0.8)
      if (k > 3) radome(x, h + 0.42, z, 1.46)
      else {
        B.cyl(steel, x, h + 0.93, z, 0.135, 1.15, 0.079, 8)
        B.cyl(amber, x, h + 1.51, z, 0.113, 0.14, 0.116, 8, 0, 0, 'lit')
      }
    } else if (type === 'tower') {
      if (Math.sign(x) === side) dish(x, h + 0.18, z, 2.67, side > 0 ? -2.55 : 0.59)
      else radome(x, h + 0.18, z, 2.13)
      B.box(steel, x, h + 0.34, z - side * 3, 4.7, 0.38, 0.64)
      B.box(amber, x, h + 0.38, z - side * 3.33, 4.27, 0.12, 0.04, 0, 0, 0, 0, 'lit')
    } else if (type === 'hab') {
      dish(x, h + 0.18, z, 2.25, side > 0 ? 2.34 : -0.8)
    }
  }
  return {
    dish,
    radome,
    communications,
    polarRoof,
    animate(t) {
      dishes.forEach(({ base, yaw }, j) => {
        base.rotation.y = yaw + 0.33 * Math.sin(t * 0.15 + j)
      })
    }
  }
}
