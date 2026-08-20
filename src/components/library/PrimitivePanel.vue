<script setup lang="ts">
import { computed } from 'vue'
import { PRIMITIVES } from '@/data/catalog'
import { useSceneStore } from '@/stores/scene'
import type { PrimitiveKind } from '@/types'
import PrimitiveKindIcon from './PrimitiveKindIcon.vue'

const scene = useSceneStore()
let dragging = false

const KIND_LABEL = Object.fromEntries(PRIMITIVES.map((p) => [p.kind, p.name])) as Record<
  PrimitiveKind,
  string
>

const primitivesInScene = computed(() =>
  Object.values(scene.nodes).filter((n) => n.type === 'primitive'),
)

function add(kind: PrimitiveKind) {
  if (dragging) return
  scene.addPrimitive(kind)
}

function onDragStart(kind: PrimitiveKind, e: DragEvent) {
  dragging = true
  e.dataTransfer?.setData('application/x-dt-primitive', kind)
  e.dataTransfer?.setData('text/plain', `primitive:${kind}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

function onDragEnd() {
  requestAnimationFrame(() => {
    dragging = false
  })
}
</script>

<template>
  <div class="lib">
    <p class="hint">点击添加，或拖到场景中放置。选中后可在右侧调节几何参数与材质。</p>
    <button
      v-for="item in PRIMITIVES"
      :key="item.kind"
      class="card"
      :class="item.kind"
      :aria-label="`${item.name}：${item.tip}`"
      draggable="true"
      @click="add(item.kind)"
      @dragstart="onDragStart(item.kind, $event)"
      @dragend="onDragEnd"
    >
      <span class="glyph">
        <PrimitiveKindIcon :kind="item.kind" />
      </span>
      <span class="meta">
        <span class="name">{{ item.name }}</span>
        <span class="desc">{{ item.desc }}</span>
      </span>
      <span class="tip" role="tooltip">{{ item.tip }}</span>
    </button>
    <div v-if="primitivesInScene.length" class="list">
      <div
        v-for="node in primitivesInScene"
        :key="node.id"
        class="row"
        @click="scene.select(node.id)"
      >
        <span class="row-ico">
          <PrimitiveKindIcon :kind="node.primitive" />
        </span>
        <span class="row-name">{{ node.name }}</span>
        <span class="kind">{{ node.primitive ? KIND_LABEL[node.primitive] : '' }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
}
.card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  cursor: grab;
}
.card:hover {
  border-color: var(--border-strong);
  z-index: 2;
  background: rgba(56, 189, 248, 0.08);
}
.tip {
  position: absolute;
  left: 10px;
  right: 10px;
  top: calc(100% + 6px);
  z-index: 20;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-0, #0b1220);
  border: 1px solid var(--border-strong);
  color: var(--text);
  font-size: 11px;
  line-height: 1.45;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-2px);
  transition: opacity 0.12s ease, transform 0.12s ease, visibility 0.12s;
  pointer-events: none;
}
.card:hover .tip,
.card:focus-visible .tip {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}
.glyph {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  padding: 6px;
  background: var(--bg-2);
}
.meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.name {
  font-size: 13px;
  font-weight: 600;
}
.desc {
  font-size: 11px;
  color: var(--text-dim);
}
.list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  font-size: 12px;
  background: var(--bg-1);
  cursor: pointer;
}
.row-ico {
  width: 18px;
  height: 18px;
  flex: none;
}
.row-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kind {
  color: var(--text-dim);
  font-size: 10px;
}
</style>
