<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { ThreeEngine } from '@/engines/threeEngine'
import { registerViewer } from '@/engines/viewerBridge'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import { useWorkspaceStore } from '@/stores/workspace'

const container = ref<HTMLElement | null>(null)
const scene = useSceneStore()
const collab = useCollabStore()
const workspace = useWorkspaceStore()
const { nodes, selectedId, transformMode, gridVisible, axesVisible } = storeToRefs(scene)
const { isEdit } = storeToRefs(workspace)

let engine: ThreeEngine | null = null
let ro: ResizeObserver | null = null

onMounted(() => {
  if (!container.value) return
  engine = new ThreeEngine(container.value, {
    onSelect: (id) => {
      if (!workspace.isEdit) return
      scene.select(id)
      if (id) {
        const n = scene.nodes[id]
        collab.broadcastLocal('select', { nodeId: id, nodeName: n?.name })
      }
    },
    onTransform: (id, t) => {
      if (!workspace.isEdit) return
      scene.updateTransform(id, t)
      collab.broadcastLocal('transform', { nodeId: id, ...t })
    },
  })
  engine.setTransformMode(transformMode.value)
  engine.setHelpers(gridVisible.value, axesVisible.value)
  engine.setEditEnabled(isEdit.value)
  engine.syncNodes(nodes.value, isEdit.value ? selectedId.value : null)
  registerViewer(engine)

  ro = new ResizeObserver(() => {
    if (!container.value || !engine) return
    engine.resize(container.value.clientWidth, container.value.clientHeight)
  })
  ro.observe(container.value)
})

onUnmounted(() => {
  ro?.disconnect()
  registerViewer(null)
  engine?.dispose()
  engine = null
})

watch([nodes, selectedId, isEdit], () => {
  engine?.syncNodes(nodes.value, isEdit.value ? selectedId.value : null)
}, { deep: true })

watch(transformMode, (m) => engine?.setTransformMode(m))
watch([gridVisible, axesVisible], ([g, a]) => engine?.setHelpers(g, a))
watch(isEdit, (edit) => {
  engine?.setEditEnabled(edit)
  if (!edit) scene.select(null)
})
</script>

<template>
  <div ref="container" class="three-viewer" />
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
