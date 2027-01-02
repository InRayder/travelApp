// 舞台：木頭底座、天氣、光線、阿琵
import * as T from 'three'
import { Kit, FX, rng } from './kit.js'
import { buildCity } from './cities.js'
const C = h => new T.Color(h), V = (x, y, z) => new T.Vector3(x, y, z)

// App 的天氣分成這 8 種（services/weather.ts 的 describeWeather）
export const WX = {
  晴: { sky: '#BFE0EC', cloud: 1, sun: 1 }, 晴時多雲: { sky: '#C3DDE6', cloud: 3, sun: .88 }, 陰: { sky: '#B7C6CC', cloud: 7, sun: .3, cc: '#D5D7D5' },
  霧: { sky: '#CDD3D0', cloud: 0, sun: .3, fog: 1 }, 毛毛雨: { sky: '#8FAAB8', cloud: 5, sun: .3, cc: '#C3C9CB', rain: 70, len: .16, wet: .6 },
  雨: { sky: '#56798F', cloud: 7, sun: .18, cc: '#98A3AA', rain: 260, len: .42, wet: 1, dim: .25 }, 雪: { sky: '#A9C1D3', cloud: 5, sun: .5, cc: '#E4E8EA', snow: 1 },
  雷雨: { sky: '#3B4A60', cloud: 8, sun: .1, cc: '#6D7784', rain: 300, len: .5, wet: 1, bolt: 1, dim: .5 },
}
const DAY = [[0, '#22304A', 1], [5, '#2C3A57', 1], [6.5, '#F3CDA6', .25], [8.5, null, 0], [16, null, 0], [18, '#E7A077', .35], [19.3, '#4A4A6B', .9], [21, '#22304A', 1], [24, '#22304A', 1]]
/** 這個時間、這種天氣的天空顏色和夜晚程度 */
export function skyAt(hour, wx) {
  const w = WX[wx], i = Math.max(1, DAY.findIndex(d => d[0] >= hour)), a = DAY[i - 1], b = DAY[i], t = (hour - a[0]) / (b[0] - a[0])
  const own = C(w.sky), c = d => !d[1] ? own.clone() : own.clone().lerp(C(d[1]), d[2] === 1 || d[2] === .9 ? (w.sun < .5 ? .8 : 1) : w.sun > .5 ? .85 : .25)
  const night = a[2] + (b[2] - a[2]) * t, sky = c(a).lerp(c(b), t)
  return { sky: '#' + sky.getHexString(), night, dark: sky.r * .3 + sky.g * .59 + sky.b * .11 < .2 }
}

const U = () => ({ uSnow: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 }, uFog: { value: 0 }, uFogC: { value: C('#CDD3D0') }, uT: { value: 0 }, uSky: { value: C('#BFE0EC') } })
function cityMaterial(u) {
  const m = new T.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fx; varying float vFx; varying vec3 vL; varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx=fx; vL=position; vUp=normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vFx; varying vec3 vL; varying vec3 vUp; uniform float uSnow,uWet,uNight,uFog,uT; uniform vec3 uFogC,uSky;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
bool isWin=vFx>.9&&vFx<2., isWater=abs(vFx-3.)<.1, isLamp=abs(vFx-4.)<.1, isDry=abs(vFx-5.)<.1, isPud=abs(vFx-6.)<.1, isLot=abs(vFx-7.)<.1;
if((isWater||isLot)&&length(vL.xz)>5.) discard;
if(isPud&&uWet<.5) discard;
float up=normalize(vUp).y;
if(isWater){ float w=n2(vL.xz*vec2(2.2,5.)+vec2(uT*.25,uT*.12)); diffuseColor.rgb*=mix(.9,1.12,smoothstep(.35,.75,w)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.72+uSky*.16,uWet); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.66,.74),uSnow*.5); }
else if(isPud){ diffuseColor.rgb=mix(uSky,vec3(.75,.86,.9),.25); }
else if(!isWin&&!isLamp){ diffuseColor.rgb*=1.-uWet*.3*smoothstep(-.2,.8,up);
 float edge=n2(vL.xz*5.)*.28+n2(vL.xz*14.)*.12; float road=isLot?smoothstep(.34,.6,n2(vL.xz*1.7+3.)+.12):1.;
 float s=smoothstep(.34,.52,up-edge*.55+.06)*uSnow*(isDry?.35:1.)*road; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.93),s); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(isWin){ float on=step(vFx-1.,uNight*.72); totalEmissiveRadiance+=vec3(1.,.66,.26)*on*.95; diffuseColor.rgb*=1.-on*.5; }
