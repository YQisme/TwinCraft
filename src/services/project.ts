import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { useWorkspaceStore } from '@/stores/workspace'
import {
  buildExportFile,
  downloadJson,
  hydrateProjectAssets,
  loadProjectLocal,
  readFileAsText,
  saveProjectLocal,
} from '@/services/persistence'
import { emptyTwinProject, type ProjectFile } from '@/types'

export async function persistCurrentProject() {
  const scene = useSceneStore()
  const assets = useAssetStore()
  const twin = useTwinStore()
  const project = scene.toProject(assets.items)
  project.twin = twin.toProject()
  saveProjectLocal(project)
  scene.dirty = false
  return project
}

export async function restoreLastProject(): Promise<boolean> {
  const project = loadProjectLocal()
  if (!project) return false
  await hydrateProjectAssets(project)
  const scene = useSceneStore()
  const assets = useAssetStore()
  const twin = useTwinStore()
  assets.replaceAll(project.assets ?? [])
  scene.applyProject(project)
  twin.applyProject(project.twin ?? emptyTwinProject())
  return true
}

export async function exportCurrentProject() {
  const scene = useSceneStore()
  const assets = useAssetStore()
  const twin = useTwinStore()
  const workspace = useWorkspaceStore()
  const packed = await buildExportFile({ ...scene.toProject(assets.items), twin: twin.toProject() })
  const name = `${scene.settings.name || 'scene'}.json`
  downloadJson(name, packed)
  workspace.showToast('场景已导出为 JSON')
}

export async function importProjectFile(file: File) {
  const text = await readFileAsText(file)
  const project = JSON.parse(text) as ProjectFile
  if (!project?.nodes || !project.rootIds) throw new Error('无效的场景文件')
  await hydrateProjectAssets(project)
  const scene = useSceneStore()
  const assets = useAssetStore()
  const twin = useTwinStore()
  assets.replaceAll(project.assets ?? [])
  scene.applyProject(project)
  twin.applyProject(project.twin ?? emptyTwinProject())
  saveProjectLocal({ ...scene.toProject(assets.items), twin: twin.toProject() })
}

export function newProject() {
  const scene = useSceneStore()
  const assets = useAssetStore()
  const twin = useTwinStore()
  assets.clear()
  twin.reset()
  scene.seedDefault()
  saveProjectLocal({ ...scene.toProject(assets.items), twin: twin.toProject() })
}

export function loadEmptyScene() {
  const twin = useTwinStore()
  twin.reset()
  useSceneStore().seedDefault()
}

export function loadDemoFactory() {
  const scene = useSceneStore()
  const twin = useTwinStore()
  twin.reset()
  const ids = scene.seedDemo()
  twin.seedFactoryDemo(ids)
}
