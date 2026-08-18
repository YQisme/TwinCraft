<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import type { SceneNode } from '@/types'

const scene = useSceneStore()
const collab = useCollabStore()
const dragId = ref<string | null>(null)
const overId = ref<string | null>(null)

const tree = computed(() => {
  const build = (ids: string[], depth: number): Array<SceneNode & { depth: number }> => {
    const rows: Array<SceneNode & { depth: number }> = []
    for (const id of ids) {
      const n = scene.nodes[id]
      if (!n) continue
      rows.push({ ...n, depth })
      rows.push(...build(n.children, depth + 1))
    }
    return rows
  }
  return build(scene.rootIds, 0)
})

const typeIcon: Record<string, string> = {
  group: '▣',
  mesh: '◼',
  light: '☀',
  camera: '◎',
}

function onDragStart(id: string, e: DragEvent) {
  dragId.value = id
  scene.isDragging = true
  e.dataTransfer?.setData('text/plain', id)
  e.dataTransfer!.effectAllowed = 'move'
}

function onDragOver(id: string, e: DragEvent) {
  e.preventDefault()
  overId.value = id
}

function onDrop(targetId: string, e: DragEvent) {
  e.preventDefault()
  const sourceId = dragId.value || e.dataTransfer?.getData('text/plain')
  if (!sourceId || sourceId === targetId) {
    resetDrag()
    return
  }
  const target = scene.nodes[targetId]
  const parentId = target?.type === 'group' ? targetId : target?.parentId ?? null
  scene.reparent(sourceId, parentId)
  collab.broadcastLocal('transform', { action: 'reparent', sourceId, parentId })
  resetDrag()
}

function onDropRoot(e: DragEvent) {
  e.preventDefault()
  const sourceId = dragId.value || e.dataTransfer?.getData('text/plain')
  if (sourceId) {
    scene.reparent(sourceId, null)
    collab.broadcastLocal('transform', { action: 'reparent-root', sourceId })
  }
  resetDrag()
}

function resetDrag() {
  dragId.value = null
  overId.value = null
  scene.isDragging = false
}

function select(id: string) {
  scene.select(id)
  collab.broadcastLocal('select', { nodeId: id, nodeName: scene.nodes[id]?.name })
}

function removeSelected() {
  if (!scene.selectedId) return
  const id = scene.selectedId
  const name = scene.nodes[id]?.name
  scene.removeNode(id)
  collab.broadcastLocal('delete', { nodeId: id, nodeName: name })
}
</script>

<template>
  <div class="panel-card hierarchy">
    <div class="panel-title">
      <span>场景层级 · 拖拽编辑</span>
      <div class="tools">
        <button class="btn btn-ghost btn-sm" @click="scene.seedDemo()">演示场景</button>
        <button class="btn btn-danger btn-sm" :disabled="!scene.selectedId" @click="removeSelected">
          删除
        </button>
      </div>
    </div>
    <div class="body" @dragover.prevent @drop="onDropRoot">
      <div
        v-for="n in tree"
        :key="n.id"
        class="row"
        :class="{
          selected: scene.selectedId === n.id,
          over: overId === n.id,
          dragging: dragId === n.id,
        }"
        :style="{ paddingLeft: `${10 + n.depth * 14}px` }"
        draggable="true"
        @click="select(n.id)"
        @dragstart="onDragStart(n.id, $event)"
        @dragover="onDragOver(n.id, $event)"
        @drop="onDrop(n.id, $event)"
        @dragend="resetDrag"
      >
        <span class="icon">{{ typeIcon[n.type] || '•' }}</span>
        <span class="name">{{ n.name }}</span>
        <button class="icon-btn" title="显隐" @click.stop="scene.toggleVisible(n.id)">
          {{ n.visible ? '👁' : '🚫' }}
        </button>
        <button class="icon-btn" title="锁定" @click.stop="scene.toggleLocked(n.id)">
          {{ n.locked ? '🔒' : '🔓' }}
        </button>
      </div>
      <div v-if="!tree.length" class="empty">暂无节点，请导入模型或加载演示场景</div>
    </div>
  </div>
</template>

<style scoped>
.tools {
  display: flex;
  gap: 4px;
}
.body {
  max-height: 280px;
  overflow: auto;
  padding: 6px;
  min-height: 120px;
}
.row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 8px;
  font-size: 12px;
  cursor: grab;
  border: 1px solid transparent;
}
.row:hover {
  background: rgba(148, 163, 184, 0.08);
}
.row.selected {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.3);
}
.row.over {
  outline: 1px dashed var(--primary);
}
.row.dragging {
  opacity: 0.45;
}
.icon {
  color: var(--primary);
  width: 14px;
}
.name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.icon-btn {
  opacity: 0.7;
  font-size: 11px;
}
.icon-btn:hover {
  opacity: 1;
}
.empty {
  padding: 24px 12px;
  text-align: center;
  color: var(--text-dim);
  font-size: 12px;
}
</style>
