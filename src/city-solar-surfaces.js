import * as T from 'three'
import { PI, TAU, mesh, rng, texture } from './mesh.js'

// Painted trim shared by all solar-plant equipment, carved sandstone, and
// textiles. The last row contains alpha-cutouts for palm fronds and agaves.
function paint(push, fast) {
  const random = rng(301),
    size = fast ? 1024 : 2048
  return texture(size, size, c => {
    c.scale(size / 2048, size / 2048)
    const cream = '#ffe9ba',
      gold = '#efb656',
      ochre = '#b66a30',
      navy = '#152438',
      ink = '#0f4254'
    function tile(n, fn) {
      c.save()
      c.translate((n % 4) * 512, Math.floor(n / 4) * 512)
      c.beginPath()
      c.rect(0, 0, 512, 512)
      c.clip()
      fn()
      c.restore()
    }
    function gradient(...colors) {
      const g = c.createLinearGradient(0, 0, 0, 512)
      colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
      return g
    }
    function rect(x, y, w, h, col, r = 0) {
      c.fillStyle = col
      if (!r) c.fillRect(x, y, w, h)
      else {
        c.beginPath()
        c.roundRect(x, y, w, h, r)
        c.fill()
      }
    }
    const field = col => rect(0, 0, 512, 512, col)
    function line(x, y, u, v, color, w) {
      c.strokeStyle = color
      c.lineWidth = w
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
    }
    function text(t, x, y, px, col, stretch = 1) {
      c.save()
      c.translate(x, y)
      c.scale(1, stretch)
      c.font = '900 ' + px + 'px Orbitron,Arial'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = col
      c.fillText(t, 0, 4, 449)
      c.restore()
    }
    function diamond(x, y, w, h, col) {
      c.fillStyle = col
      c.beginPath()
      c.moveTo(x, y - h)
      c.lineTo(x + w, y)
      c.lineTo(x, y + h)
      c.lineTo(x - w, y)
      c.fill()
    }
    function disc(x, y, r, col) {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y, r, 0, TAU)
      c.fill()
    }
    function sun(x, y, r) {
      c.save()
      c.translate(x, y)
      c.scale(r / 100, r / 100)
      for (let i = 0; i < 12; i++) {
        diamond(0, -64, 11, i % 2 === 0 ? 36 : 25, i % 2 === 0 ? cream : gold)
        c.rotate(PI / 6)
      }
      disc(0, 0, 56, navy)
      disc(0, 0, 50, gold)
      disc(0, 0, 39, ink)
      disc(0, 0, 29, cream)
      c.restore()
    }
    const arch = new Path2D('M44 501V222Q44 105 256 19Q468 105 468 222V501Z')
    const glare = () => {
      for (const [x, w] of [
        [71, 14],
        [354, 52],
        [416, 19],
        [449, 5],
        [569, 34]
      ]) {
        line(x, 0, x - 230, 512, '#ffffff26', w)
      }
    }
    tile(0, () => {
      c.fillStyle = gradient('#031f34', '#156185', '#58b4c0', '#1d7684', '#123948')
      c.fill(arch)
      c.save()
      c.clip(arch)
      for (let j = 0; j < 33; j++) {
        const x = random() * 512,
          h = 60 + random() * 165,
          w = 8 + random() * 30
        rect(x, 512 - h, w, h, '#192d4343')
        rect(x, 510 - h, w, 4, '#ffd48c43')
      }
      glare()
      for (const x of [136, 256, 376]) {
        rect(x - 6, 12, 12, 495, ink)
        rect(x - 5, 12, 3, 495, '#ffebc1')
      }
      for (const y of [230, 430]) {
        rect(13, y, 488, 15, ink)
        rect(13, y, 488, 4, cream)
      }
      c.save()
      c.beginPath()
      c.rect(30, 0, 450, 226)
      c.clip()
      for (let k = -2; k < 8; k++) {
        line(k * 80, 0, k * 80 + 182, 236, cream, 4)
        line(k * 80, 0, k * 80 - 182, 236, cream, 4)
      }
      c.restore()
      c.restore()
      for (const [w, col] of [
        [32, '#96532f'],
        [26, cream],
        [15, gold],
        [9, ink]
      ]) {
        c.strokeStyle = col
        c.lineWidth = w
        c.stroke(arch)
      }
    })
    tile(1, () => {
      field(gradient('#0a303b', '#105f6e', '#082433'))
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          const x = i * 64 + 32,
            y = j * 64 + 32
          diamond(x, y, 30, 31, '#d79b47')
          diamond(x, y, 24, 23, ink)
          diamond(x, y, 11, 11, '#6eaabe')
          diamond(x, y, 7, 7, navy)
          diamond(x - 32, y - 32, 16, 16, cream)
        }
      c.strokeStyle = gold
      c.lineWidth = 31
      c.strokeRect(0, 0, 512, 512)
      c.strokeStyle = navy
      c.lineWidth = 9
      c.strokeRect(0, 0, 512, 512)
    })
    for (const id of [2, 3])
      tile(id, () => {
        const red = id === 2
        field(
          red
            ? gradient('#74293c', '#ea4b34', '#fa9051', '#b33126')
            : gradient('#132b4c', '#008197', '#21bbc1', '#077486')
        )
        for (let i = 0; i < 12; i++) {
          rect(i * 44 - 6, 0, 21, 512, i % 2 ? '#09303618' : '#fff7d22b')
          rect(i * 44, 0, 3, 512, '#fff5b350')
        }
        for (const y of [38, 405]) {
          rect(0, y - 20, 512, 6, cream)
          rect(0, y + 28, 512, 6, cream)
          for (let j = 0; j < 13; j++) {
            diamond(j * 42, y + 5, 20, 19, gold)
            diamond(j * 42, y + 5, 11, 13, red ? '#b83c39' : ink)
          }
        }
        rect(0, 466, 512, 46, '#32194941')
        rect(0, 479, 512, 10, gold)
      })
    tile(4, () => {
      field(gradient('#05264b', '#16458c', '#14aec6', '#25547c', '#041b42'))
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 6; j++) {
          const x = 64 * i,
            y = 85.33 * j
          rect(x + 1, y + 1, 62, 83, '#051c47' + (random() < 0.48 ? '53' : '21'), 6)
          line(x, y, x, y + 86, '#afeeff76', 3)
          line(x, y, x + 64, y, '#e3fdff9b', 4)
          line(x + 32, y, x + 32, y + 86, '#bbedff4a', 2)
          for (let a = 0; a < 8; a++) line(x + 1, y + 11 * a, x + 62, y + 11 * a, '#bbedff3f', 1)
        }
      glare()
      c.strokeStyle = '#d8dcde'
      c.lineWidth = 19
      c.strokeRect(0, 0, 512, 512)
    })
    tile(5, () => {
      field(gradient('#132039', '#005c6b', '#112941'))
      for (let i = 0; i < 2; i++) {
        rect(12 + i * 472, 12, 14, 488, gold)
        rect(42 + i * 424, 12, 4, 488, cream)
      }
      c.save()
      c.translate(256, 117)
      c.scale(1, 0.385)
      sun(0, 0, 168)
      c.restore()
      for (const y of [213, 439]) {
        rect(66, y, 380, 2, gold)
        for (const x of [168, 256, 344]) diamond(x, y, 21, 8, gold)
      }
      if (push) {
        diamond(256, 318, 110, 115, cream)
        diamond(256, 318, 82, 89, ink)
        diamond(256, 318, 57, 59, gold)
      } else text('A', 256, 318, 303, cream, 0.62)
    })
    tile(6, () => {
      field(gradient('#115469', '#037d87', '#0c4c55'))
      for (const y of [29, 458]) {
        rect(0, y, 512, 19, gold)
        rect(0, y + 6, 512, 7, cream)
      }
      text('SOLARIS', 256, 239, 84, '#ffefc9', 3.6)
    })
    tile(7, () => {
      field(gradient('#753524', '#b04b29', '#f5a156', '#893b20'))
      for (let j = 0; j < 4; j++) {
        const x = j * 128 + 64
        diamond(x, 259, 66, 218, cream)
        diamond(x, 259, 58, 181, ink)
        diamond(x, 259, 38, 125, gold)
        diamond(x, 259, 23, 76, '#11607b')
        diamond(x, 259, 13, 37, cream)
      }
      for (const y of [25, 472]) rect(0, y, 512, 15, cream)
    })
    tile(8, () => {
      field(gradient('#80432d', '#d48459', '#cb6635', '#723426'))
      rect(21, 21, 470, 470, '#f6d593', 35)
      rect(31, 31, 450, 450, '#5d423a', 32)
      rect(43, 42, 426, 428, '#473c39', 26)
      rect(52, 53, 408, 406, gradient('#7c7668', '#9c9585', '#72675c', '#50382f'), 18)
      rect(103, 87, 306, 76, '#22283a', 12)
      rect(126, 112, 260, 24, '#28efff', 5)
      rect(129, 113, 254, 7, '#dffcff')
      for (const x of [76, 436])
        for (const y of [74, 438]) {
          disc(x, y, 11, '#33353e')
          disc(x - 1, y - 1, 8, '#baaf99')
          line(x - 5, y + 5, x + 4, y - 4, '#3d4657', 3)
        }
      for (let j = 0; j < 7; j++) {
        rect(269, 253 + j * 18, 129, 10, '#e5d8bd57', 4)
        rect(269, 253 + j * 18, 129, 7, navy, 4)
      }
      rect(101, 239, 119, 148, ink, 11)
      sun(160, 292, 46)
      text('C-08', 160, 359, 28, cream)
      for (let i = 0; i < 26; i++) rect(107 + i * 4, 402, 1 + random() * 2, 20, '#e8e0c3')
    })
    tile(9, () => {
      field(gradient('#995333', '#c6764d', '#efb273', '#da9767', '#a0452e'))
      for (let i = 0; i < 380; i++) {
        const x = random() * 512,
          y = random() * 512
        const w = 20 + random() * 85
        line(
          x,
          y,
          x + w,
          y + (random() - 0.5) * 5,
          random() < 0.43 ? '#7837261f' : '#ffe9b921',
          1 + random() * 6
        )
      }
      for (let row = 0; row < 3; row++) {
        const y = 170 * row
        line(0, y, 512, y, '#67271b7d', 8)
        line(0, y + 5, 512, y + 5, '#ffd594a0', 6)
        for (let col = 0; col < 3; col++) {
          const x = 244 * col + 127 * (row % 2)
          line(x, y, x, y + 170, '#682b2049', 4)
        }
      }
    })
    for (const k of [0, 1])
      tile(10 + k, () => {
        field(
          k
            ? gradient('#852038', '#d32c34', '#f84f29', '#73142a')
            : gradient('#0c2e57', '#0b6697', '#228caf', '#143a60')
        )
        c.strokeStyle = cream
        c.lineWidth = 16
        c.strokeRect(18, 18, 476, 476)
        c.save()
        c.translate(256, 119)
        c.scale(1, 0.35)
        sun(0, 0, 172)
        c.restore()
        for (const y of [205, 363]) rect(91, y, 330, 3, cream)
        text(k ? '02' : '01', 256, 278, 247, '#fff7da', 0.61)
        text('SOLARIS', 256, 419, 59, cream, 0.62)
      })
    tile(12, () => {
      // Split palm leaf tapering to a fine point, base at the bottom.
      for (const side of [-1, 1]) {
        for (let j = 0; j < 48; j++) {
          const t = j / 48,
            y = 496 - t * 463
          if (random() < 0.095) continue
          const reach = (0.89 + random() * 0.16) * (35 + Math.sin(t * PI) * 177)
          const lift = 35 + random() * 30 + t * 14
          c.fillStyle = j % 3 === 0 ? '#78a33c' : side > 0 ? '#358554' : '#539144'
          c.beginPath()
          c.moveTo(256, y)
          c.quadraticCurveTo(256 + side * reach * 0.6, y - 48, 256 + side * reach, y - lift)
          c.quadraticCurveTo(256 + side * reach * 0.45, y - 48, 256, y - 20)
          c.fill()
        }
      }
      line(256, 509, 256, 32, '#89a13e', 12)
      line(254, 504, 254, 17, '#adc252', 5)
    })
    tile(13, () => {
      for (let k = 0; k < 3; k++)
        for (let j = 0; j < 14; j++) {
          const x = random() * 430 + 40,
            y = 25 + random() * 244 + k * 59
          const w = 9 + random() * 24
          c.fillStyle = k === 0 ? '#1b5a4d' : k === 1 ? '#23836a' : '#92ae43'
          c.beginPath()
          c.moveTo(256 - w, 512)
          c.quadraticCurveTo(x, y + 105, x, y)
          c.quadraticCurveTo(x + 39, y + 166, 256 + w, 512)
          c.fill()
        }
      for (let j = 0; j < 8; j++) {
        const x = 150 + random() * 190,
          y = 134 + random() * 176
        diamond(x, y, 18, 48, j % 2 === 0 ? '#f87a2a' : '#f4af2b')
      }
    })
    tile(14, () => {
      field(gradient('#2c2947', '#164656', '#1b6881', '#184764'))
      for (let y = 0; y < 8; y++) {
        rect(0, y * 64, 512, 18, '#0e2a38')
        rect(0, y * 64 + 18, 512, 5, '#f3bc6b')
        rect(0, y * 64 + 57, 512, 7, '#0e293769')
      }
      for (const x of [9, 480]) {
        rect(x, 0, 24, 512, '#674748')
        rect(x + 5, 0, 2, 512, '#ffeaa8')
        for (const y of [18, 244, 492]) disc(x + 13, y, 6, '#4a353a')
      }
      rect(302, 399, 133, 33, '#0c3041')
      rect(311, 409, 69, 8, '#bafaff')
      rect(389, 409, 16, 8, '#25dcfe')
      rect(411, 409, 9, 8, '#ffba75')
    })
    tile(15, () => {
      field(gradient('#854222', '#e9b05e', '#8c5029'))
      rect(8, 15, 496, 482, gradient('#271b38', '#a95637', '#ffb255', '#573827'), 6)
      for (const y of [148, 275, 410]) {
        for (let i = 0; i < 11; i++) {
          const x = 26 + i * 43 + random() * 9,
            r = 8 + 12 * random(),
            h = random() * 27
          const c = random() > 0.5 ? '#4a324883' : '#934337a6'
          rect(x - r * 0.5, y - h - 2 * r, r, h + 2 * r, c)
          disc(x, y - r * 0.9, r, c)
          rect(x - r * 0.74, y - h - 2 * r - 2, 1.48 * r, 5, c)
        }
        rect(0, y, 512, 13, '#703d35')
        rect(0, y, 512, 2, '#ffd67f')
      }
      for (let i = 0; i < 4; i++) {
        const x = 124 * i + 67
        const len = 42 + random() * 58
        rect(x - 2, 0, 4, len, '#352742')
        diamond(x, len, 22, 34, '#ffb24a')
        diamond(x, len, 14, 27, '#fff2ad')
      }
      for (let i = 0; i < 3; i++) {
        const x = i * 248
        rect(x, 0, 17, 512, '#522a32')
        rect(x + 3, 0, 4, 512, '#bb7647')
      }
      rect(0, 0, 512, 33, '#552939')
      rect(0, 482, 512, 30, '#4a2c35')
      glare()
    })
  })
}

