<script setup lang="ts">
import { ref } from 'vue'
import { SUPPORTED_FORMATS, importLocalFile } from '@/services/import'
import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'
import { formatBytes } from '@/services/lightweight'

const assets = useAssetStore()
const scene = useSceneStore()
const workspace = useWorkspaceStore()
const fileInput = ref<HTMLInputElement | null>(null)
const dragOver = ref(false)

async function handleFiles(files: FileList | File[]) {
  const list = [...files]
  if (!list.length) return
  workspace.loading = `正在导入 ${list.length} 个文件…`
  try {
    for (const file of list) {
      const result = await importLocalFile(file, { autoLightweight: true })
      assets.addAsset({
        id: result.assetId,
        name: result.name,
        kind: 'model',
        format: result.format,
        size: result.fileSize,
      })
      scene.addImportedModel({
        name: result.name,
        assetId: result.assetId!,
        sourceFile: file.name,
        triangleCount: result.triangleCount,
        originalSize: result.lightweight?.originalBytes ?? result.fileSize,
        compressedSize: result.lightweight?.compressedBytes ?? result.fileSize,
        format: result.format,
      })
    }
    workspace.showToast('模型已导入场景')
  } catch (e) {
    workspace.showToast(e instanceof Error ? e.message : '导入失败')
  } finally {
    workspace.loading = ''
  }
}

function addToScene(assetId: string) {
  const asset = assets.items.find((a) => a.id === assetId)
  if (!asset) return
  scene.addImportedModel({
    name: asset.name,
    assetId: asset.id,
    sourceFile: asset.name,
    triangleCount: 0,
    format: asset.format ?? 'glb',
  })
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  dragOver.value = false
  if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files)
}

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
      <div class="sub">拖入文件或点击选择</div>
      <input
        ref="fileInput"
        type="file"
        multiple
        hidden
        accept=".gltf,.glb,.obj"
        @change="handleFiles(($event.target as HTMLInputElement).files || [])"
      />
    </div>

    <div class="tags">
      <span v-for="k in kinds" :key="k.kind" class="tag" :class="{ dim: !k.ready }">
        {{ k.label }}{{ k.ready ? '' : ' · 后续' }}
      </span>
    </div>

    <div class="formats">优先 {{ SUPPORTED_FORMATS.map((f) => f.label).join(' / ') }}</div>

    <div v-if="assets.models.length" class="list">
      <div v-for="item in assets.models" :key="item.id" class="row">
        <div>
          <div class="name">{{ item.name }}</div>
          <div class="meta">{{ (item.format || '').toUpperCase() }} · {{ formatBytes(item.size) }}</div>
        </div>
        <button class="btn btn-ghost btn-sm" @click="addToScene(item.id)">添加</button>
      </div>
    </div>
    <div v-else class="empty">素材库暂无导入模型</div>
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
}
.name {
  font-size: 12px;
  font-weight: 600;
}
.meta {
  font-size: 10px;
  color: var(--text-dim);
}
.empty {
  font-size: 12px;
  color: var(--text-dim);
  text-align: center;
  padding: 16px 0;
}
</style>
