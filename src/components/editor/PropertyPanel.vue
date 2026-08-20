<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { getViewer } from '@/engines/viewerBridge'
import { formatBytes } from '@/services/lightweight'
import ScrubNumberInput from '@/components/ui/ScrubNumberInput.vue'
import type { SkyboxPreset } from '@/types'

const scene = useSceneStore()
const twin = useTwinStore()
const { selectedNode, settings } = storeToRefs(scene)

const skyboxes: Array<{ id: SkyboxPreset; name: string }> = [
  { id: 'none', name: '关闭' },
  { id: 'industrial', name: '工业' },
  { id: 'studio', name: '摄影棚' },
  { id: 'dusk', name: '黄昏' },
  { id: 'color', name: '纯色' },
]

const title = computed(() => {
  if (twin.selectedWidget) return 'UI 属性'
  if (!selectedNode.value) return '场景参数'
  const map: Record<string, string> = {
    model: '模型属性',
    primitive: '几何体属性',
    light: '灯光属性',
    camera: '相机属性',
    group: '组属性',
  }
  return map[selectedNode.value.type] ?? '对象属性'
})

function updateName(e: Event) {
  if (!selectedNode.value) return
  scene.renameNode(selectedNode.value.id, (e.target as HTMLInputElement).value)
}

function updateAxis(kind: 'position' | 'rotation' | 'scale', axis: 'x' | 'y' | 'z', val: number) {
  if (!selectedNode.value) return
  if (Number.isNaN(val)) return
  const next = { ...selectedNode.value[kind], [axis]: val }
  scene.updateTransform(selectedNode.value.id, { [kind]: next })
}

function num(e: Event) {
  return Number((e.target as HTMLInputElement).value)
}

const bindHint = '{{Temperature}}'
</script>