// The entire district uses one material for architectural detail, one for
// two-sided fronds. Every mesh receives world-space coordinates.
export function solarSurfaces(parent, mode, fast) {
  const atlas = paint(mode, fast)
  const batch = () => ({ v: [], uv: [], indices: [] })
  const panels = batch(),
    foliage = batch()
  function quad(id, bl, br, tr, tl, v0 = 0, v1 = 1) {
    const b = id === 12 || id === 13 ? foliage : panels
    const i = b.v.length / 3
    const u = (id % 4) * 0.25 + 0.002,
      v = 0.75 - Math.floor(id / 4) * 0.25 + 0.002,
      L = 0.246
    b.v.push(...bl, ...br, ...tr, ...tl)
    b.uv.push(u, v + v0 * L, u + L, v + v0 * L, u + L, v + v1 * L, u, v + v1 * L)
    b.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function panel(id, x, y, z, w, h, yaw = 0, tilt = 0) {
    const C = Math.cos(yaw),
      S = Math.sin(yaw),
      st = Math.sin(tilt),
      ct = Math.cos(tilt)
    const corner = (u, v) => [x + u * C - v * S * st, y + v * ct, z - u * S - v * C * st]
    quad(id, corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2))
  }
  function finish() {
    for (const b of [panels, foliage]) {
      if (!b.indices.length) continue
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(b.v, 3))
      geometry.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
      geometry.setIndex(b.indices)
      if (b === panels) geometry.computeVertexNormals()
      const material =
        b === panels && !fast
          ? new T.MeshPhongMaterial({
              map: atlas,
              emissiveMap: atlas,
              emissive: 0x494245,
              specular: 0x353232,
              alphaTest: 0.48,
              shininess: 28
            })
          : new T.MeshBasicMaterial({
              map: atlas,
              color: b === panels ? 0xffecd8 : 0xe3dbba,
              side: b === foliage ? T.DoubleSide : T.FrontSide,
              alphaTest: 0.43
            })
      const surface = mesh(parent, geometry, material)
      surface.receiveShadow = !fast && b === panels
      surface.castShadow = !fast && b === foliage
    }
  }
  return { quad, panel, finish }
}
