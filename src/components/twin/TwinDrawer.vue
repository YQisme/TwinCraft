<script setup lang="ts">
import { computed } from 'vue'
import { ALL_MENUS } from '@/data/catalog'
import { useEditorStore } from '@/stores/editor'
import GlobalsPanel from './GlobalsPanel.vue'
import SourcePanel from './SourcePanel.vue'
import ScriptPanel from './ScriptPanel.vue'
import LodPanel from './LodPanel.vue'
import TilesPanel from './TilesPanel.vue'
import GisPanel from './GisPanel.vue'
import PerfPanel from './PerfPanel.vue'
import AccessPanel from './AccessPanel.vue'
import PublishPanel from './PublishPanel.vue'
import CollabPanel from '@/components/collab/CollabPanel.vue'

const editor = useEditorStore()
const item = computed(() => ALL_MENUS.find((m) => m.id === editor.phase2Open) ?? null)
const phase3 = computed(() =>
  Boolean(item.value && ['lod', 'tiles', 'gis', 'perf', 'access', 'collab', 'publish'].includes(item.value.id)),
)
</script>

<template>
  <div v-if="item" class="mask" @click="editor.closePhase2()">
    <div class="drawer" @click.stop>
      <div class="top">
        <div>
          <div class="badge">{{ phase3 ? '第三阶段' : '第二阶段' }}</div>
          <h3>{{ item.title }}</h3>
        </div>
        <button class="btn btn-ghost btn-sm" @click="editor.closePhase2()">关闭</button>
      </div>
      <p class="sum">{{ item.summary }}</p>
      <div class="body">
        <GlobalsPanel v-if="item.id === 'globals'" />
        <SourcePanel v-else-if="item.id === 'sim'" :kinds="['sim']" />
        <SourcePanel v-else-if="item.id === 'api'" :kinds="['http']" />
        <SourcePanel v-else-if="item.id === 'iot'" :kinds="['websocket', 'mqtt']" />
        <ScriptPanel v-else-if="item.id === 'script'" />
        <LodPanel v-else-if="item.id === 'lod'" />
        <TilesPanel v-else-if="item.id === 'tiles'" />
        <GisPanel v-else-if="item.id === 'gis'" />
        <PerfPanel v-else-if="item.id === 'perf'" />
        <AccessPanel v-else-if="item.id === 'access'" />
        <PublishPanel v-else-if="item.id === 'publish'" />
        <CollabPanel v-else-if="item.id === 'collab'" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(7, 11, 20, 0.55);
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
</style>
