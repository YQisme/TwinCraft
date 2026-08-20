<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import AppHeader from '@/components/layout/AppHeader.vue'
import StatusBar from '@/components/layout/StatusBar.vue'
import LeftToolbar from '@/components/layout/LeftToolbar.vue'
import DockablePanel from '@/components/layout/DockablePanel.vue'
import PanelBody from '@/components/layout/PanelBody.vue'
import ThreeViewer from '@/components/viewer/ThreeViewer.vue'
import TwinDrawer from '@/components/twin/TwinDrawer.vue'
import TimelineBar from '@/components/twin/TimelineBar.vue'
import HudLayer from '@/components/overlay/HudLayer.vue'
import InputHint from '@/components/overlay/InputHint.vue'
import ShareDialog from '@/components/preview/ShareDialog.vue'
import ExportMenu from '@/components/preview/ExportMenu.vue'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { useAdvancedStore } from '@/stores/advanced'
import { useWorkspaceStore } from '@/stores/workspace'
import { useHistoryStore } from '@/stores/history'
import { useLayoutStore } from '@/stores/layout'
import { persistCurrentProject, restoreLastProject } from '@/services/project'
import { getViewer } from '@/engines/viewerBridge'
import { startTwinRuntime, stopTwinRuntime } from '@/runtime/twinRuntime'
import type { TransformMode } from '@/types'

const scene = useSceneStore()
const twin = useTwinStore()
const advanced = useAdvancedStore()
const workspace = useWorkspaceStore()
const history = useHistoryStore()
const layout = useLayoutStore()
const hotkeyTrap = ref<HTMLInputElement | null>(null)

const leftDocked = computed(() => (workspace.isEdit ? layout.dockedOn('left') : []))
const rightDocked = computed(() => (workspace.isEdit ? layout.dockedOn('right') : []))
const topDocked = computed(() => (workspace.isEdit ? layout.dockedOn('top') : []))
const bottomDocked = computed(() => (workspace.isEdit ? layout.dockedOn('bottom') : []))
const floatingPanels = computed(() => (workspace.isEdit ? layout.floatingIds() : []))
const hiddenPanels = computed(() => (workspace.isEdit ? layout.hiddenIds() : []))

const mainGridStyle = computed(() => {
  if (workspace.isPreview) {
    return {
      gridTemplateColumns: '1fr',
      gridTemplateRows: '1fr',
      gridTemplateAreas: '"view"',
    }
  }
  return layout.gridStyle
})

function focusHotkeyTrap() {
  if (!workspace.isEdit) return
  hotkeyTrap.value?.focus({ preventScroll: true })
}

let saveTimer = 0
watch(
  () => scene.dirty,
  (dirty) => {
    if (!dirty || workspace.readOnly || twin.running) return
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => {
      void persistCurrentProject()
    }, 1200)
  },
)

watch(
  () => advanced.state.role,
  (role) => {
    if (role === 'viewer') {
      workspace.readOnly = true
      if (workspace.mode !== 'preview') workspace.setMode('preview')
    }
  },
)

watch(
  () => workspace.mode,
  (mode) => {
    if (mode === 'preview') startTwinRuntime()
    else {
      stopTwinRuntime(true)
      requestAnimationFrame(() => focusHotkeyTrap())
    }
  },
)

function isHotkeyTrap(target: EventTarget | null) {
  return target instanceof HTMLElement && target.dataset.hotkeyTrap === 'true'
}

function isTextEntryTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement) || isHotkeyTrap(target)) return false
  if (target instanceof HTMLInputElement) {
    const type = target.type
    if (['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'hidden'].includes(type)) {
      return false
    }
    return !target.disabled
  }
  if (target instanceof HTMLTextAreaElement) return !target.disabled
  if (target instanceof HTMLSelectElement) return true
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'))
}

function consume(e: KeyboardEvent) {
  e.preventDefault()
  e.stopPropagation()
  e.stopImmediatePropagation()
}

function applyTransformMode(mode: TransformMode, label: string) {
  scene.setTransformMode(mode)
  if (!scene.selectedId) workspace.showToast(`已切换${label}，请先选中物体`)
}

function shortcutToken(e: KeyboardEvent) {
  if (e.code === 'Digit1' || e.key === '1') return '1'
  if (e.code === 'Digit2' || e.key === '2') return '2'
  if (e.code === 'Digit3' || e.key === '3') return '3'
  if (e.code.startsWith('Key') && e.code.length === 4) return e.code.slice(3).toLowerCase()
  if (e.key.length === 1) return e.key.toLowerCase()
  return ''
}

