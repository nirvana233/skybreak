import * as T from 'three'
import { mesh, PI } from './mesh.js'

// A thin energy shell. The rim is calculated in camera space so any incoming
// light grazes the silhouette without hiding the player inside it.
const shellVertex = `
 varying vec3 vEye;
 varying vec3 vN;
 varying vec3 vUnit;
 void main(){
   vec4 cam=modelViewMatrix*vec4(position,1.);
   vEye=-cam.xyz;
   vN=normalMatrix*normal;
   vUnit=position;
   gl_Position=projectionMatrix*cam;
 }
`
const shellFragment = `
 varying vec3 vEye;
 varying vec3 vN;
 varying vec3 vUnit;
 uniform vec3 tint;
 uniform float phase;
 uniform float frost;
 float hex(vec2 p){
   vec2 span=vec2(1.,1.73205);
   vec2 a=mod(p,span)-span*.5;
   vec2 b=mod(p+span*.5,span)-span*.5;
   vec2 d=abs(dot(a,a)<dot(b,b)?a:b);
   return max(d.x,dot(d,vec2(.5,.866025)));
 }
 void main(){
   float edge=pow(1.-clamp(dot(normalize(vEye),normalize(vN)),0.,1.),2.);
   float angle=atan(vUnit.z,vUnit.x)/6.283185;
   vec2 grid=vec2(angle*29.,vUnit.y*6.1+phase*.32);
   float d=hex(grid);
   float width=clamp(fwidth(d),.02,.17);
   float cells=smoothstep(.476-width,.483,d);
   float scan=pow(.5+.5*cos(vUnit.y*4.3-phase*2.75),16.);
   float rail=smoothstep(.28,.89,edge);
   float gloss=.15+.22*scan+.67*edge+cells*(.12+scan*.16);
   float ice=step(.5,frost);
   vec3 c=mix(tint,vec3(.82,.98,1.),rail*.72+ice*.14);
   c*=1.08+gloss*.92;
   float alpha=.043+.61*edge+.073*scan+cells*(.052+.19*scan+.16*edge);
   alpha+=ice*(.24+cells*.09);
   gl_FragColor=vec4(c,min(alpha,.91));
   #include <colorspace_fragment>
 }
`
export function barrierMaterial() {
  return new T.ShaderMaterial({
    vertexShader: shellVertex,
    fragmentShader: shellFragment,
    uniforms: { tint: { value: new T.Color() }, phase: { value: 0 }, frost: { value: 0 } },
    transparent: true,
    depthWrite: false
  })
}

// Each field is a single disc with procedural markings. Keeping the wave and
// the segmented edge in one shader prevents layers of transparent overdraw.
const glyphVertex = `
 varying vec2 vCoords;
 void main(){
   vCoords=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`
const glyphFragment = `
 varying vec2 vCoords;
 uniform vec3 tint;
 uniform float progress;
 uniform float age;
 uniform float motif;
 float stroke(float sd,float w,float aa){
   return 1.-smoothstep(w,w+aa,abs(sd));
 }
 void main(){
   float r=length(vCoords);
   float a=atan(vCoords.y,vCoords.x);
   float aa=clamp(fwidth(r),.001,.04);
   float ticks=step(.72,fract((a+age*.3)*15.2789));
   float arc=step(.06,fract((a-age*.445)*1.90986));
   float outer=stroke(r-.957,.005,aa)+stroke(r-.978,.002,aa);
   float band=stroke(r-.9,.019,aa)*arc;
   float mesh=stroke(r-.945,.027,aa)*ticks;
   float wave=fract(age*.93);
   float ripple=stroke(r-(.06+.88*wave),.018,aa)*(1.-wave);
   float shine=pow(smoothstep(.65,.96,r),3.)*(1.-smoothstep(.96,.998,r));
   float shape;
   if(motif<.5){
     float petal=pow(abs(sin(a*4.-age*.52)),1.15);
     shape=stroke(r-(.28+.58*petal),.002,aa)*.66;
   }else if(motif<1.5){
     shape=stroke(r-(.65+.18*cos(a*6.+age)),.004,aa)*.76;
   }else{
     float beam=abs(cos(a*6.+age*.88));
     shape=step(.985,beam)*smoothstep(.46,.85,r)*(1.-smoothstep(.85,.89,r));
   }
   float lines=outer+mesh*.5+band*.83+shape;
   float fade=smoothstep(0.,.09,progress)*(1.-smoothstep(.62,1.,progress));
   float alpha=(.026+.21*shine+.56*lines+.32*ripple)*fade;
   gl_FragColor=vec4(tint*(.96+lines*.93)+vec3(.13*lines),min(alpha,.84));
   #include <colorspace_fragment>
 }
`
export class Glyphs {
  constructor(scene, fast) {
    this.scene = scene
    this.fast = fast
    this.slots = []
    this.disk = new T.CircleGeometry(1, 72)
  }
  place(pos, range, tint, motif, life, follow = -1) {
    if (this.fast) return
    let slot = this.slots.find(x => !x.node.visible)
    if (!slot && this.slots.length >= 16) slot = this.slots.reduce((a, b) => (a.left < b.left ? a : b))
    if (!slot) {
      const mat = new T.ShaderMaterial({
        uniforms: {
          tint: { value: new T.Color() },
          progress: { value: 0 },
          age: { value: 0 },
          motif: { value: 0 }
        },
        vertexShader: glyphVertex,
        fragmentShader: glyphFragment,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        blending: T.AdditiveBlending
      })
      const node = mesh(this.scene, this.disk, mat)
      node.rotation.x = -PI / 2
      slot = { node, u: mat.uniforms }
      this.slots.push(slot)
    }
    slot.node.visible = true
    slot.node.position.copy(pos)
    slot.node.position.y += 0.08
    slot.u.tint.value.set(tint)
    slot.u.motif.value = motif
    Object.assign(slot, { life, left: life, range, follow })
  }
  update(s, dt) {
    for (const slot of this.slots) {
      const { node, u, life, range, follow } = slot
      if (!node.visible) continue
      slot.left -= dt
      const p = s.players[follow]
      if (slot.left <= 0 || (p && (p.dead || !p.buff))) {
        node.visible = false
        continue
      }
      if (p) node.position.set(p.x, p.y + 0.065, p.z)
      const progress = 1 - slot.left / life
      u.progress.value = progress
      u.age.value = life - slot.left
      node.scale.setScalar(range * (0.17 + 0.83 * (1 - Math.max(0, 1 - u.age.value * 2.8) ** 3)))
    }
  }
  clear() {
    for (const slot of this.slots) slot.node.visible = false
  }
  dispose() {
    this.disk.dispose()
  }
}
