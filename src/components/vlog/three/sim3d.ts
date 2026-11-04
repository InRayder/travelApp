/**
 * 3D 運鏡 / 景別 / 角度模擬器（Three.js）
 * 一個場景、兩台相機：
 * - shotCam：虛擬手機相機（畫面），只看 layer 0
 * - overCam：導演視角，另外看 layer 1（相機模型、視角錐、移動軌跡、色環）
 * 兩台相機由同一個 camState(t) 驅動，所以完全同步
 * 這個檔案只在打開運鏡說明時才動態載入，不影響 App 開啟速度
 */
import * as THREE from 'three'
import type { VlogMove, VlogRatio } from '../../../stores/trip'
import { POSES, type PoseKind, type SimSubject } from '../../../data/vlog/cameraPoses'

export type { SimSubject, PoseKind }

export const SIM_COLORS = { cam: 0xf97316, subject: 0x0ea5e9, fg: 0xdc2626, land: 0x8b5cf6 }

interface CamState { x: number; z: number; y: number; yaw: number; pitch: number; fov?: number; d?: number }
interface World {
    subject: { x: number; z: number; kind: 'person' | 'pagoda'; h?: number }
    land: { x: number; z: number; h: number } | null
    trees: { x: number; z: number }[]
    fg: { x: number; z: number }[]
    walker: { x: number; z: number } | null
}

// 世界座標 (x 左右, y 高度, z 前方) → three (x, y, -z)
const W2T = (x: number, y: number, z: number) => new THREE.Vector3(x, y, -z)

export function simWorld(mode: SimSubject): World {
    const p = mode === 'person'
    return {
        subject: p ? { x: 0, z: 7, kind: 'person' } : { x: 0, z: 30, kind: 'pagoda', h: 14 },
        land: p ? { x: 5, z: 32, h: 14 } : null,
        trees: [{ x: -8, z: 26 }, { x: 9, z: 32 }, { x: -13, z: 44 }, { x: 13, z: 18 }, { x: -5, z: 50 }, { x: 7, z: 58 }],
        fg: p ? [{ x: -1.7, z: 2.6 }, { x: 1.7, z: 2.6 }] : [{ x: -2.4, z: 8 }, { x: 2.4, z: 8 }],
        walker: p ? null : { x: -4, z: 16 },
    }
}

function poseCam(mode: SimSubject, p: { d: number; y: number; ly: number; fov: number }): CamState {
    const S = simWorld(mode).subject
    return { x: S.x, z: S.z - p.d, y: p.y, yaw: 0, pitch: Math.atan2(p.ly - p.y, p.d), fov: p.fov, d: p.d }
}

/** 運鏡路徑：t ∈ [0,1] → 相機與主體的位置 */
function moveState(move: VlogMove, mode: SimSubject, t: number) {
    const w = simWorld(mode), S = w.subject, e = (1 - Math.cos(Math.PI * t)) / 2, D = Math.PI / 180
    const c: CamState & { blur: number } = { x: 0, z: 0, y: 1.5, yaw: 0, pitch: 0, blur: 0 }
    const sub = { ...S }
    const walker = w.walker && { ...w.walker }
    const p = mode === 'person'
    switch (move) {
        case 'static': if (p) sub.x = -2.5 + 5 * e; else if (walker) walker.x = -6 + 12 * e; break
        case 'pan': c.yaw = (-28 + 56 * e) * D; if (p) sub.x = Math.tan(c.yaw) * S.z; break
        case 'tilt': c.pitch = (-30 + 56 * e) * D; break
        case 'dolly': c.z = (p ? 4.2 : 16) * e; break
        case 'orbit': { const a = (-50 + 100 * e) * D, r = p ? 5 : 17; c.x = S.x - r * Math.sin(a); c.z = S.z - r * Math.cos(a); c.yaw = a; break }
        case 'whip': { const k = Math.min(1, Math.max(0, (t - 0.55) / 0.1)); c.yaw = k * k * 80 * D; break }
        case 'pov': c.z = 12 * t; c.y = 1.6 + Math.sin(t * Math.PI * 10) * 0.06; c.x = Math.sin(t * Math.PI * 5) * 0.12; if (p) sub.z = 7 + 9 * t; break
    }
    return { w, c, sub, walker }
}

