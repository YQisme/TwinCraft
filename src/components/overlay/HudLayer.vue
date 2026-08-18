<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTwinStore } from '@/stores/twin'
import { interpolate } from '@/services/interpolate'
import { handlePointer } from '@/runtime/twinRuntime'
import { useWorkspaceStore } from '@/stores/workspace'

const twin = useTwinStore()
const workspace = useWorkspaceStore()
const { widgets, globalMap, history, selectedWidgetId } = storeToRefs(twin)

const liveWidgets = computed(() => widgets.value.filter((w) => w.visible || workspace.isEdit))

function textOf(w: (typeof widgets.value)[number]) {
  return interpolate(w.text, globalMap.value)
}

function numOf(id: string) {
  const v = twin.variables.find((x) => x.id === id)
  return v ? Number(v.value) : 0
}

function pct(w: (typeof widgets.value)[number]) {
  const n = numOf(w.bindVariableId)
  const span = w.max - w.min || 1
  return Math.min(100, Math.max(0, ((n - w.min) / span) * 100))
}

function points(w: (typeof widgets.value)[number]) {
  const arr = history.value[w.bindVariableId] ?? []
  if (arr.length < 2) return ''
  const min = Math.min(...arr)
  const max = Math.max(...arr)
  const span = max - min || 1
  return arr
    .map((n, i) => {
      const x = (i / (arr.length - 1)) * 100
      const y = 100 - ((n - min) / span) * 100
      return `${x},${y}`
    })
    .join(' ')
}

function onWidgetClick(id: string) {
  if (workspace.isEdit) {
    twin.selectWidget(id)
    return
  }
  handlePointer('click', id)
}

function onMove(id: string, e: MouseEvent) {
  if (!workspace.isEdit || e.buttons !== 1) return
  const host = (e.currentTarget as HTMLElement).parentElement
  if (!host) return
  const rect = host.getBoundingClientRect()
  const w = widgets.value.find((x) => x.id === id)
  if (!w) return
  twin.patchWidget(id, {
    x: Math.min(92, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100 - w.width / 2)),
    y: Math.min(92, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100 - w.height / 2)),
  })
}
</script>

<template>
  <div class="hud">
    <div
      v-for="w in liveWidgets"
      :key="w.id"
      class="widget"
      :class="[w.kind, { selected: selectedWidgetId === w.id, hidden: !w.visible && workspace.isEdit }]"
      :style="{
        left: w.x + '%',
        top: w.y + '%',
        width: w.width + '%',
        minHeight: w.height + '%',
        color: w.color,
        background: w.background,
        fontSize: w.fontSize + 'px',
      }"
      @click.stop="onWidgetClick(w.id)"
      @mousedown="onMove(w.id, $event)"
    >
      <template v-if="w.kind === 'progress'">
        <div class="cap">{{ textOf(w) }}</div>
        <div class="bar"><i :style="{ width: pct(w) + '%' }" /></div>
      </template>
      <template v-else-if="w.kind === 'gauge'">
        <div class="gauge">{{ numOf(w.bindVariableId).toFixed(1) }}</div>
        <div class="cap">{{ w.text }}</div>
      </template>
      <template v-else-if="w.kind === 'chart'">
        <div class="cap">{{ w.text }}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline :points="points(w)" fill="none" stroke="#38bdf8" stroke-width="2" />
        </svg>
      </template>
      <template v-else>{{ textOf(w) }}</template>
    </div>
  </div>
</template>

<style scoped>
.hud {
  position: absolute;
  inset: 0;
  z-index: 7;
  pointer-events: none;
}
.widget {
  position: absolute;
  pointer-events: auto;
  border-radius: 10px;
  padding: 8px 10px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  backdrop-filter: blur(8px);
  cursor: pointer;
  user-select: none;
}
.widget.selected {
  outline: 1px dashed var(--primary);
}
.widget.hidden {
  opacity: 0.35;
}
.widget.button {
  display: grid;
  place-items: center;
  font-weight: 600;
}
.cap {
  font-size: 11px;
  color: var(--text-dim);
  margin-bottom: 4px;
}
.bar {
  height: 8px;
  background: rgba(148, 163, 184, 0.2);
  border-radius: 99px;
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #22d3ee, #f87171);
}
.gauge {
  font-size: 22px;
  font-weight: 700;
  color: var(--primary);
}
svg {
  width: 100%;
  height: 56px;
  display: block;
}
</style>
