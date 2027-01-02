// 抵達的舞台：沿用天氣小城市的模型，多了從地面升起、光圈、光點，和跟著手機轉的鏡頭
import * as T from 'three'
import { Stage } from './stage.js'
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)
const back = x => { x = Math.min(1, Math.max(0, x)); const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2) }

export class Arrive extends Stage {
  constructor(cv, o) {
    super(cv, o)
    this.t = null
    const lights = new Set([this.hemi, this.sun, this.top, this.flash]), all = this.all = new T.Group()
    for (const c of [...this.scene.children]) if (!lights.has(c)) all.add(c)
    this.scene.add(all); all.visible = false
    // 底座下面的影子，讓模型看起來真的擺在那裡
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 34, 64, 64, 64)
    g.addColorStop(0, 'rgba(10,12,20,.62)'); g.addColorStop(.45, 'rgba(10,12,20,.28)'); g.addColorStop(1, 'rgba(10,12,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128)
    const sh = new T.Mesh(new T.PlaneGeometry(17, 17), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -1.1; sh.renderOrder = -2; all.add(sh)
    // 從中心往外散開的光圈
    this.rings = [0, 1, 2].map(i => { const m = new T.Mesh(new T.RingGeometry(.955, 1, 90), new T.MeshBasicMaterial({ color: '#FFF1C2', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = -1.05; m.visible = false; m.userData.d = i * .28; this.scene.add(m); return m })
    // 往上飄的光點
    const n = 70, p = new Float32Array(n * 3), s = this.seed = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) s[i] = Math.abs(Math.sin(i * 91.7 + 3) * 4375.5) % 1
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(p, 3))
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dx = dot.getContext('2d'), dg = dx.createRadialGradient(16, 16, 1, 16, 16, 16); dg.addColorStop(0, '#FFFBE8'); dg.addColorStop(.3, 'rgba(255,232,160,.8)'); dg.addColorStop(1, 'rgba(255,225,140,0)'); dx.fillStyle = dg; dx.fillRect(0, 0, 32, 32)
    this.motes = new T.Points(pg, new T.PointsMaterial({ map: new T.CanvasTexture(dot), size: .34, transparent: true, depthWrite: false })); this.motes.frustumCulled = false; this.motes.visible = false; this.scene.add(this.motes)
    this.q = new T.Quaternion(); this.aim = new T.Quaternion(); this.yaw0 = null; this.zoom = 1; this.ar = false; this.base = new T.Vector3()
  }
  resize(w, h) { this.w = w; this.h = h; this.r.setSize(w, h, false); this.ar ? this.lens() : this.still2() }
  /** 照片模式：固定鏡頭，模型站在畫面偏下的地方 */
  still2() {
    const { cam: c, w, h } = this, half = Math.tan(19 * Math.PI / 360), need = Math.max(6.35 / (half * w / h), 10.4 / half), el = .42
    c.fov = 19; this.motes.material.size = .6; c.aspect = w / h; c.near = 1; c.far = 140; c.position.set(0, 1.6 + Math.sin(el) * need, Math.cos(el) * need); c.up.set(0, 1, 0); c.lookAt(0, 1.6, 0); c.setViewOffset(w, h, 0, -h * .115, w, h); c.updateProjectionMatrix(); this.dirty = true
  }
  /** 鏡頭模式：視角抓手機主鏡頭的樣子，方向跟著手機 */
  lens() { const c = this.cam; c.clearViewOffset(); c.fov = 60; this.motes.material.size = .34; c.aspect = this.w / this.h; c.near = .5; c.far = 140; c.updateProjectionMatrix(); this.dirty = true }
  /** 手機現在朝哪裡（deviceorientation 的三個角度，加上螢幕轉向） */
  turn(a, b, g, scr) {
    const R = Math.PI / 180, q = this.aim.setFromEuler(new T.Euler(b * R, a * R, -g * R, 'YXZ'))
    q.multiply(new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -scr * R))
    this.hasAim = true
  }
  /** 把模型放在現在鏡頭對著的方向 */
  anchor() {
    if (!this.hasAim) { this.aim.setFromEuler(new T.Euler(-.4, 0, 0)) }
    const f = new T.Vector3(0, 0, -1).applyQuaternion(this.aim), yaw = Math.hypot(f.x, f.z) > .1 ? Math.atan2(-f.x, -f.z) : 0, pitch = Math.max(-1.15, Math.min(-.3, Math.asin(f.y)))
    this.yaw0 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw); this.base.set(0, Math.sin(pitch), -Math.cos(pitch)); this.q.copy(this.yaw0).multiply(this.aim)
  }
  start(t) { this.t = t; this.rise = 1; this.town.scale.y = 1; this.yaw0 = null; this.zoom = 1; this.spot = null; this.all.visible = true; this.motes.visible = true }
  /** 轉到哪裡：從遠處轉過來，慢慢停（阿琵會飛著過來再降落） */
  spin(e) { const q = Math.min(1, Math.max(0, (e - .75) / 3)); this.rot = -5.2 * Math.pow(1 - q, 2.6); return q < 1 }
  stop() { this.t = null; this.all.visible = this.motes.visible = false; this.rings.forEach(r => { r.visible = false }); this.r.render(this.scene, this.cam) }
  frame(now) {
    const e = this.t == null ? 99 : now - this.t, k = this.calm ? 1 : back((e - .75) / 1.25)
    this.all.visible = k > .002; this.all.scale.setScalar(Math.max(.001, k)); this.all.position.y = (1 - ease((e - .75) / 1.1)) * -2.2
    if (k < 1 || e < 3) this.dirty = true
    for (const r of this.rings) { const q = (e - .45 - r.userData.d) / 1.7; r.visible = q > 0 && q < 1 && !this.calm; r.scale.setScalar(.3 + ease(q) * 13); r.material.opacity = (1 - q) * .85 }
    const p = this.motes.geometry.attributes.position, s = this.seed
    for (let i = 0; i < p.count; i++) { const a = s[i * 3] * 6.283, r = 3 + s[i * 3 + 1] * 5, y = (s[i * 3 + 2] * 9 + e * (.5 + s[i * 3 + 1] * .7)) % 9; p.setXYZ(i, Math.cos(a + e * .05) * r, y - 1, Math.sin(a + e * .05) * r) }
    // 矮的手機，雲和太陽會疊到地名，就不畫
    const low = this.h < (this.w > this.h ? 860 : 690); this.clouds.visible = !low; if (low) this.orb.visible = false
    p.needsUpdate = true; this.motes.material.opacity = Math.min(1, Math.max(0, (e - .5) / .8)) * (e < 6 ? 1 : Math.max(.35, 1 - (e - 6) / 3)) * (this.calm ? .4 : .9)
    if (this.ar) { if (!this.yaw0) this.anchor(); const c = this.cam, want = this.yaw0.clone().multiply(this.aim); this.q.slerp(want, .35); c.quaternion.copy(this.q); const D = 24 / this.zoom; c.position.set(0, 1.2, 0).addScaledVector(this.base, -D) }
    this.draw(now)
  }
}
