/**
 * 축하 한 병 — 3D 병 (Three.js + Rapier). CharmBottle 이 필요할 때만 불러옴 (약 2MB).
 * 프로토타입(prototypes/bottle)과 같은 병 · 참 · 물리, 데이드로어 색으로.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import RAPIER from '@dimforge/rapier3d-compat'
import { CHARM_INFO, charmParts, partOutline, type CharmType } from './charms'

export interface BottleCharm { id: string; type: CharmType }
export interface BottleOptions {
  /** 바탕색 (병 뒤 화면과 같게) — 'transparent' 면 뒤 화면(그라데이션 등)이 그대로 보임 */
  bg: string
  /** 병 위 · 아래 여백 (px) */
  padTop?: number
  padBottom?: number
  /** 참을 누르면 (튀어 오른 뒤) */
  onPick?: (id: string) => void
}
export interface BottleApi {
  drop: (c: BottleCharm) => void
  count: () => number
  /** 폰 기울기 — 켜면 true (권한 거절 · 지원 안 함이면 메시지) */
  sensor: (on: boolean) => Promise<true | string>
  /** 병을 기울여 참을 바닥에 쏟음 — 다 떨어져 자리 잡으면 끝남 */
  pour: () => Promise<void>
  /** 쏟은 뒤 — 위에서 내려다보며 받은 순서대로 줄 세움 */
  arrange: () => Promise<void>
  dispose: () => void
}

/* ───────── 병 모양 ───────── */
const GT = 0.04             // 유리 두께
const NECK_TOP = 2.4, PIVOT = 1.05
const BODY_W = 0.76
const BOTTOM_T = 0.26       // 두꺼운 유리 바닥 (투명한 두께감)
const innerRight: [number, number][] = (() => {
  const pts: [number, number][] = [[0, 0], [0.52, 0]]
  // 바닥 모서리 — 반지름을 키워 손으로 빚은 듯 부드럽게
  for (let i = 1; i <= 12; i++) { const t = -Math.PI / 2 + (i / 12) * (Math.PI / 2); pts.push([0.52 + Math.cos(t) * 0.24, 0.24 + Math.sin(t) * 0.24]) }
  pts.push([0.76, 1.3])
  // 어깨 — 둥글게 내려앉는 약병 어깨 → 짧고 곧은 목
  const P0 = [0.76, 1.3], P1 = [0.775, 1.76], P2 = [0.31, 1.78], P3 = [0.31, 1.98]
  for (let i = 1; i <= 16; i++) { const t = i / 16, u = 1 - t; pts.push([u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0], u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1]]) }
  pts.push([0.31, NECK_TOP])
  return pts
})()
const outerRight = innerRight.map(([x, y], i) => [x + (i ? GT : 0), y - (y < 0.2 ? GT * (1 - y / 0.2) : 0)] as [number, number])

/** 담긴 수가 많으면 참을 조금씩 작게 — 하객이 많아도 병에 들어가게 (40개까지는 그대로) */
const sizeFor = (n: number) => Math.max(0.07, 0.165 * Math.min(1, Math.sqrt(40 / Math.max(1, n))))

// 물리 엔진 준비는 한 번만 — 병 두 개가 동시에 열릴 때(개발 모드 다시 그리기 · 탭 병 + 전체 화면 병) 두 번 초기화되면 서로 깨짐
let rapierReady: Promise<void> | null = null
const initRapier = () => (rapierReady ??= RAPIER.init())

