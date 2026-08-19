import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { SceneNode, SceneSettings, TransformMode, Vec3 } from '@/types'
import type { AdvancedProject, PerfSnapshot } from '@/types/advanced'
import { getModelBuffer } from '@/services/modelCache'
import { restoreAssetBinary } from '@/services/persistence'
import { parseModelBuffer } from '@/services/import'
import { AdvancedLayer } from './advancedLayer'
import {
  applyLightProps,
  applyStandardMaterial,
  attachLod,
  createCameraObject,
  createEquipmentObject,
  createGroupObject,
  createLightObject,
  createPlaceholderModel,
  createPrimitiveObject,
  stampNodeId,
} from './objectFactory'

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    darkness: { value: 0.85 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float darkness;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(0.5));
      color.rgb *= smoothstep(0.95, 0.35, d * darkness);
      gl_FragColor = color;
    }
  `,
}

export type ThreeEngineCallbacks = {
  onSelect?: (id: string | null) => void
  onTransform?: (id: string, transform: { position: Vec3; rotation: Vec3; scale: Vec3 }) => void
  onClick?: (id: string | null) => void
  onDblClick?: (id: string | null) => void
  onHover?: (id: string | null) => void
}

export class ThreeEngine {
  readonly scene = new THREE.Scene()
  readonly orbitCamera: THREE.PerspectiveCamera
  readonly renderer: THREE.WebGLRenderer
  readonly orbit: OrbitControls
  readonly transform: TransformControls
  private readonly root = new THREE.Group()
  private readonly meshMap = new Map<string, THREE.Object3D>()
  private animId = 0
  private disposed = false
  private grid: THREE.GridHelper
  private axes: THREE.AxesHelper
  private ground: THREE.Mesh
  private sky: THREE.Mesh | null = null
  private ambient: THREE.AmbientLight
  private hemi: THREE.HemisphereLight
  private pmrem: THREE.PMREMGenerator
  private envRT: THREE.WebGLRenderTarget | null = null
  private callbacks: ThreeEngineCallbacks = {}
  private syncing = false
  private editEnabled = true
  private wantGrid = true
  private wantAxes = true
  private composer: EffectComposer
  private bloomPass: UnrealBloomPass
  private outlinePass: OutlinePass
  private vignettePass: ShaderPass
  private fxaaPass: ShaderPass
  private bloomEnabled = false
  private postActive = false
  private activeCameraId: string | null = null
  private loadingIds = new Set<string>()
  readonly advancedLayer: AdvancedLayer
  private lodCfg = { enabled: false, d0: 20, d1: 100 }
  private tilesCfg: AdvancedProject['tiles'] | null = null
  private physicsOn = false
  private gravity = 9.8
  private velY = new Map<string, number>()
  private lastT = performance.now()
  private fps = 60
  private lodCounts = { lod0: 0, lod1: 0, lod2: 0 }
  private ptr: { x: number; y: number; id: string | null; moved: boolean } | null = null
  private static readonly DRAG_THRESHOLD = 4

  constructor(container: HTMLElement, callbacks: ThreeEngineCallbacks = {}) {
    this.callbacks = callbacks
    const w = container.clientWidth || 800
    const h = container.clientHeight || 600

    this.orbitCamera = new THREE.PerspectiveCamera(55, w / h, 0.1, 4000)
    this.orbitCamera.position.set(12, 10, 14)

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(w, h)
    this.renderer.setClearColor(0x0b1220, 1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    container.appendChild(this.renderer.domElement)

    this.pmrem = new THREE.PMREMGenerator(this.renderer)
    const envScene = new RoomEnvironment()
    this.envRT = this.pmrem.fromScene(envScene, 0.04)
    this.scene.environment = this.envRT.texture
    this.scene.environmentIntensity = 0.35
    envScene.dispose()

    this.ambient = new THREE.AmbientLight(0x8bb4ff, 0.28)
    this.hemi = new THREE.HemisphereLight(0x9ecbff, 0x1e293b, 0.22)
    this.scene.add(this.ambient, this.hemi, this.root)

    this.grid = new THREE.GridHelper(60, 60, 0x334155, 0x1e293b)
    this.axes = new THREE.AxesHelper(3)
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.15,
      }),
    )
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true
    this.ground.position.y = -0.01
    this.scene.add(this.grid, this.axes, this.ground)

    this.orbit = new OrbitControls(this.orbitCamera, this.renderer.domElement)
    this.orbit.enableDamping = true
    this.orbit.target.set(0, 1, 0)
    this.orbit.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.PAN,
    }

    this.transform = new TransformControls(this.orbitCamera, this.renderer.domElement)
    this.transform.addEventListener('dragging-changed', (e) => {
      this.orbit.enabled = !e.value
    })
    this.transform.addEventListener('objectChange', () => {
      if (this.syncing) return
      const obj = this.transform.object
      if (!obj?.userData?.nodeId) return
      this.callbacks.onTransform?.(obj.userData.nodeId as string, {
        position: { x: obj.position.x, y: obj.position.y, z: obj.position.z },
        rotation: {
          x: THREE.MathUtils.radToDeg(obj.rotation.x),
          y: THREE.MathUtils.radToDeg(obj.rotation.y),
          z: THREE.MathUtils.radToDeg(obj.rotation.z),
        },
        scale: { x: obj.scale.x, y: obj.scale.y, z: obj.scale.z },
      })
    })
    this.scene.add(this.transform.getHelper())
    this.advancedLayer = new AdvancedLayer(this.scene)

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.orbitCamera))
    this.outlinePass = new OutlinePass(new THREE.Vector2(w, h), this.scene, this.orbitCamera)
    this.outlinePass.edgeStrength = 3
    this.outlinePass.edgeGlow = 0.2
    this.outlinePass.visibleEdgeColor.set('#38bdf8')
    this.outlinePass.hiddenEdgeColor.set('#082f49')
    this.outlinePass.enabled = true
    this.composer.addPass(this.outlinePass)
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.55, 0.4, 0.85)
    this.bloomPass.enabled = false
    this.composer.addPass(this.bloomPass)
    this.vignettePass = new ShaderPass(VignetteShader)
    this.vignettePass.enabled = false
    this.composer.addPass(this.vignettePass)
    this.fxaaPass = new ShaderPass(FXAAShader)
    this.fxaaPass.enabled = false
    this.fxaaPass.material.uniforms['resolution'].value.set(1 / w, 1 / h)
    this.composer.addPass(this.fxaaPass)
    this.composer.addPass(new OutputPass())

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown, true)
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('pointercancel', this.onPointerUp)
    this.renderer.domElement.addEventListener('dblclick', this.onDblClick)
    this.loop()
  }

  private get renderCamera(): THREE.PerspectiveCamera {
    if (!this.editEnabled && this.activeCameraId) {
      const obj = this.meshMap.get(this.activeCameraId)
      const cam = obj?.children.find((c) => (c as THREE.PerspectiveCamera).isCamera) as
        | THREE.PerspectiveCamera
        | undefined
      if (cam) {
        cam.aspect = this.orbitCamera.aspect
        cam.updateProjectionMatrix()
        return cam
      }
    }
    return this.orbitCamera
  }

  private pickId(ev: MouseEvent): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1,
    )
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(mouse, this.renderCamera)
    const hits = raycaster.intersectObjects([...this.meshMap.values()], true)
    if (!hits.length) return null
    let obj: THREE.Object3D | null = hits[0].object
    while (obj && !obj.userData.nodeId) obj = obj.parent
    return (obj?.userData.nodeId as string) ?? null
  }

  private hoverId: string | null = null

  private onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0) return
    if (this.transform.dragging) return

    const onGizmo = Boolean(this.transform.axis)
    const id = onGizmo ? null : this.pickId(ev)
    this.ptr = { x: ev.clientX, y: ev.clientY, id, moved: false }

    if (!this.editEnabled) {
      this.orbit.enabled = true
      this.callbacks.onClick?.(id)
      return
    }

    // 点到物体或 Gizmo：禁用轨道，避免拖动时带动视角
    if (onGizmo || id) {
      this.orbit.enabled = false
      if (id) this.callbacks.onSelect?.(id)
    } else {
      // 空白处：左键拖动旋转
      this.orbit.enabled = true
    }
  }

  private onPointerUp = () => {
    if (!this.ptr) return
    if (this.editEnabled && !this.ptr.moved && !this.ptr.id && !this.transform.dragging) {
      this.callbacks.onSelect?.(null)
    }
    this.ptr = null
    if (!this.transform.dragging) this.orbit.enabled = true
  }

  private onDblClick = (ev: MouseEvent) => {
    const id = this.pickId(ev)
    if (this.editEnabled) this.callbacks.onSelect?.(id)
    this.callbacks.onDblClick?.(id)
  }

  private onPointerMove = (ev: PointerEvent) => {
    if (this.ptr && !this.ptr.moved) {
      const dx = ev.clientX - this.ptr.x
      const dy = ev.clientY - this.ptr.y
      if (dx * dx + dy * dy >= ThreeEngine.DRAG_THRESHOLD ** 2) this.ptr.moved = true
    }
    if (this.editEnabled) return
    const id = this.pickId(ev)
    if (id === this.hoverId) return
    this.hoverId = id
    this.callbacks.onHover?.(id)
  }

  private loop = () => {
    if (this.disposed) return
    this.animId = requestAnimationFrame(this.loop)
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.lastT) / 1000)
    this.lastT = now
    this.fps = this.fps * 0.9 + (1 / Math.max(0.001, dt)) * 0.1
    this.orbit.update()
    const cam = this.renderCamera
    this.applyLod(cam)
    if (this.tilesCfg?.enabled) this.advancedLayer.syncTiles(this.tilesCfg, cam)
    this.advancedLayer.tickParticles(dt)
    if (this.physicsOn && !this.editEnabled) this.tickPhysics(dt)
    this.outlinePass.renderCamera = cam
    if (this.transform.object) this.outlinePass.selectedObjects = [this.transform.object]
    else this.outlinePass.selectedObjects = []
    if (this.postActive) {
      const pass = this.composer.passes[0] as RenderPass
      pass.camera = cam
      this.composer.render()
    } else {
      this.renderer.render(this.scene, cam)
    }
  }

  resize(w: number, h: number) {
    this.orbitCamera.aspect = w / h
    this.orbitCamera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
    this.composer.setSize(w, h)
    this.bloomPass.setSize(w, h)
    this.outlinePass.setSize(w, h)
    this.fxaaPass.material.uniforms['resolution'].value.set(1 / w, 1 / h)
  }

  setHelpers(grid: boolean, axes: boolean) {
    this.wantGrid = grid
    this.wantAxes = axes
    this.grid.visible = this.editEnabled && grid
    this.axes.visible = this.editEnabled && axes
    this.ground.visible = this.editEnabled
  }

  setEditEnabled(enabled: boolean) {
    this.editEnabled = enabled
    this.transform.enabled = enabled
    this.transform.getHelper().visible = enabled
    if (!enabled) this.transform.detach()
    this.grid.visible = enabled && this.wantGrid
    this.axes.visible = enabled && this.wantAxes
    this.ground.visible = enabled
    this.orbit.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.PAN,
    }
    this.orbit.enabled = true
    this.setHelperMeshesVisible(enabled)
  }

  private setHelperMeshesVisible(visible: boolean) {
    this.root.traverse((obj) => {
      if (obj.userData.helper) obj.visible = visible
    })
  }

  setTransformMode(mode: TransformMode) {
    this.transform.setMode(mode)
  }

  applySettings(settings: SceneSettings) {
    this.activeCameraId = settings.activeCameraId
    this.ambient.color.set(settings.ambientColor)
    this.ambient.intensity = settings.ambientIntensity
    this.hemi.intensity = 0.18 * settings.skyboxIntensity
    this.scene.environmentIntensity = 0.18 + settings.skyboxIntensity * 0.22
    this.scene.environmentRotation.set(0, THREE.MathUtils.degToRad(settings.skyboxRotation), 0)
    this.renderer.setClearColor(settings.background, 1)
    this.renderer.toneMappingExposure = 0.85 + settings.skyboxIntensity * 0.3

    if (settings.fogEnabled) {
      this.scene.fog = new THREE.Fog(settings.fogColor, settings.fogNear, settings.fogFar)
    } else {
      this.scene.fog = null
    }

    this.bloomEnabled = settings.bloomEnabled
    this.bloomPass.enabled = settings.bloomEnabled
    this.bloomPass.strength = settings.bloomStrength
    this.bloomPass.radius = settings.bloomRadius
    this.bloomPass.threshold = settings.bloomThreshold
    this.postActive = this.bloomEnabled || this.vignettePass.enabled || this.outlinePass.enabled || this.fxaaPass.enabled

    this.rebuildSky(settings)
  }

  applyAdvanced(adv: AdvancedProject) {
    this.lodCfg = { ...adv.lod }
    this.tilesCfg = { ...adv.tiles }
    this.physicsOn = adv.physics.enabled
    this.gravity = adv.physics.gravity
    if (!this.physicsOn) this.velY.clear()
    this.vignettePass.enabled = adv.post.vignette
    this.outlinePass.enabled = adv.post.outline
    this.fxaaPass.enabled = adv.post.fxaa
    this.renderer.shadowMap.enabled = adv.post.shadows
    this.postActive =
      this.bloomEnabled || adv.post.vignette || adv.post.outline || adv.post.fxaa
    const cam = this.renderCamera
    this.advancedLayer.syncTiles(adv.tiles, cam)
    this.advancedLayer.syncParticles(adv.particles)
    this.advancedLayer.syncMedia(adv.media)
  }

  getStats(): PerfSnapshot {
    const info = this.renderer.info
    return {
      fps: Math.round(this.fps),
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      lod0: this.lodCounts.lod0,
      lod1: this.lodCounts.lod1,
      lod2: this.lodCounts.lod2,
      tilesLoaded: this.advancedLayer.tilesLoaded,
      tilesTotal: this.advancedLayer.tilesTotal,
    }
  }

  private applyLod(cam: THREE.Camera) {
    const camPos = new THREE.Vector3()
    cam.getWorldPosition(camPos)
    this.lodCounts = { lod0: 0, lod1: 0, lod2: 0 }
    for (const obj of this.meshMap.values()) {
      if (!obj.userData.hasLod) continue
      const wp = obj.getWorldPosition(new THREE.Vector3())
      const d = camPos.distanceTo(wp)
      const level = !this.lodCfg.enabled ? 0 : d < this.lodCfg.d0 ? 0 : d < this.lodCfg.d1 ? 1 : 2
      if (level === 0) this.lodCounts.lod0 += 1
      else if (level === 1) this.lodCounts.lod1 += 1
      else this.lodCounts.lod2 += 1
      for (const child of obj.children) {
        if (child.userData.lodLevel == null) continue
        child.visible = child.userData.lodLevel === level
      }
    }
  }

  private tickPhysics(dt: number) {
    for (const [id, obj] of this.meshMap) {
      if (!obj.userData.hasLod) continue
      let v = this.velY.get(id) ?? 0
      v -= this.gravity * dt
      obj.position.y += v * dt
      if (obj.position.y < 0) {
        obj.position.y = 0
        v *= -0.28
      }
      this.velY.set(id, v)
    }
  }

  private rebuildSky(settings: SceneSettings) {
    if (this.sky) {
      this.scene.remove(this.sky)
      this.sky.geometry.dispose()
      ;(this.sky.material as THREE.Material).dispose()
      this.sky = null
    }
    if (settings.skybox === 'none' || settings.skybox === 'color') {
      this.scene.background = new THREE.Color(settings.background)
      return
    }

    const palettes: Record<string, [string, string]> = {
      studio: ['#dbe7f5', '#6b7c93'],
      dusk: ['#f59e0b', '#1e1b4b'],
      industrial: ['#1d4e89', '#070b14'],
    }
    const [top, bottom] = palettes[settings.skybox] ?? palettes.industrial
    const geo = new THREE.SphereGeometry(Math.max(80, settings.skyboxSize), 32, 24)
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(top) },
        bottomColor: { value: new THREE.Color(bottom) },
        offset: { value: 0.4 },
        exponent: { value: 0.6 + settings.skyboxBlur },
        intensity: { value: settings.skyboxIntensity },
        rotation: { value: THREE.MathUtils.degToRad(settings.skyboxRotation) },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        uniform float intensity;
        varying vec3 vWorld;
        void main() {
          float h = normalize(vWorld).y;
          float t = max(pow(max(h + offset, 0.0), exponent), 0.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, t) * intensity, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
    this.sky = new THREE.Mesh(geo, mat)
    this.sky.rotation.y = THREE.MathUtils.degToRad(settings.skyboxRotation)
    this.scene.add(this.sky)
    this.scene.background = null
  }

  capturePNG(): string {
    const cam = this.renderCamera
    this.renderer.render(this.scene, cam)
    return this.renderer.domElement.toDataURL('image/png')
  }

  captureThumbnail(width = 320): string {
    const cam = this.renderCamera
    this.renderer.render(this.scene, cam)
    const src = this.renderer.domElement
    const aspect = src.width / src.height || 16 / 9
    const height = Math.round(width / aspect)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return this.renderer.domElement.toDataURL('image/jpeg', 0.82)
    ctx.drawImage(src, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', 0.82)
  }

  async exportGLB(): Promise<Blob> {
    const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
    const exporter = new GLTFExporter()
    const buffer = await exporter.parseAsync(this.root, { binary: true })
    if (buffer instanceof ArrayBuffer) {
      return new Blob([new Uint8Array(buffer)], { type: 'model/gltf-binary' })
    }
    return new Blob([JSON.stringify(buffer)], { type: 'model/gltf+json' })
  }

  screenToGround(clientX: number, clientY: number): Vec3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(mouse, this.orbitCamera)
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const hit = new THREE.Vector3()
    const ok = raycaster.ray.intersectPlane(plane, hit)
    if (!ok) return null
    return { x: hit.x, y: 0, z: hit.z }
  }

  focus(id: string) {
    const obj = this.meshMap.get(id)
    if (!obj) return
    const box = new THREE.Box3().setFromObject(obj)
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3()).length() || 2
    this.orbit.target.copy(center)
    const dir = this.orbitCamera.position.clone().sub(this.orbit.target).normalize()
    this.orbitCamera.position.copy(center).add(dir.multiplyScalar(Math.max(4, size * 2.2)))
    this.orbit.update()
  }

  cinematicOrbit(t01: number, radius = 36) {
    const t = ((t01 % 1) + 1) % 1
    const ang = t * Math.PI * 2
    const target = new THREE.Vector3(0, 1.4, -12)
    this.orbit.target.copy(target)
    this.orbitCamera.position.set(
      target.x + Math.cos(ang) * radius,
      12 + Math.sin(ang * 2) * 5,
      target.z + Math.sin(ang) * radius,
    )
    this.orbit.update()
  }

  alignEditorToCamera(id: string) {
    const obj = this.meshMap.get(id)
    if (!obj) return
    obj.updateWorldMatrix(true, false)
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    obj.matrixWorld.decompose(pos, quat, new THREE.Vector3())
    this.orbitCamera.position.copy(pos)
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quat)
    this.orbit.target.copy(pos).add(forward.multiplyScalar(8))
    this.orbit.update()
  }

  syncNodes(nodes: Record<string, SceneNode>, selectedId: string | null) {
    this.syncing = true
    const alive = new Set<string>()

    for (const node of Object.values(nodes)) {
      alive.add(node.id)
      let obj = this.meshMap.get(node.id)
      if (!obj) {
        obj = this.createObject(node)
        this.meshMap.set(node.id, obj)
      } else if (this.needsRebuild(node, obj)) {
        this.disposeObject(obj)
        obj.removeFromParent()
        obj = this.createObject(node)
        this.meshMap.set(node.id, obj)
      }

      obj.visible = node.visible
      if (this.physicsOn && !this.editEnabled && this.velY.has(node.id)) {
        obj.position.x = node.position.x
        obj.position.z = node.position.z
      } else {
        obj.position.set(node.position.x, node.position.y, node.position.z)
      }
      obj.rotation.set(
        THREE.MathUtils.degToRad(node.rotation.x),
        THREE.MathUtils.degToRad(node.rotation.y),
        THREE.MathUtils.degToRad(node.rotation.z),
      )
      obj.scale.set(node.scale.x, node.scale.y, node.scale.z)
      obj.userData.locked = node.locked
      this.updateTypedProps(node, obj)

      if (node.type === 'model' && node.assetId) this.ensureImportedModel(node, obj as THREE.Group)
    }

    for (const node of Object.values(nodes)) {
      const obj = this.meshMap.get(node.id)
      if (!obj) continue
      const parent = node.parentId ? this.meshMap.get(node.parentId) : this.root
      if (parent && obj.parent !== parent) parent.add(obj)
    }

    for (const [id, obj] of this.meshMap) {
      if (!alive.has(id)) {
        obj.removeFromParent()
        this.disposeObject(obj)
        this.meshMap.delete(id)
      }
    }

    if (this.editEnabled && selectedId && this.meshMap.has(selectedId)) {
      const target = this.meshMap.get(selectedId)!
      if (!target.userData.locked) this.transform.attach(target)
      else this.transform.detach()
    } else {
      this.transform.detach()
    }

    this.setHelperMeshesVisible(this.editEnabled)
    this.syncing = false
  }

  private needsRebuild(node: SceneNode, obj: THREE.Object3D) {
    if (node.type === 'light' && obj.userData.lightKind !== node.light?.kind) return true
    if (node.type === 'primitive' && obj.userData.primitive !== (node.primitive ?? 'cube')) return true
    if (node.type === 'model' && node.libraryId && obj.userData.libraryId !== node.libraryId) return true
    return false
  }

  private updateTypedProps(node: SceneNode, obj: THREE.Object3D) {
    const canTint = !!node.material && (node.type === 'primitive' || (node.type === 'model' && !!node.libraryId))
    if (canTint) {
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh
        if (!mesh.isMesh) return
        if (mesh.userData.helper) return
        if (node.type === 'model' && !mesh.userData.tint && !mesh.userData.lodProxy) return
        const mat = mesh.material as THREE.MeshStandardMaterial
        if (mat?.isMeshStandardMaterial) applyStandardMaterial(mat, node.material)
      })
    }

    if (node.type === 'light' && node.light) {
      applyLightProps(obj, node.light)
    }

    if (node.type === 'camera' && node.camera) {
      obj.traverse((child) => {
        const cam = child as THREE.PerspectiveCamera
        if (!cam.isCamera) return
        cam.fov = node.camera!.fov
        cam.near = node.camera!.near
        cam.far = node.camera!.far
        cam.updateProjectionMatrix()
      })
    }
  }

  private createObject(node: SceneNode): THREE.Object3D {
    let obj: THREE.Object3D
    if (node.type === 'light') obj = createLightObject(node)
    else if (node.type === 'camera') obj = createCameraObject(node)
    else if (node.type === 'group') obj = createGroupObject(node)
    else if (node.type === 'primitive') {
      obj = createPrimitiveObject(node)
      obj.userData.primitive = node.primitive ?? 'cube'
    } else if (node.libraryId) {
      obj = createEquipmentObject(node)
      obj.userData.libraryId = node.libraryId
    } else {
      obj = createPlaceholderModel(node)
    }
    stampNodeId(obj, node.id)
    if (node.type === 'primitive' || node.type === 'model') attachLod(obj)
    return obj
  }

  private async ensureImportedModel(node: SceneNode, group: THREE.Group) {
    if (!node.assetId) return
    if (group.userData.modelLoaded === node.assetId) return
    if (this.loadingIds.has(node.id)) return
    this.loadingIds.add(node.id)
    try {
      const buffer =
        getModelBuffer(node.assetId) ?? (await restoreAssetBinary(node.assetId))
      if (!buffer) return
      if (this.disposed || !this.meshMap.has(node.id)) return
      const format = (node.meta?.format as 'glb' | 'gltf' | 'obj') || 'glb'
      const model = await parseModelBuffer(format, buffer.slice(0))
      const current = this.meshMap.get(node.id) as THREE.Group | undefined
      if (!current || current.userData.modelLoaded === node.assetId) return
      const leftovers = [...current.children]
      for (const child of leftovers) {
        current.remove(child)
        this.disposeObject(child)
      }
      current.add(model)
      stampNodeId(current, node.id)
      current.userData.modelLoaded = node.assetId
      current.userData.placeholder = false
      current.userData.hasLod = false
      attachLod(current)
    } catch (err) {
      console.warn('模型解析失败', err)
    } finally {
      this.loadingIds.delete(node.id)
    }
  }

  private disposeObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const mat = mesh.material
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
      else if (mat) mat.dispose()
    })
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.animId)
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown, true)
    window.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('pointercancel', this.onPointerUp)
    this.renderer.domElement.removeEventListener('dblclick', this.onDblClick)
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove)
    this.advancedLayer.dispose()
    this.transform.dispose()
    this.orbit.dispose()
    this.composer.dispose()
    this.envRT?.dispose()
    this.pmrem.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.meshMap.clear()
  }
}
