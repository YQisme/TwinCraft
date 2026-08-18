<script setup lang="ts">
import { useTwinStore } from '@/stores/twin'
import { useSceneStore } from '@/stores/scene'
import type { BindProperty, VarType } from '@/types/twin'

const twin = useTwinStore()
const scene = useSceneStore()
const bindHint = '{{Temperature}}'

function onType(id: string, type: VarType) {
  twin.patchVariable(id, {
    type,
    value: type === 'number' ? 0 : type === 'boolean' ? false : '',
  })
}
</script>

<template>
  <div class="pane">
    <div class="row-head">
      <span>场景内任意对象可通过 Global.Name 访问</span>
      <button class="btn btn-primary btn-sm" @click="twin.addVariable('Value', 'number')">添加变量</button>
    </div>
    <div v-for="v in twin.variables" :key="v.id" class="card">
      <div class="head">
        <input :value="v.name" @change="twin.patchVariable(v.id, { name: ($event.target as HTMLInputElement).value.replace(/\s/g, '') })" />
        <select :value="v.type" @change="onType(v.id, ($event.target as HTMLSelectElement).value as VarType)">
          <option value="number">number</option>
          <option value="string">string</option>
          <option value="boolean">boolean</option>
        </select>
        <input class="unit" :value="v.unit" placeholder="单位" @change="twin.patchVariable(v.id, { unit: ($event.target as HTMLInputElement).value })" />
        <button class="btn btn-danger btn-sm" @click="twin.removeVariable(v.id)">删</button>
      </div>
      <div class="val">
        当前值
        <strong>{{ v.value }}{{ v.unit }}</strong>
        <input
          v-if="v.type !== 'boolean'"
          :value="v.value"
          @change="twin.setValue(v.id, v.type === 'number' ? Number(($event.target as HTMLInputElement).value) : ($event.target as HTMLInputElement).value)"
        />
      </div>
    </div>

    <div class="row-head">
      <span>绑定 Binding</span>
      <button
        class="btn btn-ghost btn-sm"
        :disabled="!twin.variables.length"
        @click="twin.addBinding({ variableId: twin.variables[0].id, targetId: scene.selectedId || twin.widgets[0]?.id || '', targetKind: scene.selectedId ? 'node' : 'ui', property: scene.selectedId ? 'color' : 'text' })"
      >
        添加绑定
      </button>
    </div>
    <div v-for="b in twin.bindings" :key="b.id" class="card">
      <div class="vec3-row" style="grid-template-columns: 1fr 1fr 1fr">
        <select :value="b.variableId" @change="twin.patchBinding(b.id, { variableId: ($event.target as HTMLSelectElement).value })">
          <option v-for="v in twin.variables" :key="v.id" :value="v.id">{{ v.name }}</option>
        </select>
        <select :value="b.targetKind" @change="twin.patchBinding(b.id, { targetKind: ($event.target as HTMLSelectElement).value as 'node' | 'ui' })">
          <option value="node">3D</option>
          <option value="ui">UI</option>
        </select>
        <select :value="b.property" @change="twin.patchBinding(b.id, { property: ($event.target as HTMLSelectElement).value as BindProperty })">
          <option value="color">颜色</option>
          <option value="visible">显隐</option>
          <option value="opacity">透明度</option>
          <option value="text">文本</option>
          <option value="progress">进度</option>
        </select>
      </div>
      <select
        :value="b.targetId"
        @change="twin.patchBinding(b.id, { targetId: ($event.target as HTMLSelectElement).value })"
      >
        <option v-if="b.targetKind === 'node'" v-for="n in Object.values(scene.nodes)" :key="n.id" :value="n.id">{{ n.name }}</option>
        <option v-else v-for="w in twin.widgets" :key="w.id" :value="w.id">{{ w.name }}</option>
      </select>
      <div v-if="b.property === 'color'" class="vec3-row">
        <input type="number" :value="b.threshold" @change="twin.patchBinding(b.id, { threshold: Number(($event.target as HTMLInputElement).value) })" />
        <input type="color" :value="b.colorLow" @input="twin.patchBinding(b.id, { colorLow: ($event.target as HTMLInputElement).value })" />
        <input type="color" :value="b.colorHigh" @input="twin.patchBinding(b.id, { colorHigh: ($event.target as HTMLInputElement).value })" />
      </div>
      <button class="btn btn-danger btn-sm" @click="twin.removeBinding(b.id)">删除绑定</button>
    </div>
    <p class="hint">UI 文本：温度：{{ bindHint }}℃ · 颜色绑定可设阈值（默认 80 变红）。</p>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 8px; }
.row-head { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 600; }
.card { padding: 8px; border-radius: 10px; background: var(--bg-1); border: 1px solid var(--border); display: flex; flex-direction: column; gap: 6px; }
.head { display: flex; gap: 6px; }
.head input, .head select, .card select, .val input {
  background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; font-size: 12px;
}
.head input { flex: 1; }
.unit { width: 64px; }
.val { font-size: 12px; color: var(--text-dim); display: flex; gap: 8px; align-items: center; }
.val strong { color: var(--primary); }
.hint { font-size: 11px; color: var(--text-dim); }
</style>