// ---------- 場景物件 ----------
const mat = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...opts })
const shadowAll = <T extends THREE.Object3D>(o: T) => { o.traverse(m => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true } }); return o }
const onLayer1 = <T extends THREE.Object3D>(o: T) => { o.traverse(m => m.layers.set(1)); return o }

function makePerson(jacket = 0x0ea5e9) {
    const g = new THREE.Group()
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.55, 4, 8), mat(0x1e3a8a)); legs.position.y = 0.42; legs.scale.x = 1.5
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), mat(jacket)); body.position.y = 1.05
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mat(0xf5d0b0)); head.position.y = 1.52
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.9), mat(0x27272a)); hair.position.set(0, 1.56, 0.025); hair.rotation.x = 0.55
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), mat(0xa16207)); bag.position.set(0, 1.08, 0.2)
    const eyeM = mat(0x18181b);
    [-0.05, 0.05].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), eyeM); e.position.set(x, 1.53, -0.128); g.add(e) })
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.01), mat(0x9f1239)); mouth.position.set(0, 1.46, -0.132)
    g.add(legs, body, head, hair, bag, mouth)
    return shadowAll(g)
}
function makePagoda(h = 14) {
    const g = new THREE.Group(), body = mat(0xb45309), wall = mat(0xf5f0e6), roof = mat(0x3b3532), gold = mat(0xd4a017, { metalness: 0.4, roughness: 0.5 })
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.6, 5.2), mat(0x9ca3af)); base.position.y = 0.3; g.add(base)
    let y = 0.6; const s = h / 14
    for (let i = 0; i < 5; i++) {
        const w = (4.1 - i * 0.48) * s, bh = 1.55 * s
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, bh, w), i % 2 ? wall : body); b.position.y = y + bh / 2; g.add(b)
        const r = new THREE.Mesh(new THREE.ConeGeometry((w + 1.7 * s) / Math.SQRT2, 0.75 * s, 4), roof); r.rotation.y = Math.PI / 4; r.position.y = y + bh + 0.3 * s; g.add(r)
        y += bh + 0.55 * s
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 2.6 * s, 8), gold); spire.position.y = y + 1.3 * s; g.add(spire)
    for (let i = 0; i < 5; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2 * s, 0.05 * s, 6, 12), gold); ring.rotation.x = Math.PI / 2; ring.position.y = y + 0.4 * s + i * 0.42 * s; g.add(ring) }
    return shadowAll(g)
}
function makeTorii(half: number) {
    const g = new THREE.Group(), red = mat(0xdc2626, { roughness: 0.6 }), black = mat(0x1c1917);
    [-half, half].forEach(x => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.3, 12), red); p.position.set(x, 1.65, 0); g.add(p)
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 12), black); foot.position.set(x, 0.12, 0); g.add(foot)
    })
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.5, 0.2, 0.18), red); nuki.position.y = 2.65; g.add(nuki)
    const kasa = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 1.4, 0.24, 0.42), black); kasa.position.y = 3.42; g.add(kasa)
    const kasa2 = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 1.1, 0.18, 0.34), red); kasa2.position.y = 3.24; g.add(kasa2)
    return shadowAll(g)
}
function makeLantern() {
    const g = new THREE.Group(), st = mat(0x9ca3af);
    ([[0.5, 0.2, 0.5, 0.1], [0.18, 0.7, 0.18, 0.55], [0.55, 0.15, 0.55, 0.98], [0.42, 0.38, 0.42, 1.25], [0.7, 0.16, 0.7, 1.52], [0.2, 0.18, 0.2, 1.68]] as const)
        .forEach(([w, h, d, y]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), st); m.position.y = y; g.add(m) })
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), new THREE.MeshStandardMaterial({ color: 0xffd59a, emissive: 0xffa94d, emissiveIntensity: 0.8 })); glow.position.y = 1.25; g.add(glow)
    return shadowAll(g)
}
function makeTree(kind: 'cedar' | 'maple', s: number, rnd: () => number) {
    const g = new THREE.Group()
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.6 * s, 6), mat(0x5b3a1e)); trunk.position.y = 0.8 * s; g.add(trunk)
    if (kind === 'cedar') {
        for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry((1.3 - i * 0.3) * s, 1.7 * s, 7), mat(0x2f5d2a)); c.position.y = (1.9 + i * 0.9) * s; g.add(c) }
    } else {
        const cols = [0xea580c, 0xdc2626, 0xf59e0b, 0xc2410c]
        for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry((0.85 + rnd() * 0.3) * s, 0), mat(cols[i % 4])); b.position.set((rnd() - 0.5) * 1.1 * s, (2.1 + rnd() * 0.7) * s, (rnd() - 0.5) * 1.1 * s); g.add(b) }
    }
    return shadowAll(g)
}
function ring(r: number, color: number, w = 0.14) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }))
    m.rotation.x = -Math.PI / 2; m.position.y = 0.04
    return onLayer1(m)
}
function skyTexture() {
    const c = document.createElement('canvas'); c.width = 2; c.height = 256
    const x = c.getContext('2d')!
    const g = x.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#6d8fc9'); g.addColorStop(0.45, '#f7b27a'); g.addColorStop(0.7, '#fcd9a8'); g.addColorStop(1, '#fde7c8')
    x.fillStyle = g; x.fillRect(0, 0, 2, 256)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return t
}

