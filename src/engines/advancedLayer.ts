import * as THREE from 'three'
import type { MediaItem, ParticleEmitter, TilesConfig } from '@/types/advanced'

type ParticleSys = {
  id: string
  points: THREE.Points
  vel: Float32Array
  kind: ParticleEmitter['kind']
}

function hash(i: number, j: number) {
  return ((i * 73856093) ^ (j * 19349663)) >>> 0
}

export class AdvancedLayer {
  readonly tilesRoot = new THREE.Group()
  readonly fxRoot = new THREE.Group()
  tilesLoaded = 0
  tilesTotal = 0
  private tileMap = new Map<string, THREE.Object3D>()
  private particles: ParticleSys[] = []
  private mediaMeshes = new Map<string, THREE.Object3D>()
  private videos = new Map<string, HTMLVideoElement>()
  private canvasTimers = new Map<string, number>()
  private frustum = new THREE.Frustum()
  private proj = new THREE.Matrix4()

  constructor(scene: THREE.Scene) {
    this.tilesRoot.name = '3d-tiles'
    this.fxRoot.name = 'fx-layer'
    scene.add(this.tilesRoot, this.fxRoot)
  }

  syncTiles(cfg: TilesConfig, camera: THREE.Camera) {
    if (!cfg.enabled) {
      this.clearTiles()
      this.tilesTotal = 0
      return
    }
    this.tilesTotal = cfg.grid * cfg.grid
    camera.updateMatrixWorld()
    this.proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.proj)
    const camPos = new THREE.Vector3()
    camera.getWorldPosition(camPos)

