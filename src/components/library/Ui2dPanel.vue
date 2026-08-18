<script setup lang="ts">
import { UI_KINDS } from '@/data/catalog'
import { useTwinStore } from '@/stores/twin'

const twin = useTwinStore()
const bindHint = '{{Temperature}}'
</script>

<template>
  <div class="lib">
    <p class="hint">2D HUD 叠加在视口上，文本可写 {{ bindHint }} 绑定全局变量。</p>
    <div class="grid">
      <button v-for="item in UI_KINDS" :key="item.kind" class="card" @click="twin.addWidget(item.kind)">
        <div class="name">{{ item.name }}</div>
        <div class="desc">{{ item.desc }}</div>
      </button>
    </div>
    <div class="list">
      <div
        v-for="w in twin.widgets"
        :key="w.id"
        class="row"
        :class="{ on: twin.selectedWidgetId === w.id }"
        @click="twin.selectWidget(w.id)"
      >
        <span>{{ w.name }}</span>
        <button class="btn btn-danger btn-sm" @click.stop="twin.removeWidget(w.id)">删除</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lib { padding: 10px; }
.hint { font-size: 11px; color: var(--text-dim); margin-bottom: 10px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.card {
  text-align: left; padding: 10px; border-radius: 10px;
  background: var(--bg-1); border: 1px solid var(--border);
}
.card:hover { border-color: var(--border-strong); }
.name { font-size: 12px; font-weight: 600; }
.desc { font-size: 10px; color: var(--text-dim); }
.list { margin-top: 10px; display: flex; flex-direction: column; gap: 4px; }
.row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 7px 8px; border-radius: 8px; background: var(--bg-1); font-size: 12px; cursor: pointer;
}
.row.on { border: 1px solid var(--border-strong); }
</style>
