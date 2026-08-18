<script setup lang="ts">
import { useEditorStore } from '@/stores/editor'
import ModelLibrary from './ModelLibrary.vue'
import AssetLibrary from './AssetLibrary.vue'
import CameraPanel from './CameraPanel.vue'
import LightPanel from './LightPanel.vue'
import PrimitivePanel from './PrimitivePanel.vue'
import EffectPanel from './EffectPanel.vue'
import Ui2dPanel from './Ui2dPanel.vue'
import EventPanel from './EventPanel.vue'
import AnimationPanel from './AnimationPanel.vue'
import ParticlePanel from './ParticlePanel.vue'
import MediaPanel from './MediaPanel.vue'

const editor = useEditorStore()
</script>

<template>
  <div class="panel-card library">
    <div class="panel-title">
      <span>{{ editor.leftToolMeta.label }}</span>
    </div>
    <div class="body">
      <ModelLibrary v-if="editor.leftTool === 'models'" />
      <AssetLibrary v-else-if="editor.leftTool === 'assets'" />
      <CameraPanel v-else-if="editor.leftTool === 'camera'" />
      <LightPanel v-else-if="editor.leftTool === 'lights'" />
      <PrimitivePanel v-else-if="editor.leftTool === 'primitives'" />
      <EffectPanel v-else-if="editor.leftTool === 'effects'" />
      <Ui2dPanel v-else-if="editor.leftTool === 'ui2d'" />
      <EventPanel v-else-if="editor.leftTool === 'events'" />
      <AnimationPanel v-else-if="editor.leftTool === 'animation'" />
      <ParticlePanel v-else-if="editor.leftTool === 'particles'" />
      <MediaPanel v-else-if="editor.leftTool === 'media'" />
    </div>
  </div>
</template>

<style scoped>
.library {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
</style>
