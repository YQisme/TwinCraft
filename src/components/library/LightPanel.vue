<script setup lang="ts">
import { LIGHT_PRESETS } from '@/data/catalog'
import { useSceneStore } from '@/stores/scene'
import type { LightKind } from '@/types'
import LightKindIcon from './LightKindIcon.vue'

const scene = useSceneStore()
let dragging = false

const KIND_LABEL: Record<LightKind, string> = {
  directional: '平行光',
  point: '点光源',
  spot: '聚光灯',
  hemisphere: '半球光',
}

function add(kind: LightKind) {
  if (dragging) return
  scene.addLight(kind)
}

function onDragStart(kind: LightKind, e: DragEvent) {
  dragging = true
  e.dataTransfer?.setData('application/x-dt-light', kind)
  e.dataTransfer?.setData('text/plain', `light:${kind}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

function onDragEnd() {
  requestAnimationFrame(() => {
    dragging = false
  })
}
</script>

<template>
  <div class="lib">
    <p class="hint">点击添加，或拖到场景中放置。平行光/聚光灯沿箭头方向照射，可用旋转工具对准。半球光按朝向混合天空色与地面色。环境光在右侧场景参数中调节。</p>
    <button
      v-for="item in LIGHT_PRESETS"
      :key="item.kind"
      class="card"
      :class="item.kind"
      :aria-label="`${item.name}：${item.tip}`"
      draggable="true"
      @click="add(item.kind)"
      @dragstart="onDragStart(item.kind, $event)"
      @dragend="onDragEnd"
    >
      <span class="glyph">
        <LightKindIcon :kind="item.kind" />
      </span>
      <span class="meta">
        <span class="name">{{ item.name }}</span>
        <span class="desc">{{ item.desc }}</span>
      </span>
      <span class="tip" role="tooltip">{{ item.tip }}</span>
    </button>
    <div class="list">
      <div v-for="light in scene.lights" :key="light.id" class="row" @click="scene.select(light.id)">
        <span class="row-ico">
          <LightKindIcon :kind="light.light?.kind" />
        </span>
        <span class="row-name">{{ light.name }}</span>
        <span class="kind">{{ KIND_LABEL[light.light?.kind ?? 'point'] }}</span>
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
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  cursor: grab;
}
.card:hover {
  border-color: var(--border-strong);
  z-index: 2;
}
.tip {
  position: absolute;
  left: 10px;
  right: 10px;
  top: calc(100% + 6px);
  z-index: 20;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-0, #0b1220);
  border: 1px solid var(--border-strong);
  color: var(--text);
  font-size: 11px;
  line-height: 1.45;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-2px);
  transition: opacity 0.12s ease, transform 0.12s ease, visibility 0.12s;
  pointer-events: none;
}
.card:hover .tip,
.card:focus-visible .tip {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}
.card.directional:hover {
  background: rgba(251, 191, 36, 0.08);
}
.card.point:hover {
  background: rgba(56, 189, 248, 0.08);
}
.card.spot:hover {
  background: rgba(167, 139, 250, 0.08);
}
.card.hemisphere:hover {
  background: rgba(125, 211, 252, 0.08);
}
.glyph {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  padding: 6px;
  background: var(--bg-2);
}
.card.directional .glyph {
  background: rgba(251, 191, 36, 0.12);
}
.card.point .glyph {
  background: rgba(56, 189, 248, 0.12);
}
.card.spot .glyph {
  background: rgba(167, 139, 250, 0.12);
}
.card.hemisphere .glyph {
  background: rgba(125, 211, 252, 0.12);
}
.meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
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
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  font-size: 12px;
  background: var(--bg-1);
  cursor: pointer;
}
.row-ico {
  width: 18px;
  height: 18px;
  flex: none;
}
.row-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kind {
  color: var(--text-dim);
  font-size: 10px;
}
</style>
