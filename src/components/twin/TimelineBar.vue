<script setup lang="ts">
import { onUnmounted, watch } from 'vue'
import { useAdvancedStore } from '@/stores/advanced'
import { getViewer } from '@/engines/viewerBridge'

const adv = useAdvancedStore()
let raf = 0
let last = 0

function tick(now: number) {
  if (!adv.timelinePlaying) return
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  let t = adv.timelineTime + dt
  if (t >= adv.timelineDuration) t = 0
  adv.timelineTime = t
  getViewer()?.cinematicOrbit(t / Math.max(0.01, adv.timelineDuration))
  raf = requestAnimationFrame(tick)
}

function toggle() {
  adv.timelinePlaying = !adv.timelinePlaying
}

function seek(e: Event) {
  adv.timelineTime = Number((e.target as HTMLInputElement).value)
  getViewer()?.cinematicOrbit(adv.timelineTime / Math.max(0.01, adv.timelineDuration))
}

watch(
  () => adv.timelinePlaying,
  (on) => {
    cancelAnimationFrame(raf)
    if (!on) return
    last = performance.now()
    raf = requestAnimationFrame(tick)
  },
  { immediate: true },
)

onUnmounted(() => cancelAnimationFrame(raf))
</script>

<template>
  <div v-if="adv.showTimeline" class="bar">
    <button class="btn btn-primary btn-sm" @click="toggle">{{ adv.timelinePlaying ? '暂停' : '环绕' }}</button>
    <input
      type="range"
      min="0"
      :max="adv.timelineDuration"
      step="0.05"
      :value="adv.timelineTime"
      @input="seek"
    />
    <span class="t">{{ adv.timelineTime.toFixed(1) }}s / {{ adv.timelineDuration }}s</span>
    <button class="btn btn-ghost btn-sm" @click="adv.showTimeline = false">隐藏</button>
  </div>
</template>

<style scoped>
.bar {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 40px;
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(7, 11, 20, 0.82);
  border: 1px solid var(--border);
  backdrop-filter: blur(8px);
}
.bar input { flex: 1; }
.t { font-size: 11px; color: var(--text-dim); min-width: 88px; }
</style>
