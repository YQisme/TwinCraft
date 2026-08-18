<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import ThreeViewer from '@/components/viewer/ThreeViewer.vue'
import { useSceneStore } from '@/stores/scene'
import { useWorkspaceStore } from '@/stores/workspace'
import { loadShare } from '@/services/share'

const route = useRoute()
const scene = useSceneStore()
const workspace = useWorkspaceStore()
const missing = ref(false)
const ready = ref(false)

onMounted(() => {
  workspace.setMode('preview')
  workspace.readOnly = true
  scene.select(null)

  const shareId = typeof route.params.shareId === 'string' ? route.params.shareId : ''
  const record = shareId ? loadShare(shareId) : null
  if (!record) {
    missing.value = true
    document.title = '预览不可用'
    return
  }

  scene.applySnapshot({ ...record.snapshot, selectedId: null })
  workspace.shareTitle = record.title
  document.title = record.title
  ready.value = true
})
</script>

<template>
  <div class="share-page">
    <ThreeViewer v-if="ready && !missing" />
    <div v-else class="missing">分享链接无效或已过期</div>
  </div>
</template>

<style scoped>
.share-page {
  width: 100%;
  height: 100%;
  background: #0b1220;
}
.missing {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: var(--text-dim);
  font-size: 14px;
}
</style>
