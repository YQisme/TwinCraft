import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import type { SceneNode, TransformMode, Vec3 } from '@/types'

export type ThreeEngineCallbacks = {
  onSelect?: (id: string | null) => void
  onTransform?: (id: string, transform: { position: Vec3; rotation: Vec3; scale: Vec3 }) => void
}

export class ThreeEngine {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  readonly renderer: THREE.WebGLRenderer
  readonly orbit: OrbitControls
  readonly transform: TransformControls
  private readonly root = new THREE.Group()
  private readonly meshMap = new Map<string, THREE.Object3D>()
  private animId = 0
  private disposed = false
  private grid: THREE.GridHelper
  private axes: THREE.AxesHelper
  private callbacks: ThreeEngineCallbacks = {}
  private syncing = false
  private editEnabled = true
  private wantGrid = true
  private wantAxes = true

  constructor(container: HTMLElement, callbacks: ThreeEngineCallbacks = {}) {
    this.callbacks = callbacks
    const w = container.clientWidth || 800
    const h = container.clientHeight || 600

    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 2000)
    this.camera.position.set(12, 10, 14)

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(w, h)
    this.renderer.setClearColor(0x0b1220, 1)
    this.renderer.shadowMap.enabled = true
    container.appendChild(this.renderer.domElement)

    this.scene.fog = new THREE.Fog(0x0b1220, 40, 120)
    this.scene.add(new THREE.AmbientLight(0x8bb4ff, 0.55))
    const dir = new THREE.DirectionalLight(0xffffff, 1.1)
    dir.position.set(8, 16, 6)
    dir.castShadow = true
    this.scene.add(dir)
    this.scene.add(this.root)

    this.grid = new THREE.GridHelper(40, 40, 0x334155, 0x1e293b)
    this.axes = new THREE.AxesHelper(3)
    this.scene.add(this.grid, this.axes)

    this.orbit = new OrbitControls(this.camera, this.renderer.domElement)
    this.orbit.enableDamping = true
    this.orbit.target.set(0, 1, 0)

    this.transform = new TransformControls(this.camera, this.renderer.domElement)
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

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)

    this.loop()
  }

  private onPointerDown = (ev: PointerEvent) => {
    if (!this.editEnabled) return
    if (ev.button !== 0) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1,
    )
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(mouse, this.camera)
    const targets = [...this.meshMap.values()]
    const hits = raycaster.intersectObjects(targets, true)
    if (hits.length) {
      let obj: THREE.Object3D | null = hits[0].object
      while (obj && !obj.userData.nodeId) obj = obj.parent
      this.callbacks.onSelect?.(obj?.userData.nodeId ?? null)
    }
  }

  private loop = () => {
    if (this.disposed) return
    this.animId = requestAnimationFrame(this.loop)
    this.orbit.update()
    this.renderer.render(this.scene, this.camera)
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  setHelpers(grid: boolean, axes: boolean) {
    this.wantGrid = grid
    this.wantAxes = axes
    this.grid.visible = this.editEnabled && grid
    this.axes.visible = this.editEnabled && axes
  }

  setEditEnabled(enabled: boolean) {
    this.editEnabled = enabled
    this.transform.enabled = enabled
    this.transform.getHelper().visible = enabled
    if (!enabled) this.transform.detach()
    this.grid.visible = enabled && this.wantGrid
    this.axes.visible = enabled && this.wantAxes
  }

  setTransformMode(mode: TransformMode) {
    this.transform.setMode(mode)
  }

  capturePNG(): string {
    this.renderer.render(this.scene, this.camera)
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

  syncNodes(nodes: Record<string, SceneNode>, selectedId: string | null) {
    this.syncing = true
    const alive = new Set<string>()

    for (const node of Object.values(nodes)) {
      alive.add(node.id)
      let obj = this.meshMap.get(node.id)
      if (!obj) {
        obj = this.createObject(node)
        this.meshMap.set(node.id, obj)
        this.root.add(obj)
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
    }

    for (const [id, obj] of this.meshMap) {
      if (!alive.has(id)) {
        this.root.remove(obj)
        this.disposeObject(obj)
        this.meshMap.delete(id)
      }
    }

    if (this.editEnabled && selectedId && this.meshMap.has(selectedId)) {
      const target = this.meshMap.get(selectedId)!
      if (!target.userData.locked) {
        this.transform.attach(target)
      } else {
        this.transform.detach()
      }
    } else {
      this.transform.detach()
    }
    this.syncing = false
  }

  private createObject(node: SceneNode): THREE.Object3D {
    if (node.type === 'light') {
      const group = new THREE.Group()
      const light = new THREE.PointLight(0xfff1c1, 2, 40)
      const helper = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      )
      group.add(light, helper)
      group.userData.nodeId = node.id
      return group
    }

    if (node.type === 'group') {
      const group = new THREE.Group()
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.2, 1),
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          transparent: true,
          opacity: 0.35,
        }),
      )
      group.add(box)
      group.userData.nodeId = node.id
      return group
    }

    const color = hashColor(node.id)
    const geo =
      node.name.includes('AGV')
        ? new THREE.BoxGeometry(1.2, 0.5, 0.8)
        : node.name.includes('装配')
          ? new THREE.BoxGeometry(1, 1, 1)
          : new THREE.BoxGeometry(1, 1, 1)
    const mat = new THREE.MeshStandardMaterial({
      color,
      metalness: 0.35,
      roughness: 0.45,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.nodeId = node.id
    return mesh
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
    this.transform.dispose()
    this.orbit.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.meshMap.clear()
  }
}

function hashColor(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  const hue = h % 360
  return new THREE.Color(`hsl(${hue}, 65%, 55%)`).getHex()
}
