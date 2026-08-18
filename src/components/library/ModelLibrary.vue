<script setup lang="ts">
import { MODEL_LIBRARY } from '@/data/catalog'
import { useSceneStore } from '@/stores/scene'

const scene = useSceneStore()

function add(id: string) {
  scene.addLibraryModel(id)
}

function onDragStart(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-library', id)
  e.dataTransfer?.setData('text/plain', `library:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}
</script>

<template>
  <div class="lib">
    <p class="hint">点击添加，或拖到场景中生成对象</p>
    <div class="group-title">设备</div>
    <div class="grid">
      <button
        v-for="item in MODEL_LIBRARY"
        :key="item.id"
        class="card"
        draggable="true"
        @click="add(item.id)"
        @dragstart="onDragStart(item.id, $event)"
      >
        <span class="swatch" :style="{ background: item.color }" />
        <span class="name">{{ item.name }}</span>
        <span class="desc">{{ item.desc }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
  margin-bottom: 10px;
}
.group-title {
  font-size: 11px;
  color: var(--primary);
  margin-bottom: 8px;
  font-weight: 600;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.card {
  text-align: left;
  padding: 10px 8px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  display: grid;
  gap: 2px;
  cursor: grab;
}
.card:hover {
  border-color: var(--border-strong);
  background: rgba(56, 189, 248, 0.08);
}
.swatch {
  width: 100%;
  height: 28px;
  border-radius: 6px;
  margin-bottom: 4px;
}
.name {
  font-size: 12px;
  font-weight: 600;
}
.desc {
  font-size: 10px;
  color: var(--text-dim);
}
</style>
