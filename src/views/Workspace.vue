<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import AppHeader from '@/components/layout/AppHeader.vue'
import StatusBar from '@/components/layout/StatusBar.vue'
import ThreeViewer from '@/components/viewer/ThreeViewer.vue'
import ImportPanel from '@/components/import/ImportPanel.vue'
import SceneHierarchy from '@/components/editor/SceneHierarchy.vue'
import PropertyPanel from '@/components/editor/PropertyPanel.vue'
import CollabPanel from '@/components/collab/CollabPanel.vue'
import VersionPanel from '@/components/collab/VersionPanel.vue'
import ShareDialog from '@/components/preview/ShareDialog.vue'
import ExportMenu from '@/components/preview/ExportMenu.vue'
import { useSceneStore } from '@/stores/scene'
import { useVersionStore } from '@/stores/version'
import { useCollabStore } from '@/stores/collab'
import { useWorkspaceStore } from '@/stores/workspace'

const scene = useSceneStore()
const version = useVersionStore()
const collab = useCollabStore()
const workspace = useWorkspaceStore()

function onKey(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
  if (!workspace.isEdit) return
  if (e.key === 'w' || e.key === 'W') scene.setTransformMode('translate')
  if (e.key === 'e' || e.key === 'E') scene.setTransformMode('rotate')
  if (e.key === 'r' || e.key === 'R') scene.setTransformMode('scale')
  if (e.key === 'Delete' && scene.selectedId) {
    const id = scene.selectedId
    const name = scene.nodes[id]?.name
    scene.removeNode(id)
    collab.broadcastLocal('delete', { nodeId: id, nodeName: name })
  }
}

onMounted(() => {
  workspace.readOnly = false
  if (!Object.keys(scene.nodes).length) {
    scene.seedDemo()
    version.initBaseline()
  }
  window.addEventListener('keydown', onKey)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div class="workspace" :class="{ preview: workspace.isPreview }">
    <AppHeader />
    <div class="main">
      <aside v-if="workspace.isEdit" class="left">
        <ImportPanel />
        <SceneHierarchy />
        <PropertyPanel />
      </aside>

      <section class="viewport">
        <ThreeViewer />
        <div class="badge">
          {{ workspace.isPreview ? '预览模式 · 可旋转查看' : 'Three.js 实时渲染' }}
        </div>
        <div v-if="workspace.isPreview" class="preview-hint">
          {{ workspace.shareTitle }} · 拖拽旋转 / 滚轮缩放
        </div>
      </section>

      <aside v-if="workspace.isEdit" class="right">
        <CollabPanel />
        <VersionPanel />
      </aside>
    </div>
    <StatusBar />
    <ShareDialog v-if="workspace.shareOpen" />
    <ExportMenu v-if="workspace.exportOpen" />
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
  grid-template-columns: var(--sidebar-w) 1fr var(--panel-w);
  gap: 8px;
  padding: 8px;
}
.workspace.preview .main {
  grid-template-columns: 1fr;
}
.left,
.right {
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.viewport {
  min-width: 0;
  min-height: 0;
  position: relative;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--bg-1);
  box-shadow: var(--shadow);
}
.badge {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 5;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  background: rgba(7, 11, 20, 0.7);
  border: 1px solid var(--border);
  backdrop-filter: blur(8px);
  pointer-events: none;
}
.preview-hint {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 5;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--text-dim);
  background: rgba(7, 11, 20, 0.7);
  border: 1px solid var(--border);
  pointer-events: none;
  white-space: nowrap;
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
