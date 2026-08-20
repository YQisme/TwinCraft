<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getViewer } from '@/engines/viewerBridge'
import { useWorkspaceStore } from '@/stores/workspace'
import type { ViewportShadingMode } from '@/types'

const workspace = useWorkspaceStore()

const modes: { id: ViewportShadingMode; label: string; desc: string }[] = [
  { id: 'wireframe', label: '线框', desc: '观察拓扑布线' },
  { id: 'solid', label: '实体', desc: '简单光照实体' },
  { id: 'material', label: '材质预览', desc: '环境光预览材质纹理（默认）' },
  { id: 'rendered', label: '渲染预览', desc: '场景真实灯光与后期' },
]

const open = ref(false)
const shadingMode = ref<ViewportShadingMode>(getViewer()?.getShadingMode() ?? 'material')
const current = computed(() => modes.find((m) => m.id === shadingMode.value) ?? modes[2])

function setMode(mode: ViewportShadingMode) {
  getViewer()?.setShadingMode(mode)
  shadingMode.value = mode
  open.value = false
}

function toggleXray() {
  const on = getViewer()?.toggleXray() ?? false
  workspace.xrayEnabled = on
}

function toggle() {
  open.value = !open.value
  if (open.value) {
    shadingMode.value = getViewer()?.getShadingMode() ?? 'material'
    workspace.xrayEnabled = getViewer()?.isXray() ?? false
  }
}

function onDocPointerDown(e: PointerEvent) {
  const el = rootEl.value
  if (!el || el.contains(e.target as Node)) return
  open.value = false
}

const rootEl = ref<HTMLElement | null>(null)

onMounted(() => {
  workspace.xrayEnabled = getViewer()?.isXray() ?? false
  window.addEventListener('pointerdown', onDocPointerDown, true)
})
onUnmounted(() => window.removeEventListener('pointerdown', onDocPointerDown, true))
</script>

