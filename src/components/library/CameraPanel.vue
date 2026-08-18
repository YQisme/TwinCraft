<script setup lang="ts">
import { useSceneStore } from '@/stores/scene'

const scene = useSceneStore()

function add() {
  scene.addCamera()
}

function remove(id: string) {
  scene.removeNode(id)
}

function activate(id: string) {
  scene.setActiveCamera(id)
}
</script>

<template>
  <div class="lib">
    <div class="row-head">
      <span>场景相机</span>
      <button class="btn btn-primary btn-sm" @click="add">添加相机</button>
    </div>
    <p class="hint">编辑时使用轨道相机；预览时使用当前运行相机。</p>
    <div v-for="cam in scene.cameras" :key="cam.id" class="item" :class="{ selected: scene.selectedId === cam.id }">
      <button class="main" @click="scene.select(cam.id)">
        <span>◎ {{ cam.name }}</span>
        <span v-if="scene.settings.activeCameraId === cam.id" class="tag">运行</span>
      </button>
      <div class="ops">
        <button class="btn btn-ghost btn-sm" @click="activate(cam.id)">设为当前</button>
        <button class="btn btn-danger btn-sm" @click="remove(cam.id)">删除</button>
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
.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
}
.item {
  padding: 8px;
  border-radius: 8px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.item.selected {
  border-color: var(--border-strong);
}
.main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}
.ops {
  display: flex;
  gap: 6px;
}
</style>
