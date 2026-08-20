<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { MODEL_LIBRARY } from '@/data/catalog'
import { SUPPORTED_FORMATS, importLocalFile } from '@/services/import'
import { persistCurrentProject } from '@/services/project'
import { formatBytes } from '@/services/lightweight'
import {
  hydrateAssetThumbnails,
  rememberAssetThumbnail,
  thumbnailFromLibraryId,
} from '@/services/thumbnail'
import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'

const scene = useSceneStore()
const assets = useAssetStore()
const workspace = useWorkspaceStore()
const builtinThumbs = reactive<Record<string, string>>({})
const fileInput = ref<HTMLInputElement | null>(null)
const replaceInput = ref<HTMLInputElement | null>(null)
const dragOver = ref(false)
const query = ref('')
const editingId = ref<string | null>(null)
const editingName = ref('')
const replaceId = ref<string | null>(null)

const filteredModels = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return assets.models
  return assets.models.filter(
    (a) =>
      a.name.toLowerCase().includes(q) ||
      (a.format || '').toLowerCase().includes(q),
  )
})

function addBuiltin(id: string) {
  scene.addLibraryModel(id)
}

function onDragBuiltin(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-library', id)
  e.dataTransfer?.setData('text/plain', `library:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

async function addUploaded(assetId: string) {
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

function onDragUploaded(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-asset', id)
  e.dataTransfer?.setData('text/plain', `asset:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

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
        workspace.backendOnline ? '已加入模型库并写入数据库' : '已加入模型库（仅本机）',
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
  if (!window.confirm(`删除模型「${name}」？场景中已放置的实例会变成占位盒。`)) return
  assets.removeAsset(id)
  await persistCurrentProject()
  workspace.showToast('已从模型库删除')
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

onMounted(() => {
  const loadBuiltinThumbs = async () => {
    for (const item of MODEL_LIBRARY) {
      try {
        builtinThumbs[item.id] = await thumbnailFromLibraryId(item.id)
      } catch {
        /* keep color fallback */
      }
    }
  }
  window.setTimeout(() => void loadBuiltinThumbs(), 0)
})
</script>

<template>
  <div class="lib">
    <p class="hint">预设模型与后台上传模型均可在此管理，并点击或拖入场景。</p>

    <div class="group-title">预设模型</div>
    <div class="grid">
      <button
        v-for="item in MODEL_LIBRARY"
        :key="item.id"
        class="card"
        draggable="true"
        @click="addBuiltin(item.id)"
        @dragstart="onDragBuiltin(item.id, $event)"
      >
        <img v-if="builtinThumbs[item.id]" class="thumb" :src="builtinThumbs[item.id]" :alt="item.name" />
        <span v-else class="thumb" :style="{ background: item.color }" />
        <span class="name">{{ item.name }}</span>
        <span class="desc">{{ item.desc }}</span>
      </button>
    </div>

    <div class="group-title extra">上传模型</div>
    <div
      class="dropzone"
      :class="{ over: dragOver }"
      @click="fileInput?.click()"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop="onDrop"
    >
      导入 GLB / GLTF / OBJ
      <div class="sub">拖入文件或点击选择；后台在线时同步到数据库</div>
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

    <input v-model="query" class="search" placeholder="搜索上传模型名称 / 格式" />
    <div class="formats">优先 {{ SUPPORTED_FORMATS.map((f) => f.label).join(' / ') }}</div>

    <div v-if="filteredModels.length" class="list">
      <div
        v-for="item in filteredModels"
        :key="item.id"
        class="row"
        draggable="true"
        @dragstart="onDragUploaded(item.id, $event)"
      >
        <img v-if="item.thumbnail" class="row-thumb" :src="item.thumbnail" alt="" />
        <div v-else class="row-thumb ph" />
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
          <div class="meta">{{ (item.format || '').toUpperCase() }} · {{ formatBytes(item.size) }}</div>
        </div>
        <div class="ops">
          <button class="btn btn-ghost btn-sm" @click="addUploaded(item.id)">添加</button>
          <button class="btn btn-ghost btn-sm" @click="pickReplace(item.id)">替换</button>
          <button class="btn btn-ghost btn-sm danger" @click="remove(item.id, item.name)">删除</button>
        </div>
      </div>
    </div>
    <p v-else class="empty">{{ query ? '没有匹配的模型' : '暂无上传模型，可从上方导入或后台同步' }}</p>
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
  margin-bottom: 0;
}
.group-title {
  font-size: 11px;
  color: var(--primary);
  font-weight: 600;
}
.group-title.extra {
  margin-top: 4px;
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
.thumb {
  width: 100%;
  height: 72px;
  border-radius: 6px;
  object-fit: cover;
  background: #0b1220;
  display: block;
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
.row-thumb {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
  background: #0b1220;
  flex-shrink: 0;
}
.row-thumb.ph {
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
  padding: 8px 0 4px;
}
</style>
