<script setup lang="ts">
import { useSceneStore } from '@/stores/scene'
import { getViewer } from '@/engines/viewerBridge'
import type { TransformMode } from '@/types'

const scene = useSceneStore()

const transforms: { id: TransformMode; label: string; key: string }[] = [
  { id: 'translate', label: '移动', key: 'W / 1' },
  { id: 'rotate', label: '旋转', key: 'E / 2' },
  { id: 'scale', label: '缩放', key: 'R / 3' },
]

function focus() {
  if (scene.selectedId) getViewer()?.focus(scene.selectedId)
}
</script>

<template>
  <div class="overlay">
    <div class="group">
      <button
        v-for="t in transforms"
        :key="t.id"
        class="seg"
        :class="{ active: scene.transformMode === t.id }"
        type="button"
        :title="`${t.label} (${t.key})`"
        @click="scene.setTransformMode(t.id)"
      >
        {{ t.label }}
      </button>
    </div>
    <button type="button" class="seg" :disabled="!scene.selectedId" title="聚焦选中 (F)" @click="focus">聚焦</button>
  </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 6;
  display: flex;
  gap: 8px;
  pointer-events: none;
}
.overlay > * {
  pointer-events: auto;
}
.group {
  display: flex;
  background: rgba(7, 11, 20, 0.78);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 3px;
  gap: 2px;
  backdrop-filter: blur(8px);
}
.seg {
  padding: 5px 12px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-dim);
  background: rgba(7, 11, 20, 0.78);
  border: 1px solid var(--border);
}
.group .seg {
  background: transparent;
  border: none;
}
.seg.active {
  background: rgba(56, 189, 248, 0.18);
  color: var(--primary);
}
.seg:disabled {
  opacity: 0.4;
}
</style>
