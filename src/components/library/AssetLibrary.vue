<script setup lang="ts">
import { computed, ref } from 'vue'
import { ASSET_LIBRARY_TABS, PRESET_MATERIALS } from '@/data/catalog'
import { persistCurrentProject } from '@/services/project'
import { formatBytes } from '@/services/lightweight'
import { useAssetStore, type MediaAssetKind } from '@/stores/assets'
import { defaultMaterial, useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'
import type { MaterialProps } from '@/types'

const assets = useAssetStore()
const scene = useSceneStore()
const workspace = useWorkspaceStore()

const tab = ref<MediaAssetKind>('material')
const query = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const dragOver = ref(false)
const editingId = ref<string | null>(null)
const editingName = ref('')

const acceptMap: Record<Exclude<MediaAssetKind, 'material'>, string> = {
  image: 'image/*,.png,.jpg,.jpeg,.webp,.gif,.svg',
  video: 'video/*,.mp4,.webm,.mov',
  sequence: 'image/*,.png,.jpg,.jpeg,.webp,.gif',
}

const filteredCustom = computed(() => {
  const list =
    tab.value === 'material'
      ? assets.materials
      : tab.value === 'image'
        ? assets.images
        : tab.value === 'video'
          ? assets.videos
          : assets.sequences
  const q = query.value.trim().toLowerCase()
  if (!q) return list
  return list.filter((a) => a.name.toLowerCase().includes(q))
})

function applyMaterial(mat: MaterialProps, label: string) {
  const id = scene.selectedId
  if (!id) {
    workspace.showToast('请先选中场景中的物体再应用材质')
    return
  }
  const node = scene.nodes[id]
  if (!node || (!node.material && node.type !== 'primitive' && !node.libraryId)) {
    workspace.showToast('当前选中对象不支持材质')
    return
  }
  scene.updateMaterial(id, mat)
  workspace.showToast(`已应用「${label}」`)
}

async function addCustomMaterial() {
  const base = defaultMaterial('#64748b')
  const item = assets.addCustomMaterial(`自定义材质 ${assets.materials.length + 1}`, base)
  await persistCurrentProject()
  workspace.showToast(`已创建「${item.name}」`)
}

async function handleFiles(files: FileList | File[]) {
  if (tab.value === 'material') return
  const list = [...files]
  if (!list.length) return
  workspace.loading = `正在导入 ${list.length} 个文件…`
  try {
    for (const file of list) {
      const url = await readAsDataUrl(file)
      const kind = tab.value
      const format = extOf(file.name)
      assets.addAsset({
        name: file.name.replace(/\.[^.]+$/, '') || file.name,
        kind,
        format,
        mime: file.type || undefined,
        size: file.size,
        url,
        thumbnail: kind === 'video' ? undefined : url,
        frameCount: kind === 'sequence' ? 1 : undefined,
        frameInterval: kind === 'sequence' ? 100 : undefined,
      })
      // 媒体源暂以 data URL 登记；正式后台 blob 可后续对接
    }
    workspace.showToast(
      workspace.backendOnline ? `已加入${tabLabel()}（元数据已保存）` : `已加入${tabLabel()}（仅本机）`,
    )
    await persistCurrentProject()
  } catch (e) {
    workspace.showToast(e instanceof Error ? e.message : '导入失败')
  } finally {
    workspace.loading = ''
  }
}

function tabLabel() {
  return ASSET_LIBRARY_TABS.find((t) => t.id === tab.value)?.label ?? '素材库'
}

function extOf(name: string) {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i + 1).toLowerCase() : undefined
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsDataURL(file)
  })
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  dragOver.value = false
  if (tab.value === 'material') return
  if (e.dataTransfer?.files?.length) void handleFiles(e.dataTransfer.files)
}

function startRename(id: string, name: string) {
  editingId.value = id
  editingName.value = name
}

async function commitRename() {
  if (!editingId.value) return
  assets.renameAsset(editingId.value, editingName.value)
  editingId.value = null
  await persistCurrentProject()
}

