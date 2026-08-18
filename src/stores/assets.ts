import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import type { AssetItem, AssetKind } from '@/types'
import { removeAssetBinary, syncFavoriteIds } from '@/services/persistence'
import { forgetAssetThumbnail } from '@/services/thumbnail'
import { useSceneStore } from '@/stores/scene'

export const useAssetStore = defineStore('assets', () => {
  const items = ref<AssetItem[]>([])

  const models = computed(() => items.value.filter((a) => a.kind === 'model'))
  const textures = computed(() => items.value.filter((a) => a.kind === 'texture'))
  const hdrs = computed(() => items.value.filter((a) => a.kind === 'hdr'))
  const favorites = computed(() => models.value.filter((a) => a.favorite))

  function touch() {
    useSceneStore().markDirty()
  }

  function addAsset(partial: Omit<AssetItem, 'id' | 'createdAt'> & { id?: string }): AssetItem {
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
    }
    items.value.unshift(item)
    touch()
    return item
  }

  function patchAsset(id: string, partial: Partial<Omit<AssetItem, 'id' | 'createdAt'>>) {
    const item = items.value.find((a) => a.id === id)
    if (!item) return
    Object.assign(item, partial)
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
    items.value = next.map((a) => ({ ...a, favorite: !!a.favorite, thumbnail: a.thumbnail }))
  }

  function clear() {
    items.value = []
    syncFavoriteIds([])
  }

  function kindLabel(kind: AssetKind): string {
    const map: Record<AssetKind, string> = {
      model: '模型',
      texture: '纹理',
      material: '材质',
      hdr: 'HDR',
      audio: '音频',
      video: '视频',
      ui: 'UI',
    }
    return map[kind]
  }

  return {
    items,
    models,
    textures,
    hdrs,
    favorites,
    addAsset,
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
