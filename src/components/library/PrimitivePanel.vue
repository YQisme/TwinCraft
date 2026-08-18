<script setup lang="ts">
import { PRIMITIVES } from '@/data/catalog'
import { useSceneStore } from '@/stores/scene'
import type { PrimitiveKind } from '@/types'

const scene = useSceneStore()

function add(kind: PrimitiveKind) {
  scene.addPrimitive(kind)
}

function onDragStart(kind: PrimitiveKind, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-primitive', kind)
  e.dataTransfer?.setData('text/plain', `primitive:${kind}`)
  e.dataTransfer!.effectAllowed = 'copy'
}
</script>

<template>
  <div class="lib">
    <p class="hint">点击几何体即可加入场景树，右侧可改位置、旋转、缩放与材质。</p>
    <div class="grid">
      <button
        v-for="item in PRIMITIVES"
        :key="item.kind"
        class="card"
        draggable="true"
        @click="add(item.kind)"
        @dragstart="onDragStart(item.kind, $event)"
      >
        <div class="name">{{ item.name }}</div>
        <div class="desc">{{ item.desc }}</div>
      </button>
    </div>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
  margin-bottom: 10px;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.card {
  text-align: left;
  padding: 12px 10px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  cursor: grab;
}
.card:hover {
  border-color: var(--border-strong);
  background: rgba(56, 189, 248, 0.08);
}
.name {
  font-size: 13px;
  font-weight: 600;
}
.desc {
  font-size: 11px;
  color: var(--text-dim);
}
</style>
