<script setup lang="ts">
import { computed } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { useWorkspaceStore } from '@/stores/workspace'

const scene = useSceneStore()
const twin = useTwinStore()
const workspace = useWorkspaceStore()

const statusText = computed(() => {
  return [
    workspace.isPreview ? '预览 / 数据运行' : '编辑模式',
    `节点 ${Object.keys(scene.nodes).length}`,
    `变量 ${twin.variables.length}`,
    `事件 ${twin.events.length}`,
    twin.running ? 'DataAdapter ON' : 'DataAdapter OFF',
  ].join('  ·  ')
})
</script>

<template>
  <footer class="statusbar">
    <span>{{ statusText }}</span>
    <span class="right">{{ workspace.isPreview ? '点击设备触发事件' : 'W/E/R 变换 · 顶部打开全局变量 / 模拟数据' }}</span>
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
