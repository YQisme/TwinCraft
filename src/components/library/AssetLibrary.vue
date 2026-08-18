<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { SUPPORTED_FORMATS, importLocalFile } from '@/services/import'
import { persistCurrentProject } from '@/services/project'
import { hydrateAssetThumbnails, rememberAssetThumbnail } from '@/services/thumbnail'
import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'
import { formatBytes } from '@/services/lightweight'

const assets = useAssetStore()
const scene = useSceneStore()
const workspace = useWorkspaceStore()
const fileInput = ref<HTMLInputElement | null>(null)
const replaceInput = ref<HTMLInputElement | null>(null)
const dragOver = ref(false)
const query = ref('')
const editingId = ref<string | null>(null)
const editingName = ref('')
const replaceId = ref<string | null>(null)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return assets.models
  return assets.models.filter(
    (a) =>
      a.name.toLowerCase().includes(q) ||
      (a.format || '').toLowerCase().includes(q),
  )
})

async function handleFiles(files: FileList | File[], replaceAssetId?: string) {
  const list = [...files]
  if (!list.length) return
  workspace.loading = replaceAssetId ? '正在替换模型…' : `正在导入 ${list.length} 个文件…`
  try {
    if (replaceAssetId) {
      const file = list[0]
      const result = await importLocalFile(file, { autoLightweight: true, assetId: replaceAssetId })
      assets.patchAsset(replaceAssetId, {
        name: result.name,
        format: result.format,
        size: result.fileSize,
        thumbnail: result.thumbnail,
      })
      if (result.thumbnail) void rememberAssetThumbnail(replaceAssetId, result.thumbnail)
      workspace.showToast('模型文件已更新')
    } else {
      for (const file of list) {
        const result = await importLocalFile(file, { autoLightweight: true })
        assets.addAsset({
          id: result.assetId,
          name: result.name,
          kind: 'model',
          format: result.format,
          size: result.fileSize,
          thumbnail: result.thumbnail,
        })
      }
      workspace.showToast(
        workspace.backendOnline ? '已加入素材库并写入数据库' : '已加入素材库（仅本机）',
      )
    }
    await persistCurrentProject()
  } catch (e) {
    workspace.showToast(e instanceof Error ? e.message : '导入失败')
  } finally {
    workspace.loading = ''
    replaceId.value = null
  }
}

async function addToScene(assetId: string) {
  const asset = assets.items.find((a) => a.id === assetId)
  if (!asset) return
  scene.addImportedModel({
    name: asset.name,
    assetId: asset.id,
    sourceFile: asset.name,
    triangleCount: 0,
    format: asset.format ?? 'glb',
  })
  await persistCurrentProject()
}

async function toggleFavorite(id: string) {
  assets.toggleFavorite(id)
  await persistCurrentProject()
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
  if (!window.confirm(`删除素材「${name}」？场景中已放置的实例会变成占位盒。`)) return
  assets.removeAsset(id)
  await persistCurrentProject()
  workspace.showToast('已从素材库删除')
}

function pickReplace(id: string) {
  replaceId.value = id
  replaceInput.value?.click()
}

function onReplaceChange(e: Event) {
  const files = (e.target as HTMLInputElement).files
  if (files?.length && replaceId.value) void handleFiles(files, replaceId.value)
  ;(e.target as HTMLInputElement).value = ''
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  dragOver.value = false
  if (e.dataTransfer?.files?.length) void handleFiles(e.dataTransfer.files)
}

