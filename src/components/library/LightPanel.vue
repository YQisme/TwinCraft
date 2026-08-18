<script setup lang="ts">
import { LIGHT_PRESETS } from '@/data/catalog'
import { useSceneStore } from '@/stores/scene'
import type { LightKind } from '@/types'

const scene = useSceneStore()

function add(kind: LightKind) {
  scene.addLight(kind)
}
</script>

<template>
  <div class="lib">
    <p class="hint">平行光、点光源、聚光灯会真实照亮模型和地面。平行光/聚光灯沿箭头方向照射，可用旋转工具对准目标。环境光在右侧场景参数中调节。</p>
    <button v-for="item in LIGHT_PRESETS" :key="item.kind" class="card" @click="add(item.kind)">
      <div class="name">{{ item.name }}</div>
      <div class="desc">{{ item.desc }}</div>
    </button>
    <div class="list">
      <div v-for="light in scene.lights" :key="light.id" class="row" @click="scene.select(light.id)">
        <span>☀ {{ light.name }}</span>
        <span class="kind">{{ light.light?.kind }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
}
.card {
  text-align: left;
  padding: 10px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
}
.card:hover {
  border-color: var(--border-strong);
}
.name {
  font-size: 13px;
  font-weight: 600;
}
.desc {
  font-size: 11px;
  color: var(--text-dim);
}
.list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
}
.row {
  display: flex;
  justify-content: space-between;
  padding: 8px;
  border-radius: 8px;
  font-size: 12px;
  background: var(--bg-1);
  cursor: pointer;
}
.kind {
  color: var(--text-dim);
  font-size: 10px;
}
</style>
