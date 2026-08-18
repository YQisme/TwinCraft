<script setup lang="ts">
import { useAdvancedStore } from '@/stores/advanced'

const adv = useAdvancedStore()
</script>

<template>
  <div class="lib">
    <p class="hint">视频为空 URL 时使用程序化监控画面。音频可用本地文件 URL 或留空播放提示音。</p>
    <div class="row-head">
      <button class="btn btn-primary btn-sm" @click="adv.addMedia('video')">添加视频平面</button>
      <button class="btn btn-ghost btn-sm" @click="adv.addMedia('audio')">添加音频</button>
    </div>
    <div v-for="m in adv.state.media" :key="m.id" class="item">
      <div class="head">
        <span class="tag">{{ m.kind === 'video' ? '视频' : '音频' }}</span>
        <input :value="m.name" @change="adv.patchMedia(m.id, { name: ($event.target as HTMLInputElement).value })" />
        <button class="btn btn-danger btn-sm" @click="adv.removeMedia(m.id)">删</button>
      </div>
      <div class="field">
        <label>URL</label>
        <input :value="m.url" placeholder="https://… 或留空" @change="adv.patchMedia(m.id, { url: ($event.target as HTMLInputElement).value })" />
      </div>
      <div class="vec3-row">
        <input type="number" step="0.1" :value="m.x" @change="adv.patchMedia(m.id, { x: Number(($event.target as HTMLInputElement).value) })" />
        <input type="number" step="0.1" :value="m.y" @change="adv.patchMedia(m.id, { y: Number(($event.target as HTMLInputElement).value) })" />
        <input type="number" step="0.1" :value="m.z" @change="adv.patchMedia(m.id, { z: Number(($event.target as HTMLInputElement).value) })" />
      </div>
      <div class="checks">
        <label><input type="checkbox" :checked="m.playing" @change="adv.patchMedia(m.id, { playing: !m.playing })" />播放</label>
        <label><input type="checkbox" :checked="m.loop" @change="adv.patchMedia(m.id, { loop: !m.loop })" />循环</label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lib { padding: 10px; display: flex; flex-direction: column; gap: 10px; }
.hint { font-size: 11px; color: var(--text-dim); }
.row-head { display: flex; gap: 8px; }
.item { background: var(--bg-1); border: 1px solid var(--border); border-radius: 10px; padding: 8px; display: flex; flex-direction: column; gap: 8px; }
.head { display: flex; gap: 6px; align-items: center; }
.head input { flex: 1; background: var(--bg-0); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
.tag { font-size: 10px; color: var(--primary); border: 1px solid var(--border-strong); border-radius: 999px; padding: 2px 6px; }
.field label { font-size: 11px; color: var(--text-dim); display: block; margin-bottom: 4px; }
.field input, .vec3-row input { width: 100%; background: var(--bg-0); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; }
.vec3-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; }
.checks { display: flex; gap: 12px; font-size: 12px; color: var(--text-dim); }
</style>
