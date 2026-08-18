<script setup lang="ts">
import { onMounted, reactive, watch } from 'vue'
import { MODEL_LIBRARY } from '@/data/catalog'
import { persistCurrentProject } from '@/services/project'
import { hydrateAssetThumbnails, thumbnailFromLibraryId } from '@/services/thumbnail'
import { useAssetStore } from '@/stores/assets'
import { useSceneStore } from '@/stores/scene'

const scene = useSceneStore()
const assets = useAssetStore()
const builtinThumbs = reactive<Record<string, string>>({})

function addBuiltin(id: string) {
  scene.addLibraryModel(id)
}

function onDragBuiltin(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-library', id)
  e.dataTransfer?.setData('text/plain', `library:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

async function addFavorite(assetId: string) {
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

function onDragFavorite(id: string, e: DragEvent) {
  e.dataTransfer?.setData('application/x-dt-asset', id)
  e.dataTransfer?.setData('text/plain', `asset:${id}`)
  e.dataTransfer!.effectAllowed = 'copy'
}

function fillFavoriteThumbs() {
  const missing = assets.favorites.filter((item) => !item.thumbnail)
  if (!missing.length) return
  void hydrateAssetThumbnails(missing, (id, url) => {
    assets.setThumbnail(id, url)
  })
}

watch(
  () =>
    assets.favorites
      .filter((item) => !item.thumbnail)
      .map((item) => item.id)
      .join(','),
  () => fillFavoriteThumbs(),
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
    <p class="hint">点击添加，或拖到场景中生成对象</p>
    <div class="group-title">设备</div>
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

    <div class="group-title extra">常用素材</div>
    <div v-if="assets.favorites.length" class="grid">
      <button
        v-for="item in assets.favorites"
        :key="item.id"
        class="card"
        draggable="true"
        @click="addFavorite(item.id)"
        @dragstart="onDragFavorite(item.id, $event)"
      >
        <img v-if="item.thumbnail" class="thumb" :src="item.thumbnail" :alt="item.name" />
        <span v-else class="thumb asset" />
        <span class="name">{{ item.name }}</span>
        <span class="desc">{{ (item.format || 'GLB').toUpperCase() }} · 来自素材库</span>
      </button>
    </div>
    <p v-else class="empty">在素材库点 ★ 设为常用后，会显示在这里</p>
  </div>
</template>

<style scoped>
.lib {
  padding: 10px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
  margin-bottom: 10px;
}
.group-title {
  font-size: 11px;
  color: var(--primary);
  margin-bottom: 8px;
  font-weight: 600;
}
.group-title.extra {
  margin-top: 14px;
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
.thumb.asset {
  background: linear-gradient(135deg, #0ea5e9, #334155);
}
.name {
  font-size: 12px;
  font-weight: 600;
}
.desc {
  font-size: 10px;
  color: var(--text-dim);
}
.empty {
  font-size: 11px;
  color: var(--text-dim);
}
</style>
