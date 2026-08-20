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
        class="icon-btn"
        :class="{ active: scene.transformMode === t.id }"
        type="button"
        :title="`${t.label} (${t.key})`"
        @click="scene.setTransformMode(t.id)"
      >
        <!-- 移动：十字箭头（Blender Move） -->
        <svg v-if="t.id === 'translate'" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M10 2.5 V17.5 M2.5 10 H17.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
          />
          <path d="M10 2.5 L8 4.8 M10 2.5 L12 4.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M10 17.5 L8 15.2 M10 17.5 L12 15.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M2.5 10 L4.8 8 M2.5 10 L4.8 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M17.5 10 L15.2 8 M17.5 10 L15.2 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>

        <!-- 旋转：环形箭头（Blender Rotate） -->
        <svg v-else-if="t.id === 'rotate'" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M15.6 10 A5.6 5.6 0 1 1 14.2 5.4"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
          />
          <path
            d="M14.2 5.4 L16.6 5.9 L15.1 8"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="10" cy="10" r="1.3" fill="currentColor" />
        </svg>

        <!-- 缩放：外扩箭头（Blender Scale） -->
        <svg v-else viewBox="0 0 20 20" aria-hidden="true">
          <rect x="7" y="7" width="6" height="6" rx="0.8" fill="none" stroke="currentColor" stroke-width="1.35" />
          <path d="M10 2.5 V5.2 M10 14.8 V17.5 M2.5 10 H5.2 M14.8 10 H17.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          <path d="M10 2.5 L8.4 4.2 M10 2.5 L11.6 4.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M10 17.5 L8.4 15.8 M10 17.5 L11.6 15.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M2.5 10 L4.2 8.4 M2.5 10 L4.2 11.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M17.5 10 L15.8 8.4 M17.5 10 L15.8 11.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </div>

    <button
      type="button"
      class="icon-btn solo"
      :disabled="!scene.selectedId"
      title="聚焦选中 (F)"
      @click="focus"
    >
      <!-- 聚焦：取景框（Blender View Selected） -->
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M3.5 7 V4.5 H7 M13 4.5 H16.5 V7 M16.5 13 V16.5 H13 M7 16.5 H3.5 V13"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="10" cy="10" r="2.4" fill="none" stroke="currentColor" stroke-width="1.4" />
        <circle cx="10" cy="10" r="0.9" fill="currentColor" />
      </svg>
    </button>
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
  gap: 6px;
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
  gap: 1px;
  backdrop-filter: blur(8px);
}
.icon-btn {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 8px;
  padding: 0;
  color: var(--text-dim);
  background: transparent;
  cursor: pointer;
}
.icon-btn.solo {
  background: rgba(7, 11, 20, 0.78);
  border: 1px solid var(--border);
  backdrop-filter: blur(8px);
}
.icon-btn svg {
  width: 16px;
  height: 16px;
  display: block;
}
.icon-btn:hover:not(:disabled) {
  color: var(--text);
  background: rgba(148, 163, 184, 0.12);
}
.icon-btn.active {
  background: rgba(56, 189, 248, 0.18);
  color: var(--primary);
}
.icon-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
</style>
