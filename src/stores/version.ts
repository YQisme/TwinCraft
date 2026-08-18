import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import type { DiffItem, DiffResult, SceneNode, SceneSnapshot, VersionRecord } from '@/types'
import { useSceneStore } from './scene'
import { useCollabStore } from './collab'

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function compareSnapshots(from: SceneSnapshot, to: SceneSnapshot): DiffItem[] {
  const items: DiffItem[] = []
  const fromIds = new Set(Object.keys(from.nodes))
  const toIds = new Set(Object.keys(to.nodes))

  for (const id of toIds) {
    if (!fromIds.has(id)) {
      const node = to.nodes[id]
      items.push({
        nodeId: id,
        nodeName: node.name,
        changeType: 'added',
        fields: Object.entries(node).map(([field, after]) => ({
          field,
          before: undefined,
          after,
        })),
      })
    }
  }

  for (const id of fromIds) {
    if (!toIds.has(id)) {
      const node = from.nodes[id]
      items.push({
        nodeId: id,
        nodeName: node.name,
        changeType: 'removed',
        fields: Object.entries(node).map(([field, before]) => ({
          field,
          before,
          after: undefined,
        })),
      })
    }
  }

  const trackFields: (keyof SceneNode)[] = [
    'name',
    'visible',
    'locked',
    'position',
    'rotation',
    'scale',
    'parentId',
    'triangleCount',
    'compressedSize',
  ]

  for (const id of fromIds) {
    if (!toIds.has(id)) continue
    const before = from.nodes[id]
    const after = to.nodes[id]
    const fields: DiffItem['fields'] = []
    for (const field of trackFields) {
      if (!deepEqual(before[field], after[field])) {
        fields.push({ field, before: before[field], after: after[field] })
      }
    }
    if (fields.length) {
      items.push({
        nodeId: id,
        nodeName: after.name,
        changeType: 'modified',
        fields,
      })
    }
  }

  return items
}

export const useVersionStore = defineStore('version', () => {
  const versions = ref<VersionRecord[]>([])
  const currentVersionId = ref<string | null>(null)
  const compareFromId = ref<string | null>(null)
  const compareToId = ref<string | null>(null)

  const currentVersion = computed(() =>
    versions.value.find((v) => v.id === currentVersionId.value) ?? null,
  )

  const sortedVersions = computed(() =>
    [...versions.value].sort((a, b) => b.createdAt - a.createdAt),
  )

  function commit(message: string, label?: string) {
    const scene = useSceneStore()
    const collab = useCollabStore()
    const snapshot = scene.getSnapshot()
    const record: VersionRecord = {
      id: uuid(),
      label: label ?? `v${versions.value.length + 1}`,
      author: collab.localUser.name,
      message,
      createdAt: Date.now(),
      parentId: currentVersionId.value,
      snapshot,
      tags: [],
    }
    versions.value.push(record)
    currentVersionId.value = record.id
    compareToId.value = record.id
    if (!compareFromId.value && versions.value.length > 1) {
      compareFromId.value = versions.value[versions.value.length - 2].id
    }
    collab.broadcastLocal('version', { versionId: record.id, label: record.label, message })
    return record
  }

  function restore(versionId: string) {
    const scene = useSceneStore()
    const version = versions.value.find((v) => v.id === versionId)
    if (!version) return
    scene.applySnapshot(version.snapshot)
    currentVersionId.value = versionId
  }

  function tag(versionId: string, tagName: string) {
    const version = versions.value.find((v) => v.id === versionId)
    if (!version) return
    version.tags = [...new Set([...(version.tags ?? []), tagName])]
  }

  function setCompare(fromId: string | null, toId: string | null) {
    compareFromId.value = fromId
    compareToId.value = toId
  }

  function getDiff(): DiffResult | null {
    const from = versions.value.find((v) => v.id === compareFromId.value)
    const to = versions.value.find((v) => v.id === compareToId.value)
    if (!from || !to) return null
    const items = compareSnapshots(from.snapshot, to.snapshot)
    return {
      fromVersionId: from.id,
      toVersionId: to.id,
      items,
      summary: {
        added: items.filter((i) => i.changeType === 'added').length,
        removed: items.filter((i) => i.changeType === 'removed').length,
        modified: items.filter((i) => i.changeType === 'modified').length,
      },
    }
  }

  function initBaseline() {
    if (versions.value.length) return
    commit('初始化场景基线', 'v1 · baseline')
  }

  return {
    versions,
    currentVersionId,
    compareFromId,
    compareToId,
    currentVersion,
    sortedVersions,
    commit,
    restore,
    tag,
    setCompare,
    getDiff,
    initBaseline,
  }
})
