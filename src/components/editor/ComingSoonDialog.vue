<script setup lang="ts">
import { computed } from 'vue'
import { PHASE2_MENUS } from '@/data/catalog'
import { useEditorStore } from '@/stores/editor'

const editor = useEditorStore()
const item = computed(() => PHASE2_MENUS.find((m) => m.id === editor.phase2Open) ?? null)
</script>

<template>
  <div v-if="item" class="mask" @click="editor.closePhase2()">
    <div class="dialog" @click.stop>
      <div class="badge">后续阶段</div>
      <h3>{{ item.title }}</h3>
      <p>{{ item.summary }}</p>
      <p class="note">第一阶段先完成场景、模型、相机、灯光、材质、天空盒与预览。数据驱动将在第二阶段接入。</p>
      <button class="btn btn-primary" @click="editor.closePhase2()">知道了</button>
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
.dialog {
  width: min(420px, calc(100vw - 32px));
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px;
  box-shadow: var(--shadow);
}
.badge {
  display: inline-flex;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  color: var(--purple);
  border: 1px solid rgba(167, 139, 250, 0.35);
  margin-bottom: 10px;
}
h3 {
  margin-bottom: 8px;
}
p {
  font-size: 13px;
  color: var(--text-dim);
  line-height: 1.6;
  margin-bottom: 10px;
}
.note {
  font-size: 12px;
}
</style>
