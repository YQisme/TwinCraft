<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { ThreeEngine } from '@/engines/threeEngine'
import { registerViewer } from '@/engines/viewerBridge'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { useAdvancedStore } from '@/stores/advanced'
import { useWorkspaceStore } from '@/stores/workspace'
import { useAssetStore } from '@/stores/assets'
import { useHistoryStore } from '@/stores/history'
import { handlePointer } from '@/runtime/twinRuntime'
import ViewportToolbar from '@/components/editor/ViewportToolbar.vue'
import ViewModeSelector from '@/components/editor/ViewModeSelector.vue'
import ShadingModeSelector from '@/components/editor/ShadingModeSelector.vue'
import { PRIMITIVE_KINDS, PRESET_MATERIALS } from '@/data/catalog'
import type { LightKind, PrimitiveKind } from '@/types'

const container = ref<HTMLElement | null>(null)
const scene = useSceneStore()
const twin = useTwinStore()
const advanced = useAdvancedStore()
const workspace = useWorkspaceStore()
const history = useHistoryStore()
const { nodes, selectedId, transformMode, gridVisible, axesVisible, settings } = storeToRefs(scene)
const { isEdit } = storeToRefs(workspace)

let engine: ThreeEngine | null = null
let ro: ResizeObserver | null = null
let lastHover: string | null = null
let statsTimer = 0

onMounted(() => {
  if (!container.value) return
  engine = new ThreeEngine(container.value, {
    onSelect: (id) => {
      if (!workspace.isEdit) return
      twin.selectedWidgetId = null
      scene.select(id)
    },
    onTransform: (id, t) => {
      if (!workspace.isEdit) return
      scene.updateTransform(id, t)
    },
    onShiftDuplicate: (id) => {
      if (!workspace.isEdit || workspace.readOnly) return null
      history.beginBatch()
      const node = scene.duplicateNode(id, { inPlace: true, keepBatch: true })
      if (!node || !engine) {
        history.endBatch()
        return null
      }
      engine.syncNodes(scene.nodes, node.id)
      return node.id
    },
    onShiftDuplicateEnd: () => {
      history.endBatch()
    },
    onClick: (id) => handlePointer('click', id),
    onDblClick: (id) => handlePointer('dblclick', id),
    onHover: (id) => {
      if (lastHover && lastHover !== id) handlePointer('leave', lastHover)
      if (id) handlePointer('hover', id)
      lastHover = id
    },
  })
  engine.setTransformMode(transformMode.value)
  engine.setHelpers(gridVisible.value, axesVisible.value)
  engine.setEditEnabled(isEdit.value)
  engine.applySettings(settings.value)
  engine.syncNodes(nodes.value, isEdit.value ? selectedId.value : null)
  engine.applyAdvanced(advanced.state)
  registerViewer(engine)

  statsTimer = window.setInterval(() => {
    if (!engine) return
    advanced.stats = engine.getStats()
  }, 400)

  ro = new ResizeObserver(() => {
    if (!container.value || !engine) return
    engine.resize(container.value.clientWidth, container.value.clientHeight)
  })
  ro.observe(container.value)
})

onUnmounted(() => {
  window.clearInterval(statsTimer)
  ro?.disconnect()
  registerViewer(null)
  engine?.dispose()
  engine = null
})

watch(
  [nodes, selectedId, isEdit],
  () => {
    engine?.syncNodes(nodes.value, isEdit.value ? selectedId.value : null)
  },
  { deep: true },
)

watch(settings, (s) => engine?.applySettings(s), { deep: true })
watch(transformMode, (m) => engine?.setTransformMode(m))
watch([gridVisible, axesVisible], ([g, a]) => engine?.setHelpers(g, a))
watch(isEdit, (edit) => {
  engine?.setEditEnabled(edit)
  if (!edit) scene.select(null)
  lastHover = null
})

watch(
  () => advanced.state,
  (s) => engine?.applyAdvanced(s),
  { deep: true },
)

function onContextMenu(e: Event) {
  e.preventDefault()
}

function isLightKind(value: string): value is LightKind {
  return value === 'directional' || value === 'point' || value === 'spot' || value === 'hemisphere'
}

function isPrimitiveKind(value: string): value is PrimitiveKind {
  return (PRIMITIVE_KINDS as string[]).includes(value)
}

