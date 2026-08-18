<script setup lang="ts">
import { computed } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import { useVersionStore } from '@/stores/version'

import { useWorkspaceStore } from '@/stores/workspace'

const scene = useSceneStore()
const collab = useCollabStore()
const version = useVersionStore()
const workspace = useWorkspaceStore()

const statusText = computed(() => {
  const parts = [
    workspace.isPreview ? '预览模式' : '编辑模式',
    `引擎: Three.js`,
    `节点: ${Object.keys(scene.nodes).length}`,
    `三角面: ${scene.totalTriangles.toLocaleString()}`,
    `版本: ${version.currentVersion?.label ?? '-'}`,
  ]
  if (collab.connected && workspace.isEdit) parts.push(`房间: ${collab.roomId}`)
  return parts.join('  ·  ')
})
</script>

<template>
  <footer class="statusbar">
    <span>{{ statusText }}</span>
    <span class="right">WebGL 实时渲染 · 无需插件</span>
  </footer>
</template>

<style scoped>
.statusbar {
  height: var(--statusbar-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  font-size: 11px;
  color: var(--text-dim);
  background: #080d18;
  border-top: 1px solid var(--border);
}
.right {
  color: var(--primary);
}
</style>
