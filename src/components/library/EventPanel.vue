<script setup lang="ts">
import { useTwinStore } from '@/stores/twin'
import { useSceneStore } from '@/stores/scene'
import { playAnimation, stopAnimation } from '@/runtime/twinRuntime'
import type { ActionType, EventTrigger } from '@/types/twin'

const twin = useTwinStore()
const scene = useSceneStore()

const triggers: Array<{ id: EventTrigger; name: string }> = [
  { id: 'click', name: '点击' },
  { id: 'dblclick', name: '双击' },
  { id: 'hover', name: '移入' },
  { id: 'leave', name: '移出' },
  { id: 'data', name: '数据变化' },
  { id: 'timer', name: '定时' },
]

const actions: Array<{ id: ActionType; name: string }> = [
  { id: 'setColor', name: '改颜色' },
  { id: 'setVisible', name: '显隐' },
  { id: 'playAnimation', name: '播放动画' },
  { id: 'stopAnimation', name: '停止动画' },
  { id: 'alarm', name: '告警' },
  { id: 'setVariable', name: '写变量' },
  { id: 'runScript', name: '跑脚本' },
]

function nodeOptions() {
  return Object.values(scene.nodes)
}
</script>

<template>
  <div class="lib">
    <div class="row-head">
      <span>Event → Condition → Action</span>
      <button class="btn btn-primary btn-sm" @click="twin.addEvent('click')">添加</button>
    </div>
    <div v-for="ev in twin.events" :key="ev.id" class="card">
      <div class="head">
        <input :value="ev.name" @change="twin.patchEvent(ev.id, { name: ($event.target as HTMLInputElement).value })" />
        <label class="mini"><input type="checkbox" :checked="ev.enabled" @change="twin.patchEvent(ev.id, { enabled: !ev.enabled })" />启用</label>
        <button class="btn btn-danger btn-sm" @click="twin.removeEvent(ev.id)">删</button>
      </div>
      <div class="field">
        <label>触发</label>
        <select :value="ev.trigger" @change="twin.patchEvent(ev.id, { trigger: ($event.target as HTMLSelectElement).value as EventTrigger })">
          <option v-for="t in triggers" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </div>
      <div v-if="['click','dblclick','hover','leave'].includes(ev.trigger)" class="field">
        <label>对象 / 2D</label>
        <select :value="ev.nodeId" @change="twin.patchEvent(ev.id, { nodeId: ($event.target as HTMLSelectElement).value })">
          <option value="">选择</option>
          <option v-for="n in nodeOptions()" :key="n.id" :value="n.id">{{ n.name }}</option>
          <option v-for="w in twin.widgets" :key="w.id" :value="w.id">UI · {{ w.name }}</option>
        </select>
      </div>
      <div v-if="ev.trigger === 'data'" class="field">
        <label>监听变量</label>
        <select :value="ev.variableId" @change="twin.patchEvent(ev.id, { variableId: ($event.target as HTMLSelectElement).value })">
          <option v-for="v in twin.variables" :key="v.id" :value="v.id">{{ v.name }}</option>
        </select>
      </div>
      <div v-if="ev.trigger === 'timer'" class="field">
        <label>间隔 ms</label>
        <input type="number" :value="ev.intervalMs" @change="twin.patchEvent(ev.id, { intervalMs: Number(($event.target as HTMLInputElement).value) })" />
      </div>
      <div class="sub">条件</div>
      <div v-for="(c, i) in ev.conditions" :key="i" class="cond">
        <select :value="c.variableId" @change="c.variableId = ($event.target as HTMLSelectElement).value; twin.patchEvent(ev.id, { conditions: ev.conditions })">
          <option v-for="v in twin.variables" :key="v.id" :value="v.id">{{ v.name }}</option>
        </select>
        <select :value="c.operator" @change="c.operator = ($event.target as HTMLSelectElement).value as typeof c.operator; twin.patchEvent(ev.id, { conditions: ev.conditions })">
          <option value="gt">&gt;</option>
          <option value="gte">&gt;=</option>
          <option value="lt">&lt;</option>
          <option value="lte">&lt;=</option>
          <option value="eq">=</option>
          <option value="neq">≠</option>
        </select>
        <input :value="c.value" @change="c.value = ($event.target as HTMLInputElement).value; twin.patchEvent(ev.id, { conditions: ev.conditions })" />
      </div>
      <button class="btn btn-ghost btn-sm" @click="twin.addCondition(ev.id)">+ 条件</button>
      <div class="sub">动作</div>
      <div v-for="(a, i) in ev.actions" :key="i" class="act">
        <select :value="a.type" @change="a.type = ($event.target as HTMLSelectElement).value as ActionType; twin.patchEvent(ev.id, { actions: ev.actions })">
          <option v-for="x in actions" :key="x.id" :value="x.id">{{ x.name }}</option>
        </select>
        <select v-if="a.type === 'setColor' || a.type === 'setVisible' && a.targetKind !== 'ui'" :value="a.nodeId || a.targetId" @change="a.nodeId = ($event.target as HTMLSelectElement).value; a.targetId = a.nodeId; twin.patchEvent(ev.id, { actions: ev.actions })">
          <option v-for="n in nodeOptions()" :key="n.id" :value="n.id">{{ n.name }}</option>
        </select>
        <input v-if="a.type === 'setColor'" type="color" :value="a.color" @input="a.color = ($event.target as HTMLInputElement).value; twin.patchEvent(ev.id, { actions: ev.actions })" />
        <input v-if="a.type === 'alarm'" :value="a.message" @change="a.message = ($event.target as HTMLInputElement).value; twin.patchEvent(ev.id, { actions: ev.actions })" />
        <select v-if="a.type === 'playAnimation' || a.type === 'stopAnimation'" :value="a.animationId" @change="a.animationId = ($event.target as HTMLSelectElement).value; twin.patchEvent(ev.id, { actions: ev.actions })">
          <option v-for="an in twin.animations" :key="an.id" :value="an.id">{{ an.name }}</option>
        </select>
        <select v-if="a.type === 'setVisible'" :value="a.targetKind" @change="a.targetKind = ($event.target as HTMLSelectElement).value as 'node' | 'ui'; twin.patchEvent(ev.id, { actions: ev.actions })">
          <option value="node">3D</option>
          <option value="ui">UI</option>
        </select>
        <select v-if="a.type === 'setVisible' && a.targetKind === 'ui'" :value="a.targetId" @change="a.targetId = ($event.target as HTMLSelectElement).value; twin.patchEvent(ev.id, { actions: ev.actions })">
          <option v-for="w in twin.widgets" :key="w.id" :value="w.id">{{ w.name }}</option>
        </select>
      </div>
      <button class="btn btn-ghost btn-sm" @click="twin.addAction(ev.id)">+ 动作</button>
    </div>
    <div v-if="!twin.events.length" class="empty">还没有事件。例如：温度 &gt; 80 → 水泵变红 → 显示报警。</div>
    <div class="hint">预览模式下点击才会触发 3D/按钮事件；数据事件在数据运行时生效。</div>
    <div class="ops" v-if="twin.animations[0]">
      <button class="btn btn-ghost btn-sm" @click="playAnimation(twin.animations[0].id)">试播第一条动画</button>
      <button class="btn btn-ghost btn-sm" @click="stopAnimation(twin.animations[0].id)">停止</button>
    </div>
  </div>
</template>

<style scoped>
.lib { padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.row-head { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 600; }
.card { padding: 8px; border-radius: 10px; background: var(--bg-1); border: 1px solid var(--border); display: flex; flex-direction: column; gap: 6px; }
.head { display: flex; gap: 6px; align-items: center; }
.head input { flex: 1; background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
.mini { font-size: 11px; color: var(--text-dim); display: flex; gap: 4px; align-items: center; }
.sub { font-size: 11px; color: var(--primary); }
.cond, .act { display: grid; grid-template-columns: 1fr 64px 1fr; gap: 4px; }
.act { grid-template-columns: 1fr 1fr; }
.field input, .field select, .cond select, .cond input, .act select, .act input {
  background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px; font-size: 11px; width: 100%;
}
.empty, .hint { font-size: 11px; color: var(--text-dim); }
.ops { display: flex; gap: 6px; }
</style>