async function remove(id: string, name: string) {
  if (!window.confirm(`删除「${name}」？`)) return
  assets.removeAsset(id)
  await persistCurrentProject()
  workspace.showToast(`已从${tabLabel()}删除`)
}

function swatchStyle(mat: MaterialProps) {
  return {
    background: mat.color,
    opacity: mat.opacity,
    boxShadow: mat.emissiveIntensity > 0 ? `inset 0 0 12px ${mat.emissive}` : undefined,
  }
}

function onDragPresetMaterial(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-preset-material', id)
  e.dataTransfer?.setData('text/plain', `preset-material:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

function onDragAsset(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-asset', id)
  e.dataTransfer?.setData('text/plain', `asset:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}
</script>

<template>
  <div class="lib">
    <p class="hint">可拖入场景：材质落到物体上应用，落到空地生成样板；图片 / 视频 / 序列帧生成平面。</p>

    <div class="tabs">
      <button
        v-for="t in ASSET_LIBRARY_TABS"
        :key="t.id"
        class="tab"
        :class="{ on: tab === t.id }"
        @click="tab = t.id"
      >
        {{ t.label }}
      </button>
    </div>

    <!-- 材质库 -->
    <template v-if="tab === 'material'">
      <div class="group-title">预设材质</div>
      <div class="grid">
        <button
          v-for="item in PRESET_MATERIALS"
          :key="item.id"
          class="card"
          draggable="true"
          @click="applyMaterial(item.material, item.name)"
          @dragstart="onDragPresetMaterial(item.id, $event)"
        >
          <span class="swatch" :style="swatchStyle(item.material)" />
          <span class="name">{{ item.name }}</span>
          <span class="desc">{{ item.desc }}</span>
        </button>
      </div>

      <div class="row-head">
        <div class="group-title">自定义材质</div>
        <button class="btn btn-ghost btn-sm" @click="addCustomMaterial">新建</button>
      </div>
      <input v-model="query" class="search" placeholder="搜索自定义材质" />
      <div v-if="filteredCustom.length" class="list">
        <div
          v-for="item in filteredCustom"
          :key="item.id"
          class="row"
          draggable="true"
          @dragstart="onDragAsset(item.id, $event)"
        >
          <span
            v-if="item.material"
            class="swatch sm"
            :style="swatchStyle(item.material)"
          />
          <img v-else-if="item.thumbnail" class="thumb" :src="item.thumbnail" alt="" />
          <div class="info">
            <input
              v-if="editingId === item.id"
              v-model="editingName"
              class="rename"
              @keydown.enter="commitRename"
              @keydown.esc="editingId = null"
              @blur="commitRename"
            />
            <div v-else class="name" title="双击重命名" @dblclick="startRename(item.id, item.name)">
              {{ item.name }}
            </div>
            <div v-if="item.material" class="meta">
              金属 {{ item.material.metalness.toFixed(2) }} · 粗糙 {{ item.material.roughness.toFixed(2) }}
            </div>
          </div>
          <div class="ops">
            <button
              class="btn btn-ghost btn-sm"
              @click="item.material && applyMaterial(item.material, item.name)"
            >
              应用
            </button>
            <button class="btn btn-ghost btn-sm danger" @click="remove(item.id, item.name)">删除</button>
          </div>
        </div>
      </div>
      <p v-else class="empty">{{ query ? '没有匹配的材质' : '暂无自定义材质，可点「新建」' }}</p>
    </template>

    <!-- 图片 / 视频 / 序列帧 -->
    <template v-else>
      <div
        class="dropzone"
        :class="{ over: dragOver }"
        @click="fileInput?.click()"
        @dragover.prevent="dragOver = true"
        @dragleave="dragOver = false"
        @drop="onDrop"
      >
        {{ tab === 'image' ? '导入图片' : tab === 'video' ? '导入视频' : '导入序列帧图片' }}
        <div class="sub">拖入文件或点击选择；列表项可拖到场景</div>
        <input
          ref="fileInput"
          type="file"
          multiple
          hidden
          :accept="acceptMap[tab]"
          @change="handleFiles(($event.target as HTMLInputElement).files || [])"
        />
      </div>

      <input
        v-model="query"
        class="search"
        :placeholder="`搜索${tabLabel().replace('库', '')}名称`"
      />

      <div v-if="filteredCustom.length" class="list">
        <div
          v-for="item in filteredCustom"
          :key="item.id"
          class="row"
          draggable="true"
          @dragstart="onDragAsset(item.id, $event)"
        >
          <img v-if="item.thumbnail" class="thumb" :src="item.thumbnail" alt="" />
          <div v-else class="thumb ph" :class="tab" />
          <div class="info">
            <input
              v-if="editingId === item.id"
              v-model="editingName"
              class="rename"
              @keydown.enter="commitRename"
              @keydown.esc="editingId = null"
              @blur="commitRename"
            />
            <div v-else class="name" title="双击重命名" @dblclick="startRename(item.id, item.name)">
              {{ item.name }}
            </div>
            <div class="meta">
              <template v-if="tab === 'sequence'">
                {{ item.frameCount ?? 1 }} 帧 · {{ item.frameInterval ?? 100 }}ms
                <template v-if="item.format"> · {{ item.format.toUpperCase() }}</template>
              </template>
              <template v-else>
                {{ (item.format || '').toUpperCase() || 'FILE' }}
                <template v-if="item.size"> · {{ formatBytes(item.size) }}</template>
              </template>
            </div>
          </div>
          <div class="ops">
            <button class="btn btn-ghost btn-sm danger" @click="remove(item.id, item.name)">删除</button>
          </div>
        </div>
      </div>
      <p v-else class="empty">
        {{ query ? '没有匹配的素材' : `${tabLabel()}暂无内容，可从上方导入` }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
  margin: 0;
}
.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
}
.tab {
  padding: 6px 8px;
  border-radius: 8px;
  font-size: 12px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  color: var(--text-dim);
}
.tab.on {
  color: var(--primary);
  border-color: var(--border-strong);
  background: rgba(56, 189, 248, 0.1);
}
.group-title {
  font-size: 11px;
  color: var(--primary);
  font-weight: 600;
}
.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.card {
  text-align: left;
  padding: 8px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  display: grid;
  gap: 4px;
  cursor: grab;
}
.card:hover {
  border-color: var(--border-strong);
  background: rgba(56, 189, 248, 0.08);
}
.swatch {
  width: 100%;
  height: 48px;
  border-radius: 6px;
  border: 1px solid var(--border);
  display: block;
}
.swatch.sm {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
}
.dropzone {
  border: 1px dashed rgba(56, 189, 248, 0.35);
  border-radius: 10px;
  padding: 14px 10px;
  text-align: center;
  font-size: 12px;
  cursor: pointer;
  background: rgba(56, 189, 248, 0.04);
}
.dropzone.over,
.dropzone:hover {
  border-color: var(--primary);
  background: rgba(56, 189, 248, 0.1);
}
.sub {
  margin-top: 4px;
  font-size: 10px;
  color: var(--text-dim);
}
.search {
  width: 100%;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px 8px;
  font-size: 12px;
}
.list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  cursor: grab;
}
.thumb {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
  background: #0b1220;
  flex-shrink: 0;
}
.thumb.ph {
  background: linear-gradient(135deg, #1e293b, #64748b);
}
.thumb.ph.video {
  background: linear-gradient(135deg, #1e293b, #7c3aed);
}
.thumb.ph.sequence {
  background: linear-gradient(135deg, #1e293b, #0ea5e9);
}
.info {
  min-width: 0;
  flex: 1;
}
.name {
  font-size: 12px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rename {
  width: 100%;
  background: var(--bg-0);
  border: 1px solid var(--primary);
  border-radius: 4px;
  padding: 2px 4px;
  font-size: 12px;
}
.meta,
.desc {
  font-size: 10px;
  color: var(--text-dim);
}
.ops {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.danger {
  color: #f87171;
}
.empty {
  font-size: 11px;
  color: var(--text-dim);
  text-align: center;
  padding: 8px 0;
}
</style>