export async function createBottle(stage: HTMLElement, initial: BottleCharm[], opt: BottleOptions): Promise<BottleApi> {
  await initRapier()
  // 참 크기 · 병 앞뒤 깊이 — 참이 작아지면 병도 그만큼 얇게 (참이 눕지 않고 앞을 보며 서 있게)
  const SIZE = sizeFor(initial.length + 1)
  const ZI = 0.135 * (SIZE / 0.165)
  const ZO = ZI + GT
  const clear = opt.bg === 'transparent'
  const bg = new THREE.Color(clear ? '#ffffff' : opt.bg)
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: clear, premultipliedAlpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(bg, clear ? 0 : 1)
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
  stage.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  scene.background = clear ? null : bg
  const pmrem = new THREE.PMREMGenerator(renderer)
  {
    // 반사 환경 — 자연광 스튜디오 (왼쪽 큰 창 · 오른쪽 작은 창 · 위 조명), 중립 · 살짝 따뜻하게
    const env = new THREE.Scene(); env.background = new THREE.Color('#d9d9d6')
    const box = (w: number, h: number, x: number, y: number, z: number, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.985, k * 0.96), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m) }
    box(3.4, 7, -5.5, 1.5, 3.5, 4.2); box(1.2, 4, 5.5, 1, 2.5, 1.6); box(7, 2.2, 0, 7, 1, 2.4); box(8, 3, 0, -4, -6, 0.5)
    // 어두운 면 — 유리 가장자리 · 조각 윤곽에 비쳐 형태와 반짝임이 살아나게 (실제 스튜디오의 검은 판)
    box(1.6, 7, 6.2, 1.2, -1.5, 0.06); box(1.4, 7, -6.2, 1.2, -1.2, 0.08); box(9, 1.4, 0, -1.2, 5.5, 0.12)
    scene.environment = pmrem.fromScene(env, 0.02).texture
  }
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
  const key = new THREE.DirectionalLight(0xfffaf2, 1.5); key.position.set(-2.5, 5, 4); scene.add(key)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d6d2, 0.55))
  const fill = new THREE.DirectionalLight(0xf2f4f6, 0.35); fill.position.set(3, 2, 3); scene.add(fill)
  // 뒤에서 오는 테두리 빛 — 병 윤곽과 조각 가장자리를 같은 빛으로 살짝 밝힘
  const rim = new THREE.DirectionalLight(0xffffff, 0.7); rim.position.set(0.5, 3, -4); scene.add(rim)
  // 바닥 그림자 — 중립 회색, 넓고 은은하게
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(28,28,30,0.22)'); g.addColorStop(0.5, 'rgba(28,28,30,0.07)'); g.addColorStop(1, 'rgba(28,28,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c) })()
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1.15, 0.34, 1); shadow.position.y = -0.005; scene.add(shadow)

  /* ───────── 병 ───────── */
  const bottle = new THREE.Group(); bottle.position.y = PIVOT; scene.add(bottle)
  {
    const outline = [...outerRight.slice().reverse(), ...outerRight.slice(1).map(([x, y]) => [-x, y] as [number, number])].reverse()
    const shape = new THREE.Shape(); outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y - PIVOT) : shape.moveTo(x, y - PIVOT)))
    const panel = new THREE.ShapeGeometry(shape, 24)
    const edgeMat = new THREE.MeshPhysicalMaterial({ color: 0xe9eeec, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.34, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false })
    const backMat = new THREE.MeshPhysicalMaterial({ color: 0xf3f6f5, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.05, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false })
    const back = new THREE.Mesh(panel, backMat); back.position.z = -ZO; back.renderOrder = 1
    const line = [...outerRight.slice(1).map(([x, y]) => [-x, y] as [number, number]).reverse(), ...outerRight]
    const v: number[] = [], idx: number[] = []
    line.forEach(([x, y]) => { v.push(x, y - PIVOT, -ZO, x, y - PIVOT, ZO) })
    for (let i = 0; i < line.length - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
    const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); band.setIndex(idx); band.computeVertexNormals()
    const side = new THREE.Mesh(band, edgeMat); side.renderOrder = 4
    // 바깥 몸체 — 거의 투명한 막에 창문 반사만 또렷하게 (굴절은 뒤를 회색으로 바래게 해서 쓰지 않음)
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.02, metalness: 0, ior: 1.5, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6, side: THREE.FrontSide, depthWrite: false })
    const BEV = 0.05
    const body = new THREE.ExtrudeGeometry(shape, { depth: ZO * 2 - BEV * 2, bevelEnabled: true, bevelThickness: BEV, bevelSize: 0.03, bevelSegments: 6, curveSegments: 40 })
    body.translate(0, 0, -(ZO - BEV))
    const shell = new THREE.Mesh(body, glass); shell.renderOrder = 3
    // 두꺼운 바닥 — 병 안쪽 모양 그대로, 윗면은 살짝 오목
    const bpts: [number, number][] = []
    const lowR = innerRight.filter(([, y]) => y <= BOTTOM_T)
    const edgeX = innerRight.find(([, y]) => y > BOTTOM_T)?.[0] ?? 0.76
    lowR.forEach(p => bpts.push(p))
    bpts.push([edgeX, BOTTOM_T])
    for (let i = 1; i < 16; i++) { const t = i / 16; bpts.push([edgeX - t * edgeX * 2, BOTTOM_T - Math.sin(Math.PI * t) * 0.05]) }
    bpts.push([-edgeX, BOTTOM_T])
    lowR.slice().reverse().forEach(([x, y]) => bpts.push([-x, y]))
    const bshape = new THREE.Shape(); bpts.forEach(([x, y], i) => (i ? bshape.lineTo(x, y) : bshape.moveTo(x, y)))
    const bgeo = new THREE.ExtrudeGeometry(bshape, { depth: ZI * 2, bevelEnabled: false, curveSegments: 24 })
    bgeo.translate(0, -PIVOT, -ZI)
    const base = new THREE.Mesh(bgeo, new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#dfe9e6'), transparent: true, opacity: 0.5, roughness: 0.03, metalness: 0, ior: 1.5, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, depthWrite: false }))
    base.renderOrder = 2
    // 입구 — 두툼한 유리 테두리
    const NR = 0.31 + GT
    const ring = new THREE.Shape(); ring.absellipse(0, 0, NR + 0.07, ZO + 0.06, 0, Math.PI * 2, false, 0)
    const hole = new THREE.Path(); hole.absellipse(0, 0, NR - 0.02, ZO - 0.03, 0, Math.PI * 2, true, 0); ring.holes.push(hole)
    const rgeo = new THREE.ExtrudeGeometry(ring, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 5, curveSegments: 48 })
    rgeo.rotateX(-Math.PI / 2); rgeo.translate(0, NECK_TOP - PIVOT - 0.02, 0)
    const lipR = new THREE.Mesh(rgeo, edgeMat); lipR.renderOrder = 4
    // 가장자리 막 — 정면은 투명, 비스듬한 가장자리일수록 진하게 (유리 윤곽이 또렷)
    const edgeGlass = (strength: number, s: THREE.Side) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: s,
      uniforms: { k: { value: strength } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float k; varying vec3 vN; varying vec3 vV; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); vec3 c = mix(vec3(0.84, 0.88, 0.87), vec3(0.46, 0.52, 0.51), f); gl_FragColor = vec4(c, clamp(pow(f, 1.6) * k, 0.0, 0.62)); }',
    })
    const rimF = new THREE.Mesh(body, edgeGlass(0.95, THREE.FrontSide)); rimF.renderOrder = 5
    const rimB = new THREE.Mesh(body, edgeGlass(0.45, THREE.BackSide)); rimB.renderOrder = 1
    const lipRim = new THREE.Mesh(rgeo, edgeGlass(0.9, THREE.FrontSide)); lipRim.renderOrder = 6
    bottle.add(back, rimB, side, base, shell, rimF, lipR, lipRim)
    // 흰 빛줄기는 쓰지 않음 — 반사는 빛 환경(창)에서 자연스럽게
  }
  // 코르크 마개 — 담을 때 톡 열렸다 닫힘
  const cork = (() => {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S
    const x = c.getContext('2d')!; x.fillStyle = '#d2b088'; x.fillRect(0, 0, S, S)
    const dot = (n: number, rMin: number, rMax: number, col: () => string) => { for (let i = 0; i < n; i++) { const r = rMin + Math.random() * (rMax - rMin); x.fillStyle = col(); x.beginPath(); x.ellipse(Math.random() * S, Math.random() * S, r * (1 + Math.random()), r, Math.random() * 3, 0, Math.PI * 2); x.fill() } }
    dot(2600, 0.5, 1.4, () => `rgba(${150 + Math.random() * 50},${110 + Math.random() * 40},${70 + Math.random() * 30},${0.25 + Math.random() * 0.35})`) // 잔 알갱이
    dot(320, 1.2, 2.6, () => `rgba(${118 + Math.random() * 30},${84 + Math.random() * 20},${52 + Math.random() * 14},${0.22 + Math.random() * 0.25})`) // 작은 구멍
    dot(14, 2.4, 4.2, () => `rgba(${108 + Math.random() * 20},${76 + Math.random() * 14},${48 + Math.random() * 10},${0.25 + Math.random() * 0.2})`) // 큰 구멍
    dot(500, 0.6, 1.6, () => `rgba(236,214,180,${0.25 + Math.random() * 0.3})`) // 밝은 알갱이
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
    const bump = new THREE.CanvasTexture(c)
    // 위쪽이 살짝 넓고 가장자리가 둥근 코르크 (옆면 프로필을 돌려 만듦)
    const H = 0.42, R0 = 0.29, R1 = 0.33, B = 0.035, prof: THREE.Vector2[] = []
    prof.push(new THREE.Vector2(0, -H / 2))
    for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2); prof.push(new THREE.Vector2(R0 - B + Math.cos(a) * B, -H / 2 + B + Math.sin(a) * B)) }
    for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); prof.push(new THREE.Vector2(R1 - B + Math.cos(a) * B, H / 2 - B + Math.sin(a) * B)) }
    prof.push(new THREE.Vector2(0, H / 2))
    const g = new THREE.LatheGeometry(prof, 48)
    g.scale(1, 1, ZI / 0.31 + 0.12)
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 0.6, roughness: 0.88, metalness: 0, color: new THREE.Color('#f2ebe0') }))
    m.position.y = NECK_TOP - PIVOT + 0.07; m.renderOrder = 2
    return m
  })()
  bottle.add(cork)
  let corkT = -1

  /* ───────── 물리 ───────── */
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = 1 / 60
  const bottleBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, PIVOT, 0))
  // 벽은 바깥쪽으로만 두껍게 (안쪽 면은 그대로) — 쏟으며 병이 빠르게 돌 때 참이 유리를 뚫고 나가지 않게
  const WALL_T = 0.34
  ;[1, -1].forEach(sg => world.createCollider(RAPIER.ColliderDesc.cuboid(BODY_W + 0.2, NECK_TOP / 2 + 0.3, WALL_T / 2).setTranslation(0, NECK_TOP / 2 - PIVOT, sg * (ZI + WALL_T / 2)).setFriction(0.3).setRestitution(0.1), bottleBody))
  const edgeWalls = (pts: [number, number][]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy)
      if (len < 1e-4) continue
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2
      let nx = dy / len, ny = -dx / len
      if (nx * mx + ny * (my - 1.4) < 0) { nx = -nx; ny = -ny }
      const ang = Math.atan2(dy, dx)
      world.createCollider(RAPIER.ColliderDesc.cuboid(len / 2 + 0.02, WALL_T / 2, ZI + 0.05)
        .setTranslation(mx + nx * WALL_T / 2, my + ny * WALL_T / 2 - PIVOT, 0)
        .setRotation({ x: 0, y: 0, z: Math.sin(ang / 2), w: Math.cos(ang / 2) })
        .setFriction(0.4).setRestitution(0.12), bottleBody)
    }
  }
  edgeWalls(innerRight)
  edgeWalls(innerRight.map(([x, y]) => [-x, y] as [number, number]))
  // 보이지 않는 마개 — 참이 입구 밖으로 튀어나가지 않게
  const capCollider = world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.06, ZI + 0.1).setTranslation(0, NECK_TOP + 0.06 - PIVOT, 0), bottleBody)
  // 바닥 · 앞뒤 · 양옆 — 쏟은 참이 머무는 곳 (병 안쪽 앞뒤 벽보다 바깥이라 병 안 참에는 닿지 않음)
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  const FLOOR_W = 1.85
  world.createCollider(RAPIER.ColliderDesc.cuboid(FLOOR_W + 1, 0.1, 1).setTranslation(0, -0.1, 0).setFriction(0.8).setRestitution(0.22), ground)
  ;[1, -1].forEach(sg => {
    world.createCollider(RAPIER.ColliderDesc.cuboid(FLOOR_W + 1, 4, 0.05).setTranslation(0, 4, sg * (ZO + 0.12)).setFriction(0.05), ground)
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.05, 4, 1).setTranslation(sg * FLOOR_W, 4, 0).setRestitution(0.3), ground)
  })
  world.createCollider(RAPIER.ColliderDesc.cuboid(BODY_W, 0.12, ZI + 0.05).setTranslation(0, BOTTOM_T - 0.12 - PIVOT, 0).setFriction(0.5), bottleBody)

  /* ───────── 참 ───────── */
  const geoCache: Partial<Record<CharmType, { g: THREE.BufferGeometry; hull: Float32Array }>> = {}
  const charmGeometry = (type: CharmType) => {
    const hit = geoCache[type]; if (hit) return hit
    const parts = charmParts(type)
    const geos = parts.map(pt => {
      // 말랑하게 — 두툼한 둥근 모서리 (작은 조각은 둥글기도 작게)
      const s = new THREE.Shape(partOutline(pt).map(([x, y]) => new THREE.Vector2(x, y)))
      const k = Math.abs(pt.s)
      const g = new THREE.ExtrudeGeometry(s, { depth: pt.depth, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.1 * k, bevelSegments: 7, curveSegments: 20 })
      g.translate(0, 0, -pt.depth / 2 + pt.z)
      g.clearGroups()
      return g.index ? g.toNonIndexed() : g
    })
    const merged = mergeGeometries(geos, true)!
    merged.groups.forEach((gr, i) => { gr.materialIndex = parts[i].mat })
    merged.computeBoundingBox()
    const c = new THREE.Vector3(); merged.boundingBox!.getCenter(c); merged.translate(-c.x, -c.y, -c.z)
    merged.scale(SIZE, SIZE, SIZE)
    merged.computeVertexNormals()
    const out = { g: merged, hull: new Float32Array(merged.attributes.position.array) }
    geoCache[type] = out
    return out
  }
  const matCache: Record<string, THREE.Material> = {}
  const hslOf = (hex: string) => { const o = { h: 0, s: 0, l: 0 }; new THREE.Color(hex).getHSL(o); return o }
  // 바깥 — 맑은 크리스탈: 가장자리는 투명하게 빛이 맺히고, 빛이 지나는 두께만큼 기본색이 고임
  const clay = (color: string) => {
    const key = 'g' + color
    if (!matCache[key]) {
      const h = hslOf(color)
      const tint = new THREE.Color().setHSL(h.h, Math.min(1, h.s * 0.9), Math.min(0.86, h.l * 0.6 + 0.3))
      matCache[key] = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.03, metalness: 0, transmission: 0.85, thickness: 0.8, ior: 1.56, attenuationColor: new THREE.Color(color), attenuationDistance: 0.85, specularIntensity: 0.75, specularColor: new THREE.Color('#ffffff'), clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.7 })
    }
    return matCache[key]
  }
  // 안 — 밀키한 원석 심 (불투명이라 바깥 크리스탈을 통해 굴절되어 비침 → 중심은 밀키, 가장자리는 투명)
  const core = (color: string) => {
    const key = 'c' + color
    if (!matCache[key]) {
      const h = hslOf(color)
      const milk = new THREE.Color().setHSL(h.h, Math.min(1, h.s * 0.95), Math.min(0.86, h.l * 0.75 + 0.18))
      matCache[key] = new THREE.MeshPhysicalMaterial({ color: milk, roughness: 0.38, metalness: 0, sheen: 0.6, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffffff'), clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.9 })
    }
    return matCache[key]
  }
  type Live = { id: string; mesh: THREE.Mesh; body: RAPIER.RigidBody; col: RAPIER.Collider }
  const charms: Live[] = []
  const rand = (a: number, b: number) => a + Math.random() * (b - a)
  const qFrom = (x: number, y: number, z: number) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)); return { x: q.x, y: q.y, z: q.z, w: q.w } }
  const addCharm = (c: BottleCharm, pos: { x: number; y: number; z: number }) => {
    const { g, hull } = charmGeometry(c.type)
    const info = CHARM_INFO[c.type]
    const mesh = new THREE.Mesh(g, [clay(info.color), clay(info.accent)])
    mesh.renderOrder = 2
    { const inner = new THREE.Mesh(g, [core(info.color), core(info.accent)]); inner.scale.set(0.86, 0.86, 0.7); inner.renderOrder = 1; mesh.add(inner) }
    scene.add(mesh)
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(qFrom(rand(-0.15, 0.15), rand(-0.2, 0.2), rand(0, Math.PI * 2))).setCcdEnabled(true).setLinearDamping(0.15).setAngularDamping(0.4))
    const col = world.createCollider((RAPIER.ColliderDesc.convexHull(hull) || RAPIER.ColliderDesc.ball(SIZE)).setDensity(1.2).setFriction(0.55).setRestitution(0.18), body)
    charms.push({ id: c.id, mesh, body, col })
    return body
  }
  // 병 안쪽 반폭 (높이 y 에서) — innerRight 윤곽을 따라 직선 보간
  const halfWidthAt = (y: number) => {
    for (let k = 0; k < innerRight.length - 1; k++) { const [x0, y0] = innerRight[k], [x1, y1] = innerRight[k + 1]; if (y >= y0 && y <= y1 && y1 > y0) return x0 + (x1 - x0) * (y - y0) / (y1 - y0) }
    return y < BOTTOM_T ? BODY_W : innerRight[innerRight.length - 1][0]
  }
  // 처음 — 이미 담긴 참을 두 줄씩 부어 넣고 미리 굴려 둠 (쌓인 더미 바로 위에서 떨어뜨려 서로 겹치지 않게)
  const per = Math.max(3, Math.floor(1.3 / (SIZE * 2.3)))
  for (let i = 0; i < initial.length; i += per * 2) {
    const pileTop = charms.reduce((m, c) => Math.max(m, c.body.translation().y), BOTTOM_T)
    const y0 = Math.min(NECK_TOP - 0.5 - SIZE * 2.4, Math.max(1.0, pileTop + SIZE * 2.6))
    initial.slice(i, i + per * 2).forEach((c, j) => {
      const y = y0 + Math.floor(j / per) * SIZE * 2.4
      // 그 높이의 병 안쪽 폭 안에만 놓음 — 어깨가 좁아지는 곳에서 유리 밖으로 나가지 않게
      const room = Math.max(SIZE * 0.6, halfWidthAt(y) - SIZE * 1.15)
      const x = (-0.65 + ((j % per) + 0.5) * (1.3 / per)) * Math.min(1, room / 0.65) + rand(-0.03, 0.03)
      addCharm(c, { x, y, z: 0 })
    })
    for (let s = 0; s < 80; s++) world.step()
  }
  for (let i = 0; i < 220; i++) world.step()

  let tiltAngle = 0, tiltTarget = 0, dragging = false, startX = 0
  const MAX_TILT = 0.55
  const grav = { x: 0, y: -9.81 }, gravTarget = { x: 0, y: -9.81 }
  const drop = (c: BottleCharm) => {
    corkT = 0
    const top = new THREE.Vector3(rand(-0.06, 0.06), NECK_TOP - 0.22 - PIVOT, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), tiltAngle).add(new THREE.Vector3(0, PIVOT, 0))
    const b = addCharm(c, top)
    b.setLinvel({ x: 0, y: -1.2, z: 0 }, true)
    b.setAngvel({ x: rand(-1, 1), y: rand(-1, 1), z: rand(-4, 4) }, true)
  }

  /* ───────── 손 — 참을 누르면 튀어 오름, 빈 곳을 끌면 병이 기욺 ───────── */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const flick = (e: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(charms.map(c => c.mesh), false)[0]
    if (!hit) return false
    const c = charms.find(x => x.mesh === hit.object)!
    if (arranged) { popAt.set(c.id, performance.now()); opt.onPick?.(c.id); return true }
    const up = new THREE.Vector3(-grav.x, -grav.y, 0).normalize()
    const kick = (body: RAPIER.RigidBody, power: number) => {
      body.wakeUp()
      body.setLinvel({ x: up.x * power + rand(-0.8, 0.8), y: up.y * power, z: 0 }, true)
      body.setAngvel({ x: rand(-3, 3), y: rand(-3, 3), z: rand(-9, 9) }, true)
    }
    kick(c.body, poured ? rand(2.2, 2.7) : rand(3.6, 4.4))
    const p0 = c.body.translation()
    for (const o of charms) {
      if (o === c) continue
      const p = o.body.translation(), d = Math.hypot(p.x - p0.x, p.y - p0.y)
      if (d < 0.42) kick(o.body, 1.6 * (1 - d / 0.42) + 0.4)
    }
    opt.onPick?.(c.id)
    return true
  }
  const el = renderer.domElement
  const onDown = (e: PointerEvent) => { if (arrangeT >= 0) return; if (flick(e) || pourT >= 0 || poured) return; dragging = true; startX = e.clientX; el.setPointerCapture?.(e.pointerId) }
  const onMove = (e: PointerEvent) => { if (!dragging) return; tiltTarget = THREE.MathUtils.clamp(-(e.clientX - startX) / (el.clientWidth * 0.45) * MAX_TILT, -MAX_TILT, MAX_TILT) }
  const release = () => { dragging = false; tiltTarget = 0 }
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release)

  /* ───────── 폰 기울기 — 실제 아래 방향으로 중력을 돌림 ───────── */
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const onMotion = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity
    if (!a || a.x == null || a.y == null) return
    const sx = isIOS ? a.x : -a.x, sy = isIOS ? a.y : -a.y
    const ang = ((screen.orientation && screen.orientation.angle) || 0) * Math.PI / 180
    const gx = sx * Math.cos(ang) + sy * Math.sin(ang), gy = -sx * Math.sin(ang) + sy * Math.cos(ang)
    const len = Math.hypot(gx, gy)
    if (len < 2.5) { gravTarget.x = 0; gravTarget.y = -9.81; return }
    gravTarget.x = gx / len * 9.81; gravTarget.y = gy / len * 9.81
  }
  let sensorOn = false
  const sensor = async (on: boolean): Promise<true | string> => {
    if (!on) { sensorOn = false; window.removeEventListener('devicemotion', onMotion); gravTarget.x = 0; gravTarget.y = -9.81; return true }
    if (!window.isSecureContext) return '폰 기울기는 https 주소에서만 쓸 수 있어요'
    try {
      const DM = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }
      if (typeof DM.requestPermission === 'function' && (await DM.requestPermission()) !== 'granted') return '동작 및 방향 접근을 허용해야 해요'
    } catch { return '기울기 센서를 켤 수 없어요' }
    if (!sensorOn) window.addEventListener('devicemotion', onMotion)
    sensorOn = true
    return true
  }

  /* ───────── 화면 맞춤 — 보여 줄 범위(병 · 쏟는 중 · 바닥)가 위 · 아래 여백 사이에 꽉 차게 ───────── */
  // 줄 세우기 상태 — 화면 맞춤(resize)이 먼저 쓰므로 여기서 선언
  let arrangeT = -1, arranged = false
  type Frame = { yLow: number; yHigh: number; needW: number; floor?: boolean }
  const FRAME_BOTTLE: Frame = { yLow: -0.12, yHigh: NECK_TOP + 0.4, needW: 2.95 }
  const FRAME_POUR: Frame = { yLow: -0.12, yHigh: 3.75, needW: 3.9 }
  const FRAME_FLOOR: Frame = { yLow: -0.1, yHigh: 1.55, needW: FLOOR_W * 2 + 0.1, floor: true }
  let frameNow: Frame = FRAME_BOTTLE
  const cam = { dist: 8, lookY: 1.3 }, camTo = { dist: 8, lookY: 1.3 }
  const place = (d: number, ly: number) => { camera.position.set(0, ly + 0.3, d); camera.lookAt(0, ly, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix() }
  const fit = (f: Frame) => {
    const h = stage.clientHeight || 1
    const topUI = opt.padTop ?? 16, botUI = opt.padBottom ?? 16
    const avail = Math.max(120, h - topUI - botUI)
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const minDist = f.needW / 2 / (tanH * camera.aspect)
    let dist = Math.max(((f.yHigh - f.yLow) * h) / avail / 2 / tanH, minDist), lookY = (f.yLow + f.yHigh) / 2
    const py = (y: number) => ((1 - new THREE.Vector3(0, y, 0).project(camera).y) / 2) * h
    for (let i = 0; i < 6; i++) {
      place(dist, lookY)
      dist = Math.max(minDist, (dist * (py(f.yLow) - py(f.yHigh))) / avail)
      place(dist, lookY)
      const mid = (py(f.yHigh) + py(f.yLow)) / 2, want = topUI + avail / 2
      // 바닥 화면은 바닥을 아래 여백에 붙임 (폭에 맞추느라 위가 남아도 바닥이 가운데 뜨지 않게)
      const target = f.floor ? h - botUI : want, cur = f.floor ? py(f.yLow) : mid
      lookY -= ((cur - target) / h) * (2 * dist * tanH)
    }
    return { dist, lookY }
  }
  const aim = (f: Frame, now = false) => {
    frameNow = f
    const t = fit(f)
    camTo.dist = t.dist; camTo.lookY = t.lookY
    if (now) { cam.dist = t.dist; cam.lookY = t.lookY }
    place(cam.dist, cam.lookY)
  }
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    if (arranged || arrangeT >= 0) { layout(); if (arranged) { camera.position.copy(camEnd.p); camera.quaternion.copy(camEnd.q); camera.updateProjectionMatrix() } return }
    aim(frameNow, true)
  }
  const ro = new ResizeObserver(resize); ro.observe(stage); resize()

  /* ───────── 쏟기 — 마개가 날아가고, 병이 들려 기울어 참이 바닥으로 흩어진 뒤 병은 위로 ───────── */
  let pourT = -1, poured = false, leaving = 0, corkFly = -1
  let pourDone: (() => void) | null = null
  const pourFrom = { x: 0, y: PIVOT, a: 0 }
  // 쏟는 동안 병 자세 — 한 번(1/60초)에 크게 움직이면 참이 벽을 지나쳐 버려서, 직전 자세에서 4번에 나눠 옮김
  const POUR_SUB = 4
  let kinFrom: { x: number; y: number; a: number } | null = null, kinTo: { x: number; y: number; a: number } | null = null
  const POUR_POS = { x: 0.55, y: 2.75 }, POUR_A = 2.9   // 거의 거꾸로 — 어깨 · 바닥 모서리에 참이 걸려 남지 않게
  const exited = new Set<string>()
  // 충돌 묶음 — 쏟다가 입구에서 막히면 병 안에 남은 참끼리는 서로 지나가게 (병 · 바닥 · 나온 참과는 그대로 부딪힘)
  const G_INSIDE = (0x0002 << 16) | (0xffff ^ 0x0002), G_OUT = (0x0004 << 16) | 0xffff
  const FLOW_AT = 1.5
  let flowing = false
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
  const pour = () => new Promise<void>(resolve => {
    if (pourT >= 0 || poured) { resolve(); return }
    pourDone = resolve
    pourT = 0
    pourFrom.a = tiltAngle
    kinFrom = { x: pourFrom.x, y: pourFrom.y, a: tiltAngle }
    tiltTarget = 0; dragging = false
    gravTarget.x = 0; gravTarget.y = -15
    if (sensorOn) { sensorOn = false; window.removeEventListener('devicemotion', onMotion) }
    world.removeCollider(capCollider, true)
    corkT = -1; corkFly = 0
    // 바닥에서는 앞을 보고 서 있게 — 화면 안에서만 돎
    // 비스듬히 누운 채로 굳으면 앞뒤 유리 사이에 끼어 안 나오므로, 화면 안 각도만 남기고 바로 세움
    const e = new THREE.Euler()
    for (const c of charms) {
      const r = c.body.rotation()
      e.setFromQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w), 'ZYX')
      c.body.setRotation(qFrom(0, 0, e.z), true)
      c.body.setAngvel({ x: 0, y: 0, z: c.body.angvel().z }, true)
      c.body.setEnabledRotations(false, false, true, true)
      // 앞뒤 유리 한가운데에서만 움직이게 — 유리에 눌려 그 마찰로 병 바닥에 붙어 버티지 않게
      const t = c.body.translation()
      c.body.setTranslation({ x: t.x, y: t.y, z: 0 }, true)
      c.body.setLinvel({ ...c.body.linvel(), z: 0 }, true)
      c.body.setEnabledTranslations(true, true, false, true)
      c.body.wakeUp()
    }
    aim(FRAME_POUR)
  })
  /* ───────── 줄 세우기 — 카메라가 위로 올라가 내려다보고, 참이 하나씩 누워 받은 순서대로 자리 잡음 ───────── */
  let arrangeDone: (() => void) | null = null
  const popAt = new Map<string, number>()
  type Slot = { from: THREE.Vector3; fromQ: THREE.Quaternion; to: THREE.Vector3; toQ: THREE.Quaternion; scale: number }
  const slots = new Map<string, Slot>()
  const camFrom = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, camEnd = { p: new THREE.Vector3(), q: new THREE.Quaternion() }
  const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  // 위에서 본 자리 — 열 수는 개수에 맞게, 칸은 화면에 꽉 차게
  const layout = () => {
    const n = charms.length
    const cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : n <= 35 ? 5 : n <= 54 ? 6 : 7
    const rows = Math.ceil(n / cols)
    const cell = 0.62
    const W = cols * cell, D = rows * cell
    // 위에서 볼 카메라 — 위 · 아래 여백을 빼고 격자가 다 들어오게
    const h = stage.clientHeight || 1
    const topUI = opt.padTop ?? 16, botUI = opt.padBottom ?? 16
    const avail = Math.max(120, h - topUI - botUI)
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const H = Math.max((D + cell * 0.4) / 2 / tanH * (h / avail), (W + cell * 0.6) / 2 / (tanH * camera.aspect))
    // 여백이 위아래 다르면 그만큼 격자를 옮겨 가운데 맞춤
    const shiftZ = ((topUI - botUI) / 2 / h) * (2 * H * tanH)
    const tmp = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.1, 50)
    tmp.position.set(0, H, 0); tmp.up.set(0, 0, -1); tmp.lookAt(0, 0, 0)
    camEnd.p.copy(tmp.position); camEnd.q.copy(tmp.quaternion)
    const k = (cell * 0.66) / (SIZE * 2)
    charms.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols)
      const lastRow = row === rows - 1 ? n - row * cols : cols
      const x = (col - (lastRow - 1) / 2) * cell
      const z = (row - (rows - 1) / 2) * cell - shiftZ
      const sl = slots.get(c.id)
      const to = new THREE.Vector3(x, 0.02, z)
      if (sl) { sl.to.copy(to) } else slots.set(c.id, { from: c.mesh.position.clone(), fromQ: c.mesh.quaternion.clone(), to, toQ: FLAT.clone(), scale: k })
    })
  }
  const arrange = () => new Promise<void>(resolve => {
    if (arrangeT >= 0 || arranged || !poured) { resolve(); return }
    arrangeDone = resolve
    for (const c of charms) c.body.setEnabled(false)
    camFrom.p.copy(camera.position); camFrom.q.copy(camera.quaternion)
    slots.clear(); layout()
    arrangeT = 0
  })

  // 병 안쪽에 있는지 (병 기준 좌표로 바꿔 봄)
  const inBottle = (p: { x: number; y: number }, bx: number, by: number, a: number) => {
    const dx = p.x - bx, dy = p.y - by
    const lx = dx * Math.cos(-a) - dy * Math.sin(-a), ly = dx * Math.sin(-a) + dy * Math.cos(-a) + PIVOT
    return ly > 0 && ly < NECK_TOP + 0.05 && Math.abs(lx) < BODY_W + 0.05
  }

  /* ───────── 돌리기 ───────── */
  let acc = 0, last = performance.now(), raf = 0, alive = true
  const frame = (now: number) => {
    if (!alive) return
    const dt = Math.min(0.05, (now - last) / 1000)
    acc += dt; last = now
    while (acc >= world.timestep) {
      if (arranged || arrangeT >= 0) { acc -= world.timestep; continue }
      if (pourT >= 0) {
        // 0~1.1초 들어 올려 기울임 → 흔들며 쏟음 (다 나올 때까지, 최대 5초) → 위로 사라짐
        pourT += world.timestep
        const lift = ease(Math.min(1, pourT / 0.8))
        const shake = pourT > 0.8 && !leaving ? Math.sin((pourT - 0.8) * 13) * 0.2 : 0
        let bx = pourFrom.x + (POUR_POS.x - pourFrom.x) * lift, by = pourFrom.y + (POUR_POS.y - pourFrom.y) * lift
        const a = pourFrom.a + (POUR_A - pourFrom.a) * lift + shake
        // 입구를 빠져나온 참은 옆으로 흩어지게 한 번 밀어 줌
        for (const c of charms) {
          if (exited.has(c.id)) continue
          const p = c.body.translation()
          if (pourT > 0.4 && !inBottle(p, bx, by, a)) {
            exited.add(c.id)
            c.col.setCollisionGroups(G_OUT)
            const v = c.body.linvel()
            c.body.setLinvel({ x: v.x + rand(-2.1, 1.6), y: Math.min(v.y, 0.4), z: 0 }, true)
          }
        }
        if (!flowing && pourT > FLOW_AT) { flowing = true; for (const c of charms) c.col.setCollisionGroups(exited.has(c.id) ? G_OUT : G_INSIDE) }
        const allOut = exited.size >= charms.length
        if (pourT > 1.2 && (allOut || pourT > 4.2) && !leaving) {
          // 남은 참이 있으면 입구 아래로 옮겨 마저 떨어뜨림
          for (const c of charms) if (!exited.has(c.id)) { exited.add(c.id); c.col.setCollisionGroups(G_OUT); c.body.setTranslation({ x: rand(-0.6, 0.3), y: 1.2, z: 0 }, true); c.body.setLinvel({ x: rand(-1.5, 1.5), y: 0, z: 0 }, true) }
          leaving = pourT
          aim(FRAME_FLOOR)
        }
        if (leaving) {
          const k2 = Math.min(1, (pourT - leaving) / 0.7)
          by += ease(k2) * 4.5
          bx += ease(k2) * 0.4
          if (k2 >= 1) bottle.visible = false
        }
        kinTo = { x: bx, y: by, a }
        bottle.position.set(bx, by, 0); tiltAngle = a
        ;(shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - lift * 1.4)
        // 다 내려앉으면 끝
        // 다 떨어지면 끝 (줄 세우기가 이어지니 완전히 멈출 때까지 기다리지 않음)
        if (leaving && pourT - leaving > 0.7) {
          const low = charms.every(c => c.body.translation().y < 0.9)
          if (low || pourT - leaving > 1.6) { pourT = -1; poured = true; bottleBody.setEnabled(false); pourDone?.(); pourDone = null }
        }
      } else if (!poured) {
        const k = dragging ? 0.16 : 0.045
        const step = THREE.MathUtils.clamp((tiltTarget - tiltAngle) * k, -0.016, 0.016)
        tiltAngle += step
        bottleBody.setNextKinematicRotation({ x: 0, y: 0, z: Math.sin(tiltAngle / 2), w: Math.cos(tiltAngle / 2) })
        if (Math.abs(step) > 1e-4) for (const c of charms) c.body.wakeUp()
      }
      const dgx = (gravTarget.x - grav.x) * 0.12, dgy = (gravTarget.y - grav.y) * 0.12
      if (Math.abs(dgx) + Math.abs(dgy) > 0.002) { grav.x += dgx; grav.y += dgy; world.gravity = { x: grav.x, y: grav.y, z: 0 }; for (const c of charms) c.body.wakeUp() }
      const clampSpeed = () => { for (const c of charms) { const v = c.body.linvel(), sp = Math.hypot(v.x, v.y, v.z); if (sp > 5) c.body.setLinvel({ x: (v.x / sp) * 5, y: (v.y / sp) * 5, z: (v.z / sp) * 5 }, true) } }
      const STEP = world.timestep
      if (kinTo && kinFrom && bottleBody.isEnabled()) {
        world.timestep = STEP / POUR_SUB
        for (let s = 1; s <= POUR_SUB; s++) {
          const u = s / POUR_SUB, x = kinFrom.x + (kinTo.x - kinFrom.x) * u, y = kinFrom.y + (kinTo.y - kinFrom.y) * u, a = kinFrom.a + (kinTo.a - kinFrom.a) * u
          bottleBody.setNextKinematicTranslation({ x, y, z: 0 })
          bottleBody.setNextKinematicRotation({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) })
          world.step()
          clampSpeed()
        }
        world.timestep = STEP
        kinFrom = kinTo; kinTo = null
      } else {
        world.step()
        clampSpeed()
      }
      acc -= STEP
    }
    bottle.rotation.z = tiltAngle
    // 카메라 — 보여 줄 범위가 바뀌면 부드럽게
    if (arrangeT < 0 && !arranged && Math.abs(cam.dist - camTo.dist) + Math.abs(cam.lookY - camTo.lookY) > 1e-4) {
      cam.dist += (camTo.dist - cam.dist) * 0.06; cam.lookY += (camTo.lookY - cam.lookY) * 0.06
      place(cam.dist, cam.lookY)
    }
    // 쏟을 때 마개 — 톡 튀어 날아감
    if (corkFly >= 0) {
      corkFly = Math.min(1, corkFly + 1 / 40)
      cork.position.y = NECK_TOP - PIVOT + 0.07 + corkFly * 1.6
      cork.position.x = -corkFly * 0.5
      cork.rotation.z = corkFly * 2.4
      if (corkFly >= 1) { cork.visible = false; corkFly = -1 }
    }
    if (corkT >= 0) {
      corkT = Math.min(1, corkT + 1 / 36)
      const up = Math.sin(Math.PI * corkT)
      cork.position.y = NECK_TOP - PIVOT + 0.07 + up * 0.42
      cork.position.x = up * 0.18
      cork.rotation.z = -up * 0.45
      if (corkT >= 1) corkT = -1
    }
    if (arrangeT >= 0 || arranged) {
      if (arrangeT >= 0) {
        arrangeT = Math.min(arrangeT + dt, 9)
        // 카메라: 1.3초 동안 앞에서 위로
        const kc = ease(Math.min(1, arrangeT / 1.3))
        camera.position.lerpVectors(camFrom.p, camEnd.p, kc)
        camera.quaternion.slerpQuaternions(camFrom.q, camEnd.q, kc)
        camera.updateMatrixWorld()
      }
      const now = performance.now()
      let all = true
      charms.forEach((c, i) => {
        const sl = slots.get(c.id); if (!sl) return
        // 받은 순서대로 하나씩 (0.25초 뒤부터 한 개당 0.05초 차이, 0.7초 동안)
        const k = arranged ? 1 : ease(Math.min(1, Math.max(0, (arrangeT - 0.25 - i * 0.05) / 0.7)))
        if (k < 1) all = false
        c.mesh.position.lerpVectors(sl.from, sl.to, k)
        c.mesh.position.y += Math.sin(Math.PI * k) * 0.5
        c.mesh.quaternion.slerpQuaternions(sl.fromQ, sl.toQ, k)
        let sc = 1 + (sl.scale - 1) * k
        const pt = popAt.get(c.id)
        if (pt !== undefined) { const u = (now - pt) / 380; if (u >= 1) popAt.delete(c.id); else sc *= 1 + Math.sin(Math.PI * u) * 0.22 }
        c.mesh.scale.setScalar(sc)
      })
      if (arrangeT >= 0 && all && arrangeT > 1.3) { arrangeT = -1; arranged = true; arrangeDone?.(); arrangeDone = null }
    } else {
      for (const c of charms) {
        const p = c.body.translation(), r = c.body.rotation()
        c.mesh.position.set(p.x, p.y, p.z); c.mesh.quaternion.set(r.x, r.y, r.z, r.w)
      }
    }
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)

  return {
    drop,
    pour,
    arrange,
    count: () => charms.length,
    sensor,
    dispose: () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('devicemotion', onMotion)
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', release); el.removeEventListener('pointercancel', release)
      world.free()
      scene.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
      Object.values(matCache).forEach(m => m.dispose())
      pmrem.dispose()
      renderer.dispose()
      el.remove()
    },
  }
}
