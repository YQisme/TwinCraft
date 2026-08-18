import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import type { AssetItem, AssetKind } from '@/types'
import { deleteModelBuffer } from '@/services/modelCache'
import { idbDelete } from '@/services/idb'

export const useAssetStore = defineStore('assets', () => {
  const items = ref<AssetItem[]>([])

  const models = computed(() => items.value.filter((a) => a.kind === 'model'))
  const textures = computed(() => items.value.filter((a) => a.kind === 'texture'))
  const hdrs = computed(() => items.value.filter((a) => a.kind === 'hdr'))

  function addAsset(partial: Omit<AssetItem, 'id' | 'createdAt'> & { id?: string }): AssetItem {
    const item: AssetItem = {
      id: partial.id ?? uuid(),
      name: partial.name,
      kind: partial.kind,
      format: partial.format,
      mime: partial.mime,
      size: partial.size,
      createdAt: Date.now(),
    }
    items.value.unshift(item)
    return item
  }

  function removeAsset(id: string) {
    items.value = items.value.filter((a) => a.id !== id)
    deleteModelBuffer(id)
    void idbDelete(id)
  }

  function replaceAll(next: AssetItem[]) {
    items.value = next.map((a) => ({ ...a }))
  }

  function clear() {
    items.value = []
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
    addAsset,
    removeAsset,
    replaceAll,
    clear,
    kindLabel,
  }
})