function buildScene(mode: SimSubject) {
    const scene = new THREE.Scene()
    scene.background = skyTexture()
    scene.fog = new THREE.Fog(0xf3c9a0, 35, 260)
    scene.add(new THREE.HemisphereLight(0xfff0dc, 0x7a8a55, 1.5))
    const sun = new THREE.DirectionalLight(0xffb26b, 2.6)
    sun.position.copy(W2T(-45, 28, 95)); sun.target.position.copy(W2T(0, 0, 15))
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 })
    sun.shadow.bias = -0.0005
    scene.add(sun, sun.target)
    const fill = new THREE.DirectionalLight(0xffe2c4, 0.9); fill.position.copy(W2T(20, 15, -30)); scene.add(fill)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat(0xa9b77e, { flatShading: false })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground)
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 160), mat(0xd8c9a9, { flatShading: false })); path.rotation.x = -Math.PI / 2; path.position.copy(W2T(0, 0.02, 75)); path.receiveShadow = true; scene.add(path);
    ([[-140, 230, 55, 40], [-60, 260, 70, 55], [30, 240, 60, 46], [120, 250, 75, 50], [200, 280, 80, 60], [-210, 270, 70, 48]] as const)
        .forEach(([x, z, r, h]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat(0x8b7fa0)); m.position.copy(W2T(x, h / 2 - 2, z)); scene.add(m) })

    const w = simWorld(mode)
    let seed = 7
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    w.trees.forEach((t, i) => { const tr = makeTree(i % 3 === 0 ? 'cedar' : 'maple', 1.25, rnd); tr.position.copy(W2T(t.x, 0, t.z)); scene.add(tr) })
    for (let i = 0; i < 46; i++) {
        const side = rnd() < 0.5 ? -1 : 1, x = side * (6 + rnd() * 30), z = 10 + rnd() * 110
        const tr = makeTree(rnd() < 0.35 ? 'cedar' : 'maple', 0.9 + rnd() * 0.8, rnd); tr.position.copy(W2T(x, 0, z)); scene.add(tr)
    }
    for (let z = 10; z < 60; z += 6) [-2.1, 2.1].forEach(x => { const l = makeLantern(); l.position.copy(W2T(x, 0, z)); scene.add(l) })
    const torii = makeTorii(Math.abs(w.fg[0].x)); torii.position.copy(W2T(0, 0, w.fg[0].z)); scene.add(torii)
    w.fg.forEach(p => { const r = ring(0.45, SIM_COLORS.fg); r.position.copy(W2T(p.x, 0.05, p.z)); scene.add(r) })
    if (w.land) {
        const p = makePagoda(w.land.h); p.position.copy(W2T(w.land.x, 0, w.land.z)); scene.add(p)
        const r = ring(3.6, SIM_COLORS.land, 0.3); r.position.copy(W2T(w.land.x, 0.05, w.land.z)); scene.add(r)
    }
    const subject = w.subject.kind === 'pagoda' ? makePagoda(w.subject.h) : makePerson()
    const subjectRing = w.subject.kind === 'pagoda' ? ring(3.6, SIM_COLORS.subject, 0.3) : ring(0.55, SIM_COLORS.subject)
    scene.add(subject, subjectRing)
    let walker: THREE.Group | null = null
    if (w.walker) { walker = makePerson(0x71717a); scene.add(walker) }
    return { scene, subject, subjectRing, walker }
}

