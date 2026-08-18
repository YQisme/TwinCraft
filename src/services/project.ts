import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { useAdvancedStore } from '@/stores/advanced'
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
import { getViewer } from '@/engines/viewerBridge'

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

export async function persistCurrentProject() {
  const scene = useSceneStore()
  const project = packProject()
  saveProjectLocal(project)
  scene.dirty = false
  return project
}

export async function restoreLastProject(): Promise<boolean> {
  const project = loadProjectLocal()
  if (!project) return false
  await hydrateProjectAssets(project)
  applyFullProject(project)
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
  saveProjectLocal(packProject())
}

export function newProject() {
  const assets = useAssetStore()
  const twin = useTwinStore()
  const advanced = useAdvancedStore()
  assets.clear()
  twin.reset()
  advanced.reset()
  useSceneStore().seedDefault()
  saveProjectLocal(packProject())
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
