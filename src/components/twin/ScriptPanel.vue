<script setup lang="ts">
import { useTwinStore } from '@/stores/twin'
import { runManualScript } from '@/runtime/twinRuntime'
import type { ScriptRunOn } from '@/types/twin'

const twin = useTwinStore()
</script>

<template>
  <div class="pane">
    <div class="row-head">
      <span>低代码脚本（受限 JS）</span>
      <button class="btn btn-primary btn-sm" @click="twin.addScript()">新建</button>
    </div>
    <div v-for="s in twin.scripts" :key="s.id" class="card">
      <div class="head">
        <input :value="s.name" @change="twin.patchScript(s.id, { name: ($event.target as HTMLInputElement).value })" />
        <select :value="s.runOn" @change="twin.patchScript(s.id, { runOn: ($event.target as HTMLSelectElement).value as ScriptRunOn })">
          <option value="manual">手动</option>
          <option value="data">数据变化</option>
          <option value="preview">进入预览</option>
        </select>
        <button class="btn btn-ghost btn-sm" @click="runManualScript(s.id)">运行</button>
        <button class="btn btn-danger btn-sm" @click="twin.removeScript(s.id)">删</button>
      </div>
      <textarea :value="s.code" rows="8" @change="twin.patchScript(s.id, { code: ($event.target as HTMLTextAreaElement).value })" />
    </div>
    <pre class="hint">可用：Global.Temperature、scene.setColor(id, color)、alarm(msg, level)</pre>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 8px; }
.row-head { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; }
.card { padding: 8px; border-radius: 10px; background: var(--bg-1); border: 1px solid var(--border); display: flex; flex-direction: column; gap: 6px; }
.head { display: flex; gap: 6px; }
.head input { flex: 1; background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
.head select { background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px; }
textarea {
  width: 100%; min-height: 140px; background: #070b14; border: 1px solid var(--border);
  border-radius: 8px; padding: 8px; font-family: Consolas, monospace; font-size: 12px; resize: vertical;
}
.hint { font-size: 11px; color: var(--text-dim); white-space: pre-wrap; }
</style>