<template>
  <div class="panel-card props">
    <div class="panel-title">{{ title }}</div>

    <div v-if="twin.selectedWidget" class="body">
      <div class="field">
        <label>名称</label>
        <input :value="twin.selectedWidget.name" @change="twin.patchWidget(twin.selectedWidget.id, { name: ($event.target as HTMLInputElement).value })" />
      </div>
      <div class="field">
        <label>文本（可用 {{ bindHint }}）</label>
        <input :value="twin.selectedWidget.text" @change="twin.patchWidget(twin.selectedWidget.id, { text: ($event.target as HTMLInputElement).value })" />
      </div>
      <div class="field">
        <label>绑定变量</label>
        <select :value="twin.selectedWidget.bindVariableId" @change="twin.patchWidget(twin.selectedWidget.id, { bindVariableId: ($event.target as HTMLSelectElement).value })">
          <option value="">无</option>
          <option v-for="v in twin.variables" :key="v.id" :value="v.id">{{ v.name }}</option>
        </select>
      </div>
      <div class="field">
        <label>位置 % X/Y · 宽高</label>
        <div class="vec3-row" style="grid-template-columns: repeat(4, 1fr)">
          <input type="number" :value="twin.selectedWidget.x" @change="twin.patchWidget(twin.selectedWidget.id, { x: num($event) })" />
          <input type="number" :value="twin.selectedWidget.y" @change="twin.patchWidget(twin.selectedWidget.id, { y: num($event) })" />
          <input type="number" :value="twin.selectedWidget.width" @change="twin.patchWidget(twin.selectedWidget.id, { width: num($event) })" />
          <input type="number" :value="twin.selectedWidget.height" @change="twin.patchWidget(twin.selectedWidget.id, { height: num($event) })" />
        </div>
      </div>
      <div class="inline">
        <input type="color" :value="twin.selectedWidget.color" @input="twin.patchWidget(twin.selectedWidget.id, { color: ($event.target as HTMLInputElement).value })" />
        <input :value="twin.selectedWidget.background" @change="twin.patchWidget(twin.selectedWidget.id, { background: ($event.target as HTMLInputElement).value })" />
      </div>
      <label class="check">
        <input type="checkbox" :checked="twin.selectedWidget.visible" @change="twin.patchWidget(twin.selectedWidget.id, { visible: !twin.selectedWidget!.visible })" />
        可见
      </label>
      <button class="btn btn-danger btn-sm" @click="twin.removeWidget(twin.selectedWidget.id)">删除组件</button>
    </div>

    <div v-else-if="!selectedNode" class="body">
      <div class="field">
        <label>场景名称</label>
        <input :value="settings.name" @change="scene.updateSettings({ name: ($event.target as HTMLInputElement).value })" />
      </div>
      <div class="field">
        <label>环境光</label>
        <div class="inline">
          <input type="color" :value="settings.ambientColor" @input="scene.updateSettings({ ambientColor: ($event.target as HTMLInputElement).value })" />
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            :value="settings.ambientIntensity"
            @input="scene.updateSettings({ ambientIntensity: num($event) })"
          />
        </div>
      </div>
      <div class="field">
        <label>天空盒</label>
        <select :value="settings.skybox" @change="scene.updateSettings({ skybox: ($event.target as HTMLSelectElement).value as SkyboxPreset })">
          <option v-for="s in skyboxes" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </div>
      <div class="field">
        <label>天空盒大小 {{ settings.skyboxSize }}</label>
        <input type="range" min="80" max="800" step="10" :value="settings.skyboxSize" @input="scene.updateSettings({ skyboxSize: num($event) })" />
      </div>
      <div class="field">
        <label>天空盒模糊度 {{ settings.skyboxBlur.toFixed(2) }}</label>
        <input type="range" min="0" max="1.5" step="0.05" :value="settings.skyboxBlur" @input="scene.updateSettings({ skyboxBlur: num($event) })" />
      </div>
      <div class="field">
        <label>天空盒强度 {{ settings.skyboxIntensity.toFixed(2) }}</label>
        <input type="range" min="0.2" max="2" step="0.05" :value="settings.skyboxIntensity" @input="scene.updateSettings({ skyboxIntensity: num($event) })" />
      </div>
      <div class="field">
        <label>贴图旋转 {{ settings.skyboxRotation }}°</label>
        <input type="range" min="0" max="360" step="1" :value="settings.skyboxRotation" @input="scene.updateSettings({ skyboxRotation: num($event) })" />
      </div>
      <div class="field">
        <label>背景色</label>
        <input type="color" :value="settings.background" @input="scene.updateSettings({ background: ($event.target as HTMLInputElement).value })" />
      </div>
      <label class="check">
        <input type="checkbox" :checked="settings.fogEnabled" @change="scene.updateSettings({ fogEnabled: !settings.fogEnabled })" />
        雾效果
      </label>
      <div v-if="settings.fogEnabled" class="fog">
        <div class="field">
          <label>雾颜色</label>
          <input type="color" :value="settings.fogColor" @input="scene.updateSettings({ fogColor: ($event.target as HTMLInputElement).value })" />
        </div>
        <div class="field">
          <label>近 / 远</label>
          <div class="vec3-row" style="grid-template-columns: 1fr 1fr">
            <input type="number" :value="settings.fogNear" @change="scene.updateSettings({ fogNear: num($event) })" />
            <input type="number" :value="settings.fogFar" @change="scene.updateSettings({ fogFar: num($event) })" />
          </div>
        </div>
      </div>
      <label class="check">
        <input type="checkbox" :checked="settings.bloomEnabled" @change="scene.updateSettings({ bloomEnabled: !settings.bloomEnabled })" />
        Bloom 后处理
      </label>
      <div class="field">
        <label>运行相机</label>
        <select
          :value="settings.activeCameraId ?? ''"
          @change="scene.setActiveCamera(($event.target as HTMLSelectElement).value || null)"
        >
          <option value="">编辑器相机</option>
          <option v-for="cam in scene.cameras" :key="cam.id" :value="cam.id">{{ cam.name }}</option>
        </select>
      </div>
      <div class="later">天气系统、全局照光曲线、终端适配仍可继续扩展。粒子 / 音视频 / GIS / 发布已在左侧与顶部菜单。</div>
      <div class="toggles">
        <label><input v-model="scene.gridVisible" type="checkbox" />网格</label>
        <label><input v-model="scene.axesVisible" type="checkbox" />坐标轴</label>
      </div>
    </div>

    <div v-else class="body">
      <div class="field">
        <label>名称</label>
        <input :value="selectedNode.name" @change="updateName" />
      </div>
      <div class="field">
        <label>类型</label>
        <input :value="selectedNode.type" disabled />
      </div>
      <div class="field">
        <label>位置</label>
        <div class="vec3-row">
          <ScrubNumberInput axis="X" :model-value="selectedNode.position.x" :step="0.1" :disabled="selectedNode.locked" @update:model-value="updateAxis('position', 'x', $event)" />
          <ScrubNumberInput axis="Y" :model-value="selectedNode.position.y" :step="0.1" :disabled="selectedNode.locked" @update:model-value="updateAxis('position', 'y', $event)" />
          <ScrubNumberInput axis="Z" :model-value="selectedNode.position.z" :step="0.1" :disabled="selectedNode.locked" @update:model-value="updateAxis('position', 'z', $event)" />
        </div>
      </div>
      <div class="field">
        <label>旋转 (°)</label>
        <div class="vec3-row">
          <ScrubNumberInput axis="X" :model-value="selectedNode.rotation.x" :step="1" :precision="1" :disabled="selectedNode.locked" @update:model-value="updateAxis('rotation', 'x', $event)" />
          <ScrubNumberInput axis="Y" :model-value="selectedNode.rotation.y" :step="1" :precision="1" :disabled="selectedNode.locked" @update:model-value="updateAxis('rotation', 'y', $event)" />
          <ScrubNumberInput axis="Z" :model-value="selectedNode.rotation.z" :step="1" :precision="1" :disabled="selectedNode.locked" @update:model-value="updateAxis('rotation', 'z', $event)" />
        </div>
      </div>
      <div class="field">
        <label>缩放</label>
        <div class="vec3-row">
          <ScrubNumberInput axis="X" :model-value="selectedNode.scale.x" :step="0.1" :min="0.01" :disabled="selectedNode.locked" @update:model-value="updateAxis('scale', 'x', $event)" />
          <ScrubNumberInput axis="Y" :model-value="selectedNode.scale.y" :step="0.1" :min="0.01" :disabled="selectedNode.locked" @update:model-value="updateAxis('scale', 'y', $event)" />
          <ScrubNumberInput axis="Z" :model-value="selectedNode.scale.z" :step="0.1" :min="0.01" :disabled="selectedNode.locked" @update:model-value="updateAxis('scale', 'z', $event)" />
        </div>
      </div>

      <template v-if="selectedNode.material && (selectedNode.type === 'primitive' || selectedNode.libraryId)">
        <div class="section">材质</div>
        <div class="field">
          <label>颜色</label>
          <input type="color" :value="selectedNode.material.color" @input="scene.updateMaterial(selectedNode.id, { color: ($event.target as HTMLInputElement).value })" />
        </div>
        <div class="field">
          <label>透明度 {{ selectedNode.material.opacity.toFixed(2) }}</label>
          <input type="range" min="0" max="1" step="0.01" :value="selectedNode.material.opacity" @input="scene.updateMaterial(selectedNode.id, { opacity: num($event) })" />
        </div>
        <div class="field">
          <label>金属度 {{ selectedNode.material.metalness.toFixed(2) }}</label>
          <input type="range" min="0" max="1" step="0.01" :value="selectedNode.material.metalness" @input="scene.updateMaterial(selectedNode.id, { metalness: num($event) })" />
        </div>
        <div class="field">
          <label>粗糙度 {{ selectedNode.material.roughness.toFixed(2) }}</label>
          <input type="range" min="0" max="1" step="0.01" :value="selectedNode.material.roughness" @input="scene.updateMaterial(selectedNode.id, { roughness: num($event) })" />
        </div>
      </template>

      <template v-if="selectedNode.light">
        <div class="section">灯光</div>
        <div class="field">
          <label>{{ selectedNode.light.kind === 'hemisphere' ? '天空色' : '颜色' }}</label>
          <input type="color" :value="selectedNode.light.color" @input="scene.updateLight(selectedNode.id, { color: ($event.target as HTMLInputElement).value })" />
        </div>
        <div v-if="selectedNode.light.kind === 'hemisphere'" class="field">
          <label>地面色</label>
          <input type="color" :value="selectedNode.light.groundColor ?? '#1e293b'" @input="scene.updateLight(selectedNode.id, { groundColor: ($event.target as HTMLInputElement).value })" />
        </div>
        <div class="field">
          <label>强度 {{ selectedNode.light.intensity.toFixed(1) }}</label>
          <input type="range" min="0" max="10" step="0.1" :value="selectedNode.light.intensity" @input="scene.updateLight(selectedNode.id, { intensity: num($event) })" />
        </div>
        <div v-if="selectedNode.light.kind !== 'directional' && selectedNode.light.kind !== 'hemisphere'" class="field">
          <label>范围 {{ selectedNode.light.distance }}</label>
          <input type="range" min="1" max="80" step="1" :value="selectedNode.light.distance" @input="scene.updateLight(selectedNode.id, { distance: num($event) })" />
        </div>
        <div v-if="selectedNode.light.kind === 'spot'" class="field">
          <label>角度 {{ selectedNode.light.angle.toFixed(2) }}</label>
          <input type="range" min="0.05" max="1.4" step="0.01" :value="selectedNode.light.angle" @input="scene.updateLight(selectedNode.id, { angle: num($event) })" />
        </div>
        <div v-if="selectedNode.light.kind === 'spot'" class="field">
          <label>半影 {{ selectedNode.light.penumbra.toFixed(2) }}</label>
          <input type="range" min="0" max="1" step="0.01" :value="selectedNode.light.penumbra" @input="scene.updateLight(selectedNode.id, { penumbra: num($event) })" />
        </div>
        <label v-if="selectedNode.light.kind !== 'hemisphere'" class="check">
          <input type="checkbox" :checked="selectedNode.light.castShadow" @change="scene.updateLight(selectedNode.id, { castShadow: !selectedNode.light!.castShadow })" />
          阴影
        </label>
      </template>

      <template v-if="selectedNode.camera">
        <div class="section">相机</div>
        <div class="field">
          <label>FOV</label>
          <input type="number" :value="selectedNode.camera.fov" @change="scene.updateCamera(selectedNode.id, { fov: num($event) })" />
        </div>
        <div class="field">
          <label>Near / Far</label>
          <div class="vec3-row" style="grid-template-columns: 1fr 1fr">
            <input type="number" step="0.1" :value="selectedNode.camera.near" @change="scene.updateCamera(selectedNode.id, { near: num($event) })" />
            <input type="number" :value="selectedNode.camera.far" @change="scene.updateCamera(selectedNode.id, { far: num($event) })" />
          </div>
        </div>
        <div class="ops">
          <button class="btn btn-ghost btn-sm" @click="scene.setActiveCamera(selectedNode.id)">设为运行相机</button>
          <button class="btn btn-ghost btn-sm" @click="getViewer()?.alignEditorToCamera(selectedNode.id)">对齐编辑视角</button>
        </div>
      </template>

      <div v-if="selectedNode.triangleCount" class="meta">
        <div>三角面：{{ selectedNode.triangleCount.toLocaleString() }}</div>
        <div v-if="selectedNode.originalSize && selectedNode.compressedSize">
          体积：{{ formatBytes(selectedNode.originalSize) }} → {{ formatBytes(selectedNode.compressedSize) }}
        </div>
        <div v-if="selectedNode.sourceFile">来源：{{ selectedNode.sourceFile }}</div>
      </div>

      <div class="toggles">
        <label>
          <input type="checkbox" :checked="selectedNode.visible" @change="scene.toggleVisible(selectedNode.id)" />
          可见
        </label>
        <label>
          <input type="checkbox" :checked="selectedNode.locked" @change="scene.toggleLocked(selectedNode.id)" />
          锁定
        </label>
      </div>
      <div class="ops">
        <button class="btn btn-ghost btn-sm" @click="scene.duplicateNode(selectedNode.id)">复制</button>
        <button class="btn btn-danger btn-sm" @click="scene.removeNode(selectedNode.id)">删除</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.props {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.body {
  padding: 10px;
  overflow: auto;
}
.inline {
  display: grid;
  grid-template-columns: 44px 1fr;
  gap: 8px;
  align-items: center;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-dim);
  margin-bottom: 10px;
}
.section {
  font-size: 12px;
  font-weight: 600;
  color: var(--primary);
  margin: 8px 0 6px;
}
.meta {
  font-size: 11px;
  color: var(--text-dim);
  display: grid;
  gap: 4px;
  margin: 10px 0;
  padding: 8px;
  background: var(--bg-1);
  border-radius: 8px;
}
.toggles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  font-size: 12px;
  margin-top: 8px;
}
.toggles label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-dim);
}
.ops {
  display: flex;
  gap: 6px;
  margin-top: 10px;
}
.later {
  font-size: 11px;
  color: var(--text-dim);
  line-height: 1.5;
  padding: 8px;
  border-radius: 8px;
  background: rgba(167, 139, 250, 0.08);
  border: 1px solid rgba(167, 139, 250, 0.2);
  margin: 8px 0;
}
.fog {
  padding-left: 8px;
}
</style>