const transformByToken: Record<string, { mode: TransformMode; label: string }> = {
  w: { mode: 'translate', label: '移动' },
  e: { mode: 'rotate', label: '旋转' },
  r: { mode: 'scale', label: '缩放' },
  '1': { mode: 'translate', label: '移动' },
  '2': { mode: 'rotate', label: '旋转' },
  '3': { mode: 'scale', label: '缩放' },
}

let lastTransformToken = ''
let lastTransformAt = 0

function tryTransformShortcut(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  const token = shortcutToken(e)
  const hit = transformByToken[token]
  if (!hit) return false
  const now = Date.now()
  if (lastTransformToken === token && now - lastTransformAt < 450) {
    consume(e)
    return true
  }
  lastTransformToken = token
  lastTransformAt = now
  consume(e)
  applyTransformMode(hit.mode, hit.label)
  return true
}

function onKey(e: KeyboardEvent) {
  if (isTextEntryTarget(e.target)) return
  const ctrl = e.ctrlKey || e.metaKey
  const code = e.code

  if (e.type === 'keydown' && ctrl && (code === 'KeyS' || e.key.toLowerCase() === 's')) {
    consume(e)
    void persistCurrentProject().then((result) =>
      workspace.showToast(result.remote ? '场景和模型已保存到后台数据库' : '后台未连接，已保存到本机'),
    )
    return
  }
  if (e.type === 'keydown' && ctrl && (code === 'KeyZ' || e.key.toLowerCase() === 'z')) {
    consume(e)
    if (!workspace.isEdit || workspace.readOnly) return
    if (e.shiftKey) history.redo()
    else history.undo()
    return
  }
  if (e.type === 'keydown' && ctrl && (code === 'KeyY' || e.key.toLowerCase() === 'y')) {
    consume(e)
    if (!workspace.isEdit || workspace.readOnly) return
    history.redo()
    return
  }
  if (!workspace.isEdit) return
  if (
    e.type === 'keydown' &&
    e.altKey &&
    !ctrl &&
    (code === 'KeyZ' || e.key.toLowerCase() === 'z')
  ) {
    consume(e)
    const on = getViewer()?.toggleXray() ?? false
    workspace.xrayEnabled = on
    workspace.showToast(on ? '半透明模式已开启 (Alt+Z)' : '半透明模式已关闭')
    return
  }
  if (tryTransformShortcut(e)) return
  if (e.type !== 'keydown') return

  if (!ctrl && !e.altKey && (code === 'KeyF' || e.key.toLowerCase() === 'f')) {
    consume(e)
    if (scene.selectedId) getViewer()?.focus(scene.selectedId)
    else workspace.showToast('请先选中物体再聚焦')
    return
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (scene.selectedIds.length || twin.selectedWidgetId) consume(e)
    if (scene.selectedIds.length) scene.removeSelected()
    if (twin.selectedWidgetId) twin.removeWidget(twin.selectedWidgetId)
    return
  }

  if (ctrl && (code === 'KeyD' || e.key.toLowerCase() === 'd')) {
    consume(e)
    if (scene.selectedId) scene.duplicateNode(scene.selectedId)
    return
  }
  if (ctrl && (code === 'KeyC' || e.key.toLowerCase() === 'c')) {
    consume(e)
    scene.copySelected()
    return
  }
  if (ctrl && (code === 'KeyV' || e.key.toLowerCase() === 'v')) {
    consume(e)
    scene.pasteClipboard()
  }
}

function onTrapKeyDown(e: KeyboardEvent) {
  consume(e)
  onKey(e)
}

function flushSave() {
  if (!scene.dirty || workspace.readOnly || twin.running) return
  window.clearTimeout(saveTimer)
  void persistCurrentProject()
}

function onPageHide() {
  flushSave()
}

onMounted(async () => {
  const restored = await restoreLastProject()
  if (!restored && !Object.keys(scene.nodes).length) scene.seedDefault()
  getViewer()?.syncNodes(scene.nodes, workspace.isEdit ? scene.selectedId : null)
  if (advanced.state.role === 'viewer') {
    workspace.readOnly = true
    workspace.setMode('preview')
  } else {
    workspace.readOnly = false
  }
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('keyup', onKey, true)
  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('beforeunload', onPageHide)
  focusHotkeyTrap()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKey, true)
  window.removeEventListener('keyup', onKey, true)
  window.removeEventListener('pagehide', onPageHide)
  window.removeEventListener('beforeunload', onPageHide)
  window.clearTimeout(saveTimer)
  flushSave()
  stopTwinRuntime(false)
})
</script>

