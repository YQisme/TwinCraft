import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import type { AssetItem, AssetKind, MaterialProps } from '@/types'
import { removeAssetBinary, syncFavoriteIds } from '@/services/persistence'
import { forgetAssetThumbnail } from '@/services/thumbnail'
import { useSceneStore } from '@/stores/scene'

/** 素材库子类（不含模型） */
export type MediaAssetKind = 'material' | 'image' | 'video' | 'sequence'

export const useAssetStore = defineStore('assets', () => {
  const items = ref<AssetItem[]>([])

  const models = computed(() => items.value.filter((a) => a.kind === 'model'))
  const materials = computed(() => items.value.filter((a) => a.kind === 'material'))
  const images = computed(() => items.value.filter((a) => a.kind === 'image'))
  const videos = computed(() => items.value.filter((a) => a.kind === 'video'))
  const sequences = computed(() => items.value.filter((a) => a.kind === 'sequence'))
  const textures = computed(() => items.value.filter((a) => a.kind === 'texture'))
  const hdrs = computed(() => items.value.filter((a) => a.kind === 'hdr'))
  /** @deprecated 保留兼容；模型库已直接展示全部 models */
  const favorites = computed(() => models.value.filter((a) => a.favorite))

  function byKind(kind: MediaAssetKind) {
    return items.value.filter((a) => a.kind === kind)
  }

  function touch() {
    useSceneStore().markDirty()
  }

  function addAsset(
    partial: Omit<AssetItem, 'id' | 'createdAt'> & { id?: string },
  ): AssetItem {
    const item: AssetItem = {
      id: partial.id ?? uuid(),
      name: partial.name,
      kind: partial.kind,
      format: partial.format,
      mime: partial.mime,
      size: partial.size,
      createdAt: Date.now(),
      favorite: partial.favorite ?? false,
      thumbnail: partial.thumbnail,
      url: partial.url,
      material: partial.material ? { ...partial.material } : undefined,
      frameCount: partial.frameCount,
      frameInterval: partial.frameInterval,
    }
    items.value.unshift(item)
    touch()
    return item
  }

  function patchAsset(id: string, partial: Partial<Omit<AssetItem, 'id' | 'createdAt'>>) {
    const item = items.value.find((a) => a.id === id)
    if (!item) return
    Object.assign(item, partial)
    if (partial.material) item.material = { ...partial.material }
    touch()
  }

  function renameAsset(id: string, name: string) {
    const next = name.trim()
    if (!next) return
    patchAsset(id, { name: next })
  }

  function toggleFavorite(id: string) {
    const item = items.value.find((a) => a.id === id)
    if (!item) return
    item.favorite = !item.favorite
    syncFavoriteIds(items.value)
    touch()
  }

  function setThumbnail(id: string, url: string) {
    const item = items.value.find((a) => a.id === id)
    if (!item || item.thumbnail === url) return false
    item.thumbnail = url
    return true
  }

  function removeAsset(id: string) {
    items.value = items.value.filter((a) => a.id !== id)
    void removeAssetBinary(id)
    void forgetAssetThumbnail(id)
    syncFavoriteIds(items.value)
    touch()
  }

  function replaceAll(next: AssetItem[]) {
    items.value = next.map((a) => ({
      ...a,
      favorite: !!a.favorite,
      thumbnail: a.thumbnail,
      material: a.material ? { ...a.material } : undefined,
    }))
  }

  function clear() {
    items.value = []
    syncFavoriteIds([])
  }

  function kindLabel(kind: AssetKind): string {
    const map: Record<AssetKind, string> = {
      model: '模型',
      material: '材质',
      image: '图片',
      video: '视频',
      sequence: '序列帧',
      texture: '纹理',
      hdr: 'HDR',
      audio: '音频',
      ui: 'UI',
    }
    return map[kind]
  }

  function addCustomMaterial(name: string, material: MaterialProps): AssetItem {
    return addAsset({
      name,
      kind: 'material',
      size: 0,
      material: { ...material },
      thumbnail: makeMaterialSwatch(material),
    })
  }

  return {
    items,
    models,
    materials,
    images,
    videos,
    sequences,
    textures,
    hdrs,
    favorites,
    byKind,
    addAsset,
    addCustomMaterial,
    patchAsset,
    renameAsset,
    toggleFavorite,
    setThumbnail,
    removeAsset,
    replaceAll,
    clear,
    kindLabel,
  }
})

function makeMaterialSwatch(m: MaterialProps): string {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.fillStyle = m.color
  ctx.globalAlpha = m.opacity
  ctx.fillRect(0, 0, 64, 64)
  ctx.globalAlpha = 1
  const g = ctx.createLinearGradient(0, 0, 64, 64)
  g.addColorStop(0, `rgba(255,255,255,${0.35 * m.metalness})`)
  g.addColorStop(1, `rgba(0,0,0,${0.25 + 0.4 * m.roughness})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return canvas.toDataURL('image/png')
}
