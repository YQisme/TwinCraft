<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'
import { useAdvancedStore } from '@/stores/advanced'
import { getViewer } from '@/engines/viewerBridge'
import { downloadBlob, downloadDataUrl, downloadJson, stamp } from '@/services/export'

const scene = useSceneStore()
const workspace = useWorkspaceStore()
const advanced = useAdvancedStore()

function close() {
  workspace.exportOpen = false
}

function canCopyScene() {
  if (workspace.publishedView && !advanced.state.publish.allowCopy) {
    workspace.showToast('发布者已禁止复制场景')
    return false
  }
  return true
}

async function exportPng() {
  const viewer = getViewer()
  if (!viewer) {
    workspace.showToast('渲染器尚未就绪')
    return
  }
  const name = `${workspace.shareTitle || 'scene'}-${stamp()}.png`
  downloadDataUrl(viewer.capturePNG(), name)
  workspace.showToast('已导出 PNG 截图')
  close()
}

function exportJson() {
  if (!canCopyScene()) return
  const payload = {
    title: workspace.shareTitle,
    exportedAt: new Date().toISOString(),
    snapshot: scene.getSnapshot(),
  }
  downloadJson(payload, `${workspace.shareTitle || 'scene'}-${stamp()}.json`)
  workspace.showToast('已导出场景 JSON')
  close()
}

async function exportGlb() {
  if (!canCopyScene()) return
  const viewer = getViewer()
  if (!viewer) {
    workspace.showToast('渲染器尚未就绪')
    return
  }
  try {
    const blob = await viewer.exportGLB()
    downloadBlob(blob, `${workspace.shareTitle || 'scene'}-${stamp()}.glb`)
    workspace.showToast('已导出 GLB')
  } catch {
    workspace.showToast('GLB 导出失败')
  }
  close()
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="mask" @click.self="close">
    <div class="menu">
      <div class="panel-title">
        <span>导出场景</span>
        <button class="btn btn-ghost btn-sm" @click="close">关闭</button>
      </div>
      <div class="body">
        <button class="item" @click="exportPng">
          <strong>PNG 截图</strong>
          <span>导出当前视口画面</span>
        </button>
        <button class="item" :disabled="workspace.publishedView && !advanced.state.publish.allowCopy" @click="exportJson">
          <strong>场景 JSON</strong>
          <span>{{ workspace.publishedView && !advanced.state.publish.allowCopy ? '发布者已禁止复制场景' : '节点、变换与层级结构' }}</span>
        </button>
        <button class="item" :disabled="workspace.publishedView && !advanced.state.publish.allowCopy" @click="exportGlb">
          <strong>GLB 模型</strong>
          <span>{{ workspace.publishedView && !advanced.state.publish.allowCopy ? '发布者已禁止复制场景' : '可在其他 3D 工具中打开' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(2, 6, 16, 0.5);
  display: grid;
  place-items: center;
  padding: 20px;
}
.menu {
  width: min(380px, 100%);
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: var(--shadow);
}
.body {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.item {
  text-align: left;
  padding: 12px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.item:hover:not(:disabled) {
  border-color: var(--border-strong);
  background: rgba(56, 189, 248, 0.08);
}
.item:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.item strong {
  font-size: 13px;
}
.item span {
  font-size: 11px;
  color: var(--text-dim);
}
</style>
