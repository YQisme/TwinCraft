import type { AssetItem, ProjectFile, SceneSnapshot } from '@/types'
import { idbGet, idbPut } from './idb'
import { getModelBuffer, setModelBuffer } from './modelCache'

const SCENE_KEY = 'dt-editor-scene-v1'

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunk = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

export async function persistAssetBinary(id: string, data: ArrayBuffer) {
  setModelBuffer(id, data)
  await idbPut(id, data)
}

export async function restoreAssetBinary(id: string): Promise<ArrayBuffer | undefined> {
  const cached = getModelBuffer(id)
  if (cached) return cached
  const stored = await idbGet(id)
  if (stored) {
    setModelBuffer(id, stored)
    return stored
  }
  return undefined
}

export function saveProjectLocal(project: ProjectFile) {
  const slim: ProjectFile = {
    ...project,
    assetData: undefined,
  }
  localStorage.setItem(SCENE_KEY, JSON.stringify(slim))
}

export function loadProjectLocal(): ProjectFile | null {
  const raw = localStorage.getItem(SCENE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as ProjectFile
  } catch {
    return null
  }
}

export async function hydrateProjectAssets(project: ProjectFile) {
  for (const asset of project.assets) {
    if (project.assetData?.[asset.id]) {
      await persistAssetBinary(asset.id, base64ToBuffer(project.assetData[asset.id]))
      continue
    }
    await restoreAssetBinary(asset.id)
  }
}

export async function buildExportFile(
  project: Omit<ProjectFile, 'assetData'>,
): Promise<ProjectFile> {
  const assetData: Record<string, string> = {}
  for (const asset of project.assets) {
    const buf = getModelBuffer(asset.id) ?? (await restoreAssetBinary(asset.id))
    if (buf) assetData[asset.id] = bufferToBase64(buf)
  }
  return { ...project, assetData }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function snapshotFromProject(project: ProjectFile): SceneSnapshot {
  return {
    nodes: project.nodes,
    rootIds: project.rootIds,
    selectedId: null,
    settings: project.settings,
  }
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

export function assetMetaList(assets: AssetItem[]): AssetItem[] {
  return assets.map((a) => ({ ...a }))
}
