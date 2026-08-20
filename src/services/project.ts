import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { useAdvancedStore } from '@/stores/advanced'
import { useWorkspaceStore } from '@/stores/workspace'
import {
  applyFavoriteIds,
  buildExportFile,
  downloadJson,
  hydrateProjectAssets,
  loadProjectLocal,
  readFileAsText,
  saveProjectLocal,
  slimProjectForPersist,
  syncFavoriteIds,
} from '@/services/persistence'
import { emptyTwinProject, type AssetItem, type ProjectFile, type SceneNode } from '@/types'
import { getViewer } from '@/engines/viewerBridge'
import { fetchProject, isBackendOnline, pingBackend, saveProjectRemote } from '@/services/api'
import { hydrateAssetThumbnails, rememberAssetThumbnail } from '@/services/thumbnail'

function packProject(): ProjectFile {
  const scene = useSceneStore()
  const assets = useAssetStore()
  const twin = useTwinStore()
  const advanced = useAdvancedStore()
  return {
    ...scene.toProject(assets.items),
    twin: twin.toProject(),
    advanced: advanced.toProject(),
  }
}

export function packCurrentProject() {
  return packProject()
}

function mergeAssets(...lists: Array<AssetItem[] | undefined>): AssetItem[] {
  const map = new Map<string, AssetItem>()
  for (const list of lists) {
    for (const item of list ?? []) {
      if (!item?.id) continue
      const prev = map.get(item.id)
      map.set(item.id, {
        ...prev,
        ...item,
        favorite: !!(item.favorite || prev?.favorite),
        thumbnail: item.thumbnail || prev?.thumbnail,
      })
    }
  }
  return [...map.values()]
}

function importedCount(project: ProjectFile | null) {
  if (!project) return 0
  return Object.values(project.nodes ?? {}).filter((n: SceneNode) => !!n.assetId).length
}

function chooseProject(remote: ProjectFile | null, local: ProjectFile | null) {
  if (!remote) return local
  if (!local) return remote
  const remoteImported = importedCount(remote)
  const localImported = importedCount(local)
  if (localImported > remoteImported) return local
  if (remoteImported > localImported) return remote
  const remoteAssets = remote.assets?.length ?? 0
  const localAssets = local.assets?.length ?? 0
  if (localAssets > remoteAssets) return local
  if (remoteAssets > localAssets) return remote
  const remoteNodes = Object.keys(remote.nodes ?? {}).length
  const localNodes = Object.keys(local.nodes ?? {}).length
  if (localNodes > remoteNodes) return local
  if (remoteNodes > localNodes) return remote
  return (remote.savedAt ?? 0) >= (local.savedAt ?? 0) ? remote : local
}

function applyFullProject(project: ProjectFile) {
  const scene = useSceneStore()
  const assets = useAssetStore()
  const twin = useTwinStore()
  const advanced = useAdvancedStore()
  assets.replaceAll(project.assets ?? [])
  scene.applyProject(project)
  twin.applyProject(project.twin ?? emptyTwinProject())
  advanced.applyProject(project.advanced)
}

export async function hydrateAndApplyProject(
  project: ProjectFile,
  opts?: { persist?: boolean; strictAssets?: boolean },
) {
  await hydrateProjectAssets(project, { strict: opts?.strictAssets })
  applyFullProject(project)
  hydrateStoreThumbnails()
  if (opts?.persist) await persistCurrentProject()
}

function hydrateStoreThumbnails() {
  const assets = useAssetStore()
  const apply = (id: string, url: string) => {
    assets.setThumbnail(id, url)
  }
  void (async () => {
    await hydrateAssetThumbnails(assets.models, apply)
    await hydrateAssetThumbnails(
      assets.items.filter((item) => item.kind !== 'model' && !item.thumbnail),
      apply,
    )
  })()
  for (const item of assets.items) {
    if (item.thumbnail) void rememberAssetThumbnail(item.id, item.thumbnail)
  }
}

function syncBackendFlag() {
  useWorkspaceStore().backendOnline = isBackendOnline()
}

function captureSceneThumbnail() {
  const viewer = getViewer()
  if (!viewer) return
  try {
    const thumbnail = viewer.captureThumbnail()
    if (thumbnail) useSceneStore().updateSettings({ thumbnail })
  } catch {
    /* 预览图生成失败不影响保存 */
  }
}

export async function persistCurrentProject() {
  const workspace = useWorkspaceStore()
  if (workspace.publishedView) {
    return { project: packProject(), remote: false }
  }
  const scene = useSceneStore()
  captureSceneThumbnail()
  const project = packProject()
  syncFavoriteIds(project.assets ?? [])
  saveProjectLocal(project)
  const remote = await saveProjectRemote(slimProjectForPersist(project))
  syncBackendFlag()
  scene.dirty = false
  return { project, remote }
}

export async function restoreLastProject(): Promise<boolean> {
  await pingBackend()
  syncBackendFlag()
  const remote = await fetchProject()
  const local = loadProjectLocal()
  const project = chooseProject(remote, local)
  if (!project) return false
  project.assets = applyFavoriteIds(mergeAssets(project.assets, remote?.assets, local?.assets))
  await hydrateProjectAssets(project)
  applyFullProject(project)
  hydrateStoreThumbnails()
  const packed = packProject()
  syncFavoriteIds(packed.assets ?? [])
  saveProjectLocal(packed)
  if (isBackendOnline()) await saveProjectRemote(slimProjectForPersist(packed))
  syncBackendFlag()
  return true
}

export async function exportCurrentProject() {
  const scene = useSceneStore()
  const workspace = useWorkspaceStore()
  const packed = await buildExportFile(packProject())
  const name = `${scene.settings.name || 'scene'}.json`
  downloadJson(name, packed)
  workspace.showToast('场景已导出为 JSON')
}

export async function importProjectFile(file: File) {
  const text = await readFileAsText(file)
  const project = JSON.parse(text) as ProjectFile
  if (!project?.nodes || !project.rootIds) throw new Error('无效的场景文件')
  await hydrateProjectAssets(project)
  applyFullProject(project)
  hydrateStoreThumbnails()
  await persistCurrentProject()
}

export async function newProject() {
  const assets = useAssetStore()
  const twin = useTwinStore()
  const advanced = useAdvancedStore()
  assets.clear()
  twin.reset()
  advanced.reset()
  useSceneStore().seedDefault()
  await persistCurrentProject()
}

export function loadEmptyScene() {
  useTwinStore().reset()
  useAdvancedStore().reset()
  useSceneStore().seedDefault()
}

export function loadDemoFactory() {
  const scene = useSceneStore()
  const twin = useTwinStore()
  const advanced = useAdvancedStore()
  twin.reset()
  advanced.reset()
  const ids = scene.seedDemo()
  twin.seedFactoryDemo(ids)
}

export function loadCampusDemo() {
  loadDemoFactory()
  const scene = useSceneStore()
  const workspace = useWorkspaceStore()
  scene.settings.name = '智慧园区演示'
  const pump = Object.values(scene.nodes).find((n) => n.libraryId === 'pump')
  useAdvancedStore().seedCampus(pump?.position)
  workspace.showToast('已加载园区：拉远看 LOD，飞出视野卸载瓦片')
  requestAnimationFrame(() => getViewer()?.cinematicOrbit(0.12, 42))
}
