import * as T from 'three'
import { lighting } from './lighting.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const PI = Math.PI,
  TAU = PI * 2
export const vec = (...v) => new T.Vector3(...v)
export function group(parent, x = 0, y = 0, z = 0) {
  const root = new T.Group()
  root.position.set(x, y, z)
  parent.add(root)
  return root
}
export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, mat)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function radial(size = 128, alpha = 1) {
  return texture(size, size, (c, w, h) => {
    const grad = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5)
    for (const [r, a] of [
      [0, 1],
      [0.13, 0.86],
      [0.36, 0.42],
      [0.7, 0.096],
      [1, 0]
    ])
      grad.addColorStop(r, 'rgba(255,255,255,' + a * alpha + ')')
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
  })
}
export function sprite(parent, mat, x, y, z, w, h = w) {
  const o = new T.Sprite(mat)
  parent.add(o)
  o.position.set(x, y, z)
  o.scale.set(w, h, 1)
  return o
}
export function rng(seed = 10) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}
// Bake per-part color, ambient shading and local transforms into one draw per surface.
export class Parts {
  constructor(parent, materials, ao = 0.16) {
    this.parent = parent
    this.materials = materials
    this.geo = {}
    this.ao = ao
    this.fast = !!materials.fast
  }
  part(geometry, color, x, y, z, rx = 0, ry = 0, rz = 0, mode = 'base', scale = null, shade = this.ao) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry
    if (!g.attributes.normal) g.computeVertexNormals()
    if (scale) g.scale(...scale)
    if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')))
    const pos = g.attributes.position
    g.computeBoundingBox()
    const bottom = g.boundingBox.min.y,
      h = Math.max(0.001, g.boundingBox.max.y - bottom)
    const tint = new T.Color(color)
    const colors = new Float32Array(pos.count * 3)
    for (let j = 0; j < pos.count; j++) {
      const s = mode === 'lit' ? 1 : 1 - shade * (1 - (pos.getY(j) - bottom) / h)
      colors[j * 3] = tint.r * s
      colors[j * 3 + 1] = tint.g * s
      colors[j * 3 + 2] = tint.b * (s * 0.84 + 0.16)
    }
    g.deleteAttribute('uv')
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.translate(x, y, z)
    // Partition architecture into sectors for view frustum culling.
    const key = this.materials.world
      ? mode + ':' + Math.floor((x + 4) / 12) + ':' + Math.floor((z + 4) / 12)
      : mode
    ;(this.geo[key] ??= []).push(g)
    return this
  }
  box(c, x, y, z, w, h, d, r = 0, rx = 0, ry = 0, rz = 0, m = 'base') {
    return this.part(
      r && (!this.fast || Math.min(w, h, d) > 0.48)
        ? new RoundedBoxGeometry(w, h, d, 1, r)
        : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      m
    )
  }
  cyl(c, x, y, z, r, h, top = r, n = 16, rx = 0, rz = 0, m = 'base') {
    return this.part(
      new T.CylinderGeometry(top, r, h, this.fast ? Math.max(5, Math.ceil(n * 0.55)) : n),
      c,
      x,
      y,
      z,
      rx,
      0,
      rz,
      m
    )
  }
  orb(c, x, y, z, w, h = w, d = w, n = 12, rx = 0, rz = 0, m = 'base') {
    if (this.fast) n = Math.max(5, n >> 1)
    return this.part(
      new T.SphereGeometry(1, n, Math.max(4, Math.floor(n * 0.65))),
      c,
      x,
      y,
      z,
      rx,
      0,
      rz,
      m,
      [w, h, d]
    )
  }
  ring(c, x, y, z, r, thick, rx = 0, ry = 0, rz = 0, m = 'base', n = 36, arc = TAU) {
    return this.part(
      new T.TorusGeometry(r, thick, this.fast ? 3 : 6, this.fast ? Math.max(10, n >> 1) : n, arc),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      m
    )
  }
  // Cross sections (z, width, height, vertical offset, horizontal offset, corner ratio).
  shell(c, sections, mode = 'base') {
    const vertices = [],
      rows = sections.map(([z, w, h, y = 0, x = 0, cut = 0.23]) => {
        const a = w * 0.5,
          b = h * 0.5,
          e = Math.min(w, h) * cut
        return [
          [a - e, -b],
          [a, -b + e],
          [a, b - e],
          [a - e, b],
          [-a + e, b],
          [-a, b - e],
          [-a, -b + e],
          [-a + e, -b]
        ].map(([u, v]) => [x + u, y + v, z])
      })
    const face = (a, b, c) => vertices.push(...a, ...b, ...c)
    for (let i = 1; i < rows.length; i++)
      for (let j = 0; j < 8; j++) {
        const a = rows[i - 1],
          b = rows[i],
          k = (j + 1) % 8
        face(a[j], a[k], b[k])
        face(a[j], b[k], b[j])
      }
    for (let j = 2; j < 8; j++) {
      const a = rows[0],
        b = rows.at(-1)
      face(a[0], a[j], a[j - 1])
      face(b[0], b[j - 1], b[j])
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    return this.part(g, c, 0, 0, 0, 0, 0, 0, mode)
  }
  finish(shadows = true) {
    for (const [key, items] of Object.entries(this.geo)) {
      const mode = key.split(':')[0]
      const mat = this.materials[mode],
        g = mergeGeometries(items)
      const obj = mesh(this.parent, g, mat)
      if (this.materials.baked && mode !== 'lit' && ['base', 'glass', 'matte'].includes(mode)) {
        sunBake(g, this.materials.baked.map)
        obj.material = this.materials.baked.mat
      }
      obj.receiveShadow = shadows && mode !== 'lit'
      obj.castShadow = obj.receiveShadow
      for (const a of items) a.dispose()
    }
    this.geo = {}
    return this.parent
  }
}
export const basic = (c, opts = {}) => new T.MeshBasicMaterial({ color: c, ...opts })
// Static lambertian lighting for non-accelerated devices. The palette is
// calibrated against the directional and hemispheric lights in terrain.js.
function sunBake(g, map) {
  const n = g.attributes.normal,
    c = g.attributes.color
  const rig = lighting[map] || lighting[0]
  const sun = vec(...rig.direction).normalize(),
    back = vec(2, 2, -5).normalize()
  const top = new T.Color(rig.sky).multiplyScalar(rig.fill)
  const lower = new T.Color(rig.ground).multiplyScalar(rig.fill)
  const key = new T.Color(rig.sun).multiplyScalar(rig.key)
  const edge = new T.Color(rig.edge).multiplyScalar(rig.rim)
  const v = vec(),
    color = new T.Color()
  for (let i = 0; i < c.count; i++) {
    v.fromBufferAttribute(n, i)
    const main = Math.max(0, v.dot(sun)),
      fill = Math.max(0, v.dot(back))
    color.copy(lower).lerp(top, 0.5 + v.y * 0.5)
    c.setXYZ(
      i,
      (c.getX(i) * (color.r + key.r * main + edge.r * fill)) / PI,
      (c.getY(i) * (color.g + key.g * main + edge.g * fill)) / PI,
      (c.getZ(i) * (color.b + key.b * main + edge.b * fill)) / PI
    )
  }
  g.deleteAttribute('normal')
}
export function materials(night = false) {
  return {
    base: new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 25,
      specular: night ? 0x445477 : 0x252331
    }),
    glass: new T.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x9dbed3 }),
    matte: new T.MeshLambertMaterial({ vertexColors: true }),
    lit: basic(0xffffff, { vertexColors: true })
  }
}
export function disposeTree(...roots) {
  const geometries = new Set(),
    mats = new Set(),
    textures = new Set()
  for (const root of roots)
    root.traverse(o => {
      if (o.geometry) geometries.add(o.geometry)
      if (o.material) mats.add(o.material)
      if (o.shadow) o.shadow.dispose()
    })
  for (const mat of mats) {
    for (const p of Object.values(mat)) if (p?.isTexture) textures.add(p)
    if (mat.uniforms)
      for (const p of Object.values(mat.uniforms)) if (p.value?.isTexture) textures.add(p.value)
    mat.dispose()
  }
  for (const tex of textures) tex.dispose()
  for (const geo of geometries) geo.dispose()
}
