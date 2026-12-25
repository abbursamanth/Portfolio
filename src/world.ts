import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import * as G from './glsl'
import { CHAPTERS } from './content'
import { AIR, CAMERA, LEVELS, LIGHT, PHOTOS, SEAT, SUN, WHEELS, wheelOpen } from './shots'
import { clamp, level, pulse, smooth, track } from './timeline'

const V3 = THREE.Vector3, N = (value = 0) => ({ value }), C = () => ({ value: new THREE.Color() }), P3 = () => ({ value: new V3() })
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
type Path = THREE.Vector3[]
const STEPS = 128

/** Roots: a few strong ones, each splitting as it goes down. */
function growRoots(rows: number) {
  const r = random(77), paths: { p: Path; from: number }[] = []
  for (let i = 0; i < rows; i++) {
    const main = i < 13, parent = main ? undefined : paths[Math.floor(r() * Math.min(i, 46))], from = parent ? Math.floor(STEPS * (.12 + .55 * r())) : 0
    const p: Path = parent ? parent.p.slice(0, from + 1).map((v) => v.clone()) : [new V3((i / 12 - .5) * 6.4 + (r() - .5) * .5, .1, 5 + r() * .4)]
    const side = main ? (i / 12 - .5) * 2 : r() < .5 ? -1 : 1, spread = main ? side * (.35 + Math.abs(side) * 1.5) : side * (.5 + r() * 1.5), long = main ? 13 + 5 * r() : 7 + 8 * r(), w1 = r() * 9, w2 = r() * 9, f = .5 + r()
    const drop = (main ? 1.25 - .55 * Math.abs(side) : .35 + .8 * r())
    while (p.length < STEPS) {
      const k = p.length, u = k / STEPS, last = p[k - 1]
      const dir = new V3(spread * (1 - .45 * u) + Math.sin(k * .09 * f + w1) * .7 + Math.sin(k * .31 + w2) * .28, -drop - .4 * u + Math.sin(k * .13 + w2) * .25, (5.8 + Math.sin(w1 + k * .05) * .7 - last.z) * .25).normalize()
      p.push(last.clone().addScaledVector(dir, long / STEPS))
    }
    paths.push({ p, from })
  }
  return paths
}
function rootMesh(paths: { p: Path; from: number }[]) {
  const pos: number[] = [], nor: number[] = [], at: number[] = [], idx: number[] = [], S = 6, up = new V3(0, 0, 1)
  paths.forEach(({ p, from }, n) => {
    const main = n < 13, base = pos.length / 3
    for (let k = from; k < STEPS; k++) {
      const d = p[Math.min(k + 1, STEPS - 1)].clone().sub(p[Math.max(k - 1, 0)]).normalize(), a = d.clone().cross(up).normalize(), b = a.clone().cross(d), u = k / (STEPS - 1)
      const w = (main ? .17 : .085) * (1 - (k - from) / (STEPS - from)) ** .8 + .008
      for (let j = 0; j < S; j++) { const t = j / S * 6.2832, x = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); nor.push(x.x, x.y, x.z); x.multiplyScalar(w * (1 + .25 * Math.sin(k * .9 + j * 2))).add(p[k]); pos.push(x.x, x.y, x.z); at.push(u, n / paths.length) }
      if (k < STEPS - 1) for (let j = 0; j < S; j++) { const q = base + (k - from) * S, e = (j + 1) % S; idx.push(q + j, q + e, q + S + j, q + e, q + S + e, q + S + j) }
    }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aRoot', new THREE.Float32BufferAttribute(at, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2)); g.setIndex(idx)
  return g
}
/** Vessels: from the heart to the head, the hands and the feet, through his real joints. */
function vessels(rows: number): Path[] {
  const r = random(41)
  return Array.from({ length: rows }, (_, i) => {
    const s = i % 2 ? 1 : -1, kind = i % 8, H = [.08 * s, 5.35, .32]
    const line = kind < 2 ? [H, [.16 * s, 5.9, .15], [.3 * s, 6.7, .4], [.5 * s, 7.6, .8], [(.2 + r() * .4) * s, 8.5, .3 + r() * .7]]
      : kind < 5 ? [H, [.7 * s, 5.5, .2], [1.8 * s, 5.2, .2], [2.4 * s, 4.2, 0], [2.85 * s, 3.2, -.2], [2.9 * s, 2.4, .9], [2.89 * s, 1.6, 1.95], [3.2 * s, 1.35, 3], [(3.05 + r() * .4) * s, 1.5, 3.5]]
        : kind < 7 ? [[0, 5.3, .1], [.02 * s, 4.3, -.35], [0, 3, -.35], [.3 * s, 1.7, -.4], [1.1 * s, .8, .1], [2.5 * s, .7, 1.5], [3.75 * s, .62, 2.95], [2 * s, .7, 3], [.2 * s, .75, 2.4], [-1.2 * s, .95, 2]]
          : [H, [.5 * s, 4.9 + r(), .6], [(.9 + r() * .4) * s, 3.6 + r() * 1.6, .8 - r()], [(.7 + r() * .4) * s, 2.6 + r(), .7 - r()]]
    const curve = new THREE.CatmullRomCurve3(line.map((q) => new V3(...(q as [number, number, number])))), a = r() * 9, b = r() * 9, w = .05 + .16 * r()
    return Array.from({ length: STEPS }, (_, k) => { const u = k / (STEPS - 1); return curve.getPoint(u).add(new V3(Math.sin(u * 14 + a), Math.sin(u * 11 + b), Math.cos(u * 13 + a)).multiplyScalar(w * smooth(u, 0, .25))) })
  })
}

export async function createWorld(canvas: HTMLCanvasElement, calm: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', depth: false, stencil: false })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false
  const gl = renderer.getContext() as WebGL2RenderingContext, full = !!gl.getExtension('EXT_color_buffer_float'), phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760
  gl.getExtension('OES_texture_float_linear')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [man, organs] = await Promise.all([loader.loadAsync('/models/body.glb'), loader.loadAsync('/models/organs.glb')])
  man.scene.updateMatrixWorld(true); organs.scene.updateMatrixWorld(true)

  const grainy = new Float32Array(256 * 256 * 4), dice = random(5)
  for (let i = 0; i < 65536; i++) grainy[i * 4] = dice()
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) grainy[(y * 256 + x) * 4 + 1] = grainy[(((y + 239) & 255) * 256 + ((x + 37) & 255)) * 4]
  const noise = new THREE.DataTexture(Uint16Array.from(grainy, (v) => THREE.DataUtils.toHalfFloat(v)), 256, 256, THREE.RGBAFormat, THREE.HalfFloatType)
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.needsUpdate = true

  // everything shares these
  const U = { uNoise: { value: noise }, uTime: N(), uS: N(), uWater: N(-15), uBeat: N(), uFog: N(), uMirror: N(), uFlood: N(), uLight: P3(), uLightCol: C(), uLow: C(), uTop: C(), uSun: P3(), uSunCol: C(), uSunR: N() }
  const L = Object.fromEntries(Object.keys(LEVELS).map((k) => [k, N()])) as Record<keyof typeof LEVELS, { value: number }>
  const seat = P3(), seatCol = C(), inner = N(), mode = P3(), scene = new THREE.Scene()
  const add = <T extends THREE.Object3D>(o: T, order = 0) => { o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o }
  const mat = (vertexShader: string, fragmentShader: string, own: object = {}, more: object = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...U, ...own }, ...more })
  const glow = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }

  add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat(G.skyVert, G.skyFrag, { uStars: L.stars }, { side: THREE.BackSide, depthWrite: false })), -10)

  // him
  const bodyMat = (tint: string, own: Record<string, unknown> = {}, defines: Record<string, string> = {}) => mat(G.bodyVert, G.bodyFrag, { uTint: { value: new THREE.Color(tint) }, uMelt: L.melt, uRim: N(2.2), uInner: inner, uGloss: N(.35), uKind: N(1), uSeat: seat, uSeatCol: seatCol, uBeatAmt: N(1), ...own }, { side: THREE.DoubleSide, defines })
  const skins: Record<string, THREE.ShaderMaterial> = {
    body: bodyMat('#8a5a3e', {}, { BREATH: '' }), dhoti: bodyMat('#b9a386', { uGloss: N(.05), uInner: N(0) }), pleats: bodyMat('#b9a386', { uGloss: N(.05), uInner: N(0) }),
    hair: bodyMat('#17110f', { uGloss: N(.5), uInner: N(0) }), knot: bodyMat('#17110f', { uGloss: N(.5), uInner: N(0) }), beads: bodyMat('#5a2c1a', { uGloss: N(.8), uInner: N(0) }),
  }
  const him = new THREE.Group(), meshes: THREE.Mesh[] = []
  man.scene.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o) })
  for (const o of meshes) { const key = Object.keys(skins).find((k) => o.name.startsWith(k) || o.parent?.name.startsWith(k)) ?? 'body'; o.userData.key = key; o.material = skins[key]; o.frustumCulled = false }
  him.add(man.scene); scene.add(him)

  // the heart and the brain, at their true size and place
  const organ = (name: string) => { let m!: THREE.Mesh; organs.scene.traverse((o) => { if (o instanceof THREE.Mesh && (o.name.startsWith(name) || o.parent?.name.startsWith(name))) m = o }); return m }
  const heart = organ('heart'), brain = organ('brain'), heartGroup = add(new THREE.Group()), brainGroup = add(new THREE.Group())
  heart.material = bodyMat('#96140f', { uMelt: L.heart, uGloss: N(.45), uRim: N(.9), uKind: N(2), uInner: N(.05), uSeat: { value: new V3(0, 4.7, .35) }, uSeatCol: { value: new THREE.Color(1.6, .16, .1) } }, { HEART: '' })
  brain.material = bodyMat('#b7a0c4', { uMelt: N(0), uGloss: N(.35), uRim: N(1.2), uKind: N(3), uInner: N(.05), uSeat: { value: new V3(0, 8.12, .42) }, uSeatCol: { value: new THREE.Color('#ffb27a').multiplyScalar(1.5) } }, { SOLID: '' })
  heartGroup.add(heart); heartGroup.position.set(0, 4.75, .35); heartGroup.scale.setScalar(.86); heart.frustumCulled = brain.frustumCulled = false
  brainGroup.add(brain); brainGroup.position.set(0, 8.12, .42); brainGroup.scale.setScalar(.8)

  // its wires: ribbons from places on the brain out past the edge of the screen
  const wireGeo = new THREE.BufferGeometry(), strands = phone ? 14 : 24, steps = 220, wp: number[] = [], wf: number[] = [], ww: number[] = [], wi: number[] = [], skin = brain.geometry.attributes.position, spot = new V3()
  brainGroup.updateMatrixWorld(true)
  for (let k = 0; k < strands; k++) {
    spot.fromBufferAttribute(skin, Math.floor(Math.random() * skin.count)).applyMatrix4(brain.matrixWorld)
    const w = [(k + .5) / strands, Math.random()], way = k % 3 ? -1 : 1
    for (let j = 0; j <= steps; j++) for (const e of [-1, 1]) { wp.push(0, e, 0); wf.push(spot.x, spot.y, spot.z); ww.push(...w, j / steps, way) }
    for (let j = 0; j < steps; j++) { const o = (k * (steps + 1) + j) * 2; wi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
  }
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wireGeo.setAttribute('aFrom', new THREE.Float32BufferAttribute(wf, 3)); wireGeo.setAttribute('aW', new THREE.Float32BufferAttribute(ww, 4)); wireGeo.setIndex(wi)
  const wireShow = N(), wires = add(new THREE.Mesh(wireGeo, mat(phone ? G.wireVert.replace('vec3 R=', 'vec3 U=').replace(',U=vec3', ',R=vec3') : G.wireVert, G.wireFrag, { uShow: wireShow, uC: { value: brainGroup.position } }, { ...glow, side: THREE.DoubleSide })), 2); wires.frustumCulled = false

  // the land
  const flat = (w: number, d: number, a: number, b: number) => { const g = new THREE.PlaneGeometry(w, d, a, b); g.rotateX(-Math.PI / 2); return g }
  const land = flat(2, 2, phone ? 120 : 220, phone ? 120 : 220), lp = land.attributes.position
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), z = lp.getZ(i); lp.setXYZ(i, Math.sign(x) * (Math.abs(x) * 26 + Math.abs(x) ** 3 * 170), 0, Math.sign(z) * (Math.abs(z) * 26 + Math.abs(z) ** 3 * 150)) } // fine near him, coarse far away
  const ground = add(new THREE.Mesh(land, mat(G.groundVert, G.groundFrag, { uCut: L.cut })))
  const soil = add(new THREE.Mesh(new THREE.PlaneGeometry(260, 70).translate(0, -34.6, 0), mat(G.bodyVert.replace('p+=n*uv.y', 'p+=n*uv.y'), G.soilFrag, { uCut: L.cut, uGrow: L.grow, uBeatAmt: N() })))
  const paths = growRoots(96), roots = add(new THREE.Mesh(rootMesh(paths), mat(G.rootVert, G.rootFrag, { uGrow: L.grow, uFade: L.roots }, { side: THREE.DoubleSide })))

  // stones: resting in the desert, then lifted by the fire
  const chip = mergeVertices(new THREE.IcosahedronGeometry(1, 6).deleteAttribute('normal').deleteAttribute('uv')), cp = chip.attributes.position, v = new V3()
  for (let i = 0; i < cp.count; i++) { v.fromBufferAttribute(cp, i); const k = 1 + .22 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.y * 2.7) + .10 * Math.sin(v.z * 6.3 + v.x * 5); v.multiplyScalar(k + .035 * Math.sin(v.x * 13 + v.y * 9) * Math.sin(v.z * 11 + v.y * 4)); v.set(Math.round(v.x * 5) / 5 * .35 + v.x * .65, v.y * .72, v.z * .92); cp.setXYZ(i, v.x, v.y, v.z) }
  chip.computeVertexNormals()
  const R = random(9), stones = add(new THREE.InstancedMesh(chip, bodyMat('#5b4a40', { uMelt: N(0), uInner: N(0), uGloss: N(.05), uRim: N(1.3) }, { SOLID: '' }), 46)), stone = Array.from({ length: 46 }, (_, i) => {
    const a = R() * 6.283, d = 9 + 34 * R() ** 1.3; return { a, d, y: 2 + 15 * R(), s: .22 + 1.05 * R() ** 3 * (d > 14 ? 1.5 : .7), w: R() * 9, i } })
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler()

  // the sea
  const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
  const mirrorRT = new THREE.WebGLRenderTarget(4, 4, half), rings = Array.from({ length: 6 }, () => new THREE.Vector4())
  const sea = add(new THREE.Mesh(flat(900, 900, 1, 1), mat(G.waterVert, G.waterFrag, { uSky: { value: mirrorRT.texture }, uRing: { value: rings }, uRain: L.rain, uHum: L.hum, uMode: mode, uCut: L.cut }, { transparent: true, side: THREE.DoubleSide })), 1)
  const right = P3(), flame = add(new THREE.Mesh(new THREE.PlaneGeometry(22, 24).translate(0, 11, 0), mat(G.flameVert, G.flameFrag, { uBurn: L.burn, uRight: right }, { ...glow, side: THREE.DoubleSide })), 3)

  // birds: two bent wings each
  const wing = new THREE.InstancedBufferGeometry(), birds = phone ? 260 : 620
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .28, 0, 0, -.22, -.55, .02, .06, -.55, .02, .06, 0, 0, -.22, -.45, .02, -.16, -.55, .02, .06, -.45, .02, -.16, -1.15, 0, -.12, 0, 0, .28, .55, .02, .06, 0, 0, -.22, .55, .02, .06, .45, .02, -.16, 0, 0, -.22, .55, .02, .06, 1.15, 0, -.12, .45, .02, -.16], 3))
  wing.setAttribute('aR', new THREE.InstancedBufferAttribute(Float32Array.from({ length: birds * 4 }, R), 4)); wing.instanceCount = birds
  const flock = add(new THREE.Mesh(wing, mat(G.birdVert, G.birdFrag, { uFly: L.fly, uFrom: { value: new V3(0, 4.8, .3) } }, { side: THREE.DoubleSide })), 2)

  // his name, standing behind him
  const sign = (word: string, side: number) => {
    const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = 2048; c.height = 560
    x.font = 'expanded 700 335px "Anek Devanagari"'; x.letterSpacing = '-12px'; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = side ? side < 0 ? 'right' : 'left' : 'center'
    const wide = x.measureText(word).width; x.fillText(word, side < 0 ? 2028 : side ? 20 : 1024, 420)
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(2048 / 400, 1.4).translate(side ? side * 2028 / 800 : 0, .35, 0), mat(G.nameVert, G.nameFrag, { uMap: { value: t }, uGone: L.gone }, { transparent: true, depthWrite: false })), 2)
    m.userData.wide = wide / 400; return m
  }
  const names = [sign('SAMANTH', -1), sign('ABBUR', 1)], stacked = [sign('SAMANTH', 0), sign('ABBUR', 0)]

  const lens = { uPx: N(1), uFocus: N(10), uDof: L.dof, uGain: N(1) }
  // the chakras
  const dots = new THREE.BufferGeometry(), many = phone ? 1400 : 3600; dots.setAttribute('aR', new THREE.BufferAttribute(Float32Array.from({ length: many * 4 }, R), 4)); dots.setDrawRange(0, many)
  const wheels = WHEELS.map((k, i) => {
    const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = c.height = 256
    x.font = '700 150px "Anek Devanagari"'; x.fillStyle = '#fff'; x.textAlign = 'center'; const m = x.measureText(CHAPTERS[i].chakra.bija); x.fillText(CHAPTERS[i].chakra.bija, 128, 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
    const u = { uAt: { value: new V3(...(k.at as [number, number, number])) }, uCol: { value: new THREE.Color().setRGB(k.colour[0], k.colour[1], k.colour[2]) }, uN: N(k.petals), uKind: N(i + 1), uSize: N(1), uBack: N(), uOpen: N(), uLit: N(), uShow: N(), uGlyph: { value: new THREE.CanvasTexture(c) } }, test = { ...glow, depthTest: k.back > 0 }
    const disc = add(new THREE.Mesh(new THREE.PlaneGeometry(3, 3), mat(G.wheelVert, G.wheelFrag, u, test)), 6), bits = add(new THREE.Points(dots, mat(G.wheelGrainVert, G.wheelGrainFrag, { ...u, ...lens }, test)), 7)
    return { ...k, u, disc, bits, keys: wheelOpen(i + 1), x: 0, y: 0 }
  })
  // the projects
  // grains fall where the picture is bright, and thickest along its edges
  const relic = async (src: string, count: number) => {
    const img = new Image(); img.src = src; await img.decode()
    const W = 420, H = Math.round(W * img.height / img.width), c = document.createElement('canvas'); c.width = W; c.height = H
    const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data
    const lum = (a: number, b: number) => { const o = (clamp(b, 0, H - 1) * W + clamp(a, 0, W - 1)) * 4; return (d[o] * .3 + d[o + 1] * .59 + d[o + 2] * .11) / 255 * d[o + 3] / 255 + d[o + 3] / 255 * .3 }
    const pos: number[] = [], col: number[] = [], key: number[] = [], r = random(23)
    for (let n = 0; key.length < count && n < count * 60; n++) {
      const a = Math.floor(r() * W), b = Math.floor(r() * H), o = (b * W + a) * 4; if (d[o + 3] < 90) continue
      const edge = Math.min(1, 2.4 * Math.hypot(lum(a + 1, b) - lum(a - 1, b), lum(a, b + 1) - lum(a, b - 1))), l = lum(a, b) - .3
      if (r() > .04 + .3 * l + edge * edge) continue
      pos.push((a + r()) / W - .5, .5 - (b + r()) / H, (l - .4) * .12 + edge * .03); col.push((d[o] / 255) ** 2.2, (d[o + 1] / 255) ** 2.2, (d[o + 2] / 255) ** 2.2, edge); key.push(r())
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(key, 1)); return g
  }
  const photos = await Promise.all(PHOTOS.map(async (p, i) => {
    const pic = CHAPTERS[i].work.pic, map = new THREE.TextureLoader().load(pic.src); map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter
    const u = { uMap: { value: map }, uIn: N(), uGlow: N(['screen', 'light', 'grains'].indexOf(p.as)), uOwn: N(p.own), uR: P3(), uUp: P3() }
    const o = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(G.nameVert, G.photoFrag, u, { transparent: true, premultipliedAlpha: true, depthWrite: p.as === 'screen', side: THREE.DoubleSide })), 3)
    if (p.as === 'grains') { const g = new THREE.Points(await relic(pic.src, phone ? 16000 : 42000), mat(G.relicVert, G.relicFrag, { ...u, ...lens, uOwn: N(phone ? 1.7 : .6) }, glow)); g.frustumCulled = false; g.renderOrder = 4; o.add(g) }
    return { ...p, o, u, ratio: pic.w / pic.h, keys: wheelOpen(i + 1) }
  }))
  const channelTo = N(), channelShow = N(), channel = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 8.4).translate(0, 4.95, 0), mat(G.flameVert, G.channelFrag, { uRight: right, uTo: channelTo, uShow: channelShow }, { ...glow, depthTest: false, side: THREE.DoubleSide })), 6)

  // grains: where they can go, baked into textures
  const size = phone ? 256 : 512, total = size * size
  const data = (a: Float32Array, w: number, h: number, linear = false) => { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = linear && gl.getExtension('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; return t }
  const scatter = (list: THREE.Mesh[], share: number[], local: boolean) => {
    const a = new Float32Array(total * 4), p = new V3(); let k = 0
    list.forEach((m, i) => {
      const g = new THREE.BufferGeometry(), src = m.geometry.attributes.position, pos = new Float32Array(src.count * 3), world = local ? M.copy(m.matrix) : m.matrixWorld
      for (let j = 0; j < src.count; j++) { p.fromBufferAttribute(src, j).applyMatrix4(world); pos.set([p.x, p.y, p.z], j * 3) }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(m.geometry.index)
      const s = new MeshSurfaceSampler(new THREE.Mesh(g)).build(), end = i === list.length - 1 ? total : k + Math.floor(total * share[i])
      for (; k < end; k++) { s.sample(p); a.set([p.x, p.y, p.z, i], k * 4) }
    })
    for (let i = total - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); for (let c = 0; c < 4; c++) { const t = a[i * 4 + c]; a[i * 4 + c] = a[j * 4 + c]; a[j * 4 + c] = t } }
    return data(a, size, size)
  }
  const order = ['body', 'dhoti', 'pleats', 'hair', 'knot', 'beads'], parts = [...meshes].sort((a, b) => order.indexOf(a.userData.key) - order.indexOf(b.userData.key))
  const lines = (p: Path[]) => data(Float32Array.from(p.flatMap((q) => q.flatMap((x) => [x.x, x.y, x.z, 1]))), STEPS, p.length)
  const tex = { tBody: scatter(parts, [.62, .2, .04, .08, .03, .03], false), tHeart: scatter([heart], [1], true), tBrain: scatter([brain], [1], true), tRoot: lines(paths.map((p) => p.p)), tVein: lines(vessels(64)) }
  const pair = () => new THREE.WebGLRenderTarget(size, size, { count: 2, type: full ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
  let A = pair(), B = pair()
  const moves = { uGrow: L.grow, uBurn: L.burn, uLids: L.lids, uPupil: N(2), uHum: L.hum, uPlace: L.place, uMode: mode }, hand = { value: new THREE.Vector4(0, -99, 0, 0) }, handV = P3()
  const sim = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0,1);}', fragmentShader: G.simFrag, depthTest: false, depthWrite: false, uniforms: { ...U, ...moves, tP: { value: A.textures[0] }, tV: { value: A.textures[1] }, uDt: N(), uKick: N(1), uHand: hand, uHandV: handV, ...Object.fromEntries(Object.entries(tex).map(([k, value]) => [k, { value }])) } })
  const cloud = new THREE.BufferGeometry(); cloud.setAttribute('aAt', new THREE.BufferAttribute(Float32Array.from({ length: total * 2 }, (_, i) => ((i & 1 ? Math.floor((i >> 1) / size) : (i >> 1) % size) + .5) / size), 2)); cloud.setDrawRange(0, total)
  const grains = add(new THREE.Points(cloud, mat(G.grainVert, G.grainFrag, { ...lens, tP: { value: null }, tV: { value: null } }, glow)), 4)
  const dust = new THREE.BufferGeometry(), motes = phone ? 260 : 700; dust.setAttribute('aR', new THREE.BufferAttribute(Float32Array.from({ length: motes * 4 }, R), 4)); dust.setDrawRange(0, motes)
  const box = N(40); add(new THREE.Points(dust, mat(G.dustVert, G.dustFrag, { ...lens, uBox: box }, glow)), 5)

  // the lens
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad)
  const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc) }
  const fx = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, more = {}) => new THREE.ShaderMaterial({ vertexShader: G.fullVert, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more })
  const T = () => ({ value: null as THREE.Texture | null }), W2 = () => ({ value: new THREE.Vector2() })
  const down = fx(G.downFrag, { tex: T(), px: W2(), first: N() }), upm = fx(G.upFrag, { tex: T(), add: T(), px: W2(), amt: N(1) }), ray = fx(G.rayFrag, { tex: T(), at: W2(), amt: L.rays, streak: N() })
  const film = fx(G.lensFrag, { tex: T(), bloom: T(), rays: T(), uTime: U.uTime, speed: N(), under: N(), expo: N(1), flash: L.flash, glow: L.glow, fade: N(calm ? 1 : 0), aspect: N(1), tint: C(), wash: { value: new THREE.Color('#b9a8ff') } })
  const shot = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 2 }), LV = 6, small = Array.from({ length: LV }, () => new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false })), big = Array.from({ length: LV - 1 }, () => new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false })), rays = new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false })

  const at = new V3(), dir = new V3(), camera = new THREE.PerspectiveCamera(30, 1, .05, 900), eye = new THREE.PerspectiveCamera()
  let w = 1, h = 1, scale = phone ? 1.4 : 1.25
  const resize = () => {
    w = innerWidth; h = innerHeight; const d = Math.min(devicePixelRatio, scale), W = Math.max(2, Math.round(w * d)), H = Math.max(2, Math.round(h * d))
    renderer.setPixelRatio(d); renderer.setSize(w, h, false); shot.setSize(W, H); mirrorRT.setSize(W >> 1, H >> 1); rays.setSize(W >> 2, H >> 2); lens.uPx.value = H
    small.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); big.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))))
  }

  // point a camera the way the script says; the visitor's sway comes on top
  const aim = (o: THREE.PerspectiveCamera, c: number[], turn = 0, up = 0) => {
    at.set(c[3], c[4], c[5]); dir.set(c[0], c[1], c[2]).sub(at)
    const aspect = w / h, tall = aspect < 1, see = 2 * dir.length() * Math.tan(c[6] * Math.PI / 360) * aspect, dist = dir.length() * Math.max(1, c[7] / see)
    dir.setLength(dist); const flatDir = Math.hypot(dir.x, dir.z), an = Math.atan2(dir.x, dir.z) + turn
    o.position.set(at.x + Math.sin(an) * flatDir, at.y + dir.y + up * dist, at.z + Math.cos(an) * flatDir)
    o.up.set(0, 1, 0); o.lookAt(at); o.fov = c[6]; o.aspect = aspect; o.near = Math.min(.5, dist * .02); o.updateProjectionMatrix()
    o.projectionMatrix.elements[8] = tall ? 0 : -c[8]; o.projectionMatrix.elements[9] = tall ? -.9 * c[8] : 0; o.projectionMatrixInverse.copy(o.projectionMatrix).invert(); o.updateMatrixWorld()
    return dist
  }
  const titles = [...canvas.parentElement!.querySelectorAll('article h2')]
  const place = () => photos.forEach((p, i) => {
    const c = new THREE.PerspectiveCamera(), dist = aim(c, track(CAMERA, i + 1, [])), [x, want, size] = w < h ? p.tall : p.wide, look = c.getWorldDirection(new V3())
    // it always ends above its title, and shrinks before it reaches the header
    const floor = titles[i].getBoundingClientRect().top / h - .025, high = Math.min(size, floor - .1), y = Math.min(want, floor - high / 2)
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), c); const spot = p.o.position
    if (!p.flat) r.ray.at(dist * p.back / r.ray.direction.dot(look), spot)
    else r.ray.at((LEVELS.water.at(-1)![1] + .06 - c.position.y) / r.ray.direction.y, spot)
    const tallness = high * 2 * spot.clone().sub(c.position).dot(look) * Math.tan(c.fov * Math.PI / 360)
    p.o.scale.set(tallness * p.ratio, tallness, tallness)
    if (p.flat) p.o.rotation.set(-Math.PI / 2, 0, 0); else p.o.quaternion.copy(c.quaternion)
    p.o.updateMatrixWorld(); p.u.uR.value.setFromMatrixColumn(p.o.matrixWorld, 0); p.u.uUp.value.setFromMatrixColumn(p.o.matrixWorld, 1)
  })

  resize(); place(); const refit = () => { resize(); place() }; addEventListener('resize', refit)

  const mouse = new THREE.Vector2(9, 9), sway = new THREE.Vector2(), hitNow = new V3(), hitWas = new V3(), ray3 = new THREE.Raycaster(), plane = new THREE.Plane(), sp = new V3()
  let touched = 0, ring = 0, ringAt = new V3(0, 0, 999), before = 0, speed = 0
  addEventListener('pointermove', (e) => { mouse.set(e.clientX / w * 2 - 1, 1 - e.clientY / h * 2); touched = performance.now() }, { passive: true })
  const drop = (x: number, z: number, t: number) => { rings[ring++ % 6].set(x, z, t, 1) }

  const cam: number[] = [], air: number[] = [], li: number[] = [], su: number[] = [], se: number[] = [], lv: number[] = []
  let slow = 0, frames = 0, settle = 0
  const world = {
    seats: wheels as { x: number; y: number }[],
    head: { x: 0 }, // how far he is from the middle of the screen
    fade: film.uniforms.fade as { value: number },
    render(s: number, t: number, dt: number) {
      // read the script
      track(CAMERA, s, cam); level(AIR, s, air); level(LIGHT, s, li); level(SUN, s, su); level(SEAT, s, se)
      for (const k in LEVELS) L[k as keyof typeof LEVELS].value = level(LEVELS[k as keyof typeof LEVELS], s, lv)[0]
      const tt = calm ? 8 : t, beat = calm ? 0 : pulse(tt)
      U.uTime.value = tt; U.uS.value = s; U.uWater.value = L.water.value; U.uFlood.value = L.flood.value; U.uFog.value = L.fog.value; U.uBeat.value = beat
      U.uLow.value.setRGB(air[0], air[1], air[2]); U.uTop.value.setRGB(air[3], air[4], air[5])
      const flick = 1 + L.burn.value * .22 * (Math.sin(tt * 13) * .5 + Math.sin(tt * 7.3 + 1) * .5)
      U.uLight.value.set(li[0], li[1], li[2]); U.uLightCol.value.setRGB(li[3] * flick, li[4] * flick, li[5] * flick)
      U.uSun.value.set(su[0], su[1], su[2]); U.uSunR.value = su[3]; U.uSunCol.value.setRGB(su[4], su[5], su[6])
      seat.value.set(se[0], se[1], se[2]); inner.value = se[3] * (.82 + .18 * Math.sin(tt * 1.05)); seatCol.value.setRGB(se[4], se[5], se[6])
      // the pitch climbs as you scroll through the sound, and each pitch has its own figure
      const note = clamp((s - 4.72) / .62) * 3.99, step = Math.floor(note); mode.value.set([8, 12, 16, 16][step], [.80, .95, 1.10, 1.45][step], [.55, .70, .82, 1.05][step])
      moves.uPupil.value = L.pupil.value + .22 * Math.sin(tt * .8) + (s > 5.6 && s < 6.6 ? -.35 * Math.exp(-(mouse.x ** 2 + mouse.y ** 2) * 3) : 0)

      // the camera, held by a hand
      sway.x = THREE.MathUtils.damp(sway.x, calm || Math.abs(mouse.x) > 2 ? 0 : mouse.x, 2, dt); sway.y = THREE.MathUtils.damp(sway.y, calm || Math.abs(mouse.y) > 2 ? 0 : mouse.y, 2, dt)
      const aspect = w / h, tall = aspect < 1, dist = aim(camera, cam, sway.x * .07 + (calm ? 0 : Math.sin(tt * .21) * .008), (calm ? 0 : Math.sin(tt * .33) * .003) - sway.y * .025)
      lens.uFocus.value = dist; lens.uPx.value = shot.height / (2 * Math.tan(cam[6] * Math.PI / 360)); lens.uGain.value = L.gain.value * (phone ? 2.1 : 1); box.value = clamp(dist * 2.2, 5, 46)
      if (s !== before) settle = 0 // when motion is reduced, the grains still take their new places
      const v0 = calm ? 0 : (s - before) / Math.max(dt, .001); before = s; speed = THREE.MathUtils.damp(speed, clamp(v0, -1.4, 1.4), 7, dt)

      // the visitor's hand in the world
      const here = performance.now() - touched < 1200 && Math.abs(mouse.x) < 2 && !calm
      if (here) {
        ray3.setFromCamera(mouse, camera); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(sp), at)
        if (ray3.ray.intersectPlane(plane, hitNow)) { if (hitWas.lengthSq() === 0) hitWas.copy(hitNow); handV.value.copy(hitNow).sub(hitWas).divideScalar(Math.max(dt, .008)).clampLength(0, dist * 1.2); hitWas.copy(hitNow); hand.value.set(hitNow.x, hitNow.y, hitNow.z, dist * .055 * clamp(handV.value.length() / dist * 4, .15, 1)) }
        if (L.flood.value > .9 && camera.position.y > L.water.value && (s < 3.4 || s > 4.6)) { plane.set(sp.set(0, 1, 0), -L.water.value); if (ray3.ray.intersectPlane(plane, sp) && sp.distanceTo(camera.position) < 90 && Math.hypot(sp.x - ringAt.x, sp.z - ringAt.z) > 2.6) { ringAt.copy(sp); drop(sp.x, sp.z, tt) } }
      } else hand.value.w = 0

      // who is on stage
      const f = L.flood.value, melt = L.melt.value
      him.visible = melt < .995; heartGroup.visible = s > 3.3 && s < 4.52; brainGroup.visible = s > 6.4 && s < 7.58
      ground.visible = s < 2.2 && f < .98; soil.visible = s > .3 && s < 1.8 && L.cut.value < 60; soil.position.z = L.cut.value - 1.1
      roots.visible = s > .5 && s < 1.92; sea.visible = L.water.value > -14.9 && !(s > 3.72 && s < 4.4) && !(s > 6.5 && s < 7.45); flame.visible = L.burn.value > .01; flock.visible = L.fly.value > 0 && L.fly.value < 1
      right.value.setFromMatrixColumn(camera.matrixWorld, 0); right.value.y = 0; right.value.normalize()
      const lift = smooth(s, 2.5, 3.1) * (1 - smooth(s, 3.4, 3.7)); stones.visible = s < 1.5 || lift > 0
      if (stones.visible) {
        stone.forEach((o) => { const a = o.a + tt * .05 * lift, k = o.s * (lift > 0 ? (tall ? .3 : .8) * lift : 1); E.set(o.w + tt * .2 * lift, o.w * 2 + tt * .13 * lift, o.w * 3); M.compose(v.set(Math.sin(a) * o.d, lift ? L.water.value - 1.5 + (o.y + 1.5 + Math.sin(tt * .5 + o.w) * .5) * lift : .12 * o.s - .1, Math.cos(a) * o.d - (lift ? 0 : 8)), Q.setFromEuler(E), sp.setScalar(k)); stones.setMatrixAt(o.i, M) })
        stones.instanceMatrix.needsUpdate = true
      }
      const top = s < .55, z = -9, gap = 4.3
      names.forEach((m, i) => { m.visible = top && !tall; const vis = 2 * (46 - z) * Math.tan(15 * Math.PI / 180) * aspect, k = Math.min((vis * .47 - gap) / names[0].userData.wide, 9); m.scale.setScalar(k); m.position.set((i ? 1 : -1) * gap, 4.6 - (k - 6) * .3, z) })
      stacked.forEach((m, i) => { m.visible = top && tall; const vis = 2 * dist * 1.2 * Math.tan(15 * Math.PI / 180) * aspect, k = vis * .86 / stacked[0].userData.wide; m.scale.setScalar(k); m.position.set(0, 12.4 + (1 - i) * k * .86, z) })
      if (L.hum.value > .5 && !calm && Math.floor(tt / BEAT_RING) !== Math.floor((tt - dt) / BEAT_RING)) drop(0, 0, tt)

      // wake the chakras
      const seen = smooth(s, .2, .42) * (1 - melt), reach = clamp(s, 0, 7); channel.visible = seen > .01; channelShow.value = seen * (s > 5.75 && s < 7.3 ? 0 : 1)
      channelTo.value = s < .6 ? 0 : reach <= 1 ? .75 : WHEELS[Math.floor(reach) - 1].at[1] + (WHEELS[Math.min(6, Math.floor(reach))].at[1] - WHEELS[Math.floor(reach) - 1].at[1]) * smooth(reach % 1, .2, .9)
      wireShow.value = smooth(s, 6.74, 7) * (1 - smooth(s, 7.2, 7.42)); wires.visible = wireShow.value > .01
      wheels.forEach((k, i) => {
        const o = level(k.keys, s, lv)[0], grown = smooth(o, 0, 1), u = k.u, close = s > 5.75 && s < 7.45
        u.uOpen.value = grown; u.uLit.value = smooth(s, i + .5, i + .9); u.uSize.value = .27 + (k.size * (1 + .05 * beat * (i === 3 ? 1 : 0)) - .27) * grown; u.uBack.value = k.back * grown; if (i === 6) u.uAt.value.y = k.at[1] - .85 * grown // the crown opens around the brain, not above it
        u.uShow.value = Math.max(close ? 0 : seen * .9, smooth(o, 0, .3) * (i === 6 ? .42 : 1)); k.disc.visible = u.uShow.value > .01; k.bits.visible = o > .02
        sp.copy(u.uAt.value).project(camera); k.x = (sp.x * .5 + .5) * w; k.y = (.5 - sp.y * .5) * h
      })

      world.head.x = sp.set(0, 9.7, 0).project(camera).x * w / 2
      photos.forEach((p) => { const o = level(p.keys, s, lv)[0]; p.u.uIn.value = smooth(o, 0, 1); p.o.visible = o > .01 })

      // move the grains
      const steps = calm ? 0 : 1
      if (steps || settle < 90) {
        const n = calm ? 6 : 1; for (let i = 0; i < n; i++) { sim.uniforms.tP.value = A.textures[0]; sim.uniforms.tV.value = A.textures[1]; sim.uniforms.uDt.value = calm ? 1 / 30 : Math.min(dt, 1 / 30); pass(sim, B); const x = A; A = B; B = x; sim.uniforms.uKick.value = 0 }
        settle += n
      }
      const gu = (grains.material as THREE.ShaderMaterial).uniforms; gu.tP.value = A.textures[0]; gu.tV.value = A.textures[1]

      // the world upside down, for the sea
      const above = camera.position.y > L.water.value
      if (sea.visible && above && f > .01) {
        eye.copy(camera, false); eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false
        M.makeScale(1, -1, 1); M.elements[13] = 2 * L.water.value; eye.matrixWorld.multiplyMatrices(M, camera.matrixWorld); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.projectionMatrix.copy(camera.projectionMatrix)
        U.uMirror.value = 1; sea.visible = false; const gr = ground.visible, so = soil.visible, px = lens.uPx.value; ground.visible = soil.visible = false; lens.uPx.value = px / 2
        cloud.setDrawRange(0, total >> 2); renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, eye); cloud.setDrawRange(0, total)
        U.uMirror.value = 0; sea.visible = true; ground.visible = gr; soil.visible = so; lens.uPx.value = px
      }
      renderer.setRenderTarget(shot); renderer.clear(); renderer.render(scene, camera)

      // light spilling in the lens
      let src = shot.texture, sw = shot.width, sh = shot.height
      small.forEach((r, i) => { down.uniforms.tex.value = src; (down.uniforms.px.value as THREE.Vector2).set(1 / sw, 1 / sh); down.uniforms.first.value = i ? 0 : 1; pass(down, r); src = r.texture; sw = r.width; sh = r.height })
      for (let i = LV - 2; i >= 0; i--) { const from = i === LV - 2 ? small[LV - 1] : big[i + 1]; upm.uniforms.tex.value = from.texture; upm.uniforms.add.value = small[i].texture; (upm.uniforms.px.value as THREE.Vector2).set(1 / from.width, 1 / from.height); pass(upm, big[i]) }
      sp.set(su[0], su[1], su[2]); if (s > 5) sp.set(0, 9.4, -24); sp.project(camera); (ray.uniforms.at.value as THREE.Vector2).set(sp.x * .5 + .5, sp.y * .5 + .5); ray.uniforms.tex.value = small[2].texture; ray.uniforms.streak.value = .5; pass(ray, rays)
      const F = film.uniforms; F.tex.value = shot.texture; F.bloom.value = big[0].texture; F.rays.value = rays.texture; F.speed.value = speed; F.aspect.value = aspect
      F.under.value = s > 1 && s < 2 ? smooth(L.water.value - camera.position.y, -.12, .12) : 0; (F.tint.value as THREE.Color).setRGB(1, .30, .09)
      pass(film, null)

      // a slow machine gets fewer pixels, not fewer frames
      if (++frames > 90 && dt < .2) { slow = slow * .96 + dt * .04; if (slow > .0205 && scale > .86) { scale = Math.max(.85, Math.min(devicePixelRatio, scale) * .88); resize(); slow = 0; frames = 0 } }
    },
    dispose() { removeEventListener('resize', refit); renderer.dispose() },
  }
  // meet every scene once behind the curtain, so none of them stutters on its first entrance
  await renderer.compileAsync(scene, camera)
  for (const s of [0, .9, 1.4, 1.8, 3, 3.6, 4.3, 5, 6, 7, 8]) { world.render(s, 1, .016); await new Promise((r) => setTimeout(r)) }
  sim.uniforms.uKick.value = 1; settle = 0; frames = 0; before = 0; speed = 0
  return world
}
const BEAT_RING = 1.6