function makeRig(fovDeg: number, aspect: number, L: number) {
    const g = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.22), new THREE.MeshBasicMaterial({ color: SIM_COLORS.cam })); body.scale.setScalar(1.6); g.add(body)
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 16), new THREE.MeshBasicMaterial({ color: 0x7c2d12 })); lens.rotation.x = Math.PI / 2; lens.position.z = -0.18; lens.scale.setScalar(1.6); g.add(lens)
    const hh = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2)) * L, hw = hh * aspect
    const c = [[-hw, -hh, -L], [hw, -hh, -L], [hw, hh, -L], [-hw, hh, -L]].map(a => new THREE.Vector3(a[0], a[1], a[2])), o = new THREE.Vector3()
    const frustum = new THREE.Group()
    frustum.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([o, c[0], o, c[1], o, c[2], o, c[3], c[0], c[1], c[1], c[2], c[2], c[3], c[3], c[0]]), new THREE.LineBasicMaterial({ color: SIM_COLORS.cam })))
    const pos: number[] = []
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pos.push(0, 0, 0, a.x, a.y, a.z, b.x, b.y, b.z) }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    frustum.add(new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: SIM_COLORS.cam, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })))
    g.add(frustum)
    return { rig: onLayer1(g), frustum }
}

function camPose(cam: THREE.Camera, c: CamState) {
    cam.position.copy(W2T(c.x, c.y, c.z))
    const d = new THREE.Vector3(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch))
    cam.lookAt(cam.position.clone().add(d))
}

function overviewPose(cam: THREE.PerspectiveCamera, mode: SimSubject, move: VlogMove | null) {
    const p = mode === 'person'
    if (move === 'tilt') {
        if (p) { cam.position.copy(W2T(-13, 9, -6)); cam.lookAt(W2T(0, 3.5, 12)) } else { cam.position.copy(W2T(-24, 18, -8)); cam.lookAt(W2T(0, 5, 18)) }
        cam.fov = 50
    } else if (p) { cam.position.copy(W2T(-9, 13, -9)); cam.lookAt(W2T(0, 0, 5)); cam.fov = 46 }
    else { cam.position.copy(W2T(30, 30, -14)); cam.lookAt(W2T(0, 2, 16)); cam.fov = 46 }
    cam.updateProjectionMatrix()
}

function disposeScene(scene: THREE.Scene) {
    scene.traverse(o => {
        const m = o as THREE.Mesh
        m.geometry?.dispose?.()
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        mats.forEach(x => x.dispose())
    })
}

function makeRenderer(w: number, h: number, preserve = false) {
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: preserve })
    r.setPixelRatio(Math.min(2, window.devicePixelRatio))
    r.setSize(w, h)
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.2
    r.outputColorSpace = THREE.SRGBColorSpace
    return r
}

export function webglAvailable() {
    try {
        const c = document.createElement('canvas')
        return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
    } catch { return false }
}

export interface SimOptions {
    planEl: HTMLElement
    frameEl: HTMLElement
    ratio: VlogRatio
    mode: SimSubject
    /** 運鏡模式 */
    move?: VlogMove
    /** 景別 / 角度模式 */
    pose?: { kind: PoseKind; key: string }
    onProgress?: (t: number) => void
}

export interface SimController {
    setPose(key: string): void
    setPaused(p: boolean): void
    isPaused(): boolean
    dispose(): void
}

