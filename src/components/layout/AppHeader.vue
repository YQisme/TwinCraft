<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ADVANCED_MENUS, PHASE2_MENUS } from '@/data/catalog'
import { useEditorStore } from '@/stores/editor'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'
import { useAdvancedStore } from '@/stores/advanced'
import { useAuthStore } from '@/stores/auth'
import {
  exportCurrentProject,
  importProjectFile,
  loadCampusDemo,
  loadDemoFactory,
  loadEmptyScene,
  newProject,
  persistCurrentProject,
} from '@/services/project'
import type { AppMode } from '@/types'

const scene = useSceneStore()
const workspace = useWorkspaceStore()
const editor = useEditorStore()
const advanced = useAdvancedStore()
const auth = useAuthStore()
const router = useRouter()
const fileOpen = ref(false)
const advancedOpen = ref(false)
const openInput = ref<HTMLInputElement | null>(null)

const modes: { id: AppMode; label: string }[] = [
  { id: 'edit', label: '编辑' },
  { id: 'preview', label: '预览' },
]

function switchMode(mode: AppMode) {
  if ((workspace.readOnly || advanced.state.role === 'viewer') && mode === 'edit') {
    workspace.showToast('当前为只读，无法进入编辑')
    return
  }
  workspace.setMode(mode)
}

async function save() {
  const result = await persistCurrentProject()
  workspace.showToast(result.remote ? '场景和模型已保存到后台数据库' : '后台未连接，已保存到本机')
  fileOpen.value = false
}

async function onOpenFile(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    await importProjectFile(file)
    workspace.showToast('场景已打开')
  } catch (err) {
    workspace.showToast(err instanceof Error ? err.message : '打开失败')
  } finally {
    (e.target as HTMLInputElement).value = ''
    fileOpen.value = false
  }
}

async function createNew() {
  if (scene.dirty && !window.confirm('当前场景未保存，确定新建？')) return
  await newProject()
  workspace.showToast('已新建场景')
  fileOpen.value = false
}

async function goFullscreen() {
  const el = document.querySelector('.viewport')
  if (!el) return
  if (!document.fullscreenElement) await el.requestFullscreen()
  else await document.exitFullscreen()
}

async function goAdmin() {
  if (scene.dirty) await persistCurrentProject()
  await router.push('/admin')
}

async function logout() {
  if (scene.dirty) await persistCurrentProject()
  await auth.logout()
  await router.replace('/admin/login')
}
</script>

<template>
  <header class="header">
    <div class="brand">
      <div class="logo">◈</div>
      <div>
        <div class="title">数字孪生编辑器</div>
        <div class="sub">{{ scene.settings.name }}{{ scene.dirty ? ' · 未保存' : '' }}</div>
      </div>
    </div>

    <div class="file">
      <button class="menu-btn" @click="fileOpen = !fileOpen">文件</button>
      <div v-if="fileOpen" class="dropdown" @mouseleave="fileOpen = false">
        <button @click="createNew">新建场景</button>
        <button @click="openInput?.click()">打开 JSON</button>
        <button @click="save">保存</button>
        <button @click="exportCurrentProject(); fileOpen = false">导出 JSON</button>
        <button @click="loadEmptyScene(); fileOpen = false">空场景（相机+平行光）</button>
        <button @click="loadDemoFactory(); fileOpen = false">加载演示工厂</button>
        <button @click="loadCampusDemo(); fileOpen = false">加载园区大场景</button>
      </div>
      <input ref="openInput" type="file" accept=".json" hidden @change="onOpenFile" />
    </div>

    <nav class="phase2">
      <button
        v-for="m in PHASE2_MENUS"
        :key="m.id"
        class="menu-btn"
        :class="{ on: editor.phase2Open === m.id }"
        @click="editor.openPhase2(m.id)"
      >
        {{ m.label }}
      </button>
      <div class="file">
        <button class="menu-btn" :class="{ on: advancedOpen }" @click="advancedOpen = !advancedOpen">高级</button>
        <div v-if="advancedOpen" class="dropdown" @mouseleave="advancedOpen = false">
          <button
            v-for="m in ADVANCED_MENUS"
            :key="m.id"
            :class="{ on: editor.phase2Open === m.id }"
            @click="editor.openPhase2(m.id); advancedOpen = false"
          >
            {{ m.label }}
          </button>
        </div>
      </div>
    </nav>

    <div class="mode-switch">
      <button
        v-for="m in modes"
        :key="m.id"
        class="seg"
        :class="{ active: workspace.mode === m.id }"
        :disabled="(workspace.readOnly || advanced.state.role === 'viewer') && m.id === 'edit'"
        @click="switchMode(m.id)"
      >
        {{ m.label }}
      </button>
    </div>

    <div class="actions">
      <button class="btn btn-ghost btn-sm" @click="goAdmin">项目中心</button>
      <template v-if="workspace.isPreview">
        <button class="btn btn-ghost btn-sm" @click="goFullscreen">全屏</button>
        <button class="btn btn-ghost btn-sm" @click="workspace.shareOpen = true">分享</button>
        <button class="btn btn-ghost btn-sm" @click="editor.openPhase2('publish')">发布</button>
        <button class="btn btn-primary btn-sm" @click="workspace.exportOpen = true">导出</button>
      </template>
      <template v-else>
        <button class="btn btn-ghost btn-sm" @click="save">保存</button>
        <button class="btn btn-primary btn-sm" @click="workspace.setMode('preview')">播放</button>
      </template>
      <button class="btn btn-ghost btn-sm" :title="auth.user?.displayName || '退出'" @click="logout">
        退出
      </button>
    </div>
  </header>
</template>

<style scoped>
.header {
  height: var(--header-h);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 12px;
  background: linear-gradient(180deg, #101a2e, #0c1424);
  border-bottom: 1px solid var(--border);
  z-index: 20;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 180px;
}
.logo {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #0ea5e9, #6366f1);
  color: white;
  font-size: 16px;
  box-shadow: 0 0 20px rgba(56, 189, 248, 0.35);
}
.title {
  font-size: 13px;
  font-weight: 700;
}
.sub {
  font-size: 11px;
  color: var(--text-dim);
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.file {
  position: relative;
}
.dropdown {
  position: absolute;
  top: 34px;
  left: 0;
  min-width: 210px;
  background: var(--bg-3);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 6px;
  z-index: 30;
  box-shadow: var(--shadow);
}
.dropdown button {
  display: block;
  width: 100%;
  text-align: left;
  padding: 7px 8px;
  border-radius: 6px;
  font-size: 12px;
}
.dropdown button:hover {
  background: rgba(56, 189, 248, 0.12);
}
.dropdown button.on {
  color: var(--primary);
}
.phase2 {
  display: flex;
  gap: 2px;
  flex: 1;
  min-width: 0;
  overflow: auto;
}
.menu-btn {
  padding: 6px 8px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--text);
  white-space: nowrap;
}
.menu-btn:hover {
  background: rgba(148, 163, 184, 0.1);
}
.menu-btn.dim {
  color: var(--text-dim);
}
.menu-btn.on {
  color: var(--primary);
  background: rgba(56, 189, 248, 0.12);
}
.mode-switch {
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
}
.seg:disabled {
  opacity: 0.4;
}
.actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
