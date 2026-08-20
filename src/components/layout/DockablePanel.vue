<script setup lang="ts">
import { computed, ref } from 'vue'
import { useLayoutStore, type PanelId } from '@/stores/layout'

const props = defineProps<{
  id: PanelId
}>()

const layout = useLayoutStore()
const rootEl = ref<HTMLElement | null>(null)
const panel = computed(() => layout.panels[props.id])
const title = computed(() => layout.meta[props.id].title)
const isFloat = computed(() => panel.value.mode === 'float')
const dragging = computed(() => layout.chromeDrag?.id === props.id)
const dockSide = computed(() => panel.value.dockSide)
const isRowDock = computed(() => dockSide.value === 'top' || dockSide.value === 'bottom')

const rootStyle = computed(() => {
  const p = panel.value
  if (p.mode === 'float') {
    return {
      width: `${p.width}px`,
      height: `${p.height}px`,
      left: `${p.x}px`,
      top: `${p.y}px`,
    }
  }
  return {
    width: '100%',
    height: '100%',
    flex: '1 1 0',
    minWidth: 0,
    minHeight: 0,
  }
})

function onDragChrome(e: PointerEvent) {
  if (e.button !== 0) return
  if ((e.target as HTMLElement).closest('button')) return
  const rect = rootEl.value?.getBoundingClientRect()
  if (!rect) return
  layout.beginChromeDrag(props.id, e, rect)
}

function onResizeWidth(e: PointerEvent) {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  const startX = e.clientX
  const startW = panel.value.width
  const sign = dockSide.value === 'left' ? 1 : -1

  const onMove = (ev: PointerEvent) => {
    layout.setWidth(props.id, startW + (ev.clientX - startX) * sign)
  }
  const onUp = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

function onResizeHeight(e: PointerEvent) {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  const startY = e.clientY
  const startH = panel.value.height
  const sign = dockSide.value === 'top' ? 1 : -1

  const onMove = (ev: PointerEvent) => {
    layout.setHeight(props.id, startH + (ev.clientY - startY) * sign)
  }
  const onUp = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

function onResizeFloat(e: PointerEvent) {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  const startX = e.clientX
  const startY = e.clientY
  const startW = panel.value.width
  const startH = panel.value.height

  const onMove = (ev: PointerEvent) => {
    layout.setWidth(props.id, startW + ev.clientX - startX)
    layout.setHeight(props.id, startH + ev.clientY - startY)
  }
  const onUp = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}
</script>

<template>
  <div
    ref="rootEl"
    class="dock-panel"
    :class="{ float: isFloat, dock: !isFloat, dragging, row: !isFloat && isRowDock }"
    :style="rootStyle"
  >
    <header class="chrome" title="拖到上 / 下 / 左 / 右边缘可停靠" @pointerdown="onDragChrome">
      <span class="grip" aria-hidden="true">⋮⋮</span>
      <span class="title">{{ title }}</span>
      <div class="actions">
        <button type="button" title="隐藏面板" @click="layout.hide(id)">✕</button>
      </div>
    </header>
    <div class="body">
      <slot />
    </div>
    <div
      v-if="!isFloat && (dockSide === 'left' || dockSide === 'right')"
      class="resize-x"
      :class="dockSide"
      title="拖动调整宽度"
      @pointerdown="onResizeWidth"
    />
    <div
      v-if="!isFloat && (dockSide === 'top' || dockSide === 'bottom')"
      class="resize-y"
      :class="dockSide"
      title="拖动调整高度"
      @pointerdown="onResizeHeight"
    />
    <div v-if="isFloat" class="resize-se" title="拖动调整大小" @pointerdown="onResizeFloat" />
  </div>
</template>

<style scoped>
.dock-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg-0);
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
}
.dock-panel.float {
  position: fixed;
  z-index: 40;
  box-shadow: var(--shadow);
  background: rgba(13, 20, 36, 0.96);
  backdrop-filter: blur(10px);
}
.dock-panel.dragging {
  z-index: 50;
  opacity: 0.96;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.45);
}
.chrome {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(180deg, rgba(56, 189, 248, 0.1), transparent);
  cursor: grab;
  user-select: none;
}
.chrome:active,
.dock-panel.dragging .chrome {
  cursor: grabbing;
}
.grip {
  flex: none;
  font-size: 10px;
  letter-spacing: -2px;
  color: var(--text-dim);
  opacity: 0.7;
}
.title {
  flex: 1;
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.actions {
  display: flex;
  gap: 2px;
  flex: none;
}
.actions button {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--text-dim);
  line-height: 1;
}
.actions button:hover {
  background: rgba(56, 189, 248, 0.14);
  color: var(--primary);
}
.body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
}
.resize-x {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 5px;
  cursor: ew-resize;
  z-index: 2;
}
.resize-x.left { right: -2px; }
.resize-x.right { left: -2px; }
.resize-x:hover,
.resize-x:active {
  background: rgba(56, 189, 248, 0.35);
}
.resize-y {
  position: absolute;
  left: 0;
  right: 0;
  height: 5px;
  cursor: ns-resize;
  z-index: 2;
}
.resize-y.top { bottom: -2px; }
.resize-y.bottom { top: -2px; }
.resize-y:hover,
.resize-y:active {
  background: rgba(56, 189, 248, 0.35);
}
.resize-se {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  cursor: nwse-resize;
  z-index: 2;
}
.resize-se::after {
  content: '';
  position: absolute;
  right: 3px;
  bottom: 3px;
  width: 8px;
  height: 8px;
  border-right: 2px solid rgba(148, 163, 184, 0.55);
  border-bottom: 2px solid rgba(148, 163, 184, 0.55);
}
</style>
