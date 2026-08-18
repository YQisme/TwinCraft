import * as THREE from 'three'
import { createEquipmentObject } from '@/engines/objectFactory'
import { parseModelBuffer } from '@/services/import'
import { restoreAssetBinary } from '@/services/persistence'
import { defaultMaterial } from '@/stores/scene'
import type { ImportFormat, SceneNode } from '@/types'
import { MODEL_LIBRARY } from '@/data/catalog'

const SIZE = 160
const builtinCache = new Map<string, string>()

let renderer: THREE.WebGLRenderer | null = null

function getRenderer() {
  if (renderer) return renderer
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(1)
  renderer.setSize(SIZE, SIZE, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x0b1220, 1)
  return renderer
}

function disposePreview(root: THREE.Object3D) {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (mesh.geometry) mesh.geometry.dispose()
    const mat = mesh.material
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
    else if (mat) mat.dispose()
  })
}

export async function renderThumbnail(object: THREE.Object3D, size = SIZE): Promise<string> {
  const gl = getRenderer()
  gl.setSize(size, size, false)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0b1220)
  const hemi = new THREE.HemisphereLight(0x9ecbff, 0x1e293b, 0.7)
  const key = new THREE.DirectionalLight(0xffffff, 1.35)
  key.position.set(2.2, 3.4, 2.6)
  const fill = new THREE.DirectionalLight(0x7dd3fc, 0.35)
  fill.position.set(-2, 1.2, -1.5)
  scene.add(hemi, key, fill, object)

  const box = new THREE.Box3().setFromObject(object)
  const center = box.getCenter(new THREE.Vector3())
  const radius = Math.max(box.getSize(new THREE.Vector3()).length() * 0.55, 0.4)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 200)
  camera.position.copy(center).add(new THREE.Vector3(1.15, 0.85, 1.25).normalize().multiplyScalar(radius * 3.1))
  camera.lookAt(center)
  camera.updateProjectionMatrix()

  gl.render(scene, camera)
  const url = gl.domElement.toDataURL('image/jpeg', 0.84)
  scene.remove(object)
  gl.render(new THREE.Scene(), camera)
  return url
}

export async function thumbnailFromLibraryId(libraryId: string): Promise<string> {
  const cached = builtinCache.get(libraryId)
  if (cached) return cached
  const meta = MODEL_LIBRARY.find((m) => m.id === libraryId)
  const node = {
    id: `thumb-${libraryId}`,
    name: meta?.name ?? libraryId,
    type: 'model',
    visible: true,
    locked: false,
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    parentId: null,
    children: [],
    libraryId,
    material: defaultMaterial(meta?.color ?? '#38bdf8'),
  } as SceneNode
  const obj = createEquipmentObject(node)
  try {
    const url = await renderThumbnail(obj)
    builtinCache.set(libraryId, url)
    return url
  } finally {
    disposePreview(obj)
  }
}

export async function thumbnailFromBuffer(format: string, buffer: ArrayBuffer): Promise<string | undefined> {
  try {
    const obj = await parseModelBuffer((format as ImportFormat) || 'glb', buffer.slice(0))
    try {
      return await renderThumbnail(obj)
    } finally {
      disposePreview(obj)
    }
  } catch {
    return undefined
  }
}

export async function thumbnailFromAsset(id: string, format?: string): Promise<string | undefined> {
  const buffer = await restoreAssetBinary(id)
  if (!buffer) return undefined
  return thumbnailFromBuffer(format || 'glb', buffer)
}
