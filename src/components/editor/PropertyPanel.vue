<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { getViewer } from '@/engines/viewerBridge'
import { formatBytes } from '@/services/lightweight'
import { TEXT3D_FONTS } from '@/data/catalog'
import { resolvePrimitiveProps } from '@/engines/primitiveGeometry'
import ScrubNumberInput from '@/components/ui/ScrubNumberInput.vue'
import type { PrimitiveProps, SkyboxPreset } from '@/types'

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

const prim = computed(() => {
  const node = selectedNode.value
  if (!node || node.type !== 'primitive') return null
  return resolvePrimitiveProps(node)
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

function patchPrim(patch: Partial<PrimitiveProps>) {
  if (!selectedNode.value) return
  scene.updatePrimitive(selectedNode.value.id, patch)
}

function setSizeMode(mode: 'uniform' | 'separate') {
  if (!prim.value || !selectedNode.value) return
  const patch: Partial<PrimitiveProps> = { sizeMode: mode }
  if (prim.value.kind === 'cube' && mode === 'separate') {
    const side = Math.cbrt(Math.max(0.001, prim.value.volume))
    patch.length = side
    patch.width = side
    patch.height = side
  }
  if (prim.value.kind === 'cube' && mode === 'uniform') {
    patch.volume = Math.max(0.001, prim.value.length * prim.value.width * prim.value.height)
  }
  if (prim.value.kind === 'sphere' && mode === 'separate') {
    patch.diameterX = prim.value.diameter
    patch.diameterY = prim.value.diameter
    patch.diameterZ = prim.value.diameter
  }
  if (prim.value.kind === 'cylinder' && mode === 'separate') {
    patch.topDiameter = prim.value.diameter
    patch.bottomDiameter = prim.value.diameter
  }
  patchPrim(patch)
}

function updateLinePoint(index: number, axis: 'x' | 'y' | 'z', value: number) {
  if (!prim.value) return
  const points = prim.value.points.map((p) => ({ ...p }))
  if (!points[index]) return
  points[index] = { ...points[index], [axis]: value }
  patchPrim({ points })
}

function addLinePoint() {
  if (!prim.value) return
  const last = prim.value.points[prim.value.points.length - 1] ?? { x: 0, y: 0, z: 0 }
  patchPrim({
    points: [...prim.value.points, { x: last.x + 0.8, y: last.y, z: last.z + 0.4 }],
  })
}

function removeLinePoint(index: number) {
  if (!prim.value || prim.value.points.length <= 2) return
  patchPrim({ points: prim.value.points.filter((_, i) => i !== index) })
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

      <template v-if="prim">
        <div class="section">几何参数</div>

        <template v-if="prim.kind === 'plane'">
          <div class="field">
            <label>长度 (m)</label>
            <ScrubNumberInput :model-value="prim.length" :step="0.1" :min="0.01" @update:model-value="patchPrim({ length: $event })" />
          </div>
          <div class="field">
            <label>宽度 (m)</label>
            <ScrubNumberInput :model-value="prim.width" :step="0.1" :min="0.01" @update:model-value="patchPrim({ width: $event })" />
          </div>
          <div class="field">
            <label>细分</label>
            <ScrubNumberInput :model-value="prim.segments" :step="1" :min="1" :max="128" :precision="0" @update:model-value="patchPrim({ segments: $event })" />
          </div>
        </template>

        <template v-else-if="prim.kind === 'cube'">
          <div class="field">
            <label>size 切换</label>
            <div class="seg">
              <button class="btn btn-ghost btn-sm" :class="{ active: prim.sizeMode === 'uniform' }" @click="setSizeMode('uniform')">体积</button>
              <button class="btn btn-ghost btn-sm" :class="{ active: prim.sizeMode === 'separate' }" @click="setSizeMode('separate')">长宽高</button>
            </div>
          </div>
          <div v-if="prim.sizeMode === 'uniform'" class="field">
            <label>体积 (m³)</label>
            <ScrubNumberInput :model-value="prim.volume" :step="0.1" :min="0.001" @update:model-value="patchPrim({ volume: $event })" />
          </div>
          <template v-else>
            <div class="field">
              <label>长度 (m)</label>
              <ScrubNumberInput :model-value="prim.length" :step="0.1" :min="0.01" @update:model-value="patchPrim({ length: $event })" />
            </div>
            <div class="field">
              <label>宽度 (m)</label>
              <ScrubNumberInput :model-value="prim.width" :step="0.1" :min="0.01" @update:model-value="patchPrim({ width: $event })" />
            </div>
            <div class="field">
              <label>高度 (m)</label>
              <ScrubNumberInput :model-value="prim.height" :step="0.1" :min="0.01" @update:model-value="patchPrim({ height: $event })" />
            </div>
          </template>
        </template>

        <template v-else-if="prim.kind === 'sphere'">
          <div class="field">
            <label>精度</label>
            <ScrubNumberInput :model-value="prim.precision" :step="1" :min="4" :max="128" :precision="0" @update:model-value="patchPrim({ precision: $event })" />
          </div>
          <div class="field">
            <label>size 切换</label>
            <div class="seg">
              <button class="btn btn-ghost btn-sm" :class="{ active: prim.sizeMode === 'uniform' }" @click="setSizeMode('uniform')">直径</button>
              <button class="btn btn-ghost btn-sm" :class="{ active: prim.sizeMode === 'separate' }" @click="setSizeMode('separate')">分向</button>
            </div>
          </div>
          <div v-if="prim.sizeMode === 'uniform'" class="field">
            <label>直径 (m)</label>
            <ScrubNumberInput :model-value="prim.diameter" :step="0.1" :min="0.01" @update:model-value="patchPrim({ diameter: $event })" />
          </div>
          <template v-else>
            <div class="field">
              <label>X 方向直径 (m)</label>
              <ScrubNumberInput :model-value="prim.diameterX" :step="0.1" :min="0.01" @update:model-value="patchPrim({ diameterX: $event })" />
            </div>
            <div class="field">
              <label>Y 方向直径 (m)</label>
              <ScrubNumberInput :model-value="prim.diameterY" :step="0.1" :min="0.01" @update:model-value="patchPrim({ diameterY: $event })" />
            </div>
            <div class="field">
              <label>Z 方向直径 (m)</label>
              <ScrubNumberInput :model-value="prim.diameterZ" :step="0.1" :min="0.01" @update:model-value="patchPrim({ diameterZ: $event })" />
            </div>
          </template>
          <div class="field">
            <label>弧度</label>
            <ScrubNumberInput :model-value="prim.phiLength" :step="0.05" :min="0.05" :max="6.2832" @update:model-value="patchPrim({ phiLength: $event })" />
          </div>
          <div class="field">
            <label>切割点</label>
            <ScrubNumberInput :model-value="prim.thetaLength" :step="0.05" :min="0.05" :max="3.1416" @update:model-value="patchPrim({ thetaLength: $event })" />
          </div>
        </template>

        <template v-else-if="prim.kind === 'cylinder' || prim.kind === 'cone'">
          <div v-if="prim.kind === 'cylinder'" class="field">
            <label>size 切换</label>
            <div class="seg">
              <button class="btn btn-ghost btn-sm" :class="{ active: prim.sizeMode === 'uniform' }" @click="setSizeMode('uniform')">直径</button>
              <button class="btn btn-ghost btn-sm" :class="{ active: prim.sizeMode === 'separate' }" @click="setSizeMode('separate')">上下径</button>
            </div>
          </div>
          <div v-if="prim.kind === 'cylinder' && prim.sizeMode === 'uniform'" class="field">
            <label>直径 (m)</label>
            <ScrubNumberInput :model-value="prim.diameter" :step="0.1" :min="0.01" @update:model-value="patchPrim({ diameter: $event })" />
          </div>
          <template v-if="prim.kind === 'cylinder' && prim.sizeMode === 'separate'">
            <div class="field">
              <label>上部直径 (m)</label>
              <ScrubNumberInput :model-value="prim.topDiameter" :step="0.1" :min="0" @update:model-value="patchPrim({ topDiameter: $event })" />
            </div>
            <div class="field">
              <label>下部直径 (m)</label>
              <ScrubNumberInput :model-value="prim.bottomDiameter" :step="0.1" :min="0" @update:model-value="patchPrim({ bottomDiameter: $event })" />
            </div>
          </template>
          <div v-if="prim.kind === 'cone'" class="field">
            <label>下部直径 (m)</label>
            <ScrubNumberInput :model-value="prim.bottomDiameter || prim.diameter" :step="0.1" :min="0.01" @update:model-value="patchPrim({ bottomDiameter: $event, diameter: $event })" />
          </div>
          <div class="field">
            <label>高度 (m)</label>
            <ScrubNumberInput :model-value="prim.height" :step="0.1" :min="0.01" @update:model-value="patchPrim({ height: $event })" />
          </div>
          <div class="field">
            <label>精度</label>
            <ScrubNumberInput :model-value="prim.precision" :step="1" :min="3" :max="128" :precision="0" @update:model-value="patchPrim({ precision: $event })" />
          </div>
          <div class="field">
            <label>细分</label>
            <ScrubNumberInput :model-value="prim.segments" :step="1" :min="1" :max="64" :precision="0" @update:model-value="patchPrim({ segments: $event })" />
          </div>
          <label class="check">
            <input type="checkbox" :checked="prim.openEnded" @change="patchPrim({ openEnded: !prim.openEnded })" />
            开启面切分
          </label>
        </template>

        <template v-else-if="prim.kind === 'disc'">
          <div class="field">
            <label>半径 (m)</label>
            <ScrubNumberInput :model-value="prim.radius" :step="0.1" :min="0.01" @update:model-value="patchPrim({ radius: $event })" />
          </div>
          <div class="field">
            <label>精度</label>
            <ScrubNumberInput :model-value="prim.precision" :step="1" :min="3" :max="128" :precision="0" @update:model-value="patchPrim({ precision: $event })" />
          </div>
          <div class="field">
            <label>弧度</label>
            <ScrubNumberInput :model-value="prim.phiLength" :step="0.05" :min="0.05" :max="6.2832" @update:model-value="patchPrim({ phiLength: $event })" />
          </div>
        </template>

        <template v-else-if="prim.kind === 'torus'">
          <div class="field">
            <label>直径 (m)</label>
            <ScrubNumberInput :model-value="prim.diameter" :step="0.1" :min="0.05" @update:model-value="patchPrim({ diameter: $event })" />
          </div>
          <div class="field">
            <label>厚度 (m)</label>
            <ScrubNumberInput :model-value="prim.thickness" :step="0.05" :min="0.01" @update:model-value="patchPrim({ thickness: $event })" />
          </div>
          <div class="field">
            <label>精度</label>
            <ScrubNumberInput :model-value="prim.precision" :step="1" :min="3" :max="64" :precision="0" @update:model-value="patchPrim({ precision: $event })" />
          </div>
          <div class="field">
            <label>环向分段</label>
            <ScrubNumberInput :model-value="prim.tubularSegments" :step="1" :min="8" :max="256" :precision="0" @update:model-value="patchPrim({ tubularSegments: $event })" />
          </div>
        </template>

        <template v-else-if="prim.kind === 'terrain'">
          <div class="field">
            <label>长度 (m)</label>
            <ScrubNumberInput :model-value="prim.length" :step="0.5" :min="1" @update:model-value="patchPrim({ length: $event })" />
          </div>
          <div class="field">
            <label>宽度 (m)</label>
            <ScrubNumberInput :model-value="prim.width" :step="0.5" :min="1" @update:model-value="patchPrim({ width: $event })" />
          </div>
          <div class="field">
            <label>细分</label>
            <ScrubNumberInput :model-value="prim.segments" :step="1" :min="2" :max="128" :precision="0" @update:model-value="patchPrim({ segments: $event })" />
          </div>
          <div class="field">
            <label>起伏强度</label>
            <ScrubNumberInput :model-value="prim.heightScale" :step="0.1" :min="0" @update:model-value="patchPrim({ heightScale: $event })" />
          </div>
        </template>

        <template v-else-if="prim.kind === 'text3d'">
          <div class="field">
            <label>文字内容</label>
            <input :value="prim.text" @change="patchPrim({ text: ($event.target as HTMLInputElement).value })" />
          </div>
          <div class="field">
            <label>字体文件</label>
            <select :value="prim.fontFile" @change="patchPrim({ fontFile: ($event.target as HTMLSelectElement).value })">
              <option v-for="f in TEXT3D_FONTS" :key="f.id" :value="f.id">{{ f.name }}</option>
            </select>
          </div>
          <div class="field">
            <label>深度 (m)</label>
            <ScrubNumberInput :model-value="prim.depth" :step="0.01" :min="0.01" @update:model-value="patchPrim({ depth: $event })" />
          </div>
          <div class="field">
            <label>文字体积 (m)</label>
            <ScrubNumberInput :model-value="prim.fontSize" :step="0.05" :min="0.05" @update:model-value="patchPrim({ fontSize: $event })" />
          </div>
          <div class="field">
            <label>差值</label>
            <ScrubNumberInput :model-value="prim.bevelSize" :step="0.005" :min="0" @update:model-value="patchPrim({ bevelSize: $event })" />
          </div>
          <div class="field">
            <label>提取范围</label>
            <ScrubNumberInput :model-value="prim.bevelThickness" :step="0.005" :min="0" @update:model-value="patchPrim({ bevelThickness: $event })" />
          </div>
        </template>

        <template v-else-if="prim.kind === 'torusKnot'">
          <div class="field">
            <label>半径 (m)</label>
            <ScrubNumberInput :model-value="prim.radius" :step="0.05" :min="0.05" @update:model-value="patchPrim({ radius: $event })" />
          </div>
          <div class="field">
            <label>厚度 (m)</label>
            <ScrubNumberInput :model-value="prim.thickness" :step="0.02" :min="0.01" @update:model-value="patchPrim({ thickness: $event })" />
          </div>
          <div class="field">
            <label>半径精度</label>
            <ScrubNumberInput :model-value="prim.precision" :step="1" :min="3" :max="32" :precision="0" @update:model-value="patchPrim({ precision: $event })" />
          </div>
          <div class="field">
            <label>厚度精度</label>
            <ScrubNumberInput :model-value="prim.tubularSegments" :step="1" :min="16" :max="256" :precision="0" @update:model-value="patchPrim({ tubularSegments: $event })" />
          </div>
          <div class="field">
            <label>绕组数 p</label>
            <ScrubNumberInput :model-value="prim.p" :step="1" :min="1" :max="16" :precision="0" @update:model-value="patchPrim({ p: $event })" />
          </div>
          <div class="field">
            <label>绕组数 q</label>
            <ScrubNumberInput :model-value="prim.q" :step="1" :min="1" :max="16" :precision="0" @update:model-value="patchPrim({ q: $event })" />
          </div>
        </template>

        <template v-else-if="prim.kind === 'line'">
          <div class="field">
            <label>管道半径 (m)</label>
            <ScrubNumberInput :model-value="prim.lineRadius" :step="0.01" :min="0.005" @update:model-value="patchPrim({ lineRadius: $event })" />
          </div>
          <label class="check">
            <input type="checkbox" :checked="prim.lineClosed" @change="patchPrim({ lineClosed: !prim.lineClosed })" />
            闭合路径
          </label>
          <div class="field">
            <label>控制点</label>
            <div v-for="(pt, i) in prim.points" :key="i" class="point-row">
              <ScrubNumberInput axis="X" :model-value="pt.x" :step="0.1" @update:model-value="updateLinePoint(i, 'x', $event)" />
              <ScrubNumberInput axis="Y" :model-value="pt.y" :step="0.1" @update:model-value="updateLinePoint(i, 'y', $event)" />
              <ScrubNumberInput axis="Z" :model-value="pt.z" :step="0.1" @update:model-value="updateLinePoint(i, 'z', $event)" />
              <button class="btn btn-ghost btn-sm" :disabled="prim.points.length <= 2" @click="removeLinePoint(i)">删</button>
            </div>
            <button class="btn btn-ghost btn-sm" @click="addLinePoint">添加控制点</button>
          </div>
        </template>
      </template>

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
.seg {
  display: flex;
  gap: 6px;
}
.seg .active {
  border-color: var(--primary);
  color: var(--primary);
}
.point-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr auto;
  gap: 6px;
  margin-bottom: 6px;
  align-items: center;
}
</style>
