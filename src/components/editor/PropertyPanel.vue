<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import { formatBytes } from '@/services/lightweight'

const scene = useSceneStore()
const collab = useCollabStore()
const { selectedNode } = storeToRefs(scene)

const compression = computed(() => {
  const n = selectedNode.value
  if (!n?.originalSize || !n.compressedSize) return null
  return 1 - n.compressedSize / n.originalSize
})

function updateName(e: Event) {
  if (!selectedNode.value) return
  const name = (e.target as HTMLInputElement).value
  scene.renameNode(selectedNode.value.id, name)
  collab.broadcastLocal('rename', { nodeId: selectedNode.value.id, name })
}

function updateAxis(
  kind: 'position' | 'rotation' | 'scale',
  axis: 'x' | 'y' | 'z',
  e: Event,
) {
  if (!selectedNode.value) return
  const val = Number((e.target as HTMLInputElement).value)
  if (Number.isNaN(val)) return
  const next = { ...selectedNode.value[kind], [axis]: val }
  scene.updateTransform(selectedNode.value.id, { [kind]: next })
  collab.broadcastLocal('transform', { nodeId: selectedNode.value.id, [kind]: next })
}
</script>

<template>
  <div class="panel-card props">
    <div class="panel-title">属性面板</div>
    <div v-if="selectedNode" class="body">
      <div class="field">
        <label>名称</label>
        <input :value="selectedNode.name" @change="updateName" />
      </div>
      <div class="field">
        <label>类型</label>
        <input :value="selectedNode.type" disabled />
      </div>
      <div class="field">
        <label>位置 (X Y Z)</label>
        <div class="vec3-row">
          <input
            type="number"
            step="0.1"
            :value="selectedNode.position.x"
            @change="updateAxis('position', 'x', $event)"
          />
          <input
            type="number"
            step="0.1"
            :value="selectedNode.position.y"
            @change="updateAxis('position', 'y', $event)"
          />
          <input
            type="number"
            step="0.1"
            :value="selectedNode.position.z"
            @change="updateAxis('position', 'z', $event)"
          />
        </div>
      </div>
      <div class="field">
        <label>旋转 (°)</label>
        <div class="vec3-row">
          <input
            type="number"
            step="1"
            :value="selectedNode.rotation.x"
            @change="updateAxis('rotation', 'x', $event)"
          />
          <input
            type="number"
            step="1"
            :value="selectedNode.rotation.y"
            @change="updateAxis('rotation', 'y', $event)"
          />
          <input
            type="number"
            step="1"
            :value="selectedNode.rotation.z"
            @change="updateAxis('rotation', 'z', $event)"
          />
        </div>
      </div>
      <div class="field">
        <label>缩放</label>
        <div class="vec3-row">
          <input
            type="number"
            step="0.1"
            :value="selectedNode.scale.x"
            @change="updateAxis('scale', 'x', $event)"
          />
          <input
            type="number"
            step="0.1"
            :value="selectedNode.scale.y"
            @change="updateAxis('scale', 'y', $event)"
          />
          <input
            type="number"
            step="0.1"
            :value="selectedNode.scale.z"
            @change="updateAxis('scale', 'z', $event)"
          />
        </div>
      </div>

      <div v-if="selectedNode.triangleCount" class="meta">
        <div>三角面：{{ selectedNode.triangleCount.toLocaleString() }}</div>
        <div v-if="selectedNode.originalSize && selectedNode.compressedSize">
          体积：{{ formatBytes(selectedNode.originalSize) }} →
          {{ formatBytes(selectedNode.compressedSize) }}
        </div>
        <div v-if="compression !== null">
          压缩率：
          <span class="ok">{{ (compression * 100).toFixed(2) }}%</span>
        </div>
        <div v-if="selectedNode.sourceFile">来源：{{ selectedNode.sourceFile }}</div>
      </div>

      <div class="toggles">
        <label>
          <input
            type="checkbox"
            :checked="selectedNode.visible"
            @change="scene.toggleVisible(selectedNode.id)"
          />
          可见
        </label>
        <label>
          <input
            type="checkbox"
            :checked="selectedNode.locked"
            @change="scene.toggleLocked(selectedNode.id)"
          />
          锁定
        </label>
        <label>
          <input v-model="scene.gridVisible" type="checkbox" />
          网格
        </label>
        <label>
          <input v-model="scene.axesVisible" type="checkbox" />
          坐标轴
        </label>
      </div>
    </div>
    <div v-else class="empty">选中场景中的对象以编辑属性</div>
  </div>
</template>

<style scoped>
.body {
  padding: 10px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--text-dim);
  font-size: 12px;
}
.meta {
  font-size: 11px;
  color: var(--text-dim);
  display: grid;
  gap: 4px;
  margin-bottom: 10px;
  padding: 8px;
  background: var(--bg-1);
  border-radius: 8px;
}
.ok {
  color: var(--success);
  font-weight: 600;
}
.toggles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  font-size: 12px;
}
.toggles label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-dim);
}
</style>