<template>
  <div ref="rootEl" class="shading-dd">
    <button
      type="button"
      class="trigger"
      :title="`${current.label} — ${current.desc}`"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <span class="ico" :data-mode="current.id">
        <svg v-if="current.id === 'wireframe'" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.4" />
          <ellipse cx="12" cy="12" rx="3.2" ry="8" fill="none" stroke="currentColor" stroke-width="1.15" />
          <path d="M4.2 12 H19.8 M6.2 7.2 H17.8 M6.2 16.8 H17.8" fill="none" stroke="currentColor" stroke-width="1.05" />
        </svg>
        <svg v-else-if="current.id === 'solid'" viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <radialGradient id="ddSolid" cx="38%" cy="32%" r="60%">
              <stop offset="0%" stop-color="#e8eef6" />
              <stop offset="55%" stop-color="#9aa7b8" />
              <stop offset="100%" stop-color="#4b5565" />
            </radialGradient>
          </defs>
          <circle cx="12" cy="12" r="8" fill="url(#ddSolid)" />
          <circle cx="12" cy="12" r="8" fill="none" stroke="rgba(0,0,0,0.28)" stroke-width="1" />
        </svg>
        <svg v-else-if="current.id === 'material'" viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <pattern id="ddMatCheck" width="4" height="4" patternUnits="userSpaceOnUse">
              <rect width="4" height="4" fill="#38bdf8" />
              <rect width="2" height="2" fill="#f472b6" />
              <rect x="2" y="2" width="2" height="2" fill="#f472b6" />
            </pattern>
            <radialGradient id="ddMatLit" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55" />
              <stop offset="45%" stop-color="#ffffff" stop-opacity="0.08" />
              <stop offset="100%" stop-color="#000000" stop-opacity="0.35" />
            </radialGradient>
            <clipPath id="ddMatClip">
              <circle cx="12" cy="12" r="8" />
            </clipPath>
          </defs>
          <circle cx="12" cy="12" r="8" fill="url(#ddMatCheck)" clip-path="url(#ddMatClip)" />
          <circle cx="12" cy="12" r="8" fill="url(#ddMatLit)" />
          <circle cx="12" cy="12" r="8" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="1" />
        </svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <radialGradient id="ddRend" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="22%" stop-color="#7dd3fc" />
              <stop offset="55%" stop-color="#0284c7" />
              <stop offset="100%" stop-color="#0c4a6e" />
            </radialGradient>
          </defs>
          <circle cx="12" cy="12" r="8" fill="url(#ddRend)" />
          <circle cx="9.2" cy="8.6" r="2.1" fill="#ffffff" opacity="0.55" />
          <circle cx="12" cy="12" r="8" fill="none" stroke="rgba(0,0,0,0.28)" stroke-width="1" />
        </svg>
      </span>
      <span class="label">{{ current.label }}</span>
      <span v-if="workspace.xrayEnabled" class="xray-tag">半透</span>
      <span class="caret" aria-hidden="true">▾</span>
    </button>

    <div v-if="open" class="menu" role="listbox" aria-label="着色模式">
      <button
        v-for="m in modes"
        :key="m.id"
        type="button"
        class="item"
        :class="{ on: shadingMode === m.id }"
        role="option"
        :aria-selected="shadingMode === m.id"
        @click="setMode(m.id)"
      >
        <span class="ico" :data-mode="m.id">
          <svg v-if="m.id === 'wireframe'" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.4" />
            <ellipse cx="12" cy="12" rx="3.2" ry="8" fill="none" stroke="currentColor" stroke-width="1.15" />
            <path d="M4.2 12 H19.8 M6.2 7.2 H17.8 M6.2 16.8 H17.8" fill="none" stroke="currentColor" stroke-width="1.05" />
          </svg>
          <svg v-else-if="m.id === 'solid'" viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <radialGradient :id="`mSolid-${m.id}`" cx="38%" cy="32%" r="60%">
                <stop offset="0%" stop-color="#e8eef6" />
                <stop offset="55%" stop-color="#9aa7b8" />
                <stop offset="100%" stop-color="#4b5565" />
              </radialGradient>
            </defs>
            <circle cx="12" cy="12" r="8" :fill="`url(#mSolid-${m.id})`" />
            <circle cx="12" cy="12" r="8" fill="none" stroke="rgba(0,0,0,0.28)" stroke-width="1" />
          </svg>
          <svg v-else-if="m.id === 'material'" viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <pattern :id="`mCheck-${m.id}`" width="4" height="4" patternUnits="userSpaceOnUse">
                <rect width="4" height="4" fill="#38bdf8" />
                <rect width="2" height="2" fill="#f472b6" />
                <rect x="2" y="2" width="2" height="2" fill="#f472b6" />
              </pattern>
              <radialGradient :id="`mLit-${m.id}`" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55" />
                <stop offset="45%" stop-color="#ffffff" stop-opacity="0.08" />
                <stop offset="100%" stop-color="#000000" stop-opacity="0.35" />
              </radialGradient>
              <clipPath :id="`mClip-${m.id}`">
                <circle cx="12" cy="12" r="8" />
              </clipPath>
            </defs>
            <circle cx="12" cy="12" r="8" :fill="`url(#mCheck-${m.id})`" :clip-path="`url(#mClip-${m.id})`" />
            <circle cx="12" cy="12" r="8" :fill="`url(#mLit-${m.id})`" />
            <circle cx="12" cy="12" r="8" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="1" />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <radialGradient :id="`mRend-${m.id}`" cx="32%" cy="28%" r="70%">
                <stop offset="0%" stop-color="#ffffff" />
                <stop offset="22%" stop-color="#7dd3fc" />
                <stop offset="55%" stop-color="#0284c7" />
                <stop offset="100%" stop-color="#0c4a6e" />
              </radialGradient>
            </defs>
            <circle cx="12" cy="12" r="8" :fill="`url(#mRend-${m.id})`" />
            <circle cx="9.2" cy="8.6" r="2.1" fill="#ffffff" opacity="0.55" />
            <circle cx="12" cy="12" r="8" fill="none" stroke="rgba(0,0,0,0.28)" stroke-width="1" />
          </svg>
        </span>
        <span class="text">
          <span class="name">{{ m.label }}</span>
          <span class="desc">{{ m.desc }}</span>
        </span>
      </button>

      <div class="sep" aria-hidden="true" />

      <button
        type="button"
        class="item"
        :class="{ on: workspace.xrayEnabled }"
        title="半透明模式 (Alt+Z)"
        @click="toggleXray"
      >
        <span class="ico xray-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="8" fill="currentColor" opacity="0.22" />
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.4" />
            <path d="M7 12h10M12 7v10" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.55" />
          </svg>
        </span>
        <span class="text">
          <span class="name">半透明</span>
          <span class="desc">透视遮挡 · Alt+Z</span>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.shading-dd {
  position: absolute;
  top: 10px;
  right: 78px;
  z-index: 7;
}
.trigger {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 8px 0 6px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: rgba(7, 11, 20, 0.78);
  backdrop-filter: blur(8px);
  color: var(--text-dim);
  cursor: pointer;
}
.trigger:hover {
  color: var(--text);
}
.ico {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  color: var(--text-dim);
}
.ico[data-mode='wireframe'] {
  color: var(--primary);
}
.ico svg {
  width: 18px;
  height: 18px;
  display: block;
}
.label {
  font-size: 12px;
  white-space: nowrap;
}
.xray-tag {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 999px;
  color: var(--primary);
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.35);
}
.caret {
  font-size: 10px;
  opacity: 0.7;
  margin-left: 2px;
}
.menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 200px;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: rgba(7, 11, 20, 0.94);
  backdrop-filter: blur(10px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sep {
  height: 1px;
  margin: 4px 6px;
  background: var(--border);
}
.item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-dim);
  cursor: pointer;
  text-align: left;
}
.item:hover {
  background: rgba(148, 163, 184, 0.12);
  color: var(--text);
}
.item.on {
  background: rgba(56, 189, 248, 0.16);
  color: var(--primary);
}
.xray-ico {
  color: var(--primary);
}
.text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.name {
  font-size: 12px;
  line-height: 1.2;
}
.desc {
  font-size: 10px;
  opacity: 0.65;
  line-height: 1.2;
}
.item.on .desc {
  opacity: 0.8;
}
</style>
