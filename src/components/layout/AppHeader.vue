<script setup lang="ts">
import { computed } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import { useVersionStore } from '@/stores/version'
import { useWorkspaceStore } from '@/stores/workspace'
import type { AppMode, TransformMode } from '@/types'

const scene = useSceneStore()
const collab = useCollabStore()
const version = useVersionStore()
const workspace = useWorkspaceStore()

const modes: { id: AppMode; label: string }[] = [
  { id: 'edit', label: '编辑' },
  { id: 'preview', label: '预览' },
]

const transforms: { id: TransformMode; label: string; key: string }[] = [
  { id: 'translate', label: '移动', key: 'W' },
  { id: 'rotate', label: '旋转', key: 'E' },
  { id: 'scale', label: '缩放', key: 'R' },
]

const onlineCount = computed(() => collab.onlinePeers.length + (collab.connected ? 1 : 0))

function commitVersion() {
  const msg = window.prompt('版本说明', `场景更新 · ${new Date().toLocaleString()}`)
  if (msg) version.commit(msg)
}

function switchMode(mode: AppMode) {
  if (workspace.readOnly && mode === 'edit') {
    workspace.showToast('分享预览为只读，无法进入编辑')
    return
  }
  workspace.setMode(mode)
}
</script>

<template>
  <header class="header">
    <div class="brand">
      <div class="logo">◈</div>
      <div>
        <div class="title">孪生智造 · 3D可视化建模平台</div>
        <div class="sub">Three.js · Web 实时渲染</div>
      </div>
    </div>

    <div class="mode-switch">
      <button
        v-for="m in modes"
        :key="m.id"
        class="seg"
        :class="{ active: workspace.mode === m.id }"
        :disabled="workspace.readOnly && m.id === 'edit'"
        @click="switchMode(m.id)"
      >
        {{ m.label }}模式
      </button>
    </div>

    <div v-if="workspace.isEdit" class="transform-switch">
      <button
        v-for="t in transforms"
        :key="t.id"
        class="seg"
        :class="{ active: scene.transformMode === t.id }"
        :title="`${t.label} (${t.key})`"
        @click="scene.setTransformMode(t.id)"
      >
        {{ t.label }}
      </button>
    </div>

    <div class="actions">
      <template v-if="workspace.isPreview">
        <button class="btn btn-ghost btn-sm" @click="workspace.shareOpen = true">分享</button>
        <button class="btn btn-primary btn-sm" @click="workspace.exportOpen = true">导出</button>
      </template>
      <template v-else>
        <span class="tag" :class="collab.connected ? 'tag-success' : ''">
          {{ collab.connected ? `协同中 · ${onlineCount}人` : '未连接' }}
        </span>
        <button
          class="btn btn-ghost btn-sm"
          @click="collab.connected ? collab.disconnect() : collab.connect()"
        >
          {{ collab.connected ? '断开协同' : '加入协同' }}
        </button>
        <button class="btn btn-primary btn-sm" @click="commitVersion">提交版本</button>
      </template>
    </div>
  </header>
</template>

<style scoped>
.header {
  height: var(--header-h);
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 14px;
  background: linear-gradient(180deg, #101a2e, #0c1424);
  border-bottom: 1px solid var(--border);
  z-index: 20;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 260px;
}
.logo {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #0ea5e9, #6366f1);
  color: white;
  font-size: 18px;
  box-shadow: 0 0 20px rgba(56, 189, 248, 0.35);
}
.title {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.sub {
  font-size: 11px;
  color: var(--text-dim);
}
.mode-switch,
.transform-switch {
  display: flex;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 3px;
  gap: 2px;
}
.seg {
  padding: 5px 12px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-dim);
}
.seg.active {
  background: rgba(56, 189, 248, 0.18);
  color: var(--primary);
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.3);
}
.seg:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
