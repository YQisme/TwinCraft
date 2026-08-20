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
import type { EditorViewMode, SceneNode, SceneSettings, TransformMode, Vec3, ViewportShadingMode } from '@/types'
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
  syncMapUrl,
} from './objectFactory'
import {
  createTextGeometry,
  primitiveGeometrySignature,
  resolvePrimitiveProps,
} from './primitiveGeometry'
import { loadTypeface } from './fonts'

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
  /** Shift+拖动 gizmo：原地复制并选中副本，返回新 id；调用方需同步 mesh */
  onShiftDuplicate?: (id: string) => string | null
  /** Shift 复制拖动结束（用于合并撤销） */
  onShiftDuplicateEnd?: () => void
  onClick?: (id: string | null) => void
  onDblClick?: (id: string | null) => void
  onHover?: (id: string | null) => void
}

export class ThreeEngine {
  readonly scene = new THREE.Scene()
  readonly orbitCamera: THREE.PerspectiveCamera
  readonly orthoCamera: THREE.OrthographicCamera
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
  private viewMode: EditorViewMode = 'perspective'
  private shadingMode: ViewportShadingMode = 'material'
  private xrayEnabled = false
  private lastSettings: SceneSettings | null = null
  private wantShadows = true
  private sceneLightMul = 1
  private readonly matStash = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>()
  private readonly opacityStash = new WeakMap<
    THREE.Material,
    { opacity: number; transparent: boolean; depthWrite: boolean }
  >()
  private readonly solidMat = new THREE.MeshLambertMaterial({
    color: 0xb8c0cc,
    emissive: 0x1a222e,
    emissiveIntensity: 0.15,
  })
  private readonly wireMat = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    wireframe: true,
  })
  private viewW = 800
  private viewH = 600
  private orthoFrustum = 24
  private readonly perspState = {
    position: new THREE.Vector3(12, 10, 14),
    target: new THREE.Vector3(0, 1, 0),
  }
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
  private static readonly GRID_SNAP = 1
  /** 靠近其它物体时的吸附距离（按包围盒边/面/中心对齐） */
  private static readonly OBJECT_SNAP_DIST = 1.35
  /** 网格吸附距离（略紧，避免压过物体吸附） */
  private static readonly GRID_SNAP_DIST = 0.4
  private modShift = false
  private modCtrl = false
  private shiftDupActive = false
  private snapTargets: Array<{
    id: string
    box: THREE.Box3
    pivot: THREE.Vector3
    points: THREE.Vector3[]
  }> = []
  private snapMarker: THREE.Mesh
  private snapActive = false
  private readonly _snapBox = new THREE.Box3()
  private readonly _snapVec = new THREE.Vector3()
  private readonly _snapDelta = new THREE.Vector3()

  constructor(container: HTMLElement, callbacks: ThreeEngineCallbacks = {}) {
    this.callbacks = callbacks
    const w = container.clientWidth || 800
    const h = container.clientHeight || 600

    this.viewW = w
    this.viewH = h
    this.orbitCamera = new THREE.PerspectiveCamera(55, w / h, 0.1, 4000)
    this.orbitCamera.position.set(12, 10, 14)

    const half = this.orthoFrustum / 2
    const aspect = w / Math.max(1, h)
    this.orthoCamera = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.1, 4000)
    this.orthoCamera.position.set(0, 24, 0)
    this.orthoCamera.up.set(0, 0, 1)
    this.orthoCamera.lookAt(0, 1, 0)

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
      if (e.value) {
        if (this.modShift) this.beginShiftDuplicate()
        this.updateSnapMode()
        if (this.snapActive) {
          this.rebuildSnapTargets(this.transform.object?.userData?.nodeId as string | undefined)
        }
      } else {
        this.onTransformDragEnd()
      }
    })
    this.transform.addEventListener('objectChange', () => {
      if (this.syncing) return
      const obj = this.transform.object
      if (!obj?.userData?.nodeId) return
      if (this.snapActive && this.transform.getMode() === 'translate') {
        this.applyObjectSnap(obj)
      }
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

    this.snapMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
      }),
    )
    this.snapMarker.visible = false
    this.snapMarker.renderOrder = 999
    this.scene.add(this.snapMarker)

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
    this.applyShadingMode()
    this.loop()
  }

  private get editCamera(): THREE.PerspectiveCamera | THREE.OrthographicCamera {
    return this.viewMode === 'perspective' ? this.orbitCamera : this.orthoCamera
  }

  private get renderCamera(): THREE.Camera {
    if (!this.editEnabled && this.activeCameraId) {
      const obj = this.meshMap.get(this.activeCameraId)
      const cam = obj?.children.find((c) => (c as THREE.PerspectiveCamera).isCamera) as
        | THREE.PerspectiveCamera
        | undefined
      if (cam) {
        cam.aspect = this.viewW / Math.max(1, this.viewH)
        cam.updateProjectionMatrix()
        return cam
      }
    }
    return this.editCamera
  }

  private pickId(ev: MouseEvent): string | null {
    return this.pickNodeAt(ev.clientX, ev.clientY)
  }

  /** 屏幕坐标拾取场景节点（用于拖放应用材质等） */
  pickNodeAt(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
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
    this.modShift = ev.shiftKey
    this.modCtrl = ev.ctrlKey || ev.metaKey

    if (this.transform.dragging) return

    const onGizmo = Boolean(this.transform.axis)
    const id = onGizmo ? null : this.pickId(ev)
    this.ptr = { x: ev.clientX, y: ev.clientY, id, moved: false }

    if (!this.editEnabled) {
      this.orbit.enabled = true
      this.callbacks.onClick?.(id)
      return
    }

    // Shift 复制改在 dragging-changed 里触发，避免仅点击就生成副本
    // Ctrl + 移动：网格吸附 + 几何吸附
    this.updateSnapMode()

    // 点到物体或 Gizmo：禁用轨道，避免拖动时带动视角
    if (onGizmo || id) {
      this.orbit.enabled = false
      if (id) this.callbacks.onSelect?.(id)
    } else {
      // 空白处：左键拖动旋转
      this.orbit.enabled = true
    }
  }

  private onPointerUp = (ev?: PointerEvent) => {
    if (ev) {
      this.modShift = ev.shiftKey
      this.modCtrl = ev.ctrlKey || ev.metaKey
    }
    if (!this.ptr) {
      this.updateSnapMode()
      return
    }
    if (this.editEnabled && !this.ptr.moved && !this.ptr.id && !this.transform.dragging) {
      this.callbacks.onSelect?.(null)
    }
    this.ptr = null
    if (!this.transform.dragging) {
      this.orbit.enabled = true
      this.clearSnapMode()
    }
  }

  private onDblClick = (ev: MouseEvent) => {
    const id = this.pickId(ev)
    if (this.editEnabled) this.callbacks.onSelect?.(id)
    this.callbacks.onDblClick?.(id)
  }

  private onPointerMove = (ev: PointerEvent) => {
    this.modShift = ev.shiftKey
    this.modCtrl = ev.ctrlKey || ev.metaKey
    if (this.transform.dragging) this.updateSnapMode()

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

  private beginShiftDuplicate() {
    const obj = this.transform.object
    const sourceId = obj?.userData?.nodeId as string | undefined
    if (!sourceId || this.shiftDupActive) return
    const newId = this.callbacks.onShiftDuplicate?.(sourceId)
    if (!newId) return
    this.shiftDupActive = true
    const clone = this.meshMap.get(newId)
    if (clone) this.transform.attach(clone)
  }

  private onTransformDragEnd() {
    if (this.shiftDupActive) {
      this.shiftDupActive = false
      this.callbacks.onShiftDuplicateEnd?.()
    }
    this.clearSnapMode()
  }

  private updateSnapMode() {
    const want =
      this.editEnabled &&
      this.modCtrl &&
      this.transform.getMode() === 'translate' &&
      (this.transform.dragging || Boolean(this.transform.axis))

    if (want) {
      this.transform.setTranslationSnap(null)
      if (!this.snapActive) {
        this.snapActive = true
        this.rebuildSnapTargets(this.transform.object?.userData?.nodeId as string | undefined)
      }
    } else if (!this.transform.dragging) {
      this.clearSnapMode()
    } else if (!this.modCtrl) {
      this.snapActive = false
      this.snapMarker.visible = false
    }
  }

  private clearSnapMode() {
    this.transform.setTranslationSnap(null)
    this.snapActive = false
    this.snapTargets = []
    this.snapMarker.visible = false
  }

  private getContentBox(obj: THREE.Object3D, out = new THREE.Box3()) {
    out.makeEmpty()
    obj.updateWorldMatrix(true, true)
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh || mesh.userData.helper) return
      const geom = mesh.geometry
      if (!geom) return
      if (!geom.boundingBox) geom.computeBoundingBox()
      if (!geom.boundingBox) return
      this._snapBox.copy(geom.boundingBox).applyMatrix4(mesh.matrixWorld)
      out.union(this._snapBox)
    })
    if (out.isEmpty()) out.setFromObject(obj)
    return out
  }

  private boxFeatureValues(box: THREE.Box3, axis: 0 | 1 | 2) {
    const min = box.min.getComponent(axis)
    const max = box.max.getComponent(axis)
    return [min, (min + max) * 0.5, max]
  }

  private boxKeyPoints(box: THREE.Box3): THREE.Vector3[] {
    const { min, max } = box
    const cx = (min.x + max.x) * 0.5
    const cy = (min.y + max.y) * 0.5
    const cz = (min.z + max.z) * 0.5
    return [
      // 8 corners
      new THREE.Vector3(min.x, min.y, min.z),
      new THREE.Vector3(min.x, min.y, max.z),
      new THREE.Vector3(min.x, max.y, min.z),
      new THREE.Vector3(min.x, max.y, max.z),
      new THREE.Vector3(max.x, min.y, min.z),
      new THREE.Vector3(max.x, min.y, max.z),
      new THREE.Vector3(max.x, max.y, min.z),
      new THREE.Vector3(max.x, max.y, max.z),
      // 6 face centers
      new THREE.Vector3(cx, cy, min.z),
      new THREE.Vector3(cx, cy, max.z),
      new THREE.Vector3(cx, min.y, cz),
      new THREE.Vector3(cx, max.y, cz),
      new THREE.Vector3(min.x, cy, cz),
      new THREE.Vector3(max.x, cy, cz),
      // center
      new THREE.Vector3(cx, cy, cz),
      // 12 edge midpoints
      new THREE.Vector3(cx, min.y, min.z),
      new THREE.Vector3(cx, min.y, max.z),
      new THREE.Vector3(cx, max.y, min.z),
      new THREE.Vector3(cx, max.y, max.z),
      new THREE.Vector3(min.x, cy, min.z),
      new THREE.Vector3(min.x, cy, max.z),
      new THREE.Vector3(max.x, cy, min.z),
      new THREE.Vector3(max.x, cy, max.z),
      new THREE.Vector3(min.x, min.y, cz),
      new THREE.Vector3(min.x, max.y, cz),
      new THREE.Vector3(max.x, min.y, cz),
      new THREE.Vector3(max.x, max.y, cz),
    ]
  }

  private rebuildSnapTargets(excludeId?: string) {
    const targets: typeof this.snapTargets = []
    for (const [id, obj] of this.meshMap) {
      if (id === excludeId) continue
      if (!obj.visible) continue
      const box = this.getContentBox(obj, new THREE.Box3())
      if (box.isEmpty()) continue
      const pivot = obj.getWorldPosition(new THREE.Vector3())
      const points = this.boxKeyPoints(box)
      points.push(pivot.clone())
      targets.push({ id, box, pivot, points })
    }
    this.snapTargets = targets
  }

  private axisAllowed(component: 0 | 1 | 2) {
    const axis = this.transform.axis
    if (!axis || axis === 'XYZ' || axis === 'XYZE' || axis === 'E') return true
    const name = component === 0 ? 'X' : component === 1 ? 'Y' : 'Z'
    return axis.includes(name)
  }

  private applyObjectSnap(obj: THREE.Object3D) {
    if (!obj.parent) return

    const movingBox = this.getContentBox(obj, new THREE.Box3())
    if (movingBox.isEmpty()) {
      this.snapMarker.visible = false
      return
    }

    const movingPivot = obj.getWorldPosition(new THREE.Vector3())
    const movingPoints = this.boxKeyPoints(movingBox)
    movingPoints.push(movingPivot.clone())

    let bestScore = Infinity
    let bestDelta: THREE.Vector3 | null = null
    let bestMarker: THREE.Vector3 | null = null
    let bestIsObject = false

    const consider = (
      delta: THREE.Vector3,
      dist: number,
      marker: THREE.Vector3,
      isObject: boolean,
      threshold: number,
    ) => {
      if (dist > threshold || dist < 1e-8) return
      if (!this.axisAllowed(0) && Math.abs(delta.x) > 1e-8) return
      if (!this.axisAllowed(1) && Math.abs(delta.y) > 1e-8) return
      if (!this.axisAllowed(2) && Math.abs(delta.z) > 1e-8) return
      // 网格加惩罚，靠近其它物体时优先吸物体
      const score = isObject ? dist : dist + 0.65
      if (score >= bestScore) return
      bestScore = score
      bestDelta = delta.clone()
      bestMarker = marker.clone()
      bestIsObject = isObject
    }

    // 1) 与其它物体：包围盒边 / 面 / 中心轴向对齐
    for (const target of this.snapTargets) {
      for (const ax of [0, 1, 2] as const) {
        if (!this.axisAllowed(ax)) continue
        const froms = this.boxFeatureValues(movingBox, ax)
        const tos = this.boxFeatureValues(target.box, ax)
        for (const from of froms) {
          for (const to of tos) {
            const d = to - from
            this._snapDelta.set(0, 0, 0)
            this._snapDelta.setComponent(ax, d)
            const marker = target.box.getCenter(this._snapVec).clone()
            marker.setComponent(ax, to)
            consider(this._snapDelta, Math.abs(d), marker, true, ThreeEngine.OBJECT_SNAP_DIST)
          }
        }
      }

      // 角点 / 面心 / 枢轴互吸
      for (const mp of movingPoints) {
        for (const tp of target.points) {
          this._snapDelta.copy(tp).sub(mp)
          if (!this.axisAllowed(0)) this._snapDelta.x = 0
          if (!this.axisAllowed(1)) this._snapDelta.y = 0
          if (!this.axisAllowed(2)) this._snapDelta.z = 0
          const dist = this._snapDelta.length()
          consider(this._snapDelta, dist, tp, true, ThreeEngine.OBJECT_SNAP_DIST)
        }
      }
    }

    // 2) 网格：仅吸附枢轴
    const step = ThreeEngine.GRID_SNAP
    const grid = new THREE.Vector3(
      this.axisAllowed(0) ? Math.round(movingPivot.x / step) * step : movingPivot.x,
      this.axisAllowed(1) ? Math.round(movingPivot.y / step) * step : movingPivot.y,
      this.axisAllowed(2) ? Math.round(movingPivot.z / step) * step : movingPivot.z,
    )
    this._snapDelta.copy(grid).sub(movingPivot)
    if (!this.axisAllowed(0)) this._snapDelta.x = 0
    if (!this.axisAllowed(1)) this._snapDelta.y = 0
    if (!this.axisAllowed(2)) this._snapDelta.z = 0
    consider(this._snapDelta, this._snapDelta.length(), grid, false, ThreeEngine.GRID_SNAP_DIST)

    if (!bestDelta || !bestMarker) {
      this.snapMarker.visible = false
      return
    }

    const world = movingPivot.clone().add(bestDelta)
    obj.position.copy(obj.parent.worldToLocal(world))
    this.snapMarker.position.copy(bestMarker)
    this.snapMarker.visible = true
    this.snapMarker.scale.setScalar(bestIsObject ? 1.35 : 1)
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
    this.viewW = w
    this.viewH = h
    this.orbitCamera.aspect = w / Math.max(1, h)
    this.orbitCamera.updateProjectionMatrix()
    this.updateOrthoFrustum()
    this.renderer.setSize(w, h)
    this.composer.setSize(w, h)
    this.bloomPass.setSize(w, h)
    this.outlinePass.setSize(w, h)
    this.fxaaPass.material.uniforms['resolution'].value.set(1 / w, 1 / h)
  }

  private updateOrthoFrustum() {
    const aspect = this.viewW / Math.max(1, this.viewH)
    const half = this.orthoFrustum / 2
    this.orthoCamera.left = -half * aspect
    this.orthoCamera.right = half * aspect
    this.orthoCamera.top = half
    this.orthoCamera.bottom = -half
    this.orthoCamera.updateProjectionMatrix()
  }

  getViewMode(): EditorViewMode {
    return this.viewMode
  }

  setViewMode(mode: EditorViewMode) {
    if (mode === this.viewMode) return

    const target = this.orbit.target.clone()
    const dist = Math.max(4, this.editCamera.position.distanceTo(target) || 20)

    if (this.viewMode === 'perspective') {
      this.perspState.position.copy(this.orbitCamera.position)
      this.perspState.target.copy(this.orbit.target)
    }

    this.viewMode = mode

    if (mode === 'perspective') {
      this.orbitCamera.up.set(0, 1, 0)
      this.orbitCamera.position.copy(this.perspState.position)
      this.orbit.target.copy(this.perspState.target)
      this.bindEditCamera(this.orbitCamera)
      this.orbit.enableRotate = true
    } else {
      this.bindEditCamera(this.orthoCamera)
      this.orbit.enableRotate = false
      this.orbit.target.copy(target)
      this.placeOrthoCamera(mode, target, dist)
    }
    this.applyOrbitButtons()
    this.orbit.update()
  }

  private bindEditCamera(cam: THREE.PerspectiveCamera | THREE.OrthographicCamera) {
    this.orbit.object = cam
    this.transform.camera = cam
    this.outlinePass.renderCamera = cam
  }

  private placeOrthoCamera(mode: Exclude<EditorViewMode, 'perspective'>, target: THREE.Vector3, dist: number) {
    const cam = this.orthoCamera
    if (mode === 'top') {
      cam.up.set(0, 0, 1)
      cam.position.set(target.x, target.y + dist, target.z)
    } else if (mode === 'front') {
      cam.up.set(0, 1, 0)
      cam.position.set(target.x, target.y, target.z + dist)
    } else {
      // left：从 -X 看向场景（物体左侧）
      cam.up.set(0, 1, 0)
      cam.position.set(target.x - dist, target.y, target.z)
    }
    cam.lookAt(target)
    cam.updateProjectionMatrix()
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
    this.orbit.enableRotate = this.viewMode === 'perspective'
    this.applyOrbitButtons()
    this.orbit.enabled = true
    this.setHelperMeshesVisible(enabled)
  }

  private applyOrbitButtons() {
    if (this.viewMode === 'perspective') {
      this.orbit.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.PAN,
      }
    } else {
      this.orbit.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }
    }
  }

  private setHelperMeshesVisible(visible: boolean) {
    this.root.traverse((obj) => {
      if (obj.userData.helper) obj.visible = visible
    })
  }

  setTransformMode(mode: TransformMode) {
    this.transform.setMode(mode)
  }

  getShadingMode(): ViewportShadingMode {
    return this.shadingMode
  }

  setShadingMode(mode: ViewportShadingMode) {
    if (mode === this.shadingMode) return
    this.shadingMode = mode
    this.applyShadingMode()
  }

  isXray(): boolean {
    return this.xrayEnabled
  }

  setXray(enabled: boolean) {
    if (this.xrayEnabled === enabled) return
    this.xrayEnabled = enabled
    this.applyXray()
  }

  toggleXray(): boolean {
    this.xrayEnabled = !this.xrayEnabled
    this.applyXray()
    return this.xrayEnabled
  }

  private applyShadingMode() {
    const s = this.lastSettings
    // 先按场景设置恢复基线，再叠加着色模式
    if (s) {
      this.ambient.color.set(s.ambientColor)
      this.ambient.intensity = s.ambientIntensity
      this.hemi.intensity = 0.18 * s.skyboxIntensity
      this.scene.environmentIntensity = 0.18 + s.skyboxIntensity * 0.22
      this.renderer.toneMappingExposure = 0.85 + s.skyboxIntensity * 0.3
    }

    this.sceneLightMul = 1
    let bloomOn = this.bloomEnabled
    let shadowsOn = this.wantShadows

    switch (this.shadingMode) {
      case 'wireframe':
        this.ambient.intensity = 0.45
        this.hemi.intensity = 0
        this.scene.environmentIntensity = 0
        this.sceneLightMul = 0
        this.renderer.toneMappingExposure = 1
        bloomOn = false
        shadowsOn = false
        break
      case 'solid':
        this.ambient.color.set(0xffffff)
        this.ambient.intensity = 0.62
        this.hemi.intensity = 0.38
        this.scene.environmentIntensity = 0
        this.sceneLightMul = 0
        this.renderer.toneMappingExposure = 1
        bloomOn = false
        shadowsOn = false
        break
      case 'material':
        this.ambient.intensity = Math.min(s?.ambientIntensity ?? 0.28, 0.25)
        this.hemi.intensity = 0.12
        this.scene.environmentIntensity = 1.05
        this.sceneLightMul = 0
        this.renderer.toneMappingExposure = 1.05
        bloomOn = false
        shadowsOn = false
        break
      case 'rendered':
        // 使用场景真实灯光 / 环境 / 后期
        break
    }

    this.bloomPass.enabled = bloomOn
    this.renderer.shadowMap.enabled = shadowsOn
    this.postActive =
      bloomOn || this.vignettePass.enabled || this.outlinePass.enabled || this.fxaaPass.enabled

    this.applySceneLightMul()
    this.applyMeshShading()
  }

  private applySceneLightMul() {
    this.root.traverse((obj) => {
      const light = obj as THREE.Light
      if (!light.isLight || light.userData.role !== 'light') return
      light.userData.shadingMul = this.sceneLightMul
      const base =
        typeof light.userData.baseIntensity === 'number'
          ? light.userData.baseIntensity
          : light.intensity
      light.userData.baseIntensity = base
      light.intensity = base * this.sceneLightMul
      const wantShadow =
        this.shadingMode === 'rendered' && Boolean(light.userData.baseCastShadow ?? light.castShadow)
      light.castShadow = wantShadow
    })
  }

  private applyMeshShading() {
    const visit = (obj: THREE.Object3D) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh || mesh.userData.helper) return
      if (this.shadingMode === 'wireframe') {
        this.stashMeshMaterial(mesh)
        mesh.material = this.wireMat
      } else if (this.shadingMode === 'solid') {
        this.stashMeshMaterial(mesh)
        mesh.material = this.solidMat
      } else {
        this.restoreMeshMaterial(mesh)
      }
    }

    for (const obj of this.meshMap.values()) obj.traverse(visit)
    visit(this.ground)
    this.applyXray()
  }

  private applyXray() {
    const on = this.xrayEnabled
    const xrayOpacity = 0.3

    this.solidMat.transparent = on
    this.solidMat.opacity = on ? xrayOpacity : 1
    this.solidMat.depthWrite = !on
    this.solidMat.needsUpdate = true

    this.wireMat.transparent = on
    this.wireMat.opacity = on ? 0.5 : 1
    this.wireMat.depthWrite = !on
    this.wireMat.needsUpdate = true

    const visit = (obj: THREE.Object3D) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh || mesh.userData.helper) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of mats) {
        if (!mat || mat === this.solidMat || mat === this.wireMat) continue
        if (on) {
          if (!this.opacityStash.has(mat)) {
            this.opacityStash.set(mat, {
              opacity: mat.opacity,
              transparent: mat.transparent,
              depthWrite: mat.depthWrite,
            })
          }
          const stash = this.opacityStash.get(mat)!
          mat.transparent = true
          mat.opacity = Math.min(stash.opacity, xrayOpacity)
          mat.depthWrite = false
          mat.needsUpdate = true
        } else {
          const stash = this.opacityStash.get(mat)
          if (!stash) continue
          mat.opacity = stash.opacity
          mat.transparent = stash.transparent
          mat.depthWrite = stash.depthWrite
          mat.needsUpdate = true
          this.opacityStash.delete(mat)
        }
      }
    }

    for (const obj of this.meshMap.values()) obj.traverse(visit)
    visit(this.ground)
  }

  private stashMeshMaterial(mesh: THREE.Mesh) {
    if (!this.matStash.has(mesh)) this.matStash.set(mesh, mesh.material)
  }

  private restoreMeshMaterial(mesh: THREE.Mesh) {
    const orig = this.matStash.get(mesh)
    if (!orig) return
    mesh.material = orig
    this.matStash.delete(mesh)
  }

  private resolveEditableMaterial(mesh: THREE.Mesh): THREE.Material | THREE.Material[] {
    return this.matStash.get(mesh) ?? mesh.material
  }

  applySettings(settings: SceneSettings) {
    this.lastSettings = settings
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
    this.applyShadingMode()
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
    this.wantShadows = adv.post.shadows
    this.renderer.shadowMap.enabled = adv.post.shadows
    this.postActive =
      this.bloomEnabled || adv.post.vignette || adv.post.outline || adv.post.fxaa
    const cam = this.renderCamera
    this.advancedLayer.syncTiles(adv.tiles, cam)
    this.advancedLayer.syncParticles(adv.particles)
    this.advancedLayer.syncMedia(adv.media)
    this.applyShadingMode()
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
    raycaster.setFromCamera(mouse, this.editCamera)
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
    const dist = Math.max(4, size * 2.2)
    if (this.viewMode === 'perspective') {
      const dir = this.orbitCamera.position.clone().sub(center).normalize()
      this.orbitCamera.position.copy(center).add(dir.multiplyScalar(dist))
    } else {
      this.placeOrthoCamera(this.viewMode, center, dist)
      this.orthoCamera.zoom = Math.max(0.25, Math.min(6, 16 / Math.max(size, 1)))
      this.orthoCamera.updateProjectionMatrix()
    }
    this.orbit.update()
  }

  cinematicOrbit(t01: number, radius = 36) {
    if (this.viewMode !== 'perspective') this.setViewMode('perspective')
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
    if (this.viewMode !== 'perspective') this.setViewMode('perspective')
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
      if (node.type === 'primitive' && resolvePrimitiveProps(node).kind === 'text3d') {
        void this.ensureText3d(node, obj)
      }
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
    this.applyMeshShading()
    this.applySceneLightMul()
    this.syncing = false
  }

  private needsRebuild(node: SceneNode, obj: THREE.Object3D) {
    if (node.type === 'light' && obj.userData.lightKind !== node.light?.kind) return true
    if (node.type === 'primitive') {
      const props = resolvePrimitiveProps(node)
      if (obj.userData.primitive !== props.kind) return true
      if (obj.userData.primitiveSig !== primitiveGeometrySignature(props)) return true
    }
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
        const raw = this.resolveEditableMaterial(mesh)
        const mat = (Array.isArray(raw) ? raw[0] : raw) as THREE.MeshStandardMaterial
        if (mat?.isMeshStandardMaterial) applyStandardMaterial(mat, node.material)
        const mapUrl = typeof node.meta?.mapUrl === 'string' ? node.meta.mapUrl : undefined
        if (node.type === 'primitive') syncMapUrl(mesh, mapUrl)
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
      const props = resolvePrimitiveProps(node)
      obj.userData.primitive = props.kind
      obj.userData.primitiveSig = primitiveGeometrySignature(props)
    } else if (node.libraryId) {
      obj = createEquipmentObject(node)
      obj.userData.libraryId = node.libraryId
    } else {
      obj = createPlaceholderModel(node)
    }
    stampNodeId(obj, node.id)
    const primKind = node.type === 'primitive' ? resolvePrimitiveProps(node).kind : null
    const skipLod = primKind === 'empty' || primKind === 'text3d' || primKind === 'line'
    if ((node.type === 'primitive' && !skipLod) || node.type === 'model') attachLod(obj)
    return obj
  }

  private async ensureText3d(node: SceneNode, obj: THREE.Object3D) {
    const props = resolvePrimitiveProps(node)
    if (props.kind !== 'text3d') return
    const sig = primitiveGeometrySignature(props)
    if (obj.userData.textLoaded === sig) return
    const loadKey = `text3d:${node.id}`
    if (this.loadingIds.has(loadKey)) return
    this.loadingIds.add(loadKey)
    try {
      const font = await loadTypeface(props.fontFile)
      if (this.disposed || !this.meshMap.has(node.id)) return
      const current = this.meshMap.get(node.id)
      if (!current || current !== obj) return
      const mesh = current as THREE.Mesh
      if (!mesh.isMesh) return
      const next = createTextGeometry(props, font)
      const prev = mesh.geometry
      mesh.geometry = next
      prev?.dispose()
      mesh.userData.awaitingFont = false
      current.userData.textLoaded = sig
      current.userData.primitiveSig = sig
      this.applyMeshShading()
    } catch (err) {
      console.warn('3D文字字体加载失败', err)
    } finally {
      this.loadingIds.delete(loadKey)
    }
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
      this.applyMeshShading()
    } catch (err) {
      console.warn('模型解析失败', err)
    } finally {
      this.loadingIds.delete(node.id)
    }
  }

  private disposeObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh) return
      this.restoreMeshMaterial(mesh)
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of mats) {
        if (!mat || mat === this.solidMat || mat === this.wireMat) continue
        const stash = this.opacityStash.get(mat)
        if (stash) {
          mat.opacity = stash.opacity
          mat.transparent = stash.transparent
          mat.depthWrite = stash.depthWrite
          this.opacityStash.delete(mat)
        }
      }
      if (mesh.geometry) mesh.geometry.dispose()
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          if (m !== this.solidMat && m !== this.wireMat) m.dispose()
        })
      } else if (mesh.material && mesh.material !== this.solidMat && mesh.material !== this.wireMat) {
        mesh.material.dispose()
      }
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
    this.disposeObject(this.snapMarker)
    this.snapMarker.removeFromParent()
    this.composer.dispose()
    this.envRT?.dispose()
    this.pmrem.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.meshMap.clear()
  }
}
