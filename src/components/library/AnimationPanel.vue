<script setup lang="ts">
import { useTwinStore } from '@/stores/twin'
import { useSceneStore } from '@/stores/scene'
import { playAnimation, stopAnimation } from '@/runtime/twinRuntime'
import type { AnimProperty } from '@/types/twin'

const twin = useTwinStore()
const scene = useSceneStore()
</script>

<template>
  <div class="lib">
    <div class="row-head">
      <span>位置 / 旋转 / 缩放 / 透明度</span>
      <button class="btn btn-primary btn-sm" @click="twin.addAnimation()">添加</button>
    </div>
    <div v-for="clip in twin.animations" :key="clip.id" class="card">
      <div class="head">
        <input :value="clip.name" @change="twin.patchAnimation(clip.id, { name: ($event.target as HTMLInputElement).value })" />
        <button class="btn btn-ghost btn-sm" @click="playAnimation(clip.id)">播放</button>
        <button class="btn btn-ghost btn-sm" @click="stopAnimation(clip.id)">暂停</button>
        <button class="btn btn-danger btn-sm" @click="twin.removeAnimation(clip.id)">删</button>
      </div>
      <div class="field">
        <label>对象</label>
        <select :value="clip.targetId" @change="twin.patchAnimation(clip.id, { targetId: ($event.target as HTMLSelectElement).value })">
          <option v-for="n in Object.values(scene.nodes)" :key="n.id" :value="n.id">{{ n.name }}</option>
        </select>
      </div>
      <div class="vec3-row" style="grid-template-columns: 1fr 70px 1fr">
        <select :value="clip.property" @change="twin.patchAnimation(clip.id, { property: ($event.target as HTMLSelectElement).value as AnimProperty })">
          <option value="position">位置</option>
          <option value="rotation">旋转</option>
          <option value="scale">缩放</option>
          <option value="opacity">透明度</option>
        </select>
        <select :value="clip.axis" @change="twin.patchAnimation(clip.id, { axis: ($event.target as HTMLSelectElement).value as 'x' | 'y' | 'z' })">
          <option value="x">X</option>
          <option value="y">Y</option>
          <option value="z">Z</option>
        </select>
        <label class="mini"><input type="checkbox" :checked="clip.loop" @change="twin.patchAnimation(clip.id, { loop: !clip.loop })" />循环</label>
      </div>
      <div class="vec3-row">
        <input type="number" :value="clip.from" @change="twin.patchAnimation(clip.id, { from: Number(($event.target as HTMLInputElement).value) })" />
        <input type="number" :value="clip.to" @change="twin.patchAnimation(clip.id, { to: Number(($event.target as HTMLInputElement).value) })" />
        <input type="number" step="0.1" :value="clip.duration" @change="twin.patchAnimation(clip.id, { duration: Number(($event.target as HTMLInputElement).value) })" />
      </div>
      <label class="mini"><input type="checkbox" :checked="clip.autoPlay" @change="twin.patchAnimation(clip.id, { autoPlay: !clip.autoPlay })" />预览时自动播放</label>
    </div>
    <p class="hint">例如风机：Rotation Y，0° → 360°，循环 2.4 秒。</p>
  </div>
</template>

<style scoped>
.lib { padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.row-head { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; }
.card { padding: 8px; border-radius: 10px; background: var(--bg-1); border: 1px solid var(--border); display: flex; flex-direction: column; gap: 6px; }
.head { display: flex; gap: 4px; }
.head input { flex: 1; background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
.field select, .vec3-row input, .vec3-row select {
  background: var(--bg-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px; font-size: 12px; width: 100%;
}
.mini { font-size: 11px; color: var(--text-dim); display: flex; gap: 4px; align-items: center; }
.hint { font-size: 11px; color: var(--text-dim); }
</style>