<template>
  <div class="workspace" :class="{ preview: workspace.isPreview }">
    <AppHeader />
    <div class="main" :style="mainGridStyle">
      <LeftToolbar v-if="workspace.isEdit" class="area-toolbar" />

      <aside v-if="topDocked.length" class="slot top-slot area-top">
        <DockablePanel v-for="id in topDocked" :id="id" :key="id">
          <PanelBody :id="id" />
        </DockablePanel>
      </aside>

      <aside v-if="leftDocked.length" class="slot left-slot area-left">
        <DockablePanel v-for="id in leftDocked" :id="id" :key="id">
          <PanelBody :id="id" />
        </DockablePanel>
      </aside>

      <section class="viewport area-view" @pointerdown="focusHotkeyTrap">
        <input
          ref="hotkeyTrap"
          class="hotkey-trap"
          data-hotkey-trap="true"
          type="password"
          lang="en"
          tabindex="0"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          inputmode="none"
          aria-label="视口快捷键"
          @compositionstart.prevent
          @keydown.capture="onTrapKeyDown"
          @keyup.capture="onKey"
        />
        <ThreeViewer />
        <HudLayer />
        <TimelineBar />
        <InputHint v-if="workspace.isEdit" />
        <div v-if="advanced.showPerf" class="perf">
          {{ advanced.stats.fps }} FPS · {{ advanced.stats.calls }} calls · LOD
          {{ advanced.stats.lod0 }}/{{ advanced.stats.lod1 }}/{{ advanced.stats.lod2 }}
          · tiles {{ advanced.stats.tilesLoaded }}/{{ advanced.stats.tilesTotal }}
        </div>
        <div v-if="advanced.state.publish.watermark" class="watermark">{{ advanced.state.publish.title || scene.settings.name }}</div>
        <div class="badge">
          {{
            workspace.isPreview
              ? '预览 / 运行 · 数据已接入'
              : '点击视口后 W/E/R 变换 · Alt+Z 半透明 · 左键选择 · 拖动旋转 · 滚轮缩放'
          }}
        </div>
        <div v-if="twin.alarms[0] && workspace.isPreview" class="alarm" :class="twin.alarms[0].level">
          {{ twin.alarms[0].message }}
        </div>
        <div v-if="workspace.isPreview" class="live">
          <span v-for="v in twin.variables" :key="v.id">{{ v.name }} {{ v.value }}{{ v.unit }}</span>
        </div>
        <div v-if="workspace.loading" class="loading">{{ workspace.loading }}</div>
      </section>

      <aside v-if="rightDocked.length" class="slot right-slot area-right">
        <DockablePanel v-for="id in rightDocked" :id="id" :key="id">
          <PanelBody :id="id" />
        </DockablePanel>
      </aside>

      <aside v-if="bottomDocked.length" class="slot bottom-slot area-bottom">
        <DockablePanel v-for="id in bottomDocked" :id="id" :key="id">
          <PanelBody :id="id" />
        </DockablePanel>
      </aside>
    </div>

    <template v-if="workspace.isEdit">
      <DockablePanel v-for="id in floatingPanels" :id="id" :key="`float-${id}`">
        <PanelBody :id="id" />
      </DockablePanel>
    </template>

    <div v-if="layout.dockHint" class="dock-zones" aria-hidden="true">
      <div class="dock-zone left" :class="{ active: layout.dockHint === 'left' }"><span>左侧</span></div>
      <div class="dock-zone right" :class="{ active: layout.dockHint === 'right' }"><span>右侧</span></div>
      <div class="dock-zone top" :class="{ active: layout.dockHint === 'top' }"><span>顶部</span></div>
      <div class="dock-zone bottom" :class="{ active: layout.dockHint === 'bottom' }"><span>底部</span></div>
    </div>

    <div v-if="hiddenPanels.length" class="reveal-bar">
      <button
        v-for="id in hiddenPanels"
        :key="id"
        type="button"
        class="reveal"
        :title="`显示${layout.meta[id].title}`"
        @click="layout.show(id)"
      >
        {{ layout.meta[id].short }}
      </button>
    </div>

    <StatusBar />
    <ShareDialog v-if="workspace.shareOpen" />
    <ExportMenu v-if="workspace.exportOpen" />
    <TwinDrawer />
    <div v-if="workspace.toast" class="toast">{{ workspace.toast }}</div>
  </div>
