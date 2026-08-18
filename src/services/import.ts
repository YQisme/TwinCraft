import { v4 as uuid } from 'uuid'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import * as THREE from 'three'
import type { ImportFormat, ImportResult } from '@/types'
import { persistAssetBinary } from './persistence'
import { lightweightModel } from './lightweight'

const EXT_MAP: Record<string, ImportFormat> = {
  '.gltf': 'gltf',
  '.glb': 'glb',
  '.obj': 'obj',
  '.fbx': 'fbx',
  '.stl': 'stl',
}

export function detectFormat(fileName: string): ImportFormat | null {
  const lower = fileName.toLowerCase()
  for (const [ext, format] of Object.entries(EXT_MAP)) {
    if (lower.endsWith(ext)) return format
  }
  return null
}

export const SUPPORTED_FORMATS: Array<{
  format: ImportFormat
  label: string
  accept: string
  desc: string
}> = [
  { format: 'glb', label: 'GLB', accept: '.glb', desc: '二进制 glTF，优先' },
  { format: 'gltf', label: 'glTF', accept: '.gltf', desc: 'Web 标准场景格式' },
  { format: 'obj', label: 'OBJ', accept: '.obj', desc: '通用网格格式' },
]

export const PHASE1_FORMATS: ImportFormat[] = ['glb', 'gltf', 'obj']

export function prepareModelLighting(root: THREE.Object3D) {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    if (!mesh.geometry.getAttribute('normal')) mesh.geometry.computeVertexNormals()
    mesh.castShadow = true
    mesh.receiveShadow = true
  })
}

export function countTriangles(root: THREE.Object3D): number {
  let tris = 0
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    const geo = mesh.geometry
    const index = geo.index
    tris += index ? index.count / 3 : (geo.attributes.position?.count ?? 0) / 3
  })
  return Math.round(tris)
}

export async function parseModelBuffer(
  format: ImportFormat,
  buffer: ArrayBuffer,
): Promise<THREE.Group> {
  if (format === 'glb' || format === 'gltf') {
    const loader = new GLTFLoader()
    const gltf = await loader.parseAsync(buffer, '')
    const group = new THREE.Group()
    group.add(gltf.scene)
    prepareModelLighting(group)
    return group
  }
  if (format === 'obj') {
    const text = new TextDecoder().decode(buffer)
    const parsed = new OBJLoader().parse(text)
    const group = new THREE.Group()
    group.add(parsed)
    prepareModelLighting(group)
    return group
  }
  throw new Error(`第一阶段暂不解析 ${format.toUpperCase()}，请使用 GLB / GLTF / OBJ`)
}

export async function importLocalFile(
  file: File,
  options: { autoLightweight?: boolean; assetId?: string } = { autoLightweight: true },
): Promise<ImportResult> {
  const format = detectFormat(file.name)
  if (!format) throw new Error(`不支持的格式：${file.name}`)
  if (!PHASE1_FORMATS.includes(format)) {
    throw new Error(`第一阶段仅支持 GLB / GLTF / OBJ，当前为 ${format.toUpperCase()}`)
  }

  const buffer = await file.arrayBuffer()
  const assetId = options.assetId || uuid()
  await persistAssetBinary(assetId, buffer, {
    name: file.name,
    format,
    mime: format === 'glb' ? 'model/gltf-binary' : format === 'gltf' ? 'model/gltf+json' : 'text/plain',
  })

  let triangleCount = Math.max(500, Math.round(file.size / 80))
  let thumbnail: string | undefined
  try {
    const parsed = await parseModelBuffer(format, buffer.slice(0))
    triangleCount = Math.max(1, countTriangles(parsed))
    try {
      const { rememberAssetThumbnail, renderThumbnail } = await import('@/services/thumbnail')
      thumbnail = await renderThumbnail(parsed)
      if (thumbnail) await rememberAssetThumbnail(assetId, thumbnail)
    } catch {
      /* 预览图失败不影响导入 */
    }
    parsed.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const mat = mesh.material
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
      else if (mat) mat.dispose()
    })
  } catch {
    // 解析失败时仍保留文件，用体积估算三角面
  }

  let lightweight
  if (options.autoLightweight !== false) {
    lightweight = await lightweightModel({
      name: file.name,
      format,
      fileSize: file.size,
      triangleCount,
    })
  }

  return {
    id: uuid(),
    name: file.name.replace(/\.[^.]+$/, ''),
    format,
    fileSize: file.size,
    triangleCount: lightweight?.optimizedTriangles ?? triangleCount,
    nodeIds: [],
    assetId,
    lightweight,
    thumbnail,
  }
}

/** 兼容旧导入面板：生成演示资产元数据，不再伪造网格文件 */
export async function importDemoAsset(format: ImportFormat): Promise<ImportResult> {
  if (!PHASE1_FORMATS.includes(format)) {
    throw new Error(`第一阶段仅支持 GLB / GLTF / OBJ`)
  }
  await new Promise((r) => setTimeout(r, 200))
  return {
    id: uuid(),
    name: `演示模型_${format}`,
    format,
    fileSize: 0,
    triangleCount: 2400,
    nodeIds: [],
  }
}