export function mountSimulator(o: SimOptions): SimController {
    const portrait = o.ratio === '9:16'
    const FW = portrait ? 120 : 224, FH = portrait ? 213 : 126, OW = portrait ? 176 : 224, OH = portrait ? 213 : 150
    const vfov = portrait ? 64 : 38.8
    const shotR = makeRenderer(FW, FH), overR = makeRenderer(OW, OH)
    for (const [r, el] of [[shotR, o.frameEl], [overR, o.planEl]] as const) {
        r.domElement.style.borderRadius = '10px'; r.domElement.style.display = 'block'
        el.innerHTML = ''; el.appendChild(r.domElement)
    }
    const { scene, subject, subjectRing, walker } = buildScene(o.mode)
    const shotCam = new THREE.PerspectiveCamera(vfov, FW / FH, o.mode === 'person' ? 0.02 : 0.3, 700)
    const overCam = new THREE.PerspectiveCamera(45, OW / OH, 0.1, 900); overCam.layers.enable(1)
    overviewPose(overCam, o.mode, o.move ?? null)
    const { rig, frustum } = makeRig(vfov, FW / FH, o.mode === 'person' ? 7 : 22); scene.add(rig)

    const isPose = !!o.pose
    const move = o.move ?? 'static'
    const once = move === 'whip' || move === 'pov'
    const tri = (u: number) => (once ? u : u < 0.5 ? u * 2 : 2 - u * 2)

    if (!isPose) {
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 40; i++) { const { c } = moveState(move, o.mode, i / 40); pts.push(W2T(c.x, 0.08, c.z)) }
        if (pts[0].distanceTo(pts[40]) > 0.3 || pts[0].distanceTo(pts[20]) > 0.3) {
            const tl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: SIM_COLORS.cam, dashSize: 0.3, gapSize: 0.2 }))
            tl.computeLineDistances(); scene.add(onLayer1(tl))
        }
    }

    let pose = o.pose ? { ...o.pose, from: null as CamState | null, t0: 0 } : null
    const poseTarget = () => poseCam(o.mode, POSES[pose!.kind][o.mode][pose!.key])
    const poseNow = (): CamState => {
        const to = poseTarget()
        if (!pose!.from) return to
        const k = Math.min(1, (performance.now() - pose!.t0) / 900), ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
        const from = pose!.from
        const lerp = (a: number, b: number) => a + (b - a) * ease
        return { x: lerp(from.x, to.x), z: lerp(from.z, to.z), y: lerp(from.y, to.y), yaw: lerp(from.yaw, to.yaw), pitch: lerp(from.pitch, to.pitch), fov: lerp(from.fov!, to.fov!), d: lerp(from.d!, to.d!) }
    }

    let paused = false, simT = 0, last = performance.now(), lastYaw = 0, raf = 0, disposed = false
    let ovLook: THREE.Vector3 | null = null
    const loop = (now: number) => {
        if (disposed) return
        if (!o.frameEl.isConnected) { ctrl.dispose(); return }
        if (!paused) simT = (simT + (now - last) / (move === 'whip' ? 2600 : 4200)) % 1
        last = now
        let c: CamState & { blur?: number }, sub: { x: number; z: number; kind: string }, wk: { x: number; z: number } | null
        if (pose) { const w = simWorld(o.mode); c = poseNow(); sub = w.subject; wk = w.walker }
        else { const st = moveState(move, o.mode, tri(simT)); c = st.c; sub = st.sub; wk = st.walker }

        const fovNow = c.fov ? c.fov * (vfov / 64) : vfov
        if (Math.abs(shotCam.fov - fovNow) > 0.01) {
            shotCam.fov = fovNow; shotCam.updateProjectionMatrix()
            const k = Math.tan(THREE.MathUtils.degToRad(fovNow / 2)) / Math.tan(THREE.MathUtils.degToRad(vfov / 2))
            frustum.scale.set(k, k, 1)
        }
        camPose(shotCam, c)
        rig.position.copy(shotCam.position); rig.quaternion.copy(shotCam.quaternion)
        subject.position.copy(W2T(sub.x, 0, sub.z)); subjectRing.position.copy(W2T(sub.x, 0.05, sub.z))
        if (sub.kind === 'person') {
            const goingRight = simT < 0.5
            subject.rotation.y = (move === 'static' || move === 'pan') && !pose ? (goingRight ? -Math.PI / 2 : Math.PI / 2) : move === 'pov' && !pose ? 0 : Math.PI
            const walking = !pose && ['static', 'pan', 'pov'].includes(move)
            subject.position.y = walking ? Math.abs(Math.sin(now / 160)) * 0.05 : 0
        }
        if (walker && wk) { walker.position.copy(W2T(wk.x, Math.abs(Math.sin(now / 170)) * 0.05, wk.z)); walker.rotation.y = simT < 0.5 ? -Math.PI / 2 : Math.PI / 2 }
        const dy = Math.abs(c.yaw - lastYaw); lastYaw = c.yaw
        o.frameEl.style.filter = dy > 0.035 ? `blur(${Math.min(6, dy * 90)}px)` : ''

        if (pose) {
            // 導演視角自動取景：把相機和主體都框進來
            const sp = W2T(sub.x, sub.kind === 'person' ? 1 : 6, sub.z), cp = shotCam.position, mid = sp.clone().add(cp).multiplyScalar(0.5)
            const span = Math.max(o.mode === 'person' ? 3.5 : 22, sp.distanceTo(cp))
            const want = mid.clone().add(new THREE.Vector3(-1.1, 0.75, 0.55).multiplyScalar(span * 1.15))
            const k = ovLook ? 0.12 : 1
            overCam.position.lerp(want, k); ovLook = (ovLook || mid.clone()).lerp(mid, k); overCam.lookAt(ovLook)
        }
        shotR.render(scene, shotCam); overR.render(scene, overCam)
        o.onProgress?.(simT)
        raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const ctrl: SimController = {
        setPose(key) { if (!pose) return; pose = { ...pose, from: poseNow(), key, t0: performance.now() } },
        setPaused(p) { paused = p },
        isPaused: () => paused,
        dispose() {
            if (disposed) return
            disposed = true
            cancelAnimationFrame(raf)
            disposeScene(scene)
            for (const r of [shotR, overR]) { r.dispose(); r.forceContextLoss(); r.domElement.remove() }
        },
    }
    return ctrl
}

