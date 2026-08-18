import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type { SceneNode, SceneSettings, TransformMode, Vec3 } from '@/types'
import { getModelBuffer } from '@/services/modelCache'
import { parseModelBuffer } from '@/services/import'
import {
  applyStandardMaterial,
  createCameraObject,
  createEquipmentObject,
  createGroupObject,
  createLightObject,
  createPlaceholderModel,
  createPrimitiveObject,
  stampNodeId,
} from './objectFactory'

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
  private callbacks: ThreeEngineCallbacks = {}
  private syncing = false
  private editEnabled = true
  private wantGrid = true
  private wantAxes = true
  private composer: EffectComposer
  private bloomPass: UnrealBloomPass
  private bloomEnabled = false
  private activeCameraId: string | null = null
  private loadingIds = new Set<string>()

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
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    container.appendChild(this.renderer.domElement)

    this.ambient = new THREE.AmbientLight(0x8bb4ff, 0.45)
    this.hemi = new THREE.HemisphereLight(0x9ecbff, 0x1e293b, 0.35)
    this.scene.add(this.ambient, this.hemi, this.root)

    this.grid = new THREE.GridHelper(60, 60, 0x334155, 0x1e293b)
    this.axes = new THREE.AxesHelper(3)
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    )
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true
    this.ground.position.y = 0.001
    this.scene.add(this.grid, this.axes, this.ground)

    this.orbit = new OrbitControls(this.orbitCamera, this.renderer.domElement)
    this.orbit.enableDamping = true
    this.orbit.target.set(0, 1, 0)
    this.orbit.mouseButtons = {
      LEFT: -1 as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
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

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.orbitCamera))
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.55, 0.4, 0.85)
    this.bloomPass.enabled = false
    this.composer.addPass(this.bloomPass)
    this.composer.addPass(new OutputPass())

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.addEventListener('dblclick', this.onDblClick)
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove)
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
    if (this.editEnabled && this.transform.dragging) return
    const id = this.pickId(ev)
    if (this.editEnabled) this.callbacks.onSelect?.(id)
    else this.callbacks.onClick?.(id)
  }

  private onDblClick = (ev: MouseEvent) => {
    const id = this.pickId(ev)
    if (this.editEnabled) this.callbacks.onSelect?.(id)
    this.callbacks.onDblClick?.(id)
  }

  private onPointerMove = (ev: PointerEvent) => {
    if (this.editEnabled) return
    const id = this.pickId(ev)
    if (id === this.hoverId) return
    this.hoverId = id
    this.callbacks.onHover?.(id)
  }

  private loop = () => {
    if (this.disposed) return
    this.animId = requestAnimationFrame(this.loop)
    this.orbit.update()
    const cam = this.renderCamera
    if (this.bloomEnabled) {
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
    this.orbit.mouseButtons = enabled
      ? { LEFT: -1 as THREE.MOUSE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE }
      : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN }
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
    this.hemi.intensity = 0.25 * settings.skyboxIntensity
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

    this.rebuildSky(settings)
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
      obj.position.set(node.position.x, node.position.y, node.position.z)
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
        if (node.type === 'model' && !mesh.userData.tint) return
        const mat = mesh.material as THREE.MeshStandardMaterial
        if (mat?.isMeshStandardMaterial) applyStandardMaterial(mat, node.material)
      })
    }

    if (node.type === 'light' && node.light) {
      obj.traverse((child) => {
        const light = child as THREE.Light
        if (!(light as THREE.Light).isLight) return
        light.color.set(node.light!.color)
        light.intensity = node.light!.intensity
        light.castShadow = node.light!.castShadow
        if (light instanceof THREE.PointLight || light instanceof THREE.SpotLight) {
          light.distance = node.light!.distance
        }
        if (light instanceof THREE.SpotLight) {
          light.angle = node.light!.angle
          light.penumbra = node.light!.penumbra
        }
      })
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
    return obj
  }

  private async ensureImportedModel(node: SceneNode, group: THREE.Group) {
    if (!node.assetId) return
    if (group.userData.modelLoaded === node.assetId) return
    if (this.loadingIds.has(node.id)) return
    const buffer = getModelBuffer(node.assetId)
    if (!buffer) return
    this.loadingIds.add(node.id)
    try {
      const format = (node.meta?.format as 'glb' | 'gltf' | 'obj') || 'glb'
      const model = await parseModelBuffer(format, buffer.slice(0))
      const leftovers = [...group.children]
      for (const child of leftovers) {
        group.remove(child)
        this.disposeObject(child)
      }
      group.add(model)
      stampNodeId(group, node.id)
      group.userData.modelLoaded = node.assetId
      group.userData.placeholder = false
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
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('dblclick', this.onDblClick)
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove)
    this.transform.dispose()
    this.orbit.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.meshMap.clear()
  }
}
