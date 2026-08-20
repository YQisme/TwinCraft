<script setup lang="ts">
import { ref } from 'vue'
import { getViewer } from '@/engines/viewerBridge'
import type { EditorViewMode } from '@/types'

const viewMode = ref<EditorViewMode>(getViewer()?.getViewMode() ?? 'perspective')

function setMode(mode: EditorViewMode) {
  getViewer()?.setViewMode(mode)
  viewMode.value = mode
}
</script>

<template>
  <!-- 布局模仿 Blender 视口右上角导航 gizmo：轴点 + 透视立方体 -->
  <div class="view-gizmo" role="toolbar" aria-label="视图模式">
    <div class="axes" aria-hidden="false">
      <!-- 轴杆（装饰） -->
      <svg class="spokes" viewBox="0 0 56 56">
        <line x1="28" y1="28" x2="28" y2="10" class="spoke spoke-y" />
        <line x1="28" y1="28" x2="12" y2="40" class="spoke spoke-x" />
        <line x1="28" y1="28" x2="44" y2="40" class="spoke spoke-z" />
      </svg>

      <button
        class="axis axis-y"
        :class="{ active: viewMode === 'top' }"
        type="button"
        title="顶视图 (Y)"
        style="left: 28px; top: 10px"
        @click="setMode('top')"
      >
        Y
      </button>
      <button
        class="axis axis-x"
        :class="{ active: viewMode === 'left' }"
        type="button"
        title="左视图 (X)"
        style="left: 12px; top: 40px"
        @click="setMode('left')"
      >
        X
      </button>
      <button
        class="axis axis-z"
        :class="{ active: viewMode === 'front' }"
        type="button"
        title="正视图 (Z)"
        style="left: 44px; top: 40px"
        @click="setMode('front')"
      >
        Z
      </button>
    </div>

    <button
      class="persp"
      :class="{ active: viewMode === 'perspective' }"
      type="button"
      title="透视图"
      @click="setMode('perspective')"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M10 2.2 L17.2 6 L17.2 14 L10 17.8 L2.8 14 L2.8 6 Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.35"
          stroke-linejoin="round"
        />
        <path
          d="M10 2.2 V10.2 M2.8 6 L10 10.2 L17.2 6"
          fill="none"
          stroke="currentColor"
          stroke-width="1.15"
          opacity="0.5"
        />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.view-gizmo {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  pointer-events: none;
}
.view-gizmo > * {
  pointer-events: auto;
}

.axes {
  position: relative;
  width: 56px;
  height: 56px;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.35));
}

.spokes {
  position: absolute;
  inset: 0;
  width: 56px;
  height: 56px;
  pointer-events: none;
}
.spoke {
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0.85;
}
.spoke-x {
  stroke: #ef4444;
}
.spoke-y {
  stroke: #22c55e;
}
.spoke-z {
  stroke: #3b82f6;
}

.axis {
  position: absolute;
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border: none;
  border-radius: 50%;
  padding: 0;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  color: #0b1220;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.28);
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}
.axis:hover {
  transform: scale(1.12);
}
.axis.active {
  transform: scale(1.14);
  box-shadow:
    inset 0 0 0 1px rgba(0, 0, 0, 0.35),
    0 0 0 2px rgba(255, 255, 255, 0.4);
}

.axis-x {
  background: #ef4444;
}
.axis-y {
  background: #22c55e;
}
.axis-z {
  background: #3b82f6;
}

.persp {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0;
  color: var(--text-dim);
  background: rgba(7, 11, 20, 0.72);
  backdrop-filter: blur(8px);
  cursor: pointer;
}
.persp svg {
  width: 14px;
  height: 14px;
  display: block;
}
.persp:hover {
  color: var(--text);
}
.persp.active {
  color: var(--primary);
  border-color: rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.16);
}
</style>
