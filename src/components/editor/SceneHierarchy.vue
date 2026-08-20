<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { nodeIcon } from '@/utils/icons'
import type { SceneNode } from '@/types'
import LightKindIcon from '@/components/library/LightKindIcon.vue'
import PrimitiveKindIcon from '@/components/library/PrimitiveKindIcon.vue'

const scene = useSceneStore()
const twin = useTwinStore()
const dragId = ref<string | null>(null)
const overId = ref<string | null>(null)
const editingId = ref<string | null>(null)
const menu = ref<{ x: number; y: number; id: string } | null>(null)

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
  resetDrag()
}

function onDropRoot(e: DragEvent) {
  e.preventDefault()
  const sourceId = dragId.value || e.dataTransfer?.getData('text/plain')
  if (sourceId) scene.reparent(sourceId, null)
  resetDrag()
}

function resetDrag() {
  dragId.value = null
  overId.value = null
  scene.isDragging = false
}

function selectScene() {
  scene.select(null)
  twin.selectWidget(null)
  menu.value = null
}

function onNodeClick(id: string, e: MouseEvent) {
  e.preventDefault()
  twin.selectWidget(null)
  menu.value = null
  const ordered = tree.value.map((n) => n.id)
  const multi = e.ctrlKey || e.metaKey
  if (e.shiftKey) {
    scene.selectRange(id, ordered, multi)
  } else if (multi) {
    scene.toggleSelect(id)
  } else {
    scene.select(id)
  }
}

function removeSelection() {
  if (scene.selectedIds.length) {
    scene.removeSelected()
    return
  }
  if (twin.selectedWidgetId) twin.removeWidget(twin.selectedWidgetId)
}

function commitRename(id: string, e: Event) {
  scene.renameNode(id, (e.target as HTMLInputElement).value)
  editingId.value = null
}

function openMenu(id: string, e: MouseEvent) {
  e.preventDefault()
  if (!scene.isSelected(id)) scene.select(id)
  menu.value = { x: e.clientX, y: e.clientY, id }
}

function duplicate(id: string) {
  scene.duplicateNode(id)
  menu.value = null
}

function remove(id: string) {
  scene.removeNode(id)
  menu.value = null
}
</script>

<template>
  <div class="panel-card hierarchy" @click="menu = null">
    <div class="panel-title">
      <span>场景树</span>
      <div class="tools">
        <button class="btn btn-ghost btn-sm" @click="scene.addGroup()">新建组</button>
        <button class="btn btn-danger btn-sm" :disabled="!scene.selectedIds.length && !twin.selectedWidgetId" @click="removeSelection">
          删除
        </button>
      </div>
    </div>
    <div class="body" @dragover.prevent @drop="onDropRoot">
      <div class="row scene" :class="{ selected: !scene.selectedIds.length && !twin.selectedWidgetId }" @click="selectScene">
        <span class="icon">🌐</span>
        <span class="name">{{ scene.settings.name || '场景' }}</span>
      </div>
      <div
        v-for="n in tree"
        :key="n.id"
        class="row"
        :class="{
          selected: scene.isSelected(n.id),
          primary: scene.selectedId === n.id && scene.selectedIds.length > 1,
          over: overId === n.id,
          dragging: dragId === n.id,
        }"
        :style="{ paddingLeft: `${10 + n.depth * 14}px` }"
        draggable="true"
        @click="onNodeClick(n.id, $event)"
        @dblclick="editingId = n.id"
        @contextmenu="openMenu(n.id, $event)"
        @dragstart="onDragStart(n.id, $event)"
        @dragover="onDragOver(n.id, $event)"
        @drop="onDrop(n.id, $event)"
        @dragend="resetDrag"
      >
        <span class="icon">
          <LightKindIcon v-if="n.type === 'light'" :kind="n.light?.kind" />
          <PrimitiveKindIcon v-else-if="n.type === 'primitive'" :kind="n.primitive" />
          <template v-else>{{ nodeIcon(n) }}</template>
        </span>
        <input
          v-if="editingId === n.id"
          class="rename"
          :value="n.name"
          autofocus
          @click.stop
          @blur="commitRename(n.id, $event)"
          @keydown.enter="commitRename(n.id, $event)"
        />
        <span v-else class="name">{{ n.name }}</span>
        <button class="icon-btn" title="显隐" @click.stop="scene.toggleVisible(n.id)">
          {{ n.visible ? '👁' : '🚫' }}
        </button>
        <button class="icon-btn" title="锁定" @click.stop="scene.toggleLocked(n.id)">
          {{ n.locked ? '🔒' : '🔓' }}
        </button>
      </div>
      <div v-if="twin.widgets.length" class="row scene" style="cursor: default; margin-top: 6px">
        <span class="icon">▣</span>
        <span class="name">UI</span>
      </div>
      <div
        v-for="w in twin.widgets"
        :key="w.id"
        class="row"
        :class="{ selected: twin.selectedWidgetId === w.id }"
        style="padding-left: 24px"
        @click="twin.selectWidget(w.id)"
      >
        <span class="icon">▢</span>
        <span class="name">{{ w.name }}</span>
        <button class="icon-btn" title="显隐" @click.stop="twin.patchWidget(w.id, { visible: !w.visible })">
          {{ w.visible ? '👁' : '🚫' }}
        </button>
      </div>
      <div v-if="!tree.length" class="empty">空场景，从左侧添加相机、灯光或模型</div>
    </div>

    <div v-if="menu" class="ctx" :style="{ left: menu.x + 'px', top: menu.y + 'px' }" @click.stop>
      <button @click="editingId = menu!.id; menu = null">重命名</button>
      <button @click="duplicate(menu.id)">复制</button>
      <button @click="scene.toggleVisible(menu.id); menu = null">显示 / 隐藏</button>
      <button @click="scene.toggleLocked(menu.id); menu = null">锁定 / 解锁</button>
      <button class="danger" @click="remove(menu.id)">删除</button>
    </div>
  </div>
</template>

<style scoped>
.hierarchy {
  flex: 1 1 auto;
  min-height: 140px;
  display: flex;
  flex-direction: column;
}
.tools {
  display: flex;
  gap: 4px;
}
.body {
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
  user-select: none;
}
.row.scene {
  cursor: pointer;
  font-weight: 600;
}
.row:hover {
  background: rgba(148, 163, 184, 0.08);
}
.row.selected {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.3);
}
.row.selected.primary {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(56, 189, 248, 0.5);
}
.row.over {
  outline: 1px dashed var(--primary);
}
.row.dragging {
  opacity: 0.45;
}
.icon {
  color: var(--primary);
  width: 16px;
  height: 16px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rename {
  flex: 1;
  background: var(--bg-1);
  border: 1px solid var(--primary);
  border-radius: 4px;
  padding: 2px 4px;
  font-size: 12px;
}
.icon-btn {
  opacity: 0.7;
  font-size: 11px;
}
.icon-btn:hover {
  opacity: 1;
}
.empty {
  padding: 16px 12px;
  text-align: center;
  color: var(--text-dim);
  font-size: 12px;
}
.ctx {
  position: fixed;
  z-index: 90;
  min-width: 140px;
  background: var(--bg-3);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 4px;
  box-shadow: var(--shadow);
}
.ctx button {
  display: block;
  width: 100%;
  text-align: left;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 12px;
}
.ctx button:hover {
  background: rgba(56, 189, 248, 0.12);
}
.ctx .danger {
  color: var(--danger);
}
</style>
