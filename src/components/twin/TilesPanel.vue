<script setup lang="ts">
import { useAdvancedStore } from '@/stores/advanced'

const adv = useAdvancedStore()
</script>

<template>
  <div class="pane">
    <label class="check">
      <input type="checkbox" :checked="adv.tiles.enabled" @change="adv.patchTiles({ enabled: !adv.tiles.enabled })" />
      启用 3D Tiles 流式加载
    </label>
    <p class="hint">仅加载视锥内且距离小于阈值的地块，飞出视野即卸载。</p>
    <div class="field">
      <label>网格 {{ adv.tiles.grid }} × {{ adv.tiles.grid }}</label>
      <input type="range" min="4" max="20" :value="adv.tiles.grid" @input="adv.patchTiles({ grid: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="field">
      <label>地块边长 {{ adv.tiles.tileSize }}m</label>
      <input type="range" min="4" max="16" :value="adv.tiles.tileSize" @input="adv.patchTiles({ tileSize: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="field">
      <label>加载距离 {{ adv.tiles.loadDistance }}m</label>
      <input type="range" min="16" max="120" :value="adv.tiles.loadDistance" @input="adv.patchTiles({ loadDistance: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="stat">已加载 {{ adv.stats.tilesLoaded }} / {{ adv.stats.tilesTotal }} 瓦片</div>
    <button class="btn btn-primary btn-sm" @click="adv.patchTiles({ enabled: true, originZ: -36 })">在工厂后方生成园区</button>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 10px; }
.check { display: flex; gap: 8px; align-items: center; font-size: 13px; }
.hint, .stat { font-size: 12px; color: var(--text-dim); }
.field label { font-size: 11px; color: var(--text-dim); display: block; margin-bottom: 4px; }
input[type='range'] { width: 100%; }
</style>
