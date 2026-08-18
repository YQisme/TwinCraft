import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'
import {
  buildExportFile,
  downloadJson,
  hydrateProjectAssets,
  loadProjectLocal,
  readFileAsText,
  saveProjectLocal,
} from '@/services/persistence'
import type { ProjectFile } from '@/types'

export async function persistCurrentProject() {
  const scene = useSceneStore()
  const assets = useAssetStore()
  const project = scene.toProject(assets.items)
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
  assets.replaceAll(project.assets ?? [])
  scene.applyProject(project)
  return true
}

export async function exportCurrentProject() {
  const scene = useSceneStore()
  const assets = useAssetStore()
  const workspace = useWorkspaceStore()
  const packed = await buildExportFile(scene.toProject(assets.items))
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
  assets.replaceAll(project.assets ?? [])
  scene.applyProject(project)
  saveProjectLocal(scene.toProject(assets.items))
}

export function newProject() {
  const scene = useSceneStore()
  const assets = useAssetStore()
  assets.clear()
  scene.seedDefault()
  saveProjectLocal(scene.toProject(assets.items))
}
