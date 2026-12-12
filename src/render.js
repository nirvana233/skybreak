import * as T from 'three'
import { Finish, surfaces } from './finish.js'
import { materials, disposeTree, vec, basic, mesh, PI, radial, sprite } from './mesh.js'
import { city } from './city.js'
import { daylight, floor, sky, objectiveRing, atmosphere } from './terrain.js'
import { Suits, Viewmodel } from './models.js'
import { Glyphs } from './holograms.js'
import { eye } from './sim.js'
import { clamp } from './data.js'
import { profile as prefs } from './ui.js'
const UP = vec(0, 1, 0)
class Effects {
  constructor(scene, fast) {
    this.scene = scene
    this.glyphs = new Glyphs(scene, fast)
    this.pool = []
    this.ring = new T.RingGeometry(0.93, 1, 56)
    this.ray = new T.CylinderGeometry(1, 1, 1, 6)
    this.ball = new T.SphereGeometry(1, 22, 12)
    this.glow = radial()
    this.sparks = new T.IcosahedronGeometry(1, 0)
  }
  add(type, life, color, opacity = 1) {
    let item = this.pool.find(i => !i.o.visible && i.type === type)
    if (!item) {
      if (this.pool.length > 240) item = this.pool.find(i => i.type === type)
      if (!item) {
        const config = {
          color,
          transparent: true,
          depthWrite: false,
          blending: type === 'ball' || type === 'glow' ? T.AdditiveBlending : T.NormalBlending,
          side: T.DoubleSide
        }
        const o =
          type === 'glow'
            ? sprite(this.scene, new T.SpriteMaterial({ ...config, map: this.glow }), 0, 0, 0, 1)
            : mesh(this.scene, this[type], basic(color, config))
        item = { type, o }
        this.pool.push(item)
      }
    }
    const { o } = item
    o.visible = true
    o.material.color.set(color)
    o.material.opacity = opacity
    o.rotation.set(0, 0, 0)
    Object.assign(item, { life, left: life, opacity, field: false, from: null, to: null })
    return item
  }
  sparksAt(pos, c, count, v) {
    for (let j = 0; j < count; j++) {
      const e = this.add('sparks', 0.15 + Math.random() * 0.45, j % 3 ? c : 0xfffbe4)
      e.o.position.copy(pos)
      e.v = vec()
        .randomDirection()
        .multiplyScalar(v * (0.35 + Math.random() * 0.75))
      e.o.scale.set(0.02, 0.085, 0.02).multiplyScalar(Math.min(3, v / 4))
      e.o.quaternion.setFromUnitVectors(UP, e.v.clone().normalize())
    }
  }
  beam(from, to, c, r = 0.023, life = 0.085) {
    const dir = to.clone().sub(from),
      length = dir.length()
    for (let j = 0; j < 2; j++) {
      const { o } = this.add('ray', life, j ? c : 0xffffff, j ? 0.5 : 0.98)
      const rad = j ? r * 2.3 : r * 0.63
      o.position.copy(from).lerp(to, 0.5)
      o.quaternion.setFromUnitVectors(UP, dir.normalize())
      o.scale.set(rad, length, rad)
    }
  }
  flash(pos, c, r = 1, duration = 0.22) {
    const e = this.add('glow', duration, c)
    e.o.position.copy(pos)
    e.o.scale.setScalar(r)
  }
  wave(pos, c, r, life = 0.58) {
    for (const type of ['ball', 'ring']) {
      const e = this.add(type, life, c, type === 'ball' ? 0.32 : 0.9)
      e.o.position.copy(pos)
      e.radius = r
      e.o.rotation.x = -PI / 2
      e.o.scale.setScalar(0.05)
    }
  }
  event(e, p, local, camera, zoom) {
    const ally = p.team === local.team,
      me = p === local
    const tint = ally ? 0x34caff : 0xff385b
    const pos = vec(p.x, p.y + 1.1, p.z)
    if (e.type === 'shot') {
      const end = vec(e.x, e.y, e.z)
      const from = me
        ? vec(zoom ? 0.028 : 0.18, -0.29, -1.38)
            .applyQuaternion(camera.quaternion)
            .add(camera.position)
        : vec(0.14, -0.31, -0.91)
            .applyAxisAngle(UP, p.yaw)
            .add(vec(p.x, eye(p), p.z))
      const c = e.healing
        ? 0x39ff9a
        : me
          ? [0x36e6ff, 0xffa72b, 0x41fdbd, 0xe265ff, 0x59efff, 0xff48a6][p.hero]
          : tint
      this.beam(from, end, c, p.hero === 1 ? 0.048 : 0.023, p.hero === 1 ? 0.15 : 0.088)
      this.flash(end, c, e.target >= 0 ? 1.35 : 0.86, 0.19)
      this.sparksAt(end, c, e.target >= 0 ? 5 : 3, 3.6)

      if (p.hero === 4) {
        const halfway = from.clone().lerp(end, 0.5)
        this.flash(halfway, c, 0.75, 0.25)
        this.sparksAt(halfway, c, 3, 2.1)
      }
      if (p.hero === 5) {
        const wave = this.add('ring', 0.32, c, 0.7)
        wave.from = from
        wave.to = end
        wave.radius = 0.35
        wave.o.position.copy(from)
        wave.o.lookAt(end)
      }
    } else if (['frost', 'meteor', 'mark', 'rain'].includes(e.type)) {
      const center = vec(e.x, e.y, e.z),
        r = e.radius
      const color = e.type === 'frost' ? 0x66f9ff : 0xe25aff
      if (e.type === 'rain') {
        for (let j = 0; j < 7; j++) {
          const d = Math.sqrt(Math.random()) * r,
            t = Math.random() * PI * 2
          const bottom = vec(e.x + Math.cos(t) * d, Math.max(0.08, e.y - 0.46), e.z + Math.sin(t) * d)
          this.beam(bottom.clone().add(vec(1, 10, -2)), bottom, 0xcb44ff, 0.059, 0.31)
          this.flash(bottom, color, 2, 0.33)
          this.sparksAt(bottom, color, 4, 4)
        }
      }
      this.flash(center, color, 3, 0.36)
      this.wave(center, color, r, 0.72)
      if (e.type === 'meteor') {
        this.glyphs.place(vec(e.x, Math.max(0.03, e.y - 0.84), e.z), r, ally ? 0xab58ff : 0xff2352, 2, 3.58)
        const field = this.add('ring', 3.68, ally ? 0xc679ff : 0xff1a68, 1)
        field.o.rotation.x = -PI / 2
        field.radius = r
        field.o.position.copy(center)
        field.o.position.y = 0.085
        field.field = true
      }
      if (e.type === 'frost') {
        this.sparksAt(center, color, 27, 17)
        this.glyphs.place(vec(e.x, Math.max(0.03, e.y - 1), e.z), r, ally ? 0x59f3ff : 0xff3e6f, 1, 1.6)
      }
    } else if (e.type === 'blast') {
      const end = vec(e.x, e.y, e.z)
      this.wave(end, tint, e.radius)
      this.flash(end, 0xffbc45, 6, 0.47)
      this.sparksAt(end, 0xffbe4f, 24, 14)
    } else if (e.type === 'kill') {
      this.sparksAt(pos, tint, 23, 7)
      this.flash(pos, tint, 3, 0.49)
    } else if (e.type === 'ability') {
      const c = p.hero === 2 ? 0x24ff94 : tint
      const foot = vec(p.x, p.y, p.z)
      if (p.hero === 2 && e.k > 1) {
        this.glyphs.place(
          foot,
          e.k === 3 ? 12 : 9,
          ally ? 0x41ffc7 : 0xff4a81,
          0,
          e.k === 3 ? 8 : 1.15,
          e.k === 3 ? p.id : -1
        )
      } else if ((p.hero === 1 && e.k > 1) || p.hero === 5) {
        const radius = p.hero === 1 ? (e.k === 3 ? 12 : 7) : e.k === 3 ? 16 : e.k === 1 ? 10 : 3.2
        this.glyphs.place(
          foot,
          radius,
          ally ? (p.hero === 1 ? 0x69cbff : 0xff6bcb) : 0xff4269,
          p.hero === 1 ? 1 : 2,
          e.k === 3 ? 1.76 : 0.87
        )
      }
      if (e.k === 1 && p.hero === 0) this.sparksAt(pos, c, 12, 5)
      if ((e.k === 2 && p.hero === 2) || e.k === 3) this.wave(pos, c, e.k === 3 ? 12 : 9, 0.71)
      if (e.k === 1 && p.hero !== 0) this.wave(pos, c, 1.6, 0.35)
    } else if (e.type === 'heal' && !me) this.flash(pos, 0x25ff89, 2.4, 0.48)
  }
  update(s, dt) {
    this.glyphs.update(s, dt)
    for (const e of this.pool) {
      const { o } = e
      if (!o.visible) continue
      const f = e.left / e.life
      if (f <= 0) {
        o.visible = false
        continue
      }
      o.material.opacity = e.opacity * f
      if (e.type === 'sparks') {
        e.v.y -= dt * 9
        o.position.addScaledVector(e.v, dt)
      } else if (e.field) {
        o.scale.setScalar(e.radius * (1 + 0.02 * Math.sin(e.left * 12)))
        o.material.opacity = 0.35 + 0.14 * Math.sin(e.left * 14)
      } else if (e.from) {
        o.position.copy(e.from).lerp(e.to, 1 - f)
        o.scale.setScalar(e.radius * (1 - f * 0.78))
      } else if (e.type === 'ball' || e.type === 'ring') o.scale.setScalar(0.1 + (1 - f * f) * e.radius)
      e.left -= dt
    }
  }
  dispose() {
    this.glyphs.dispose()
    this.glow.dispose()
    for (const g of [this.ball, this.ray, this.sparks, this.ring]) g.dispose()
  }
}
export class Renderer {
  constructor(host, s) {
    this.host = host
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(prefs.fov, 1, 0.04, 170)
    this.hands = new T.Scene()
    this.near = new T.PerspectiveCamera(55, 1, 0.018, 4)
    this.gl = new T.WebGLRenderer({
      antialias: prefs.quality !== 0,
      powerPreference: 'high-performance',
      alpha: false
    })
    this.gl.autoClear = false
    this.gl.shadowMap.type = T.PCFShadowMap
    this.gl.shadowMap.autoUpdate = false
    this.gl.domElement.id = 'viewport'
    host.appendChild(this.gl.domElement)
    const ctx = this.gl.getContext(),
      ext = ctx.getExtension('WEBGL_debug_renderer_info')
    this.software =
      ext && /swiftshader|llvmpipe|software/i.test(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL))
    this.scale = 1
    this.timings = []
    this.isSlow = false
    this.quality = prefs.quality
    this.fov = prefs.fov
    this.trauma = 0
    this.a = s.arena
    this.a.mode = s.mode
    this.createScene()
    this.resize()
  }
  get simplified() {
    return prefs.quality === 0 || (!!this.software && prefs.quality < 2)
  }
  createScene() {
    const night = this.a.map === 1
    this.mats = materials(night)
    this.mats.fast = this.simplified
    this.mats.dynamicShadows = prefs.quality === 2
    this.viewMats = { ...materials(night), fast: this.mats.fast }
    this.fx = new Effects(this.scene, this.mats.fast)
    daylight(this.scene, this.a.map, true)
    daylight(this.hands, this.a.map, false)
    this.hands.add(new T.HemisphereLight(0xc4f2ff, 0xfcb682, 0.08))
    this.suits = new Suits(this.scene, this.mats)
    this.viewmodel = new Viewmodel(this.hands, this.viewMats)
  }
  async ready() {
    const skyPromise = sky(this.scene, this.a)
    this.buildArena()
    this.sky = await skyPromise
    this.resize()
  }
  buildArena() {
    const a = this.a,
      m = { ...this.mats, world: true }
    if (m.fast) m.baked = { map: a.map, mat: basic(0xffffff, { vertexColors: true }) }
    this.animate = [floor(this.scene, a, m), city(this.scene, a, m), atmosphere(this.scene, a, m)]
    if (!a.training) this.animate.push(objectiveRing(this.scene, m, a.mode))
  }
  changeQuality() {
    if (!this.sky) return
    if (this.mats.fast !== this.simplified) {
      // Keep the GL context, panoramic texture, input canvas and live match intact.
      this.scene.remove(this.sky)
      this.releaseScene()
      this.scene.clear()
      this.hands.clear()
      this.createScene()
      this.scene.add(this.sky)
      this.buildArena()
    } else {
      this.mats.dynamicShadows = prefs.quality === 2
      for (const suit of Object.values(this.suits.cache || {})) {
        suit.root.traverse(o => {
          if (o.isMesh && o.receiveShadow) o.castShadow = this.mats.dynamicShadows
        })
      }
    }
  }
  configureFinish() {
    if (!this.sky) return
    if (!this.releaseSurfaces && !this.mats.fast) {
      this.releaseSurfaces = surfaces(
        this.mats,
        this.viewMats,
        this.sky.material.uniforms.pano.value,
        this.a.map
      )
    }
    const enabled = prefs.quality === 2 || (prefs.quality === 1 && !this.software)
    if (enabled && !this.post) this.post = new Finish(this.gl, this.a.map === 1)
    if (!enabled && this.post) {
      this.post.dispose()
      this.post = null
    }
  }
  adapt(time) {
    if (prefs.quality === 2 || time <= 0.002) return
    this.timings.push(time)
    if (this.timings.length < 40) return
    const median = this.timings.sort((a, b) => a - b)[20]
    this.timings = []
    const slow = this.software ? 0.102 : 0.03
    const lower = this.software ? 0.82 : 0.67
    const prev = this.scale
    if (median > slow) this.scale = Math.max(lower, this.scale - 0.12)
    if (median < slow * 0.56) this.scale = Math.min(1, this.scale + 0.06)
    if (Math.abs(prev - this.scale) > 0.005) this.resize()
  }
  resize() {
    if (prefs.quality !== this.quality) {
      this.quality = prefs.quality
      this.scale = 1
      this.timings = []
      this.changeQuality()
    }
    this.configureFinish()
    const gl = this.gl
    let w = innerWidth,
      h = innerHeight
    this.camera.aspect = this.near.aspect = w / h
    this.near.fov = clamp(55 * Math.max(1, (1.35 * h) / w), 55, 84)
    this.camera.updateProjectionMatrix()
    this.near.updateProjectionMatrix()
    const limit = this.software ? [340, 510, 1080][prefs.quality] : [760, 1080, 1536][prefs.quality]
    const ratio = Math.min(devicePixelRatio, [0.8, 1.25, 1.75][prefs.quality], limit / h) * this.scale
    gl.setSize(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)), false)
    if (this.post) {
      this.post.resize(gl.domElement.width, gl.domElement.height, prefs.quality)
      const elements = this.near.projectionMatrix.elements
      elements[10] = elements[10] * 0.46 + 0.54
      elements[14] *= 0.46
      this.near.projectionMatrixInverse.copy(this.near.projectionMatrix).invert()
    }
    gl.shadowMap.enabled = prefs.quality > 0 && !this.mats.fast
    gl.shadowMap.needsUpdate = true
  }
  clearEffects() {
    this.trauma = 0
    this.viewmodel.zoom = this.viewmodel.kick = this.viewmodel.lean = 0
    for (const entry of this.fx.pool) entry.o.visible = false
    this.fx.glyphs.clear()
    for (const o of this.suits.units) if (o) o.root.position.set(999, 999, 999)
  }
  event(e, p, local) {
    if (e.type === 'hit' && e.to === local.id) this.trauma = 0.03
    if (e.id === local.id) {
      if (e.type === 'shot') this.trauma = Math.max(this.trauma, p.hero === 1 ? 0.012 : 0.004)
      if (e.type === 'blast') this.trauma = 0.027
    }
    this.fx.event(e, p, local, this.camera, this.viewmodel.zoom > 0.7)
  }
  render(s, p, dt, aim, turn) {
    const t = s.clock,
      cam = this.camera
    this.trauma *= Math.exp(-dt * 12)
    const shake = prefs.shake ? this.trauma : 0
    const base = prefs.fov * (aim ? (p.hero === 3 ? 0.53 : 0.7) : 1) + (p.dash ? 12 : 0)
    this.fov += (base - this.fov) * (1 - Math.exp(-dt * 16))
    if (Math.abs(this.fov - cam.fov) > 0.01) {
      cam.fov = this.fov
      cam.updateProjectionMatrix()
    }
    cam.position.set(
      p.x,
      eye(p) +
        (prefs.shake && p.grounded
          ? 0.021 * Math.sin(this.viewmodel.phase * 2) * Math.min(1, p.moving / 6)
          : 0),
      p.z
    )
    cam.rotation.set(
      p.pitch + shake * (Math.random() - 0.22),
      p.yaw + shake * (Math.random() - 0.5),
      shake * (Math.random() - 0.5),
      'YXZ'
    )
    if (p.dead) {
      cam.position.y = p.y + 1.19
      const q = s.players[p.killer]
      if (q) {
        cam.lookAt(q.x, q.y + 1.3, q.z)
      }
    }
    this.sky.position.copy(cam.position)
    this.suits.update(s, p, t, dt)
    this.viewmodel.update(p, dt, t, aim, turn, prefs.shake)
    for (const f of this.animate) f(s, t, p.team, dt)
    this.fx.update(s, dt)
    this.post?.begin()
    this.gl.clear()
    if (prefs.quality === 2 && this.gl.shadowMap.enabled) this.gl.shadowMap.needsUpdate = true
    this.gl.render(this.scene, cam)
    if (!this.post) this.gl.clearDepth()
    if (!p.dead) this.gl.render(this.hands, this.near)
    this.post?.finish(cam)
  }
  releaseScene() {
    this.releaseSurfaces?.()
    this.releaseSurfaces = null
    this.fx.dispose()
    disposeTree(this.scene, this.hands)
    Object.values(this.viewMats).forEach(m => m.dispose?.())
    Object.values(this.mats).forEach(m => m.dispose?.())
  }
  dispose() {
    this.post?.dispose()
    this.releaseScene()
    this.gl.dispose()
    this.gl.domElement.remove()
    this.gl.forceContextLoss()
  }
}