    const keep = new Set<string>()
    const half = (cfg.grid * cfg.tileSize) / 2
    for (let i = 0; i < cfg.grid; i++) {
      for (let j = 0; j < cfg.grid; j++) {
        const x = cfg.originX - half + (i + 0.5) * cfg.tileSize
        const z = cfg.originZ - half + (j + 0.5) * cfg.tileSize
        const key = `${i}:${j}`
        const dist = camPos.distanceTo(new THREE.Vector3(x, 0, z))
        if (dist > cfg.loadDistance) continue
        const sphere = new THREE.Sphere(new THREE.Vector3(x, 2, z), cfg.tileSize)
        if (!this.frustum.intersectsSphere(sphere)) continue
        keep.add(key)
        if (!this.tileMap.has(key)) {
          const mesh = this.makeBuilding(i, j, x, z, cfg.tileSize)
          this.tilesRoot.add(mesh)
          this.tileMap.set(key, mesh)
        }
      }
    }
    for (const [key, obj] of this.tileMap) {
      if (keep.has(key)) continue
      obj.removeFromParent()
      this.disposeObj(obj)
      this.tileMap.delete(key)
    }
    this.tilesLoaded = this.tileMap.size
  }

  private makeBuilding(i: number, j: number, x: number, z: number, size: number) {
    const h = hash(i, j)
    const floors = 1 + (h % 8)
    const height = 1.2 + floors * 1.15
    const w = size * (0.45 + (h % 20) / 80)
    const d = size * (0.4 + ((h >> 3) % 20) / 80)
    const hue = 200 + (h % 40)
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(`hsl(${hue}, 18%, ${28 + (h % 12)}%)`),
      metalness: 0.15,
      roughness: 0.7,
    })
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), mat)
    mesh.position.set(x, height / 2, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.tile = true
    return mesh
  }

  syncParticles(list: ParticleEmitter[]) {
    const ids = new Set(list.filter((p) => p.enabled).map((p) => p.id))
    for (const sys of [...this.particles]) {
      if (ids.has(sys.id)) continue
      sys.points.removeFromParent()
      this.disposeObj(sys.points)
      this.particles = this.particles.filter((s) => s.id !== sys.id)
    }
    for (const spec of list) {
      if (!spec.enabled) continue
      let sys = this.particles.find((s) => s.id === spec.id)
      if (!sys) {
        sys = this.createParticle(spec)
        this.fxRoot.add(sys.points)
        this.particles.push(sys)
      }
      sys.points.position.set(spec.x, spec.y, spec.z)
    }
  }

  private createParticle(spec: ParticleEmitter): ParticleSys {
    const n = spec.count
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    const vel = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) this.resetParticle(spec.kind, pos, vel, i)
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const colors: Record<ParticleEmitter['kind'], number> = {
      smoke: 0xcbd5e1,
      spark: 0xfbbf24,
      snow: 0xf8fafc,
      fire: 0xf97316,
    }
    const mat = new THREE.PointsMaterial({
      color: colors[spec.kind],
      size: spec.size,
      transparent: true,
      opacity: spec.kind === 'smoke' ? 0.35 : 0.85,
      depthWrite: false,
    })
    const points = new THREE.Points(geo, mat)
    points.frustumCulled = false
    return { id: spec.id, points, vel, kind: spec.kind }
  }

  private resetParticle(kind: ParticleEmitter['kind'], pos: Float32Array, vel: Float32Array, i: number) {
    const o = i * 3
    if (kind === 'snow') {
      pos[o] = (Math.random() - 0.5) * 16
      pos[o + 1] = Math.random() * 10
      pos[o + 2] = (Math.random() - 0.5) * 16
      vel[o] = (Math.random() - 0.5) * 0.3
      vel[o + 1] = -0.6 - Math.random() * 0.6
      vel[o + 2] = (Math.random() - 0.5) * 0.3
    } else if (kind === 'spark') {
      pos[o] = (Math.random() - 0.5) * 0.2
      pos[o + 1] = Math.random() * 0.1
      pos[o + 2] = (Math.random() - 0.5) * 0.2
      vel[o] = (Math.random() - 0.5) * 2
      vel[o + 1] = 1 + Math.random() * 3
      vel[o + 2] = (Math.random() - 0.5) * 2
    } else {
      pos[o] = (Math.random() - 0.5) * 0.4
      pos[o + 1] = Math.random() * 0.2
      pos[o + 2] = (Math.random() - 0.5) * 0.4
      vel[o] = (Math.random() - 0.5) * 0.25
      vel[o + 1] = 0.4 + Math.random() * 0.7
      vel[o + 2] = (Math.random() - 0.5) * 0.25
    }
  }

  tickParticles(dt: number) {
    for (const sys of this.particles) {
      const pos = sys.points.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = pos.array as Float32Array
      for (let i = 0; i < arr.length / 3; i++) {
        const o = i * 3
        arr[o] += sys.vel[o] * dt
        arr[o + 1] += sys.vel[o + 1] * dt
        arr[o + 2] += sys.vel[o + 2] * dt
        if (sys.kind === 'snow' && arr[o + 1] < 0) this.resetParticle(sys.kind, arr, sys.vel, i)
        if (sys.kind !== 'snow' && arr[o + 1] > 4) this.resetParticle(sys.kind, arr, sys.vel, i)
      }
      pos.needsUpdate = true
    }
  }

  syncMedia(list: MediaItem[]) {
    const ids = new Set(list.map((m) => m.id))
    for (const [id, obj] of this.mediaMeshes) {
      if (ids.has(id)) continue
      obj.removeFromParent()
      this.disposeObj(obj)
      this.mediaMeshes.delete(id)
      const video = this.videos.get(id)
      if (video) {
        video.pause()
        video.src = ''
        this.videos.delete(id)
      }
      const t = this.canvasTimers.get(id)
      if (t) window.clearInterval(t)
      this.canvasTimers.delete(id)
    }
    for (const item of list) {
      let obj = this.mediaMeshes.get(item.id)
      if (!obj) {
        obj = item.kind === 'video' ? this.createVideoScreen(item) : this.createAudioHelper(item)
        this.fxRoot.add(obj)
        this.mediaMeshes.set(item.id, obj)
      }
      obj.position.set(item.x, item.y, item.z)
      obj.visible = true
    }
  }

  private createVideoScreen(item: MediaItem) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 288
    const ctx = canvas.getContext('2d')!
    const tex = new THREE.CanvasTexture(canvas)
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.8),
      new THREE.MeshBasicMaterial({ map: tex }),
    )
    mesh.userData.mediaId = item.id

    if (item.url) {
      const video = document.createElement('video')
      video.src = item.url
      video.crossOrigin = 'anonymous'
      video.loop = item.loop
      video.muted = true
      video.playsInline = true
      if (item.playing) void video.play()
      this.videos.set(item.id, video)
      const vtex = new THREE.VideoTexture(video)
      ;(mesh.material as THREE.MeshBasicMaterial).map = vtex
    } else {
      const tick = () => {
        ctx.fillStyle = '#0b1220'
        ctx.fillRect(0, 0, 512, 288)
        ctx.fillStyle = '#38bdf8'
        ctx.font = '28px sans-serif'
        ctx.fillText('CAM-01  监控', 24, 48)
        const t = Date.now() / 1000
        ctx.fillRect(24, 80, 464 * ((Math.sin(t) + 1) / 2), 8)
        ctx.fillStyle = '#94a3b8'
        ctx.font = '16px sans-serif'
        ctx.fillText(new Date().toLocaleTimeString(), 24, 250)
        tex.needsUpdate = true
      }
      tick()
      this.canvasTimers.set(item.id, window.setInterval(tick, 200))
    }
    return mesh
  }

  private createAudioHelper(item: MediaItem) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa }),
    )
    mesh.userData.mediaId = item.id
    mesh.userData.helper = true
    if (item.playing && !item.url) this.beep(item.volume)
    return mesh
  }

  private beep(volume: number) {
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = 440
      gain.gain.value = Math.min(0.08, volume * 0.1)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.12)
    } catch {
      /* autoplay blocked */
    }
  }

  private clearTiles() {
    for (const obj of this.tileMap.values()) {
      obj.removeFromParent()
      this.disposeObj(obj)
    }
    this.tileMap.clear()
    this.tilesLoaded = 0
  }

  private disposeObj(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const mat = mesh.material as THREE.Material | THREE.Material[]
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
      else if (mat) mat.dispose()
    })
  }

  dispose() {
    this.clearTiles()
    this.syncParticles([])
    this.syncMedia([])
    this.tilesRoot.removeFromParent()
    this.fxRoot.removeFromParent()
  }
}
