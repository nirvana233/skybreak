import * as T from 'three'
import { lighting } from './lighting.js'
import { rng, texture, mesh } from './mesh.js'

// Grayscale surface detail. All paint and glass pick up the same environment as the sky.
function patina() {
  const rand = rng(775)
  const detail = texture(512, 512, (ctx, w, h) => {
    const img = ctx.createImageData(w, h)
    for (let y = 0; y < h; y++) {
      const row = rand() * 9
      for (let x = 0; x < w; x++) {
        const f = (x + y * w) * 4
        img.data[f] = 151 + rand() * 76 + row
        img.data[f + 1] = rand() * 255
        img.data[f + 2] = 165 + Math.sin(y * 0.31) * 12 + rand() * 28
        img.data[f + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    for (let j = 0; j < 275; j++) {
      ctx.save()
      ctx.translate(rand() * 512, rand() * 512)
      ctx.rotate(rand() * 3.14)
      ctx.lineWidth = 0.33 + rand() * 0.85
      ctx.strokeStyle = rand() > 0.6 ? 'rgba(21,22,34,.34)' : 'rgba(255,255,255,.57)'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(rand() * 42, rand() * 3)
      ctx.stroke()
      ctx.restore()
    }
  })
  detail.colorSpace = T.NoColorSpace
  detail.wrapS = detail.wrapT = T.RepeatWrapping
  return detail
}
export function surfaces(materials, view, pano, map) {
  const paint = patina()
  const sunDir = new T.Vector3(...lighting[map].direction).normalize()
  const night = map === 1
  for (const [m, type] of [
    [materials.base, 'world'],
    [materials.glass, 'glass'],
    [view.base, 'armor'],
    [view.glass, 'visor']
  ]) {
    const glass = type === 'glass' || type === 'visor',
      armor = type === 'armor' || type === 'visor'
    m.customProgramCacheKey = () => type + map
    m.onBeforeCompile = shader => {
      shader.uniforms.finishPano = { value: pano }
      shader.uniforms.wear = { value: paint }
      shader.uniforms.sunDir = { value: sunDir }
      shader.vertexShader =
        'varying vec3 texPos; varying vec3 objectN;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       texPos=position;
       objectN=normal;
     `
        )
      shader.fragmentShader =
        `varying vec3 texPos;
     varying vec3 objectN;
     uniform sampler2D finishPano;
     uniform sampler2D wear;
     uniform vec3 sunDir;
     ` +
        shader.fragmentShader.replace(
          '#include <envmap_fragment>',
          `
       vec3 viewDir=normalize(vViewPosition);
       vec3 worldN=inverseTransformDirection(normal,viewMatrix);
       vec3 ray=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
       vec2 lookup=vec2(atan(ray.x,-ray.z)*.31831+.53,clamp(asin(clamp(ray.y,-1.,1.))*.86+.31,.015,.98));
       ${map === 2 ? 'lookup=vec2(fract(atan(ray.x,-ray.z)*.159155+.525),clamp(asin(clamp(ray.y,-1.,1.))*.577+.25,.015,.98));' : ''}
       vec3 skyLight=texture2D(finishPano,lookup,${glass ? '1.5' : '3.2'}).rgb;
       vec3 N=abs(objectN);
       vec2 coords=N.y>N.x&&N.y>N.z?texPos.xz:N.x>N.z?texPos.zy:texPos.xy;
       vec3 grain=texture2D(wear,coords*${armor ? '3.2' : '.38'}).rgb;
       float fresnel=pow(1.-max(dot(viewDir,normal),0.),3.);
       float dusk=1.-smoothstep(6.,30.,length(vViewPosition));
       float relief=(grain.r-.735)*${armor ? '.46' : '.26'}*dusk;
       outgoingLight*=1.+relief;
       vec3 tint=${night ? 'vec3(.35,.48,.91)' : 'vec3(1.,.99,.94)'};
       float backRim=pow(max(dot(sunDir,ray),0.),5.);
       ${
         glass
           ? `
       outgoingLight=mix(outgoingLight,skyLight*(.74+grain.r*.23),.26+.51*fresnel);
       outgoingLight+=backRim*tint*.19;
       `
           : `
       float edge=(.07+fresnel)*(.62+.35*worldN.y);
       outgoingLight+=skyLight*edge*${armor ? '.67' : '.29'};
       outgoingLight+=tint*backRim*(fresnel*.19+.036);
       ${
         armor
           ? `
       float band=smoothstep(.59,.95,ray.y)*smoothstep(-.4,.28,worldN.y);
       outgoingLight+=band*skyLight*tint*(.18+.1*grain.g);
       outgoingLight+=vec3(.035,.12,.18)*fresnel;
       `
           : ''
       }
       `
       }
     `
        )
    }
  }
  return () => paint.dispose()
}
const vertexShader = `varying vec2 vUv;
void main(){
 vUv=uv;
 gl_Position=vec4(position.xy,0.,1.);
}`
const prefilter = `varying vec2 vUv;
uniform sampler2D image;
uniform vec2 stepUV;
void main(){
 vec3 value=vec3(0.);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec3 c=texture2D(image,vUv+vec2(float(i),float(j))*stepUV).rgb;
   float peak=max(max(c.r,c.g),c.b);
   value+=min(c,vec3(3.))*smoothstep(.71,1.4,peak);
 }
 gl_FragColor=vec4(value/9.,1.);
}`
const blur = `varying vec2 vUv;
uniform sampler2D image;
uniform vec2 stepUV;
void main(){
 vec3 c=texture2D(image,vUv).rgb*.227027;
 for(int i=0;i<2;i++){
   vec2 delta=stepUV*(i==0?1.384615:3.230769);
   c+=(texture2D(image,vUv+delta).rgb+texture2D(image,vUv-delta).rgb)*(i==0?.316216:.07027);
 }
 gl_FragColor=vec4(c,1.);
}`
const composite = `
varying vec2 vUv;
uniform sampler2D image;
uniform sampler2D zbuf;
uniform sampler2D bloom;
uniform vec2 px;
uniform vec2 tanFov;
uniform bool night;
uniform bool high;
const float splitDepth=.46;
float heightAt(vec2 uv,float d){
 return d<splitDepth?.018*4./(4.-d*(4.-.018)/splitDepth):.04*170./(170.-d*(170.-.04));
}
vec3 point(vec2 uv,float dist){
 return vec3((2.*uv-1.)*tanFov,-1.)*dist;
}
float occ(float d){
 float centerZ=heightAt(vUv,d);
 vec3 base=point(vUv,centerZ);
 vec3 dx=dFdx(base);
 vec3 dy=dFdy(base);
 vec3 n=normalize(cross(dx,dy));
 if(d>.9994)return 0.;
 float radius=(d<splitDepth?.048:.88);
 vec2 stride=clamp(vec2(radius)/(tanFov*centerZ)*.5,px*3.,px*39.);
 float f=fract(dot(gl_FragCoord.xy,vec2(.75487767,.5698403)))*6.283;
 vec2 v=vec2(cos(f),sin(f));
 float sum=0.;
 int count=high?12:6;
 for(int k=0;k<12;k++){
   if(k>=count)break;
   v=mat2(-.73737,-.67549,.67549,-.73737)*v;
   float r=(.45+float(k))/float(count);
   vec2 uv=vUv+stride*v*r;
   float q=texture2D(zbuf,uv).r;
   vec3 delta=point(uv,heightAt(uv,q))-base;
   float dist=max(.0001,length(delta));
   sum+=max(dot(n,delta)/dist-.105,0.)*(1.-smoothstep(.05*radius,radius,dist));
 }
 return clamp(sum/float(count)*1.58,0.,.57);
}
void main(){
 float d=texture2D(zbuf,vUv).r;
 vec3 c=texture2D(image,vUv).rgb;
 float ao=occ(d);
 c*=vec3(1.)-ao*vec3(1.,.92,.78);
 vec3 glare=texture2D(bloom,vUv).rgb;
 c+=glare*(night?.3:.155);
 float luma=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(luma),c,1.09);
 c=mix(c,c*vec3(1.038,1.008,.957),smoothstep(.3,1.4,luma));
 c+=vec3(.002,.005,.012)*(1.-smoothstep(.05,.5,luma));
 c=max(c,vec3(.0001));
 c=pow(c,vec3(1.048))*1.07;
 vec3 excess=max(c-.73,vec3(0.));
 c=min(c,vec3(.73))+excess/(1.+excess*3.12);
 c*=1.03;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`
// The close-up model uses the lower half of the depth buffer to preserve world depth for AO.
export class Finish {
  constructor(gl, night) {
    this.gl = gl
    this.scene = new T.Scene()
    this.camera = new T.Camera()
    const fp = gl.extensions.has('EXT_color_buffer_float')
    const format = fp ? T.HalfFloatType : T.UnsignedByteType
    this.full = new T.WebGLRenderTarget(1, 1, {
      type: format,
      depthBuffer: true,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType)
    })
    this.small = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type: format, depthBuffer: false }))
    const shader = (fragmentShader, uniforms) =>
      new T.ShaderMaterial({ vertexShader, fragmentShader, depthWrite: false, depthTest: false, uniforms })
    const u = () => ({ image: { value: null }, stepUV: { value: new T.Vector2() } })
    this.extract = shader(prefilter, u())
    this.blur = shader(blur, u())
    this.pass = shader(composite, {
      image: { value: this.full.texture },
      zbuf: { value: this.full.depthTexture },
      bloom: { value: this.small[0].texture },
      px: { value: new T.Vector2() },
      tanFov: { value: new T.Vector2() },
      night: { value: night },
      high: { value: false }
    })
    this.quad = mesh(this.scene, new T.PlaneGeometry(2, 2), this.pass)
    this.quad.frustumCulled = false
  }
  resize(w, h, quality) {
    const samples = quality === 2 ? 4 : 2
    if (this.full.samples !== samples) {
      this.full.dispose()
      this.full.samples = samples
    }
    this.full.setSize(w, h)
    for (const o of this.small) o.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2))
    this.pass.uniforms.high.value = quality === 2
    this.pass.uniforms.px.value.set(1 / w, 1 / h)
  }
  begin() {
    this.gl.setRenderTarget(this.full)
  }
  finish(camera) {
    const { gl, quad, extract, blur, pass, full, small } = this
    const render = (mat, output) => {
      quad.material = mat
      gl.setRenderTarget(output)
      gl.render(this.scene, this.camera)
    }
    extract.uniforms.image.value = full.texture
    extract.uniforms.stepUV.value.set(1.2 / full.width, 1.2 / full.height)
    render(extract, small[0])
    blur.uniforms.image.value = small[0].texture
    blur.uniforms.stepUV.value.set(1.15 / small[0].width, 0)
    render(blur, small[1])
    blur.uniforms.image.value = small[1].texture
    blur.uniforms.stepUV.value.set(0, 1.15 / small[0].height)
    render(blur, small[0])
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    pass.uniforms.tanFov.value.set(tan * camera.aspect, tan)
    render(pass, null)
  }
  dispose() {
    this.full.dispose()
    this.small.forEach(o => o.dispose())
    this.quad.geometry.dispose()
    for (const m of [this.extract, this.blur, this.pass]) m.dispose()
  }
}