/** 構圖卡 3D 預視：產生一張快照，並回傳前景、主體、地標在畫面上的位置 */
export interface SnapshotPin { x: number; y: number; visible: boolean }
export interface SnapshotResult { url: string; w: number; h: number; pins: { subject: SnapshotPin; fg: SnapshotPin; land: SnapshotPin | null } }

export function snapshotFrame(opts: { mode: SimSubject; cam: CamState; face?: number; w: number; h: number }): SnapshotResult {
    const { mode, cam, w, h } = opts
    const r = makeRenderer(w, h, true)
    const { scene, subject, subjectRing, walker } = buildScene(mode)
    const wd = simWorld(mode), S = wd.subject
    subject.position.copy(W2T(S.x, 0, S.z)); subject.rotation.y = opts.face ?? Math.PI; subjectRing.visible = false
    if (walker && wd.walker) { walker.position.copy(W2T(wd.walker.x + 2.5, 0, wd.walker.z)); walker.rotation.y = -Math.PI / 2 }
    scene.traverse(o => { if (o.layers.mask === 2) o.visible = false })
    const c = new THREE.PerspectiveCamera((cam.fov ?? 64) * (w < h ? 1 : 38.8 / 64), w / h, 0.05, 700)
    camPose(c, cam)
    r.render(scene, c)
    const url = r.domElement.toDataURL('image/jpeg', 0.85)
    const P = (x: number, y: number, z: number): SnapshotPin => {
        const v = W2T(x, y, z).project(c)
        const px = (v.x + 1) / 2 * w, py = (1 - v.y) / 2 * h
        return { x: px, y: py, visible: v.z < 1 && px > 0 && px < w && py > 0 && py < h }
    }
    const pins = {
        subject: S.kind === 'person' ? P(S.x, 1.2, S.z) : P(S.x, (S.h ?? 14) * 0.55, S.z),
        fg: P(wd.fg[0].x, 2.4, wd.fg[0].z),
        land: wd.land ? P(wd.land.x, wd.land.h * 0.6, wd.land.z) : null,
    }
    disposeScene(scene); r.dispose(); r.forceContextLoss()
    return { url, w, h, pins }
}

/** 依鏡頭的景別、角度、主體，算出構圖卡要用的虛擬相機 */
export function camForShot(size: string, angle: string, mode: SimSubject): { cam: CamState; face: number } {
    const sizeKey = (['ELS', 'LS', 'MS', 'CU', 'ECU'].includes(size) ? size : 'LS') as string
    const base = POSES.size[mode][sizeKey]
    const ang = POSES.angle[mode][['eye', 'low', 'high', 'ground'].includes(angle) ? angle : 'eye']
    const y = angle === 'eye' || !['low', 'high', 'ground'].includes(angle) ? base.y : Math.min(ang.y, base.d * 1.8 + 0.1)
    const placement = { ...base, y }
    const cam = poseCam(mode, placement)
    // 拍人時把主體放到三分線上，留白給背景
    if (mode === 'person' && (sizeKey === 'LS' || sizeKey === 'MS')) cam.x += base.d * 0.22
    return { cam, face: Math.PI * 0.85 }
}
