<script setup lang="ts">
import { computed } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'

const scene = useSceneStore()
const workspace = useWorkspaceStore()

const statusText = computed(() => {
  return [
    workspace.isPreview ? '预览模式' : '编辑模式',
    `节点 ${Object.keys(scene.nodes).length}`,
    `三角面 ${scene.totalTriangles.toLocaleString()}`,
    `相机 ${scene.cameras.length}`,
    `灯光 ${scene.lights.length}`,
  ].join('  ·  ')
})
</script>

<template>
  <footer class="statusbar">
    <span>{{ statusText }}</span>
    <span class="right">W/E/R 变换 · Del 删除 · Ctrl+S 保存 · Ctrl+D 复制</span>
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
