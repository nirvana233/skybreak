import * as T from 'three'
import { R, W, D } from './arena.js'
import { PI, TAU, mesh, texture, rng, group, Parts, basic, radial, sprite } from './mesh.js'
import { maps } from './data.js'
import { art } from './assets.js'
import { lighting } from './lighting.js'
const rim = 0xe7f3ff
export function daylight(scene, map, shadows) {
  const rig = lighting[map]
  const ambient = new T.HemisphereLight(rig.sky, rig.ground, rig.fill)
  const sun = new T.DirectionalLight(rig.sun, rig.key)
  sun.position.set(...rig.direction)
  sun.castShadow = shadows
  if (shadows) {
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 100 })
    sun.shadow.bias = -0.00025
    sun.shadow.normalBias = 0.032
    sun.shadow.radius = 2
  }
  const edge = new T.DirectionalLight(rig.edge, rig.rim)
  edge.position.set(2, 2, -5)
  scene.add(ambient, sun, edge)
}
export async function sky(scene, a) {
  const night = a.map === 1,
    desert = a.map === 2
  scene.background = new T.Color(night ? 0x335aaf : 0x95cff8)
  scene.fog = new T.FogExp2(
    night ? 0x344c8b : desert ? 0xffb392 : 0xb0d8ff,
    night ? 0.019 : desert ? 0.015 : 0.013
  )
  const pano = await new T.TextureLoader().loadAsync(art(maps[a.map].id))
  pano.colorSpace = T.SRGBColorSpace
  pano.wrapS = desert ? T.RepeatWrapping : T.MirroredRepeatWrapping
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { pano: { value: pano }, night: { value: night }, desert: { value: desert } },
    vertexShader: `varying vec3 dir;
 void main(){
 dir=position;
 vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
 gl_Position=clip.xyww;
 }`,
    fragmentShader: `varying vec3 dir;
 uniform sampler2D pano;
 uniform bool night;
 uniform bool desert;
 void main(){
 vec3 n=normalize(dir);
 float angle=atan(n.x,-n.z)/3.14159265;
 float h=asin(n.y);
 vec2 uv=desert?vec2(angle*.5+.525,h*.577+.25):vec2(angle+.53,h*.91+.31);
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 // atan crosses its branch cut behind the player. Discard the full turn
 // so the texture sampler does not blur a vertical line across the sky.
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 col=textureGrad(pano,uv,dx,dy).rgb;
 if(desert){
   float seam=1.-smoothstep(0.,.04,abs(uv.x-round(uv.x)));
   col=mix(col,textureGrad(pano,vec2(1.-uv.x,uv.y),dx*vec2(-1.,1.),dy*vec2(-1.,1.)).rgb,seam*.5);
 }
 vec3 zenith=night?vec3(.002,.004,.055):vec3(.004,.075,.36);
 col=mix(col,zenith,smoothstep(.8,1.15,uv.y));
 col=mix(col,night?vec3(.011,.06,.22):desert?vec3(.59,.18,.08):vec3(.025,.32,.63),1.-smoothstep(-.08,.12,uv.y));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`
  })
  const o = mesh(scene, new T.SphereGeometry(115, 48, 24), mat)
  o.renderOrder = -99
  o.frustumCulled = false
  return o
}
export function groundMap(a, shaded) {
  const night = a.map === 1,
    desert = a.map === 2,
    rand = rng(820)
  const [sunX, sunY, sunZ] = lighting[a.map].direction
  const map = texture(1728, 2496, (c, w, h) => {
    const unit = w / 36
    c.scale(unit, unit)
    c.translate(18, 26)
    c.fillStyle = night ? '#27335a' : desert ? '#987665' : '#8390a4'
    c.fillRect(-18, -26, 36, 52)
    for (let i = -9; i < 9; i++)
      for (let j = -13; j < 13; j++) {
        const x = i * 2,
          z = j * 2,
          inner = Math.abs(x + 1) < 4,
          side = Math.abs(x + 1) > 10
        const val = Math.floor(rand() * 9)
        const gray = night
          ? inner
            ? 46
            : side
              ? 64
              : 55
          : desert
            ? inner
              ? 77
              : side
                ? 66
                : 73
            : inner
              ? 76
              : side
                ? 70
                : 80
        const color = night ? '212,24%' : desert ? (side ? '19,46%' : inner ? '35,40%' : '29,39%') : '209,17%'
        c.fillStyle = 'hsl(' + color + ',' + (gray + val * 0.55) + '%)'
        c.beginPath()
        c.roundRect(x + 0.012, z + 0.012, 1.976, 1.976, 0.046)
        c.fill()
        c.strokeStyle = 'rgba(255,255,255,.35)'
        c.lineWidth = 0.021
        c.beginPath()
        c.moveTo(x + 0.02, z + 1.93)
        c.lineTo(x + 0.02, z + 0.02)
        c.lineTo(x + 1.96, z + 0.02)
        c.stroke()
        if (desert) {
          // Brass corner inlays in the stone and a terracotta diamond band.
          if ((i === 2 || i === -3) && Math.abs(z) > 4) {
            c.save()
            c.translate(x + 1, z + 1)
            c.rotate(PI / 4)
            c.fillStyle = '#bf8148'
            c.fillRect(-0.59, -0.59, 1.18, 1.18)
            c.fillStyle = '#ffdd98'
            c.fillRect(-0.52, -0.52, 1.04, 1.04)
            c.fillStyle = '#257987'
            c.fillRect(-0.46, -0.46, 0.92, 0.92)
            c.rotate(PI / 4)
            c.fillStyle = '#ffc366'
            c.fillRect(-0.205, -0.205, 0.41, 0.41)
            c.restore()
          } else if (!inner) {
            for (const x0 of [0.17, 1.83])
              for (const y0 of [0.17, 1.83]) {
                c.fillStyle = '#b0835e'
                c.fillRect(x + x0 - 0.055, z + y0 - 0.055, 0.11, 0.11)
              }
          }
          continue
        }
        if (i % 3 === 0 || j % 3 === 0) {
          c.fillStyle = 'rgba(20,41,69,.25)'
          for (let n = 0; n < 3; n++) c.fillRect(x + 0.1 + n * 0.064, z + 0.08, 0.036, 0.14)
          c.fillRect(x + 1.77, z + 1.86, 0.16, 0.04)
        }
        if (rand() > 0.78) {
          c.strokeStyle = 'rgba(57,75,90,.24)'
          c.lineWidth = 0.016
          c.strokeRect(x + 0.16, z + 0.16, 1.68, 1.68)
          for (let k = 0; k < 5; k++) c.fillRect(x + 0.3, z + 0.5 + 0.083 * k, 0.6, 0.03)
        }
      }
    for (const s of [1, -1]) {
      c.save()
      c.scale(s, s)
      for (const x of [-4, 4, -16, 16]) {
        c.fillStyle = night ? '#182746' : desert ? '#935a40' : '#576e87'
        c.fillRect(x - 0.12, -26, 0.24, 52)
        c.fillStyle = night ? '#56acc8' : desert ? '#f0b768' : '#bec9d3'
        c.fillRect(x - 0.044, -26, 0.088, 52)
        for (let k = -25; k < 26; k += 2) {
          c.fillStyle = night ? '#91d8ea' : desert ? '#f3db8b' : '#8595a4'
          c.fillRect(x - 0.11, k, 0.22, 0.065)
        }
      }
      c.fillStyle = desert ? '#0e8495' : '#f4ab3c'
      c.fillRect(-3.82, 6, 0.085, 19)
      c.fillRect(3.73, 6, 0.085, 19)
      c.fillStyle = '#fdfdfdcc'
      for (let k = 7; k < 25; k += 0.83) {
        c.fillRect(-3.54, k, 0.09, 0.45)
        c.fillRect(3.45, k, 0.09, 0.45)
      }
      if (!a.training) {
        c.fillStyle = s > 0 ? '#2b97cd' : '#ec6852'
        c.fillRect(-4.1, 17.04, 8.2, 0.28)
        c.fillStyle = '#ffffffbb'
        for (const k of [0, 1, 2]) {
          c.beginPath()
          c.moveTo(-0.84, 15.3 + k * 0.59)
          c.lineTo(0, 14.87 + k * 0.59)
          c.lineTo(0.84, 15.3 + k * 0.59)
          c.lineTo(0.84, 15.52 + k * 0.59)
          c.lineTo(0, 15.11 + k * 0.59)
          c.lineTo(-0.84, 15.52 + k * 0.59)
          c.fill()
        }
        c.font = 'bold 1px Arial'
        c.textAlign = 'center'
        c.fillText('0' + (s > 0 ? 1 : 2), 0, 20.5)
      }
      for (const x of [-9, 9]) {
        c.fillStyle = '#ffffff77'
        for (let j = 0; j < 9; j++) {
          c.save()
          c.translate(x, -22 + j * 1.25)
          c.rotate(0.65)
          c.fillRect(0, 0, 0.3, 1.2)
          c.restore()
        }
      }
      c.restore()
    }
    if (a.training) {
      for (let j = -15; j <= 10; j += 5) {
        c.fillStyle = '#ffffffd0'
        c.fillRect(-10, j, 20, 0.05)
        c.font = 'bold .66px Arial'
        for (const x of [-7, 6]) c.fillText(15 - j + ' M', x, j + 0.8)
      }
    } else if (a.mode) {
      c.fillStyle = '#314365'
      c.fillRect(-0.56, -17.15, 1.12, 34.3)
      for (const l of [-1, 1]) {
        c.fillStyle = '#8aa1ac'
        c.fillRect(l * 0.29 - 0.11, -17, 0.22, 34)
        c.fillStyle = '#9aeeff'
        c.fillRect(l * 0.32 - 0.06, -17, 0.12, 34)
        c.fillStyle = l > 0 ? '#197bc5' : '#f14255'
        c.fillRect(-3.9, 16.6 * l - 0.36, 7.8, 0.72)
        for (let j = 1; j <= 14; j++) {
          c.fillStyle = l > 0 ? '#a1efff' : '#ffb488'
          c.fillRect(-0.12, j * l, 0.24, 0.16)
        }
      }
    } else {
      const ring = (r, color, l = 0) => {
        c.beginPath()
        c.arc(0, 0, r, 0, TAU)
        if (l) {
          c.lineWidth = l
          c.strokeStyle = color
          c.stroke()
        } else {
          c.fillStyle = color
          c.fill()
        }
      }
      ring(R + 0.13, desert ? '#5d4640' : '#405371')
      ring(R - 0.17, night ? '#6481a7' : desert ? '#eeb56a' : '#a3b9c9')
      ring(R - 0.48, '#455974')
      ring(R - 0.56, night ? '#485673' : desert ? '#739895' : '#8899ac')
      for (let j = 0; j < 40; j++) {
        c.save()
        c.rotate((j * TAU) / 40)
        c.fillStyle = '#51657b'
        c.fillRect(-0.013, 1.2, 0.026, 3.58)
        c.fillStyle = j % 5 === 0 ? '#f8a32c' : '#e9f6ff'
        c.fillRect(-0.08, 4.48, 0.16, 0.24)
        c.restore()
      }
      ring(3.42, '#d2edff', 0.052)
      ring(2.3, '#405371', 0.09)
      ring(2, '#425572')
      ring(1.89, '#677891')
      ring(1.77, '#485e7c')
      c.font = '900 2.1px Arial'
      c.textAlign = 'center'
      c.fillStyle = '#f5f8ff'
      c.fillText('A', 0, 0.73)
    }
    if (desert) {
      const sand = rng(1107)
      for (const b of a.boxes) {
        if (b.b > 0 || b.h < 1.5) continue
        for (let j = 0; j < 55; j++) {
          const u = sand() * TAU,
            r = 0.12 + sand() * 0.68
          const x = b.x + Math.cos(u) * (b.w * 0.65 + r),
            z = b.z + Math.sin(u) * (b.d * 0.65 + r)
          c.fillStyle = sand() > 0.4 ? '#d2864548' : '#aa594c3f'
          c.beginPath()
          c.ellipse(x, z, 0.018 + sand() ** 4 * 0.1, 0.02 + sand() * 0.012, sand() * 0.42, 0, TAU)
          c.fill()
        }
      }
      for (const side of [-1, 1]) {
        c.save()
        c.translate(side * 6.05, side * 7.8)
        c.fillStyle = '#aa7346'
        c.fillRect(-1.88, -1.89, 3.76, 3.78)
        c.fillStyle = '#f4c772'
        c.fillRect(-1.83, -1.82, 3.66, 3.64)
        c.fillStyle = '#176d7f'
        c.fillRect(-1.74, -1.73, 3.48, 3.46)
        for (let i = 0; i < 16; i++) {
          c.rotate(PI / 8)
          c.beginPath()
          c.moveTo(-0.18, 0.59)
          c.lineTo(0, i % 2 ? 1.1 : 1.6)
          c.lineTo(0.18, 0.59)
          c.fillStyle = i % 2 ? '#bcf2e0' : '#ffe795'
          c.fill()
        }
        c.fillStyle = '#ffbd5b'
        c.beginPath()
        c.arc(0, 0, 0.52, 0, TAU)
        c.fill()
        c.restore()
      }
    }
    // Contact shadows and wear baked into the deck texture.
    // Low-power devices reuse a projected sun shadow in the static deck.
    if (shaded) {
      const hull = b => {
        const corners = []
        for (const x of [b.x0, b.x1])
          for (const z of [b.z0, b.z1])
            for (const y of [b.b, b.top]) corners.push([x - (y * sunX) / sunY, z - (y * sunZ) / sunY])
        corners.sort((a, b) => a[0] - b[0] || a[1] - b[1])
        const half = points => {
          const chain = []
          for (const p of points) {
            while (chain.length >= 2) {
              const b = chain.at(-1),
                a = chain.at(-2)
              if ((b[0] - a[0]) * (p[1] - a[1]) > (p[0] - a[0]) * (b[1] - a[1])) break
              chain.pop()
            }
            chain.push(p)
          }
          chain.pop()
          return chain
        }
        return [...half(corners), ...half(corners.reverse())]
      }
      c.beginPath()
      for (const b of a.boxes) {
        const shape = hull(b)
        c.moveTo(...shape[0])
        for (const v of shape.slice(1)) c.lineTo(...v)
        c.closePath()
      }
      c.fillStyle = night ? '#14083b59' : desert ? '#3a2b5c65' : '#1a315a60'
      c.fill()
    }
    for (const b of a.boxes) {
      if (b.b > 0) continue
      for (let k = 1; k <= 16; k++) {
        const r = 0.006 * k * k
        c.fillStyle = 'rgba(14,27,57,.061)'
        c.beginPath()
        c.roundRect(b.x0 - r, b.z0 - r, b.w + r * 2, b.d + r * 2, r)
        c.fill()
      }
    }
    for (let j = 0; j < 30000; j++) {
      c.fillStyle = rand() > 0.5 ? 'rgba(15,25,60,.048)' : 'rgba(255,255,255,.06)'
      c.fillRect(rand() * 36 - 18, rand() * 52 - 26, 0.03 + rand() * 0.18, 0.015 + rand() * 0.035)
    }
  })
  return map
}
export function floor(scene, a, mats) {
  const night = a.map === 1,
    desert = a.map === 2,
    ground = groundMap(a, mats.fast)
  const mat = new T.MeshPhongMaterial({ map: ground, shininess: 25, specular: night ? 0x484585 : 0x292d33 })
  const o = mesh(scene, new T.PlaneGeometry(2 * W, 2 * D), mat)
  o.rotation.x = -PI / 2
  o.receiveShadow = true
  const tiles = new Parts(scene, mats)
  for (const r of a.ramps) {
    const { x, z, d, w, h, sign } = r
    const length = Math.hypot(d, h),
      angle = Math.atan2(h, d) * sign
    tiles.box(night ? 0x6679ac : desert ? 0xe5b38e : 0xb9c6d3, x, h / 2 - 0.065, z, w, 0.13, length, 0, angle)
    for (const side of [-1, 1]) {
      tiles.box(0x42546c, x + side * (w * 0.5 - 0.26), h / 2, z, 0.41, 0.08, length, 0, angle)
      tiles.box(
        night ? 0x45eaff : desert ? 0xffd075 : 0xffae3b,
        x + side * (w * 0.5 - 0.26),
        h / 2 + 0.04,
        z,
        0.085,
        0.055,
        length,
        0,
        angle,
        0,
        0,
        'lit'
      )
    }
    for (let j = 1; j < 13; j++) {
      let f = j / 13
      tiles.box(0x7286a1, x, (1 - f) * h, z + (f - 0.5) * sign * d, w - 0.9, 0.038, 0.055, 0, angle)
    }
  }
  for (const p of a.pads) {
    tiles.cyl(0x203458, p.x, 0.044, p.z, 1.12, 0.08, 1.04, 24)
    tiles.cyl(0x217bba, p.x, 0.095, p.z, 0.9, 0.035, 0.9, 24)
    tiles.ring(0x60f5ff, p.x, 0.103, p.z, 0.99, 0.047, PI / 2, 0, 0, 'lit')
    for (const j of [-1, 0, 1])
      for (const l of [-1, 1])
        tiles.box(
          0xcaffff,
          p.x + l * 0.18,
          0.119,
          p.z + j * 0.31,
          0.45,
          0.015,
          0.115,
          0,
          0,
          -l * 0.55,
          0,
          'lit'
        )
  }
  const kits = []
  for (const p of a.packs) {
    const { x, y, z } = p
    tiles.cyl(0x244263, x, y + 0.045, z, 0.74, 0.11, 0.68, 16)
    tiles.ring(0x52ffdf, x, y + 0.095, z, 0.6, 0.032, PI / 2, 0, 0, 'lit', 22)
    const root = group(scene, x, y + 1, z),
      kit = new Parts(root, mats)
    kit.box(0xe4faff, 0, 0, 0, 0.8, 0.66, 0.4, 0.095)
    kit.box(0x0db49a, 0, 0, 0, 0.44, 0.7, 0.44, 0.05)
    kit.box(0xf0fff9, 0, 0, 0, 0.13, 0.42, 0.46, 0, 0, 0, 0, 'lit')
    kit.box(0xf0fff9, 0, 0, 0, 0.36, 0.13, 0.465, 0, 0, 0, 0, 'lit')
    kit.finish(false)
    kits.push(root)
  }
  tiles.finish()
  return (s, t) =>
    kits.forEach((o, j) => {
      const p = s.arena.packs[j]
      o.visible = !p.timer
      o.position.y = p.y + 0.9 + 0.13 * Math.sin(t * 3)
      o.rotation.y = t * 1.3
    })
}
export function objectiveRing(scene, mats, mode) {
  const root = group(scene),
    material = basic(0xffbc41, { side: T.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
  const glow = texture(8, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#ffffff00')
    g.addColorStop(0.85, '#ffffff50')
    g.addColorStop(1, '#ffffffbd')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
  const vertical = material.clone()
  vertical.map = glow
  vertical.blending = T.AdditiveBlending
  const band = mesh(root, new T.CylinderGeometry(R, R, 1.18, 96, 1, true), vertical, 0, 0.61, 0)
  for (const rad of [R, R - 0.32, 2.1]) {
    const ring = mesh(root, new T.RingGeometry(rad - 0.063, rad + 0.03, 96), material, 0, 0.021, 0)
    ring.rotation.x = -PI / 2
  }
  const arch = group(root)
  for (let j = 0; j < 8; j++) {
    const o = mesh(
      arch,
      new T.RingGeometry(R + 0.2, R + 0.34, 20, 1, (j * PI) / 4, 0.52),
      material,
      0,
      0.016,
      0
    )
    o.rotation.x = -PI / 2
  }
  const core = group(root, 0, 2.9, 0)
  if (mode) {
    const b = new Parts(core, mats)
    b.part(new T.OctahedronGeometry(0.34), 0xefffff, 0, 0, 0, 0, 0, 0, 'lit', [1, 1.65, 1])
    b.ring(0x415174, 0, 0, 0, 0.57, 0.06, 0.22)
    b.ring(0x85edff, 0, 0, 0, 0.525, 0.026, 0.22, 0, 0, 'lit')
    for (const k of [-1, 1]) {
      b.box(0xf0f5ff, k * 0.52, 0, 0, 0.26, 0.42, 0.37, 0.08)
      b.box(0xff9a31, k * 0.57, 0, 0, 0.216, 0.192, 0.399, 0.04)
      b.cyl(0x68ffff, k * 0.51, -0.23, 0, 0.095, 0.14, 0.105, 12, 0, 0, 'lit')
    }
    b.finish(false)
    mesh(core, new T.CylinderGeometry(0.08, 0.28, 2.52, 18, 1, true), vertical, 0, -1.58, 0)
    const o = sprite(
      core,
      new T.SpriteMaterial({
        map: radial(),
        transparent: true,
        blending: T.AdditiveBlending,
        color: 0x28e1ff,
        depthWrite: false
      }),
      0,
      0,
      0,
      2.7
    )
    o.material.opacity = 0.8
  }
  return (s, t, team) => {
    root.position.z = s.core
    core.position.y = 2.8 + 0.095 * Math.sin(t * 3)
    core.rotation.y = 0.62 * t
    const color = s.owner === -1 ? 0xffb729 : s.owner === team ? 0x42e5ff : 0xff365d
    material.color.set(color)
    vertical.color.set(color)
    material.opacity = 0.82 + 0.18 * Math.sin(t * 5)
    arch.rotation.y = t * 0.135
    band.scale.y = 0.85 + 0.15 * Math.sin(t * 3)
  }
}
export function atmosphere(scene, a, mats) {
  const night = a.map === 1,
    desert = a.map === 2,
    rand = rng(365)
  const particles = new T.BufferGeometry()
  const pos = new Float32Array((night ? 850 : desert ? 480 : 192) * 3)
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = rand() * 44 - 22
    pos[i + 1] = rand() * 14
    pos[i + 2] = rand() * 54 - 27
  }
  particles.setAttribute('position', new T.BufferAttribute(pos, 3))
  const map = radial()
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      size: night ? 0.1 : 0.075,
      color: night ? 0xc4eaff : 0xffd88c,
      map,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    })
  )
  scene.add(dust)
  const gliders = []
  for (let j = 0; j < 3; j++) {
    const root = group(scene, 0, 10 + j * 2, -48 - j * 5)
    const model = new Parts(root, mats)
    model.orb(0xe1eeff, 0, 0, 0, 2.12, 0.31, 0.38)
    model.orb(0x2a4a77, 0.9, 0.18, 0, 0.94, 0.22, 0.29)
    for (const d of [-1, 1]) {
      model.box(rim, -0.45, 0, d * 1.15, 0.69, 0.11, 2.34, 0, 0, -d * 0.54)
      model.box(0xef6a2a, -1, 0.41, d * 0.33, 0.63, 0.87, 0.07, 0, -d * 0.32, 0, 0.6)
      model.orb(0x51eaff, -1.96, 0, d * 0.14, 0.39, 0.13, 0.14, 8, 0, 0, 'lit')
      model.box(0xb0ebff, -7, 0, d * 0.15, 10, 0.032, 0.032, 0, 0, 0, 0, 'lit')
    }
    model.finish(false)
    gliders.push(root)
  }
  return (s, t, team, dt) => {
    for (let i = 0; i < pos.length; i += 3) {
      if (desert) {
        pos[i] += dt * (1.47 + 0.76 * Math.sin(t * 0.42))
        if (pos[i] > 22) pos[i] = -22
      }
      pos[i + 1] += dt * (night ? -1.2 : desert ? 0.09 : 0.32)
      if (pos[i + 1] < 0) pos[i + 1] = 14
      if (pos[i + 1] > 14) pos[i + 1] = 0
    }
    particles.attributes.position.needsUpdate = true
    dust.position.x = Math.sin(t * 0.55) * 1.2
    gliders.forEach((o, j) => {
      o.position.x = ((t * 4 + 40 + j * 8) % 156) - 78
    })
  }
}
