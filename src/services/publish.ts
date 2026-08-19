import { v4 as uuid } from 'uuid'
import type { PublishRecord } from '@/types'
import { useAdvancedStore } from '@/stores/advanced'
import { useCollabStore } from '@/stores/collab'
import { useSceneStore } from '@/stores/scene'
import { getProjectId, fetchPublication, savePublicationRemote, unpublishRemote } from '@/services/api'
import { packCurrentProject, persistCurrentProject } from '@/services/project'
import { slimProjectForPersist } from '@/services/persistence'

const PREFIX = 'dt-publish:'

export function publishUrl(id: string) {
  return `${window.location.origin}/p/${id}`
}

function newPublishId() {
  return uuid().replace(/-/g, '').slice(0, 10)
}

function saveLocalPublish(record: PublishRecord) {
  try {
    localStorage.setItem(PREFIX + record.id, JSON.stringify(record))
  } catch (err) {
    console.warn('[publish] 本机写入失败', err)
    throw new Error('本机缓存空间不足，请先连接后台再发布')
  }
}

function loadLocalPublish(id: string): PublishRecord | null {
  const raw = localStorage.getItem(PREFIX + id)
  if (!raw) return null
  try {
    const record = JSON.parse(raw) as PublishRecord
    if (!record?.project?.nodes || !record.project.rootIds) return null
    return record
  } catch {
    return null
  }
}

function markLocalUnpublished(id: string) {
  const record = loadLocalPublish(id)
  if (!record) return
  record.unpublished = true
  try {
    localStorage.setItem(PREFIX + record.id, JSON.stringify(record))
  } catch {
    localStorage.removeItem(PREFIX + id)
  }
}

export async function loadPublish(id: string): Promise<PublishRecord | null> {
  // 同浏览器优先读本机，避免后台旧进程 / 短暂离线导致误报无效
  const local = loadLocalPublish(id)
  if (local && !local.unpublished) return local

  const remote = await fetchPublication(id)
  if (remote && !remote.unpublished && remote.project?.nodes) {
    try {
      saveLocalPublish(remote)
    } catch {
      /* ignore quota */
    }
    return remote
  }
  return null
}

export async function publishCurrentProject() {
  const advanced = useAdvancedStore()
  const collab = useCollabStore()
  const scene = useSceneStore()
  const cfg = advanced.state.publish
  const id = cfg.publishId || newPublishId()
  const title = (cfg.title || scene.settings.name || '数字孪生场景').trim()
  const author = (cfg.author || collab.localUser.name || '').trim()
  const publishedAt = Date.now()

  const record: PublishRecord = {
    id,
    projectId: getProjectId(),
    title,
    author,
    public: cfg.public,
    allowCopy: cfg.allowCopy,
    watermark: cfg.watermark,
    unpublished: false,
    publishedAt,
    project: slimProjectForPersist(packCurrentProject()),
  }

  // 先落盘再改状态，避免 UI 显示已发布但本机无数据
  saveLocalPublish(record)
  const remote = await savePublicationRemote(record)

  advanced.patchPublish({
    title,
    author,
    status: 'published',
    publishId: id,
    publishedAt,
  })
  await persistCurrentProject()
  return { record, remote, url: publishUrl(id) }
}

export async function unpublishCurrentProject() {
  const advanced = useAdvancedStore()
  const id = advanced.state.publish.publishId
  if (!id) return false
  markLocalUnpublished(id)
  const remote = await unpublishRemote(id)
  advanced.patchPublish({ status: 'unpublished' })
  await persistCurrentProject()
  return remote
}
