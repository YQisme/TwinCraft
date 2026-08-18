<script setup lang="ts">
import { computed } from 'vue'
import { PHASE2_TOOL_COPY } from '@/data/catalog'
import { useEditorStore } from '@/stores/editor'

const editor = useEditorStore()
const copy = computed(() => PHASE2_TOOL_COPY[editor.leftTool] ?? {
  title: '后续模块',
  summary: '该能力将在后续阶段接入数据驱动与运行时。',
})
</script>

<template>
  <div class="soon">
    <div class="badge">第二阶段</div>
    <h3>{{ copy.title }}</h3>
    <p>{{ copy.summary }}</p>
  </div>
</template>

<style scoped>
.soon {
  padding: 18px 14px;
}
.badge {
  display: inline-flex;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  color: var(--purple);
  border: 1px solid rgba(167, 139, 250, 0.35);
  background: rgba(167, 139, 250, 0.12);
  margin-bottom: 10px;
}
h3 {
  font-size: 14px;
  margin-bottom: 8px;
}
p {
  font-size: 12px;
  color: var(--text-dim);
  line-height: 1.6;
}
</style>
