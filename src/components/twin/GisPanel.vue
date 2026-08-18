<script setup lang="ts">
import { computed } from 'vue'
import { useAdvancedStore } from '@/stores/advanced'
import { getViewer } from '@/engines/viewerBridge'

const adv = useAdvancedStore()
const geo = computed(() => {
  const cam = getViewer()?.orbitCamera
  if (!cam) return adv.worldToGeo(0, 0)
  return adv.worldToGeo(cam.position.x, cam.position.z)
})
</script>

<template>
  <div class="pane">
    <label class="check">
      <input type="checkbox" :checked="adv.gis.enabled" @change="adv.patchGis({ enabled: !adv.gis.enabled })" />
      启用 GIS 原点
    </label>
    <div class="field">
      <label>纬度</label>
      <input type="number" step="0.0001" :value="adv.gis.latitude" @change="adv.patchGis({ latitude: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="field">
      <label>经度</label>
      <input type="number" step="0.0001" :value="adv.gis.longitude" @change="adv.patchGis({ longitude: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="field">
      <label>米 / 单位 {{ adv.gis.metersPerUnit }}</label>
      <input type="range" min="0.5" max="10" step="0.5" :value="adv.gis.metersPerUnit" @input="adv.patchGis({ metersPerUnit: Number(($event.target as HTMLInputElement).value) })" />
    </div>
    <div class="stat">相机地理坐标：{{ geo.lat.toFixed(5) }}, {{ geo.lng.toFixed(5) }}</div>
    <p class="hint">默认原点为上海。局部 +Z 为北，+X 为东。</p>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 10px; }
.check { display: flex; gap: 8px; align-items: center; }
.field label { font-size: 11px; color: var(--text-dim); display: block; margin-bottom: 4px; }
.field input { width: 100%; background: var(--bg-1); border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; }
.stat, .hint { font-size: 12px; color: var(--text-dim); }
</style>