function onDragStart(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-asset', id)
  e.dataTransfer?.setData('text/plain', `asset:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

async function fillMissingThumbnails() {
  const missing = assets.models.filter((item) => !item.thumbnail)
  if (!missing.length) return
  await hydrateAssetThumbnails(missing, (id, url) => {
    assets.setThumbnail(id, url)
  })
}

watch(
  () =>
    assets.models
      .filter((item) => !item.thumbnail)
      .map((item) => item.id)
      .join(','),
  () => {
    void fillMissingThumbnails()
  },
  { immediate: true },
)

const kinds = [
  { kind: 'model', label: '模型', ready: true },
  { kind: 'texture', label: '纹理', ready: false },
  { kind: 'hdr', label: 'HDR', ready: false },
  { kind: 'audio', label: '音频', ready: false },
  { kind: 'video', label: '视频', ready: false },
]
</script>

<template>
  <div class="lib">
    <div
      class="dropzone"
      :class="{ over: dragOver }"
      @click="fileInput?.click()"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop="onDrop"
    >
      导入 GLB / GLTF / OBJ
      <div class="sub">拖入文件或点击选择，导入后进入素材库</div>
      <input
        ref="fileInput"
        type="file"
        multiple
        hidden
        accept=".gltf,.glb,.obj"
        @change="handleFiles(($event.target as HTMLInputElement).files || [])"
      />
      <input
        ref="replaceInput"
        type="file"
        hidden
        accept=".gltf,.glb,.obj"
        @change="onReplaceChange"
      />
    </div>

    <div class="tags">
      <span v-for="k in kinds" :key="k.kind" class="tag" :class="{ dim: !k.ready }">
        {{ k.label }}{{ k.ready ? '' : ' · 后续' }}
      </span>
    </div>

    <input v-model="query" class="search" placeholder="搜索素材名称 / 格式" />

    <div class="formats">优先 {{ SUPPORTED_FORMATS.map((f) => f.label).join(' / ') }} · 星标后会出现在模型库</div>

    <div v-if="filtered.length" class="list">
      <div
        v-for="item in filtered"
        :key="item.id"
        class="row"
        draggable="true"
        @dragstart="onDragStart(item.id, $event)"
      >
        <img v-if="item.thumbnail" class="thumb" :src="item.thumbnail" alt="" />
        <div v-else class="thumb ph" />
        <div class="info">
          <input
            v-if="editingId === item.id"
            v-model="editingName"
            class="rename"
            @keydown.enter="commitRename"
            @keydown.esc="editingId = null"
            @blur="commitRename"
          />
          <div v-else class="name" :title="'双击重命名'" @dblclick="startRename(item.id, item.name)">
            {{ item.name }}
          </div>
          <div class="meta">{{ (item.format || '').toUpperCase() }} · {{ formatBytes(item.size) }}</div>
        </div>
        <div class="ops">
          <button
            class="icon-btn"
            :class="{ on: item.favorite }"
            :title="item.favorite ? '取消常用' : '设为常用，显示到模型库'"
            @click="toggleFavorite(item.id)"
          >
            {{ item.favorite ? '★' : '☆' }}
          </button>
          <button class="btn btn-ghost btn-sm" @click="addToScene(item.id)">添加</button>
          <button class="btn btn-ghost btn-sm" @click="pickReplace(item.id)">替换</button>
          <button class="btn btn-ghost btn-sm danger" @click="remove(item.id, item.name)">删除</button>
        </div>
      </div>
    </div>
    <div v-else class="empty">{{ query ? '没有匹配的素材' : '素材库暂无导入模型' }}</div>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dropzone {
  border: 1px dashed rgba(56, 189, 248, 0.35);
  border-radius: 10px;
  padding: 16px 10px;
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
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.tag.dim {
  opacity: 0.45;
}
.search {
  width: 100%;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px 8px;
  font-size: 12px;
}
.formats {
  font-size: 11px;
  color: var(--text-dim);
}
.list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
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
.meta {
  font-size: 10px;
  color: var(--text-dim);
}
.ops {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.icon-btn {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  font-size: 14px;
  color: var(--text-dim);
}
.icon-btn.on {
  color: #fbbf24;
}
.danger {
  color: #f87171;
}
.empty {
  font-size: 12px;
  color: var(--text-dim);
  text-align: center;
  padding: 16px 0;
}
</style>
