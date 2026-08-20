<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import AppHeader from '@/components/layout/AppHeader.vue'
import StatusBar from '@/components/layout/StatusBar.vue'
import LeftToolbar from '@/components/layout/LeftToolbar.vue'
import ThreeViewer from '@/components/viewer/ThreeViewer.vue'
import SceneHierarchy from '@/components/editor/SceneHierarchy.vue'
import PropertyPanel from '@/components/editor/PropertyPanel.vue'
import LibraryPanel from '@/components/library/LibraryPanel.vue'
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
import { persistCurrentProject, restoreLastProject } from '@/services/project'
import { getViewer } from '@/engines/viewerBridge'
import { startTwinRuntime, stopTwinRuntime } from '@/runtime/twinRuntime'
import type { TransformMode } from '@/types'

const scene = useSceneStore()
const twin = useTwinStore()
const advanced = useAdvancedStore()
const workspace = useWorkspaceStore()
const history = useHistoryStore()
const hotkeyTrap = ref<HTMLInputElement | null>(null)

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
  if (tryTransformShortcut(e)) return
  if (e.type !== 'keydown') return

  if (!ctrl && (code === 'KeyF' || e.key.toLowerCase() === 'f')) {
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
    <div class="main">
      <LeftToolbar v-if="workspace.isEdit" />
      <aside v-if="workspace.isEdit" class="left">
        <SceneHierarchy />
        <LibraryPanel />
      </aside>

      <section class="viewport" @pointerdown="focusHotkeyTrap">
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
              : '点击视口后 W/E/R 或 1/2/3 变换 · 左键选择 · 拖动旋转 · 滚轮缩放'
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

      <aside v-if="workspace.isEdit" class="right">
        <PropertyPanel />
      </aside>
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
  grid-template-columns: var(--toolbar-w) var(--left-panel-w) 1fr var(--right-panel-w);
  gap: 0;
}
.workspace.preview .main {
  grid-template-columns: 1fr;
}
.left,
.right {
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  background: var(--bg-0);
}
.left {
  border-right: 1px solid var(--border);
}
.right {
  border-left: 1px solid var(--border);
}
.viewport {
  min-width: 0;
  min-height: 0;
  position: relative;
  overflow: hidden;
  background: var(--bg-1);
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
