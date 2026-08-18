<script setup lang="ts">
import { useAdvancedStore } from '@/stores/advanced'
import type { ParticleKind } from '@/types/advanced'

const adv = useAdvancedStore()
const kinds: Array<{ kind: ParticleKind; name: string; desc: string }> = [
  { kind: 'smoke', name: '烟雾', desc: '设备排烟' },
  { kind: 'spark', name: '火花', desc: '电焊 / 故障' },
  { kind: 'snow', name: '雪', desc: '环境飘落' },
  { kind: 'fire', name: '火焰', desc: '火点示意' },
]
</script>

<template>
  <div class="lib">
    <p class="hint">粒子不进入场景树，预览与编辑均可看到。位置可在列表中微调。</p>
    <div class="grid">
      <button v-for="item in kinds" :key="item.kind" class="card" @click="adv.addParticle(item.kind)">
        <div class="name">{{ item.name }}</div>
        <div class="desc">{{ item.desc }}</div>
      </button>
    </div>
    <div v-for="p in adv.state.particles" :key="p.id" class="item">
      <div class="head">
        <input :value="p.name" @change="adv.patchParticle(p.id, { name: ($event.target as HTMLInputElement).value })" />
        <label class="mini"><input type="checkbox" :checked="p.enabled" @change="adv.patchParticle(p.id, { enabled: !p.enabled })" />开</label>
        <button class="btn btn-danger btn-sm" @click="adv.removeParticle(p.id)">删</button>
      </div>
      <div class="vec3-row">
        <input type="number" step="0.1" :value="p.x" @change="adv.patchParticle(p.id, { x: Number(($event.target as HTMLInputElement).value) })" />
        <input type="number" step="0.1" :value="p.y" @change="adv.patchParticle(p.id, { y: Number(($event.target as HTMLInputElement).value) })" />
        <input type="number" step="0.1" :value="p.z" @change="adv.patchParticle(p.id, { z: Number(($event.target as HTMLInputElement).value) })" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.lib { padding: 10px; display: flex; flex-direction: column; gap: 10px; }
.hint { font-size: 11px; color: var(--text-dim); }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.card { text-align: left; padding: 10px; border-radius: 10px; background: var(--bg-1); border: 1px solid var(--border); }
.card:hover { border-color: var(--border-strong); }
.name { font-size: 12px; font-weight: 600; }
.desc { font-size: 10px; color: var(--text-dim); }
.item { background: var(--bg-1); border: 1px solid var(--border); border-radius: 10px; padding: 8px; }
.head { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; }
.head input { flex: 1; background: var(--bg-0); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
.mini { font-size: 11px; color: var(--text-dim); display: flex; gap: 4px; align-items: center; }
.vec3-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; }
.vec3-row input { width: 100%; background: var(--bg-0); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
</style>
