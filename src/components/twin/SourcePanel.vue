<script setup lang="ts">
import { computed } from 'vue'
import { useTwinStore } from '@/stores/twin'
import type { DataSourceKind } from '@/types/twin'

const props = defineProps<{ kinds: DataSourceKind[] }>()
const twin = useTwinStore()
const list = computed(() => twin.sources.filter((s) => props.kinds.includes(s.kind)))

function add() {
  twin.addSource(props.kinds[0])
}
</script>

<template>
  <div class="pane">
    <div class="row-head">
      <span>数据源 → DataAdapter → 全局变量，不直接连 3D</span>
      <button class="btn btn-primary btn-sm" @click="add">添加</button>
    </div>
    <div v-for="s in list" :key="s.id" class="card">
      <div class="head">
        <input :value="s.name" @change="twin.patchSource(s.id, { name: ($event.target as HTMLInputElement).value })" />
        <select v-if="kinds.length > 1" :value="s.kind" @change="twin.patchSource(s.id, { kind: ($event.target as HTMLSelectElement).value as DataSourceKind })">
          <option v-for="k in kinds" :key="k" :value="k">{{ k }}</option>
        </select>
        <span class="tag" :class="twin.sourceStatus[s.id] === 'live' ? 'tag-success' : ''">{{ twin.sourceStatus[s.id] || 'idle' }}</span>
        <button class="btn btn-danger btn-sm" @click="twin.removeSource(s.id)">删</button>
      </div>
      <label class="mini"><input type="checkbox" :checked="s.enabled" @change="twin.patchSource(s.id, { enabled: !s.enabled })" />启用</label>
      <template v-if="s.kind === 'sim'">
        <div class="field">
          <label>模式 / 间隔 ms</label>
          <div class="vec3-row" style="grid-template-columns: 1fr 1fr">
            <select :value="s.mode" @change="twin.patchSource(s.id, { mode: ($event.target as HTMLSelectElement).value as typeof s.mode })">
              <option value="sequence">序列</option>
              <option value="sine">正弦</option>
              <option value="random">随机</option>
            </select>
            <input type="number" :value="s.intervalMs" @change="twin.patchSource(s.id, { intervalMs: Number(($event.target as HTMLInputElement).value) })" />
          </div>
        </div>
        <div class="field">
          <label>序列（逗号分隔）</label>
          <input :value="s.sequence.join(',')" @change="twin.patchSource(s.id, { sequence: ($event.target as HTMLInputElement).value.split(',').map(Number).filter((n) => !Number.isNaN(n)) })" />
        </div>
      </template>
      <template v-else>
        <div class="field">
          <label>地址 URL（可用 mock://equipment）</label>
          <input :value="s.url" @change="twin.patchSource(s.id, { url: ($event.target as HTMLInputElement).value })" />
        </div>
        <div v-if="s.kind === 'mqtt'" class="field">
          <label>Topic</label>
          <input :value="s.topic" @change="twin.patchSource(s.id, { topic: ($event.target as HTMLInputElement).value })" />
        </div>
        <div v-if="s.kind === 'http'" class="field">
          <label>轮询 ms</label>
          <input type="number" :value="s.intervalMs" @change="twin.patchSource(s.id, { intervalMs: Number(($event.target as HTMLInputElement).value) })" />
        </div>
      </template>
      <div class="sub">字段映射 path → 变量</div>
      <div v-for="(m, i) in s.mappings" :key="i" class="vec3-row" style="grid-template-columns: 1fr 1fr 40px">
        <input :value="m.path" @change="m.path = ($event.target as HTMLInputElement).value; twin.patchSource(s.id, { mappings: s.mappings })" />
        <select :value="m.variableId" @change="m.variableId = ($event.target as HTMLSelectElement).value; twin.patchSource(s.id, { mappings: s.mappings })">
          <option v-for="v in twin.variables" :key="v.id" :value="v.id">{{ v.name }}</option>
        </select>
        <button class="btn btn-ghost btn-sm" @click="s.mappings.splice(i, 1); twin.patchSource(s.id, { mappings: s.mappings })">×</button>
      </div>
      <button class="btn btn-ghost btn-sm" @click="s.mappings.push({ path: s.kind === 'sim' ? 'value' : 'temperature', variableId: twin.variables[0]?.id ?? '' }); twin.patchSource(s.id, { mappings: s.mappings })">+ 映射</button>
    </div>
    <p v-if="!list.length" class="hint">先在「全局变量」里创建变量，再把数据源字段映射过去。</p>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 8px; }
.row-head { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; }
.card { padding: 8px; border-radius: 10px; background: var(--bg-1); border: 1px solid var(--border); display: flex; flex-direction: column; gap: 6px; }
.head { display: flex; gap: 6px; align-items: center; }
.head input { flex: 1; background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
.head select, .field input, .field select, .vec3-row input, .vec3-row select {
  background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; font-size: 12px;
}
.mini { font-size: 11px; color: var(--text-dim); display: flex; gap: 6px; }
.sub { font-size: 11px; color: var(--primary); }
.hint { font-size: 11px; color: var(--text-dim); }
</style>
