<script setup lang="ts">
import { useSceneStore } from '@/stores/scene'
import type { SkyboxPreset } from '@/types'

const scene = useSceneStore()

const presets: Array<{ id: SkyboxPreset; name: string }> = [
  { id: 'none', name: '关闭' },
  { id: 'industrial', name: '工业蓝' },
  { id: 'studio', name: '摄影棚' },
  { id: 'dusk', name: '黄昏' },
  { id: 'color', name: '纯色' },
]
</script>

<template>
  <div class="lib">
    <p class="hint">第一阶段特效：天空盒、雾、Bloom、环境光。细节在右侧场景参数中调节。</p>

    <div class="field">
      <label>天空盒</label>
      <div class="chips">
        <button
          v-for="p in presets"
          :key="p.id"
          class="chip"
          :class="{ active: scene.settings.skybox === p.id }"
          @click="scene.updateSettings({ skybox: p.id })"
        >
          {{ p.name }}
        </button>
      </div>
    </div>

    <label class="check">
      <input
        type="checkbox"
        :checked="scene.settings.fogEnabled"
        @change="scene.updateSettings({ fogEnabled: !scene.settings.fogEnabled })"
      />
      雾 Fog
    </label>
    <label class="check">
      <input
        type="checkbox"
        :checked="scene.settings.bloomEnabled"
        @change="scene.updateSettings({ bloomEnabled: !scene.settings.bloomEnabled })"
      />
      Bloom 辉光
    </label>

    <div class="field">
      <label>环境光强度 {{ scene.settings.ambientIntensity.toFixed(2) }}</label>
      <input
        type="range"
        min="0"
        max="2"
        step="0.05"
        :value="scene.settings.ambientIntensity"
        @input="scene.updateSettings({ ambientIntensity: Number(($event.target as HTMLInputElement).value) })"
      />
    </div>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 11px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  color: var(--text-dim);
}
.chip.active {
  color: var(--primary);
  border-color: var(--border-strong);
  background: rgba(56, 189, 248, 0.12);
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-dim);
}
</style>
