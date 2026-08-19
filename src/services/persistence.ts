import type { AssetItem, ProjectFile, SceneSnapshot } from '@/types'
import { idbDelete, idbDeleteThumb, idbGet, idbListIds, idbPut } from './idb'
import { cloneBuffer, deleteModelBuffer, getModelBuffer, setModelBuffer } from './modelCache'
import { deleteRemoteAsset, downloadAsset, getProjectId, listRemoteAssets, uploadAsset } from './api'

const SCENE_KEY_PREFIX = 'dt-editor-scene-v1'
const LEGACY_SCENE_KEY = 'dt-editor-scene-v1'
const FAVORITES_KEY = 'dt-editor-favorites-v1'

function sceneKey(projectId = getProjectId()) {
  return `${SCENE_KEY_PREFIX}:${projectId}`
}

export function slimAssetsForPersist(assets: AssetItem[]): AssetItem[] {
  return assets.map(({ thumbnail, ...rest }) => rest)
}

export function slimProjectForPersist(project: ProjectFile): ProjectFile {
  return {
    ...project,
    assets: slimAssetsForPersist(project.assets ?? []),
    assetData: undefined,
  }
}

export function syncFavoriteIds(assets: AssetItem[]) {
  const ids = assets.filter((a) => a.favorite).map((a) => a.id)
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids))
  } catch {
    /* ignore quota errors */
  }
}

export function loadFavoriteIds(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY)
    if (!raw) return new Set()
    const ids = JSON.parse(raw) as string[]
    return new Set(Array.isArray(ids) ? ids.filter(Boolean) : [])
  } catch {
    return new Set()
  }
}

export function applyFavoriteIds(assets: AssetItem[], favoriteIds = loadFavoriteIds()): AssetItem[] {
  if (!favoriteIds.size) return assets
  return assets.map((a) => ({
    ...a,
    favorite: !!(a.favorite || favoriteIds.has(a.id)),
  }))
}

export type AssetBinaryMeta = {
  name?: string
  format?: string
  mime?: string
}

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

export async function persistAssetBinary(id: string, data: ArrayBuffer, meta?: AssetBinaryMeta) {
  const copy = cloneBuffer(data)
  setModelBuffer(id, copy)
  await idbPut(id, copy.slice(0))
  await uploadAsset(id, copy.slice(0), meta)
}

export async function restoreAssetBinary(id: string): Promise<ArrayBuffer | undefined> {
  const cached = getModelBuffer(id)
  if (cached) return cached
  const stored = await idbGet(id)
  if (stored) {
    setModelBuffer(id, stored)
    return stored
  }
  const remote = await downloadAsset(id)
  if (remote) {
    setModelBuffer(id, remote)
    await idbPut(id, remote.slice(0))
    return remote
  }
  return undefined
}

export async function removeAssetBinary(id: string) {
  deleteModelBuffer(id)
  await idbDelete(id)
  await idbDeleteThumb(id)
  await deleteRemoteAsset(id)
}

export function saveProjectLocal(project: ProjectFile) {
  syncFavoriteIds(project.assets ?? [])
  const slim = slimProjectForPersist(project)
  try {
    localStorage.setItem(sceneKey(), JSON.stringify(slim))
  } catch (err) {
    console.warn('[persistence] 场景写入本机缓存失败', err)
  }
}

export function loadProjectLocal(): ProjectFile | null {
  const keyed = localStorage.getItem(sceneKey())
  if (keyed) {
    try {
      return JSON.parse(keyed) as ProjectFile
    } catch {
      return null
    }
  }
  // 兼容旧版单桶缓存，仅迁移到当前项目
  if (getProjectId() === 'default') {
    const legacy = localStorage.getItem(LEGACY_SCENE_KEY)
    if (legacy) {
      try {
        localStorage.setItem(sceneKey('default'), legacy)
        return JSON.parse(legacy) as ProjectFile
      } catch {
        return null
      }
    }
  }
  return null
}

export function clearProjectLocal(projectId = getProjectId()) {
  localStorage.removeItem(sceneKey(projectId))
}

export async function hydrateProjectAssets(
  project: ProjectFile,
  opts?: { strict?: boolean },
) {
  const remoteItems = opts?.strict ? [] : await listRemoteAssets()
  const localIds = opts?.strict ? ([] as string[]) : await idbListIds().catch(() => [] as string[])
  const ids = new Set<string>()
  for (const asset of project.assets ?? []) ids.add(asset.id)
  for (const node of Object.values(project.nodes ?? {})) {
    if (node.assetId) ids.add(node.assetId)
  }
  for (const item of remoteItems) ids.add(item.id)
  for (const id of localIds) ids.add(id)

  const byId = new Map((project.assets ?? []).map((a) => [a.id, { ...a }]))
  for (const item of remoteItems) {
    const prev = byId.get(item.id)
    if (prev) {
      byId.set(item.id, {
        ...prev,
        name: item.name || prev.name,
        format: item.format ?? prev.format,
        mime: item.mime ?? prev.mime,
        size: item.size ?? prev.size,
      })
    } else {
      byId.set(item.id, {
        id: item.id,
        name: item.name || item.id,
        kind: 'model',
        format: item.format,
        mime: item.mime,
        size: item.size ?? 0,
        createdAt: Date.now(),
      })
    }
  }
  for (const id of ids) {
    if (!byId.has(id)) {
      byId.set(id, {
        id,
        name: id,
        kind: 'model',
        size: 0,
        createdAt: Date.now(),
      })
    }
  }
  project.assets = applyFavoriteIds([...byId.values()])

  for (const id of ids) {
    if (project.assetData?.[id]) {
      const asset = byId.get(id)
      await persistAssetBinary(id, base64ToBuffer(project.assetData[id]), {
        name: asset?.name,
        format: asset?.format,
        mime: asset?.mime,
      })
      continue
    }
    await restoreAssetBinary(id)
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
