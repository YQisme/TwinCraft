<script setup lang="ts">
import { useAdvancedStore } from '@/stores/advanced'

const adv = useAdvancedStore()
</script>

<template>
  <div class="pane">
    <label class="check">
      <input type="checkbox" :checked="adv.showPerf" @change="adv.showPerf = !adv.showPerf" />
      视口叠加性能条
    </label>
    <div class="grid">
      <div><span>FPS</span><strong>{{ adv.stats.fps }}</strong></div>
      <div><span>DrawCall</span><strong>{{ adv.stats.calls }}</strong></div>
      <div><span>三角面</span><strong>{{ adv.stats.triangles.toLocaleString() }}</strong></div>
      <div><span>几何</span><strong>{{ adv.stats.geometries }}</strong></div>
      <div><span>纹理</span><strong>{{ adv.stats.textures }}</strong></div>
      <div><span>瓦片</span><strong>{{ adv.stats.tilesLoaded }}/{{ adv.stats.tilesTotal }}</strong></div>
    </div>
    <p class="hint">LOD {{ adv.stats.lod0 }}/{{ adv.stats.lod1 }}/{{ adv.stats.lod2 }} · 远距请开 LOD + 3D Tiles，并关掉阴影。</p>
    <label class="check">
      <input type="checkbox" :checked="adv.state.post.shadows" @change="adv.patchPost({ shadows: !adv.state.post.shadows })" />
      阴影
    </label>
    <label class="check">
      <input type="checkbox" :checked="adv.state.post.fxaa" @change="adv.patchPost({ fxaa: !adv.state.post.fxaa })" />
      FXAA 抗锯齿
    </label>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 10px; }
.grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
.grid > div { background: var(--bg-1); border: 1px solid var(--border); border-radius: 8px; padding: 8px; }
.grid span { display: block; font-size: 10px; color: var(--text-dim); }
.grid strong { font-size: 16px; }
.check { display: flex; gap: 8px; align-items: center; font-size: 12px; }
.hint { font-size: 12px; color: var(--text-dim); }
</style>