if(isLamp) totalEmissiveRadiance+=vColor.rgb*min(1.,uNight*1.3)*1.1;`)
      .replace('#include <opaque_fragment>', `float fg=uFog*(1.-smoothstep(.15,3.3,vL.y+n2(vL.xz*.9+vec2(uT*.12,0.))*1.3-.6))*.68; outgoingLight=mix(outgoingLight,uFogC,fg);
#include <opaque_fragment>`)
  }
  return m
}

// ---------- 阿琵 ----------
function apei(mat) {
  const mk = f => { const k = new Kit(7); f(k); return k.mesh(mat) }, g = new T.Group(), W = '#FBF8EE', K = '#2E2C29', Y = '#E6B422'
  const o = { fx: FX.dry, ao: .1, d: 3, smooth: true }
  g.add(mk(k => {
    k.ball(.25, W, 0, .44, -.02, { ...o, sy: 1, sz: 1.08 }); k.ball(.13, W, 0, .46, -.27, { ...o, sz: 1.3, sy: .6 })
    k.cyl(.12, .17, .2, W, 0, .6, .03, { seg: 18, fx: FX.dry, ao: 0 }); k.ball(.21, W, 0, .9, .03, o)
    k.ball(.155, K, 0, .885, .125, { ...o, sy: .95, sz: .78, ao: 0 })
    for (const s of [-1, 1]) { k.ball(.026, '#FFFDF6', s * .072, .925, .214, { ...o, ao: 0 }); k.ball(.036, '#F0A898', s * .172, .835, .085, { ...o, sz: 1, ao: 0 }) }
    k.box(.085, .04, .3, K, 0, .8, .35, { c: .018, fx: FX.dry, ao: 0 }); k.cyl(.085, .085, .035, K, 0, .8, .53, { seg: 18, fx: FX.dry, ao: 0 })
  }))
  // 腳分開做，繞著屁股前後擺
  const legs = [-.09, .09].map(x => { const m = mk(k => { k.cyl(.018, .018, .24, K, 0, -.24, 0, { seg: 7, fx: FX.dry }); k.box(.085, .025, .14, K, 0, -.24, .035, { c: .01, fx: FX.dry }) }); m.position.set(x, .24, 0); g.add(m); return m })
  const wear = {
    fold: mk(k => { for (const s of [-1, 1]) k.ball(.17, '#EFE9DA', s * .2, .45, -.05, { ...o, sx: .38, sy: .92, sz: 1.15 }) }),
    crest: mk(k => {
    for (const [a, l] of [[-.5, .2], [0, .25], [.5, .2]]) k.box(.05, l, .035, Y, a * .16, 1, -.15, { rx: -.75, rz: -a, c: .015, fx: FX.dry, ao: 0 })
    }),
    umb: mk(k => {
      k.cyl(.013, .013, 1.25, '#6E523C', .24, .36, .12, { seg: 6, fx: FX.dry }); const pts = [], R = .62, n = 8, P = (i, t) => V(Math.sin(i / n * 6.2832) * R * Math.sin(t * 1.45), .42 * Math.cos(t * 1.45), Math.cos(i / n * 6.2832) * R * Math.sin(t * 1.45))
      for (let c = 0; c < 2; c++) { pts.length = 0; for (let i = c; i < n; i += 2) for (let t = 0; t < 5; t++) { const a = P(i, t / 5), b = P(i + 1, t / 5), d = P(i + 1, (t + 1) / 5), e = P(i, (t + 1) / 5); pts.push(a, e, d, a, d, b) } const q = new T.BufferGeometry().setFromPoints(pts); k.add(q, c ? '#FBF3DC' : Y, { x: .24, y: 1.2, z: .12, fx: FX.dry, ao: .12 }); const q2 = new T.BufferGeometry().setFromPoints(pts.flatMap((p, i) => i % 3 ? [] : [pts[i], pts[i + 2], pts[i + 1]]).map(p => p.clone().multiplyScalar(.985))); k.add(q2, c ? '#E8DCBB' : '#C99A1C', { x: .24, y: 1.2, z: .12, fx: FX.dry, ao: 0 }) }
      k.cyl(.012, .016, .1, '#6E523C', .24, 1.6, .12, { seg: 6, fx: FX.dry })
    }),
    snow: mk(k => { const t = new T.TorusGeometry(.15, .06, 10, 22); t.rotateX(Math.PI / 2); k.add(t, '#C5533D', { smooth: true, y: .68, z: .03, fx: FX.dry }); k.box(.09, .26, .05, '#C5533D', .12, .42, .22, { rz: .12, rx: -.12, c: .02, fx: FX.dry }); const h = new T.SphereGeometry(.225, 20, 10, 0, 6.2832, 0, 1.45); k.add(h, '#3F6E8C', { smooth: true, y: .955, z: .015, fx: FX.dry, ao: 0 }); k.cyl(.232, .232, .07, '#F3EBDA', 0, .95, .015, { seg: 22, fx: FX.dry, ao: 0 }); k.ball(.065, '#F3EBDA', 0, 1.2, .01, { ...o, d: 1 }) }),
    sun: mk(k => { k.cyl(.3, .31, .022, '#DDBF7B', 0, 1.02, -.03, { rx: -.22, seg: 26, fx: FX.dry, ao: 0 }); k.cyl(.15, .19, .15, '#E3C88A', 0, 1.03, -.03, { rx: -.22, seg: 22, fx: FX.dry, ao: 0 }); k.cyl(.19, .196, .045, '#C5533D', 0, 1.04, -.03, { rx: -.22, seg: 22, fx: FX.dry, ao: 0 }) }),
  }
  wear.raft = mk(k => { for (let i = 0; i < 6; i++) k.cyl(.07, .07, .95, i % 2 ? '#B98E5E' : '#A87D50', (i - 2.5) * .145, .0, .475, { seg: 9, rx: -Math.PI / 2, fx: FX.dry, ao: 0, smooth: true }); for (const z of [-.3, .3]) k.box(.92, .035, .07, '#8A6440', 0, .055, z, { c: .01, fx: FX.dry }) })
  for (const w of Object.values(wear)) g.add(w)
  // 飛的時候才張開的翅膀：三排羽毛，繞著肩膀拍
  const wings = [-1, 1].map(s => { const m = mk(k => { k.ball(.15, W, s * .17, 0, 0, { ...o, sx: 1.5, sy: .3, sz: .95 }); for (let i = 0; i < 6; i++) k.box(.13, .022, .3 - Math.abs(i - 2) * .025, i > 3 ? '#E3DCCB' : '#F4EFE2', s * (.2 + i * .088), -.005 - i * .002, -.06 - i * .012, { ry: s * -.06 * i, c: .01, fx: FX.dry, ao: 0 }) }); m.position.set(s * .13, .56, 0); m.visible = false; g.add(m); return m })
  return { g, wear, wings, legs }
}

