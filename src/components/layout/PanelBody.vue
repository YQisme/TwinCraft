<script setup lang="ts">
import SceneHierarchy from '@/components/editor/SceneHierarchy.vue'
import PropertyPanel from '@/components/editor/PropertyPanel.vue'
import LibraryPanel from '@/components/library/LibraryPanel.vue'
import type { PanelId } from '@/stores/layout'

defineProps<{
  id: PanelId
}>()
</script>

<template>
  <SceneHierarchy v-if="id === 'hierarchy'" />
  <LibraryPanel v-else-if="id === 'library'" />
  <PropertyPanel v-else />
</template>
