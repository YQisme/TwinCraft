<script setup lang="ts">
import { computed } from 'vue'
import { PHASE2_MENUS } from '@/data/catalog'
import { useEditorStore } from '@/stores/editor'
import GlobalsPanel from './GlobalsPanel.vue'
import SourcePanel from './SourcePanel.vue'
import ScriptPanel from './ScriptPanel.vue'

const editor = useEditorStore()
const item = computed(() => PHASE2_MENUS.find((m) => m.id === editor.phase2Open) ?? null)
const ready = computed(() => item.value && !['lod', 'tiles'].includes(item.value.id))
</script>

<template>
  <div v-if="item" class="mask" @click="editor.closePhase2()">
    <div class="drawer" @click.stop>
      <div class="top">
        <div>
          <div class="badge">{{ ready ? '第二阶段' : '第三阶段' }}</div>
          <h3>{{ item.title }}</h3>
        </div>
        <button class="btn btn-ghost btn-sm" @click="editor.closePhase2()">关闭</button>
      </div>
      <p class="sum">{{ item.summary }}</p>
      <div v-if="ready" class="body">
        <GlobalsPanel v-if="item.id === 'globals'" />
        <SourcePanel v-else-if="item.id === 'sim'" :kinds="['sim']" />
        <SourcePanel v-else-if="item.id === 'api'" :kinds="['http']" />
        <SourcePanel v-else-if="item.id === 'iot'" :kinds="['websocket', 'mqtt']" />
        <ScriptPanel v-else-if="item.id === 'script'" />
      </div>
      <p v-else class="note">第一、二阶段完成后才会做大场景流式加载。当前请用模拟数据或 HTTP 调试业务逻辑。</p>
    </div>
  </div>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(0, 0, 0, 0.45);
  display: grid;
  place-items: center;
}
.drawer {
  width: min(720px, calc(100vw - 32px));
  max-height: min(82vh, 760px);
  overflow: auto;
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px 18px 18px;
  box-shadow: var(--shadow);
}
.top { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.badge {
  display: inline-flex; padding: 2px 8px; border-radius: 999px; font-size: 10px;
  color: var(--purple); border: 1px solid rgba(167, 139, 250, 0.35); margin-bottom: 6px;
}
h3 { margin-bottom: 4px; }
.sum { font-size: 12px; color: var(--text-dim); margin: 8px 0 12px; }
.body { min-height: 200px; }
.note { font-size: 12px; color: var(--text-dim); line-height: 1.6; }
</style>
