import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import type { SceneNode, SceneSnapshot, TransformMode, Vec3 } from '@/types'

function defaultVec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z }
}

function createNode(
  partial: Partial<SceneNode> & Pick<SceneNode, 'name' | 'type'>,
): SceneNode {
  return {
    id: partial.id ?? uuid(),
    name: partial.name,
    type: partial.type,
    visible: partial.visible ?? true,
    locked: partial.locked ?? false,
    position: partial.position ?? defaultVec3(),
    rotation: partial.rotation ?? defaultVec3(),
    scale: partial.scale ?? defaultVec3(1, 1, 1),
    parentId: partial.parentId ?? null,
    children: partial.children ?? [],
    meta: partial.meta,
    sourceFile: partial.sourceFile,
    triangleCount: partial.triangleCount,
    originalSize: partial.originalSize,
    compressedSize: partial.compressedSize,
  }
}

export const useSceneStore = defineStore('scene', () => {
  const transformMode = ref<TransformMode>('translate')
  const nodes = ref<Record<string, SceneNode>>({})
  const rootIds = ref<string[]>([])
  const selectedId = ref<string | null>(null)
  const hoveredId = ref<string | null>(null)
  const isDragging = ref(false)
  const gridVisible = ref(true)
  const axesVisible = ref(true)

  const selectedNode = computed(() =>
    selectedId.value ? nodes.value[selectedId.value] ?? null : null,
  )

  const nodeList = computed(() =>
    Object.values(nodes.value).sort((a, b) => a.name.localeCompare(b.name)),
  )

  const totalTriangles = computed(() =>
    Object.values(nodes.value).reduce((sum, n) => sum + (n.triangleCount ?? 0), 0),
  )

  function select(id: string | null) {
    selectedId.value = id
  }

  function setTransformMode(mode: TransformMode) {
    transformMode.value = mode
  }

  function addNode(partial: Partial<SceneNode> & Pick<SceneNode, 'name' | 'type'>) {
    const node = createNode(partial)
    nodes.value[node.id] = node
    if (node.parentId && nodes.value[node.parentId]) {
      nodes.value[node.parentId].children.push(node.id)
    } else {
      rootIds.value.push(node.id)
    }
    selectedId.value = node.id
    return node
  }

  function removeNode(id: string) {
    const node = nodes.value[id]
    if (!node) return

    const removeRecursive = (nid: string) => {
      const n = nodes.value[nid]
      if (!n) return
      n.children.forEach(removeRecursive)
      delete nodes.value[nid]
    }

    removeRecursive(id)

    if (node.parentId && nodes.value[node.parentId]) {
      nodes.value[node.parentId].children = nodes.value[node.parentId].children.filter(
        (c) => c !== id,
      )
    } else {
      rootIds.value = rootIds.value.filter((r) => r !== id)
    }

    if (selectedId.value === id) selectedId.value = null
  }

  function updateTransform(
    id: string,
    patch: Partial<Pick<SceneNode, 'position' | 'rotation' | 'scale'>>,
  ) {
    const node = nodes.value[id]
    if (!node || node.locked) return
    if (patch.position) node.position = { ...patch.position }
    if (patch.rotation) node.rotation = { ...patch.rotation }
    if (patch.scale) node.scale = { ...patch.scale }
  }

  function renameNode(id: string, name: string) {
    const node = nodes.value[id]
    if (node) node.name = name
  }

  function toggleVisible(id: string) {
    const node = nodes.value[id]
    if (node) node.visible = !node.visible
  }

  function toggleLocked(id: string) {
    const node = nodes.value[id]
    if (node) node.locked = !node.locked
  }

  function reparent(id: string, newParentId: string | null, index?: number) {
    const node = nodes.value[id]
    if (!node || id === newParentId) return

    // Prevent circular
    let cursor = newParentId
    while (cursor) {
      if (cursor === id) return
      cursor = nodes.value[cursor]?.parentId ?? null
    }

    if (node.parentId && nodes.value[node.parentId]) {
      nodes.value[node.parentId].children = nodes.value[node.parentId].children.filter(
        (c) => c !== id,
      )
    } else {
      rootIds.value = rootIds.value.filter((r) => r !== id)
    }

    node.parentId = newParentId
    if (newParentId && nodes.value[newParentId]) {
      const children = nodes.value[newParentId].children
      if (typeof index === 'number') children.splice(index, 0, id)
      else children.push(id)
    } else {
      if (typeof index === 'number') rootIds.value.splice(index, 0, id)
      else rootIds.value.push(id)
    }
  }

  function getSnapshot(): SceneSnapshot {
    return {
      nodes: JSON.parse(JSON.stringify(nodes.value)),
      rootIds: [...rootIds.value],
      selectedId: selectedId.value,
    }
  }

  function applySnapshot(snapshot: SceneSnapshot) {
    nodes.value = JSON.parse(JSON.stringify(snapshot.nodes))
    rootIds.value = [...snapshot.rootIds]
    selectedId.value = snapshot.selectedId
  }

  function clearScene() {
    nodes.value = {}
    rootIds.value = []
    selectedId.value = null
  }

  // Seed demo content
  function seedDemo() {
    clearScene()
    const factory = addNode({
      name: '智慧工厂',
      type: 'group',
      position: defaultVec3(0, 0, 0),
    })
    addNode({
      name: '装配线-A',
      type: 'mesh',
      parentId: factory.id,
      position: defaultVec3(-4, 0, 0),
      scale: defaultVec3(2, 0.4, 6),
      triangleCount: 12800,
      originalSize: 4_200_000,
      compressedSize: 168_000,
    })
    addNode({
      name: 'AGV-01',
      type: 'mesh',
      parentId: factory.id,
      position: defaultVec3(2, 0.3, 1),
      triangleCount: 5400,
      originalSize: 1_800_000,
      compressedSize: 72_000,
    })
    addNode({
      name: '主光源',
      type: 'light',
      position: defaultVec3(5, 10, 5),
    })
  }

  return {
    transformMode,
    nodes,
    rootIds,
    selectedId,
    hoveredId,
    isDragging,
    gridVisible,
    axesVisible,
    selectedNode,
    nodeList,
    totalTriangles,
    select,
    setTransformMode,
    addNode,
    removeNode,
    updateTransform,
    renameNode,
    toggleVisible,
    toggleLocked,
    reparent,
    getSnapshot,
    applySnapshot,
    clearScene,
    seedDemo,
  }
})
