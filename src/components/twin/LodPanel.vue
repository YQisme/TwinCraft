<script setup lang="ts">
import { useAdvancedStore } from '@/stores/advanced'

const adv = useAdvancedStore()
</script>

<template>
  <div class="pane">
    <label class="check">
      <input type="checkbox" :checked="adv.lod.enabled" @change="adv.patchLod({ enabled: !adv.lod.enabled })" />
      启用 LOD
    </label>
    <p class="hint">0–{{ adv.lod.d0 }}m → LOD0（高精度）　{{ adv.lod.d0 }}–{{ adv.lod.d1 }}m → LOD1　更远 → LOD2</p>
    <div class="field">
      <label>LOD0 距离 {{ adv.lod.d0 }}m</label>
      <input type="range" min="5" max="80" :value="adv.lod.d0" @input="adv.patchLod({ d0: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="field">
      <label>LOD1 距离 {{ adv.lod.d1 }}m</label>
      <input type="range" min="20" max="250" :value="adv.lod.d1" @input="adv.patchLod({ d1: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="stat">当前：LOD0 {{ adv.stats.lod0 }} · LOD1 {{ adv.stats.lod1 }} · LOD2 {{ adv.stats.lod2 }}</div>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 10px; }
.check { display: flex; gap: 8px; align-items: center; font-size: 13px; }
.hint, .stat { font-size: 12px; color: var(--text-dim); }
.field label { font-size: 11px; color: var(--text-dim); display: block; margin-bottom: 4px; }
input[type='range'] { width: 100%; }
</style>