function lightDropHeight(kind: LightKind) {
  if (kind === 'directional') return 14
  if (kind === 'spot') return 8
  if (kind === 'hemisphere') return 6
  return 4.5
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  if (!workspace.isEdit) return
  const pos = engine?.screenToGround(e.clientX, e.clientY) ?? { x: 0, y: 0, z: 0 }
  const text = e.dataTransfer?.getData('text/plain') ?? ''
  const libraryId =
    e.dataTransfer?.getData('application/x-dt-library') ||
    (text.startsWith('library:') ? text.slice(8) : '')
  const primitiveRaw =
    e.dataTransfer?.getData('application/x-dt-primitive') ||
    (text.startsWith('primitive:') ? text.slice(10) : '')
  const lightRaw =
    e.dataTransfer?.getData('application/x-dt-light') ||
    (text.startsWith('light:') ? text.slice(6) : '')
  const presetMatId =
    e.dataTransfer?.getData('application/x-dt-preset-material') ||
    (text.startsWith('preset-material:') ? text.slice(16) : '')
  const assetId =
    e.dataTransfer?.getData('application/x-dt-asset') ||
    (text.startsWith('asset:') ? text.slice(6) : '')

  if (libraryId) {
    scene.addLibraryModel(libraryId, pos)
    return
  }

  if (presetMatId) {
    const preset = PRESET_MATERIALS.find((m) => m.id === presetMatId)
    if (preset) dropMaterial(preset.material, preset.name, e.clientX, e.clientY, pos)
    return
  }

  if (assetId) {
    const asset = useAssetStore().items.find((a) => a.id === assetId)
    if (!asset) return
    if (asset.kind === 'model') {
      scene.addImportedModel({
        name: asset.name,
        assetId: asset.id,
        sourceFile: asset.name,
        triangleCount: 0,
        format: asset.format ?? 'glb',
        position: pos,
      })
    } else if (asset.kind === 'material' && asset.material) {
      dropMaterial(asset.material, asset.name, e.clientX, e.clientY, pos)
    } else if (asset.kind === 'image' || asset.kind === 'sequence') {
      const mapUrl = asset.url || asset.thumbnail
      if (!mapUrl) {
        workspace.showToast('该素材缺少可显示的图片数据')
        return
      }
      scene.addMediaPlane({
        name: asset.name,
        mapUrl,
        assetId: asset.id,
        assetKind: asset.kind,
        position: { x: pos.x, y: 1.2, z: pos.z },
        frameInterval: asset.frameInterval,
      })
    } else if (asset.kind === 'video') {
      const url = asset.url || asset.thumbnail || ''
      if (!url) {
        workspace.showToast('该视频素材缺少可播放地址')
        return
      }
      useAdvancedStore().addMedia('video', {
        name: asset.name,
        url,
        x: pos.x,
        y: 2.2,
        z: pos.z,
      })
    }
    return
  }

  if (isLightKind(lightRaw)) {
    scene.addLight(lightRaw, { x: pos.x, y: lightDropHeight(lightRaw), z: pos.z })
  } else if (isPrimitiveKind(primitiveRaw)) {
    scene.addPrimitive(primitiveRaw, pos)
  }
}

function dropMaterial(
  material: import('@/types').MaterialProps,
  name: string,
  clientX: number,
  clientY: number,
  ground: { x: number; y: number; z: number },
) {
  const hitId = engine?.pickNodeAt(clientX, clientY)
  if (hitId) {
    const node = scene.nodes[hitId]
    if (node && (node.type === 'primitive' || node.libraryId || node.material)) {
      scene.select(hitId)
      scene.updateMaterial(hitId, material)
      workspace.showToast(`已将「${name}」应用到选中物体`)
      return
    }
  }
  scene.addMaterialSwatch(material, name, {
    x: ground.x,
    y: 0.5,
    z: ground.z,
  })
  workspace.showToast(`已放置「${name}」样板`)
}

function onDragOver(e: DragEvent) {
  e.preventDefault()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
}
</script>

<template>
  <div
    ref="container"
    class="three-viewer"
    @contextmenu="onContextMenu"
    @drop="onDrop"
    @dragover="onDragOver"
  >
    <ViewportToolbar v-if="workspace.isEdit" />
    <ShadingModeSelector v-if="workspace.isEdit" />
    <ViewModeSelector v-if="workspace.isEdit" />
  </div>
</template>

<style scoped>
.three-viewer {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: radial-gradient(ellipse at 30% 20%, #152238, #0b1220 60%);
}
.three-viewer :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
}
</style>