</template>

<style scoped>
.workspace {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-0);
}
.main {
  flex: 1;
  min-height: 0;
  display: grid;
  gap: 0;
  position: relative;
}
.area-toolbar { grid-area: toolbar; min-height: 0; }
.area-top { grid-area: top; }
.area-left { grid-area: left; }
.area-view { grid-area: view; }
.area-right { grid-area: right; }
.area-bottom { grid-area: bottom; }
.slot {
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  display: flex;
  gap: 8px;
  padding: 8px;
  background: var(--bg-0);
}
.left-slot,
.right-slot {
  flex-direction: column;
}
.top-slot,
.bottom-slot {
  flex-direction: row;
}
.left-slot { border-right: 1px solid var(--border); }
.right-slot { border-left: 1px solid var(--border); }
.top-slot { border-bottom: 1px solid var(--border); }
.bottom-slot { border-top: 1px solid var(--border); }
.viewport {
  min-width: 0;
  min-height: 0;
  position: relative;
  overflow: hidden;
  background: var(--bg-1);
}
.reveal-bar {
  position: absolute;
  top: calc(var(--header-h) + 10px);
  right: 10px;
  z-index: 35;
  display: flex;
  flex-direction: column;
  gap: 6px;
  pointer-events: none;
}
.dock-zones {
  position: fixed;
  inset: var(--header-h) 0 var(--statusbar-h);
  z-index: 45;
  pointer-events: none;
}
.dock-zone {
  position: absolute;
  display: grid;
  place-items: center;
  border-radius: 12px;
  border: 1px dashed rgba(56, 189, 248, 0.35);
  background: rgba(56, 189, 248, 0.06);
  color: rgba(56, 189, 248, 0.55);
  font-size: 12px;
  opacity: 0.3;
  transition: opacity 0.12s ease, background 0.12s ease, border-color 0.12s ease;
}
.dock-zone.left {
  top: 12%;
  bottom: 12%;
  left: calc(var(--toolbar-w) + 6px);
  width: 96px;
}
.dock-zone.right {
  top: 12%;
  bottom: 12%;
  right: 6px;
  width: 96px;
}
.dock-zone.top {
  top: 6px;
  left: calc(var(--toolbar-w) + 12%);
  right: 12%;
  height: 72px;
}
.dock-zone.bottom {
  bottom: 6px;
  left: calc(var(--toolbar-w) + 12%);
  right: 12%;
  height: 72px;
}
.dock-zone.active {
  opacity: 1;
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(56, 189, 248, 0.75);
  color: var(--primary);
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.25);
}
.reveal {
  pointer-events: auto;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 11px;
  color: var(--primary);
  background: rgba(7, 11, 20, 0.88);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow);
}
.reveal:hover {
  background: rgba(56, 189, 248, 0.16);
}
.hotkey-trap {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  border: 0;
  padding: 0;
  margin: 0;
  overflow: hidden;
  pointer-events: none;
  ime-mode: disabled;
}
.badge {
  position: absolute;
  bottom: 10px;
  left: 10px;
  z-index: 5;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  background: rgba(7, 11, 20, 0.7);
  border: 1px solid var(--border);
  backdrop-filter: blur(8px);
  pointer-events: none;
  color: var(--text-dim);
}
.loading {
  position: absolute;
  top: 52px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 8;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  background: rgba(7, 11, 20, 0.8);
  border: 1px solid var(--border-strong);
  color: var(--primary);
}
.alarm {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  pointer-events: none;
}
.alarm.danger {
  background: rgba(239, 68, 68, 0.9);
}
.alarm.warning {
  background: rgba(251, 191, 36, 0.9);
  color: #111;
}
.alarm.info {
  background: rgba(56, 189, 248, 0.9);
  color: #082f49;
}
.live {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 8;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(7, 11, 20, 0.72);
  border: 1px solid var(--border);
  font-size: 11px;
  pointer-events: none;
}
.perf {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 8;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  background: rgba(7, 11, 20, 0.72);
  border: 1px solid var(--border);
  color: var(--primary);
  pointer-events: none;
}
.watermark {
  position: absolute;
  right: 18px;
  bottom: 48px;
  z-index: 6;
  font-size: 18px;
  letter-spacing: 0.2em;
  color: rgba(148, 163, 184, 0.35);
  pointer-events: none;
  transform: rotate(-12deg);
}
.toast {
  position: fixed;
  bottom: 48px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 80;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 12px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid var(--border-strong);
  color: var(--primary);
}
</style>
