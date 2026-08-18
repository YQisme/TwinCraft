<script setup lang="ts">
import { LEFT_TOOLS } from '@/data/catalog'
import { useEditorStore } from '@/stores/editor'

const editor = useEditorStore()

const glyphs: Record<string, string> = {
  models: '⬡',
  assets: '▦',
  camera: '◎',
  lights: '☀',
  primitives: '◼',
  effects: '✦',
  ui2d: '▣',
  events: '⚡',
  animation: '▶',
}
</script>

<template>
  <nav class="toolbar">
    <button
      v-for="tool in LEFT_TOOLS"
      :key="tool.id"
      class="tool"
      :class="{ active: editor.leftTool === tool.id, soon: tool.phase === 2 }"
      :title="tool.phase === 2 ? `${tool.label} · 第二阶段` : tool.label"
      @click="editor.setLeftTool(tool.id)"
    >
      <span class="glyph">{{ glyphs[tool.id] }}</span>
      <span class="label">{{ tool.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.toolbar {
  width: var(--toolbar-w);
  background: #0a1220;
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  padding: 8px 6px;
  gap: 4px;
  overflow: auto;
}
.tool {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 2px;
  border-radius: 10px;
  color: var(--text-dim);
}
.tool:hover {
  background: rgba(56, 189, 248, 0.08);
  color: var(--text);
}
.tool.active {
  background: rgba(56, 189, 248, 0.16);
  color: var(--primary);
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.28);
}
.tool.soon {
  opacity: 0.78;
}
.glyph {
  font-size: 16px;
  line-height: 1;
}
.label {
  font-size: 10px;
  letter-spacing: 0.02em;
}
</style>
