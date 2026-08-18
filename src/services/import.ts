import { v4 as uuid } from 'uuid'
import type { ImportFormat, ImportResult, LightweightReport } from '@/types'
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
  { format: 'gltf', label: 'glTF', accept: '.gltf', desc: 'Web 标准场景格式' },
  { format: 'glb', label: 'GLB', accept: '.glb', desc: '二进制 glTF，推荐' },
  { format: 'obj', label: 'OBJ', accept: '.obj', desc: '通用网格格式' },
  { format: 'fbx', label: 'FBX', accept: '.fbx', desc: '工业/动画资产' },
  { format: 'stl', label: 'STL', accept: '.stl', desc: 'CAD / 3D 打印' },
]

function estimateTriangles(fileSize: number, format: ImportFormat): number {
  const density: Record<ImportFormat, number> = {
    gltf: 80,
    glb: 90,
    obj: 60,
    fbx: 70,
    stl: 100,
  }
  return Math.max(500, Math.round((fileSize / 1024) * (density[format] ?? 50)))
}

/** 解析本地文件并生成导入结果（MVP：基于文件元数据构建场景节点，真实解析可接 GLTFLoader 等） */
export async function importLocalFile(
  file: File,
  options: { autoLightweight?: boolean } = { autoLightweight: true },
): Promise<ImportResult> {
  const format = detectFormat(file.name)
  if (!format) {
    throw new Error(`不支持的格式：${file.name}`)
  }

  const delay = Math.min(1200, 120 + file.size / 50_000)
  await new Promise((r) => setTimeout(r, delay))

  const triangleCount = estimateTriangles(file.size, format)
  let lightweight: LightweightReport | undefined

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
    lightweight,
  }
}

/** 一键演示导入（无需真实文件） */
export async function importDemoAsset(format: ImportFormat): Promise<ImportResult> {
  const presets: Record<ImportFormat, { name: string; size: number; tris: number }> = {
    gltf: { name: '产线设备_gltf', size: 18_500_000, tris: 1_240_000 },
    glb: { name: '厂房主体_glb', size: 42_000_000, tris: 2_800_000 },
    obj: { name: '机床模型_obj', size: 9_200_000, tris: 680_000 },
    fbx: { name: '机械臂_fbx', size: 15_600_000, tris: 920_000 },
    stl: { name: '零件模具_stl', size: 6_800_000, tris: 510_000 },
  }
  const p = presets[format]
  await new Promise((r) => setTimeout(r, 400 + Math.random() * 400))
  const lightweight = await lightweightModel({
    name: p.name,
    format,
    fileSize: p.size,
    triangleCount: p.tris,
  })
  return {
    id: uuid(),
    name: p.name,
    format,
    fileSize: p.size,
    triangleCount: lightweight.optimizedTriangles,
    nodeIds: [],
    lightweight,
  }
}