// ---------- 雨、雪、蒸氣：一次畫完，在顯示卡上動 ----------
function particles(geo, n, color, body, opt = {}) {
  const g = new T.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal)
  const r = rng(n + 5), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const q = Math.sqrt(r()) * 4.7, t = r() * 6.2832; a.set([Math.cos(t) * q, r(), Math.sin(t) * q, r()], i * 4) }
  if (opt.at) opt.at.forEach((s, i) => { for (let j = 0; j < opt.each; j++) a.set([s[0], j / opt.each + i * .13, s[2], s[3]], (i * opt.each + j) * 4) })
  g.setAttribute('sd', new T.InstancedBufferAttribute(a, 4)); if (opt.at) { const y = new Float32Array(n); opt.at.forEach((s, i) => y.fill(s[1], i * opt.each, (i + 1) * opt.each)); g.setAttribute('sy', new T.InstancedBufferAttribute(y, 1)) }
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: C(color) }, k: { value: opt.k || 1 }, o: { value: opt.o || .6 } }, vertexShader: `attribute vec4 sd; ${opt.at ? 'attribute float sy;' : ''} uniform float t,k; varying float vA; varying vec3 vN; void main(){ vec3 p=position; vA=1.; vN=normal; ${body} gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: `uniform vec3 c; uniform float o; varying float vA; varying vec3 vN; void main(){ gl_FragColor=vec4(c*(.9+.1*vN.y),o*vA); #include <colorspace_fragment>\n }`.replace('#include', '\n#include') })
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; return mesh
}

export class Stage {
  constructor(canvas, { dpr = 2, still = false } = {}) {
    this.still = still
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: still })
    r.setPixelRatio(dpr); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false
    r.toneMapping = T.NoToneMapping
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(19, 1, 1, 80)
    this.u = U(); this.mat = cityMaterial(this.u)
    this.hemi = new T.HemisphereLight('#fff', '#fff', 1); this.sun = new T.DirectionalLight('#fff', 2); this.top = new T.DirectionalLight('#fff', .6)
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.radius = 3.5
    this.top.castShadow = true; this.top.shadow.mapSize.set(512, 512); this.top.shadow.radius = 7; this.top.position.set(.6, 14, 1.2)
    for (const l of [this.sun, this.top]) { const c = l.shadow.camera; c.left = c.bottom = -6.4; c.right = c.top = 6.4; c.near = 1; c.far = 34; l.shadow.bias = -.0006; l.shadow.normalBias = .035 }
    this.flash = new T.PointLight('#FFF2C4', 0, 0, 0); this.flash.position.set(-1.5, 4.5, 2.5)
    this.scene.add(this.hemi, this.sun, this.top, this.flash)
    this.town = new T.Group(); this.scene.add(this.town)
    // 木頭底座
    const b = new Kit(3); const prof = [[0, -.95], [4.72, -.95], [4.84, -.9], [4.88, -.8], [4.84, -.7], [4.98, -.62], [5.16, -.5], [5.2, -.38], [5.16, -.27], [5.05, -.2], [0, -.2]].map(p => new T.Vector2(...p))
    b.add(new T.LatheGeometry(prof, 96), '#CDAA80', { smooth: true, ao: .12, fx: FX.dry }); const bm = b.mesh(this.mat); bm.position.y = -.12; this.scene.add(bm)
    this.plate = this.makePlate(); this.scene.add(this.plate)
    this.bu = { ...this.u, uFog: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 } }; this.bird = apei(cityMaterial(this.bu)); this.bird.g.scale.setScalar(.98); this.scene.add(this.bird.g)
    // 太陽、月亮
    this.orb = new T.Mesh(new T.IcosahedronGeometry(.62, 4), new T.MeshBasicMaterial({ color: '#F2BE35' })); this.scene.add(this.orb)
    this.clouds = new T.Group(); this.scene.add(this.clouds); this.cloudMat = new T.MeshLambertMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .2 })
    const pr = rng(12), spots = [[-3.1, 4.75, -1.6, .95], [3.2, 4.95, -2, .9], [.3, 5.1, -3.2, 1], [-1.5, 5, -2.6, .95], [1.8, 5.05, -2.7, .95], [-3.7, 5.05, -3, .8], [3.9, 4.35, -1.2, .75], [0, 4.7, -3.8, 1.05]]
    for (const [x, y, z, s] of spots) { const k = new Kit(x * 91 + 300 | 0); for (const [a, bb, c, q] of [[0, 0, 0, .62], [.62, -.1, .1, .46], [-.64, -.08, .05, .48], [.28, .26, -.1, .46], [-.3, .2, .05, .43], [1.05, -.2, 0, .29], [-1.05, -.2, 0, .3]]) k.ball(q * (.92 + pr() * .16), '#fff', a, bb + q * .3, c, { d: 3, smooth: true, ao: 0, sy: .82 }); const m = k.mesh(this.cloudMat); m.position.set(x, y, z); m.scale.setScalar(s); m.userData = { x, p: pr() * 6 }; m.receiveShadow = false; this.clouds.add(m) }
    // 雨雪
    this.rain = particles(new T.BoxGeometry(.026, 1, .026), 300, '#E3EFF4', 'p.y*=k; float y=mod(sd.y*6.-t*(5.2+sd.w*1.4),6.); p+=vec3(sd.x-y*.07,y,sd.z); vA=smoothstep(0.,.25,y)*smoothstep(6.,5.2,y);', { o: .62 })
    this.drop = particles((() => { const g = new T.RingGeometry(.72, 1, 20); g.rotateX(-Math.PI / 2); return g })(), 46, '#F0F7F9', 'float q=fract(sd.y+t*(.7+sd.w*.5)); p*=.03+q*.2; p+=vec3(sd.x,.045,sd.z); vA=(1.-q);', { o: .7 })
    this.snow = particles(new T.IcosahedronGeometry(1, 1), 190, '#FFFFFF', 'p*=.026+sd.w*.032; float y=mod(sd.y*6.2-t*(.42+sd.w*.3),6.2); p+=vec3(sd.x+sin(t*.8+sd.w*40.)*.18,y,sd.z+cos(t*.6+sd.y*30.)*.18); vA=smoothstep(0.,.2,y)*smoothstep(6.2,5.4,y);', { o: .96 })
    this.mist = new T.Group(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + .5, k = new Kit(i + 40); for (const [x, s] of [[0, .5], [.55, .38], [-.55, .4], [1, .24], [-1, .26]]) k.ball(s, '#fff', x, 0, 0, { d: 3, smooth: true, ao: 0, sy: .42 }); const m = k.mesh(this.mistMat ||= new T.MeshLambertMaterial({ color: '#fff', transparent: true, opacity: .6 })); m.castShadow = m.receiveShadow = false; m.position.set(Math.cos(a) * 3.9, .55 + (i % 3) * .5, Math.sin(a) * 3.3); m.userData = { x: m.position.x, p: i }; this.mist.add(m) }
    // 閃電
    const bk = new Kit(9), sh = new T.Shape(); [[.1, 0], [-.42, -1.15], [-.06, -1.1], [-.4, -2.3], [.5, -.82], [.12, -.86], [.52, 0]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); const bg = new T.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: false }); this.bolt = new T.Mesh(bg, new T.MeshBasicMaterial({ color: '#F7CB45' })); this.bolt.position.set(-2.35, 4.55, -1.2); this.bolt2 = this.bolt.clone(); this.bolt2.scale.setScalar(.7); this.bolt2.position.set(3.1, 4.6, -1.7)
    this.scene.add(this.rain, this.drop, this.snow, this.mist, this.bolt, this.bolt2)
    this.rot = 0; this.look = { hour: 12, wx: '晴' }
  }
  makePlate() {
    const c = this.pc = document.createElement('canvas'); c.width = 640; c.height = 128
    this.ptex = new T.CanvasTexture(c); this.ptex.colorSpace = T.SRGBColorSpace; this.ptex.anisotropy = 8
    const w = .3, g = new T.CylinderGeometry(5.235, 5.235, .44, 24, 1, true, -w / 2, w), m = new T.Mesh(g, this.plateMat = new T.MeshLambertMaterial({ map: this.ptex, emissiveMap: this.ptex, emissive: '#fff', emissiveIntensity: .3 })); m.position.y = -.55; m.receiveShadow = true
    return m
  }
  label(t) { const x = this.pc.getContext('2d'); x.fillStyle = '#FFFBEF'; x.fillRect(0, 0, 640, 128); x.strokeStyle = '#D9C79F'; x.lineWidth = 6; x.strokeRect(11, 11, 618, 106); x.fillStyle = '#2E2C29'; x.font = '900 76px "Noto Sans TC","PingFang TC","WenQuanYi Zen Hei",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '14px'; x.fillText(t, 327, 69, 590); this.ptex.needsUpdate = true }
  /** label：牌子上的字，空的就不放牌子；country：國外的通用型不放日式的東西 */
  setCity(name, base, country = 'jp', label = name) {
    this.town.traverse(o => o.geometry?.dispose()); this.town.clear(); if (this.smoke) { this.smoke.geometry.dispose(); this.town.remove(this.smoke); this.smoke = null }
    const { k, def } = buildCity(name, base, country); this.mesh = k.mesh(this.mat); this.town.add(this.mesh); this.tris = k.P.length / 9
    if (k.steam.length) { this.smoke = particles(new T.IcosahedronGeometry(1, 2), k.steam.length * 5, '#FFFFFF', 'float q=fract(sd.y+t*.16); p*=(.07+q*.2)*sd.w; p+=vec3(sd.x+sin(q*5.+sd.y*9.)*.1,sy+q*1.15*sd.w,sd.z); vA=smoothstep(0.,.15,q)*(1.-q);', { at: k.steam, each: 5, o: .62 }); this.town.add(this.smoke) }
    this.train = null; this.def = def; this.fly = this.sp = 0; this.spot = null; this.air = this.hop = this.walk = false; this.grid = null
    if (def.loop) { this.train = new T.Group(); for (let i = 0; i < 4; i++) { const c = new Kit(i + 2); c.at(0, 0, 0, 0, () => { c.box(.27, .32, .82, '#E9E6DC', 0, 0, 0, { c: .045, fx: FX.dry }); c.box(.275, .07, .825, '#8DB54A', 0, .05, 0, { c: .015, fx: FX.dry }); c.wins(.27, .16, .8, 1, 1, { y: .15, tall: .8, fill: .6 }) }); const m = c.mesh(this.mat); m.userData.a = i * .2; this.train.add(m) } this.town.add(this.train) }
    if (!this.still && !this.calm) { this.rise = 0; this.t0 = undefined } else { this.rise = 1 }
    this.plate.visible = !!label; if (label) this.label(label); this.set(this.look)
  }
  set(look) {
    this.look = { ...this.look, ...look }; const { hour, wx } = this.look, w = WX[wx], s = this.sky = skyAt(hour, wx), n = s.night, u = this.u, dull = 1 - w.sun
    u.uSnow.value = w.snow || 0; u.uWet.value = w.wet || 0; u.uNight.value = Math.max(n, w.dim || 0); u.uFog.value = w.fog || 0; u.uSky.value.set(s.sky); u.uFogC.value.set('#DCE0DC').multiplyScalar(1 - n * .72)
    const a = (Math.min(19, Math.max(5.5, hour)) - 5.5) / 13.5 * Math.PI, low = 1 - Math.sin(a)
    this.sun.position.set(-Math.cos(a) * 11, 5 + Math.sin(a) * 8, 7.5)
    this.sun.color.set('#FFF4DF').lerp(C('#FFA868'), low * .8 * (w.sun > .5 ? 1 : .3)).lerp(C('#8FA6DA'), n); this.sun.intensity = (.35 + w.sun * 2.1) * (1 - n * .6)
    this.hemi.color.set('#F4F7F8').lerp(C(s.sky), .35).lerp(C('#8C9BCB'), n * .7); this.hemi.groundColor.set('#D6CDBE').lerp(C('#4B4A62'), n); this.hemi.intensity = (1.25 + dull * .35) * (1 - n * .36) * (w.dim ? 1 - w.dim * .5 : 1)
    this.top.intensity = (.55 + dull * .75) * (1 - n * .65) * (w.dim ? .75 : 1); this.top.color.copy(this.hemi.color)
    this.cloudMat.color.set(w.cc || '#FFFFFF').lerp(C('#6C7799'), n * .6); this.cloudMat.emissive.copy(this.cloudMat.color); this.cloudMat.emissiveIntensity = .3 * (1 - n * .6) * (w.dim ? .6 : 1); this.clouds.children.forEach((c, i) => { c.visible = i < w.cloud; c.castShadow = w.sun > .5 && i < 2 })
    const moon = n > .6, clear = w.sun > .5; this.orb.visible = clear; this.orb.material.color.set(moon ? '#F6EBC8' : low > .5 ? '#F08A4B' : '#F2BE35'); const q = moon ? 1.95 : a; this.orb.position.set(-Math.cos(q) * 4.9, 3.5 + Math.sin(q) * 1.05, -5.2); this.orb.scale.setScalar(moon ? .78 : 1)
    this.rain.visible = this.drop.visible = !!w.rain; if (w.rain) { this.rain.geometry.instanceCount = w.rain; this.rain.material.uniforms.k.value = w.len; this.drop.geometry.instanceCount = w.rain > 100 ? 46 : 16 }
    this.snow.visible = !!w.snow; this.mist.visible = !!w.fog; this.bolt.visible = this.bolt2.visible = !!w.bolt
    const e = this.bird.wear; e.umb.visible = !!w.rain; e.crest.visible = !(w.snow || wx === '晴' && n < .5); e.snow.visible = !!w.snow; e.sun.visible = wx === '晴' && n < .5
    this.dirty = true; return s
  }
  size(w, h) { this.r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; const half = Math.tan(c.fov * Math.PI / 360), need = Math.max(5.45 / half, 5.5 / (half * c.aspect)); const el = .47; c.position.set(0, 2 + Math.sin(el) * need, Math.cos(el) * need); c.lookAt(0, 2, 0); c.updateProjectionMatrix(); this.dirty = true }
  /** 從上面看下去的高度表：每格最高的東西多高、是不是水。走路和降落都查它 */
  ground() {
    const N = 96, H = new Float32Array(N * N).fill(-1), W = new Uint8Array(N * N), { position: p, fx } = this.mesh.geometry.attributes, c = v => (v + 5) / 10 * N - .5
    const put = (i, j, y, w) => { const q = j * N + i; if (y > H[q]) { H[q] = y; W[q] = w } }
    for (let t = 0; t < p.count; t += 3) {
      const X = [0, 1, 2].map(i => c(p.getX(t + i))), Z = [0, 1, 2].map(i => c(p.getZ(t + i))), Y = [0, 1, 2].map(i => p.getY(t + i)), w = Math.abs(fx.getX(t) - 3) < .1 ? 1 : 0
      for (let i = 0; i < 3; i++) { const a = Math.round(X[i]), b = Math.round(Z[i]); if (Y[i] > .13 && a >= 0 && b >= 0 && a < N && b < N) put(a, b, Y[i], w) }
      const D = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]); if (Math.abs(D) < 1e-6) continue
      for (let j = Math.max(0, Math.ceil(Math.min(...Z))); j <= Math.min(N - 1, Math.max(...Z)); j++) for (let i = Math.max(0, Math.ceil(Math.min(...X))); i <= Math.min(N - 1, Math.max(...X)); i++) { const a = ((Z[1] - Z[2]) * (i - X[2]) + (X[2] - X[1]) * (j - Z[2])) / D, b = ((Z[2] - Z[0]) * (i - X[2]) + (X[0] - X[2]) * (j - Z[2])) / D; if (a >= -.001 && b >= -.001 && a + b <= 1.001) put(i, j, a * Y[0] + b * Y[1] + (1 - a - b) * Y[2], w) }
    }
    return this.grid = { N, H, W }
  }
  /** 這個角度、這個半徑站得下嗎？站得下就回傳高度和是不是水 */
  free(a, r) {
    if (r > 5) return { y: -.33, water: false }
    const { N, H, W } = this.grid || this.ground(), x = Math.sin(a) * r, z = Math.cos(a) * r, q = (u, v) => Math.round((v + 5) / 10 * N - .5) * N + Math.round((u + 5) / 10 * N - .5)
    if (r > 4.6) { if (H[q(x * .965, z * .965)] > .2) return null } else for (const [u, v] of [[.27, 0], [-.27, 0], [0, .27], [0, -.27], [.19, .19], [-.19, .19], [.19, -.19], [-.19, -.19]]) if (H[q(x + u, z + v)] > .2) return null
    const k = q(x, z); return H[k] > .2 ? null : { y: Math.max(0, H[k]), water: !!W[k] }
  }
  /** 從最靠近鏡頭的邊邊開始，往兩旁找一塊空地；水上就給他木筏 */
  land() {
    for (let i = 0; i < 63; i++) for (const r of [4.25, 4, 3.75]) { const a = -this.rot + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .1 + .03, h = this.free(a, r); if (h) return this.spot = { a, r, ...h } }
    return this.spot = { a: -this.rot, r: 4.3, y: 0 }
  }
  /** 慢慢轉：在轉盤上走路，走回前面。轉快了或被擋住：飛起來，慢下來再降落 */
  birdMove(t) {
    const { g, wear, wings, legs } = this.bird, dt = Math.min(.1, t - (this.bt ?? t)), wrap = v => Math.atan2(Math.sin(v), Math.cos(v)); this.bt = t; if (!this.spot) { this.land(); this.fly = 0 }
    const turn = this.rot - (this.pr ?? this.rot); this.pr = this.rot; if (dt) this.sp += (Math.abs(turn) / dt - this.sp) * (1 - Math.exp(-dt / .15))
    const scr = () => wrap(this.spot.a + this.rot)
    if (!this.air && this.sp > 1.3 && !this.calm) { this.air = true; this.hop = false; this.ang = scr() }
    if (this.air && !this.turning && this.fly > .7 && (this.hop ? Math.abs(this.ang) < .12 && this.sp < 1.3 : this.sp < .5)) { this.air = this.hop = false; this.land() }
    // 走路
    let pace = 0, dir = 0; const off = scr()
    if (!this.air && !this.fly && dt && !this.calm) {
      this.walk = Math.abs(off) > (this.walk ? .03 : .1)
      if (this.walk) {
        dir = off > 0 ? -1 : 1; pace = Math.max(.22, Math.min(1.6, Math.abs(off) * 4)); const s = this.spot, a = s.a + dir * pace * dt
        const ok = (r, n) => { for (let i = 0; i <= n; i++) if (!this.free(a + dir * i * .05, r)) return false; return true }, now = s.to ?? s.r
        // 先走原本那圈；被房子或樹擋住就換一圈，真的沒路就走木頭底座的邊邊
        const r = now > 4.6 && ok(4.3, 9) ? 4.3 : now > 5 && ok(4.8, 9) ? 4.8 : now > 5 ? now : [now, 4.25, 4.45, 4, 4.72, 4.88].find(r => ok(r, r === now ? 4 : 6)) || 5.08
        if (r) { const h = this.free(a, r); s.a = a; s.to = r; s.r += (r - s.r) * Math.min(1, dt * 8); s.y += (h.y - s.y) * Math.min(1, dt * 14); s.water = h.water } else { pace = 0; this.air = this.hop = true; this.ang = off }
      }
    }
    const up = this.air; this.fly = Math.max(0, Math.min(1, this.fly + (up ? dt * 3.2 : -dt * 1.25))); const f = this.fly * this.fly * (3 - 2 * this.fly), home = scr()
    this.ang = f > 0 ? (this.ang ?? home) + wrap((up ? 0 : home) - (this.ang ?? home)) * Math.min(1, dt * (up ? 4 : 7)) : home
    const q = this.spot, go = pace > 0 && !q.water; this.stride = (this.stride || 0) + dt * Math.min(17, 6 + pace * 11) * (go ? 1 : 0); this.gait = (this.gait || 0) + ((go ? 1 : 0) - (this.gait || 0)) * Math.min(1, dt * 12)
    const st = Math.sin(this.stride), r = q.r + (3.2 - q.r) * f, base = q.water ? .05 + Math.sin(t * 1.3) * .02 : q.y; g.position.set(Math.sin(this.ang) * r, base + f * 2.1 + f * Math.sin(t * 3) * .08 + Math.abs(Math.cos(this.stride)) * .045 * this.gait, Math.cos(this.ang) * r)
    const lean = dt ? Math.max(-.5, Math.min(.5, turn / dt * .12)) : 0; this.ln = (this.ln || 0) + (lean - (this.ln || 0)) * .12
    // 走路時側身朝前進的方向，停下來再轉回來看鏡頭
    const face = pace > 0 ? this.ang + dir * 1.2 : .5 + Math.sin(t * .7) * .1 * (1 - f) + (1 - f) * home * .6; this.yaw = dt && this.yaw !== undefined ? this.yaw + wrap(face - this.yaw) * Math.min(1, dt * 7) : face
    g.rotation.set(f * .35 + this.gait * .07, this.yaw, this.ln * f + st * .085 * this.gait); g.scale.set(.98, .98 + Math.sin(t * 2.4) * .01, .98)
    legs.forEach((l, i) => { l.rotation.x = (i ? 1 : -1) * st * .62 * this.gait + f * .7 })
    const open = f > .03; wear.fold.visible = !open; const flap = Math.sin(t * (up ? 13 : 17)) * .62; wings.forEach((w, i) => { w.visible = open; w.rotation.z = (i ? 1 : -1) * (flap + .18); w.scale.setScalar(.35 + .9 * Math.min(1, f * 4)) })
    wear.raft.visible = !!q.water && f < .25; if (f > 0 || pace || this.gait > .01) this.dirty = true
  }
  draw(t) {
    const u = this.u; u.uT.value = t; this.town.rotation.y = this.rot; if (this.rise < 1) { this.rise = Math.min(1, (t - (this.t0 ??= t)) / .7); const q = 1 - this.rise; this.town.scale.y = Math.max(.02, 1 - q * q * q * Math.cos((1 - q) * 4)); this.dirty = true }
    for (const p of [this.rain, this.drop, this.snow, this.smoke]) if (p) p.material.uniforms.t.value = t + 3
    if (this.smoke) this.smoke.material.uniforms.c.value.set('#FFFFFF').multiplyScalar(1 - this.sky.night * .45)
    this.clouds.children.forEach(c => { c.position.x = c.userData.x + Math.sin(t * .18 + c.userData.p) * .22 }); this.mist.children.forEach(c => { c.position.x = c.userData.x + Math.sin(t * .22 + c.userData.p) * .4 })
    this.birdMove(t)
    if (this.train) this.train.children.forEach(m => { const a = -t * .22 + m.userData.a + 1.1; m.position.set(Math.cos(a) * 4.42, .59, Math.sin(a) * 4.42); m.rotation.y = -a })
    const w = WX[this.look.wx]; if (w.bolt) { const q = t % 4.2, on = this.still || this.calm || q < .5; this.bolt.visible = on; this.bolt2.visible = this.still || (q > 2.3 && q < 2.7); this.flash.intensity = this.still || this.calm ? .8 : q < .5 ? 1.3 * (1 - q * 2) : 0 } else this.flash.intensity = 0
    // 轉動、換天氣或有電車時才重算影子
    if (this.dirty || this.rot !== this.lastRot || this.train) { this.r.shadowMap.needsUpdate = true; this.dirty = false; this.lastRot = this.rot }
    this.r.render(this.scene, this.cam)
  }
  /** 跑不動的手機：解析度和影子都降一級 */
  lite() { this.r.setPixelRatio(1); this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.dirty = true }
  /** 關掉畫面時把顯示卡的記憶體還回去 */
  dispose() { this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.shadow?.dispose?.() }); this.ptex.dispose(); this.r.dispose(); this.r.forceContextLoss() }
}
