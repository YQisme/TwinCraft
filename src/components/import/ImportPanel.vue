<script setup lang="ts">
import { ref } from 'vue'
import {
  SUPPORTED_FORMATS,
  importDemoAsset,
  importLocalFile,
} from '@/services/import'
import { formatBytes, formatPercent } from '@/services/lightweight'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import type { ImportFormat, LightweightReport } from '@/types'

const scene = useSceneStore()
const collab = useCollabStore()

const importing = ref(false)
const dragOver = ref(false)
const lastReport = ref<LightweightReport | null>(null)
const lastName = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const autoLightweight = ref(true)
const statusMsg = ref('')

async function handleFiles(files: FileList | File[]) {
  const list = [...files]
  if (!list.length) return
  importing.value = true
  statusMsg.value = `正在导入 ${list.length} 个文件…`
  try {
    for (const file of list) {
      const result = await importLocalFile(file, { autoLightweight: autoLightweight.value })
      const node = scene.addNode({
        name: result.name,
        type: 'mesh',
        sourceFile: file.name,
        triangleCount: result.triangleCount,
        originalSize: result.lightweight?.originalBytes ?? result.fileSize,
        compressedSize: result.lightweight?.compressedBytes ?? result.fileSize,
        position: {
          x: (Math.random() - 0.5) * 8,
          y: 0.5,
          z: (Math.random() - 0.5) * 8,
        },
        meta: { format: result.format },
      })
      result.nodeIds = [node.id]
      if (result.lightweight) {
        lastReport.value = result.lightweight
        lastName.value = result.name
      }
      collab.broadcastLocal('import', {
        name: result.name,
        format: result.format,
        compression: result.lightweight?.compressionRatio,
      })
    }
    statusMsg.value = '导入完成'
  } catch (e) {
    statusMsg.value = e instanceof Error ? e.message : '导入失败'
  } finally {
    importing.value = false
  }
}

async function oneClick(format: ImportFormat) {
  importing.value = true
  statusMsg.value = `一键导入 ${format}…`
  try {
    const result = await importDemoAsset(format)
    scene.addNode({
      name: result.name,
      type: 'mesh',
      triangleCount: result.triangleCount,
      originalSize: result.lightweight?.originalBytes,
      compressedSize: result.lightweight?.compressedBytes,
      position: {
        x: (Math.random() - 0.5) * 10,
        y: 0.5,
        z: (Math.random() - 0.5) * 10,
      },
      scale: { x: 1.2, y: 1.2, z: 1.2 },
      meta: { format },
      sourceFile: `${result.name}.${format}`,
    })
    if (result.lightweight) {
      lastReport.value = result.lightweight
      lastName.value = result.name
    }
    collab.broadcastLocal('import', { name: result.name, format })
    statusMsg.value = `${result.name} 已导入并轻量化`
  } catch (e) {
    statusMsg.value = e instanceof Error ? e.message : '导入失败'
  } finally {
    importing.value = false
  }
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  dragOver.value = false
  if (e.dataTransfer?.files) handleFiles(e.dataTransfer.files)
}
</script>

<template>
  <div class="panel-card import-panel">
    <div class="panel-title">
      <span>多格式一键导入</span>
      <label class="auto">
        <input v-model="autoLightweight" type="checkbox" />
        自动轻量化
      </label>
    </div>

    <div class="body">
      <div
        class="dropzone"
        :class="{ over: dragOver, busy: importing }"
        @dragover.prevent="dragOver = true"
        @dragleave="dragOver = false"
        @drop="onDrop"
        @click="fileInput?.click()"
      >
        <div class="dz-icon">⬆</div>
        <div>拖拽模型到此处，或点击选择</div>
        <div class="hint">glTF / GLB / OBJ / FBX / STL</div>
        <input
          ref="fileInput"
          type="file"
          multiple
          hidden
          accept=".gltf,.glb,.obj,.fbx,.stl"
          @change="(e) => handleFiles((e.target as HTMLInputElement).files || [])"
        />
      </div>

      <div class="format-grid">
        <button
          v-for="f in SUPPORTED_FORMATS"
          :key="f.format"
          class="fmt"
          :disabled="importing"
          @click="oneClick(f.format)"
        >
          <div class="fmt-name">{{ f.label }}</div>
          <div class="fmt-desc">{{ f.desc }}</div>
        </button>
      </div>

      <p v-if="statusMsg" class="status">{{ statusMsg }}</p>

      <div v-if="lastReport" class="report">
        <div class="report-title">轻量化报告 · {{ lastName }}</div>
        <div class="metrics">
          <div>
            <span>压缩率</span>
            <strong :class="{ ok: lastReport.compressionRatio > 0.95 }">
              {{ formatPercent(lastReport.compressionRatio) }}
            </strong>
          </div>
          <div>
            <span>体积</span>
            <strong>
              {{ formatBytes(lastReport.originalBytes) }}
              →
              {{ formatBytes(lastReport.compressedBytes) }}
            </strong>
          </div>
          <div>
            <span>三角面</span>
            <strong>
              {{ lastReport.originalTriangles.toLocaleString() }}
              →
              {{ lastReport.optimizedTriangles.toLocaleString() }}
            </strong>
          </div>
          <div>
            <span>算法</span>
            <strong>{{ lastReport.method }}</strong>
          </div>
        </div>
        <div v-if="lastReport.compressionRatio > 0.95" class="pass">已达成压缩率 &gt; 95%</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.body {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.auto {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 400;
  color: var(--text-dim);
}
.dropzone {
  border: 1px dashed rgba(56, 189, 248, 0.35);
  border-radius: 10px;
  padding: 18px 12px;
  text-align: center;
  background: rgba(56, 189, 248, 0.04);
  cursor: pointer;
  font-size: 12px;
  transition: 0.15s;
}
.dropzone.over,
.dropzone:hover {
  background: rgba(56, 189, 248, 0.1);
  border-color: var(--primary);
}
.dropzone.busy {
  opacity: 0.6;
  pointer-events: none;
}
.dz-icon {
  font-size: 20px;
  margin-bottom: 4px;
  color: var(--primary);
}
.hint {
  margin-top: 4px;
  font-size: 10px;
  color: var(--text-dim);
}
.format-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.fmt {
  text-align: left;
  padding: 8px;
  border-radius: 8px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fmt:hover:not(:disabled) {
  border-color: var(--border-strong);
  background: rgba(56, 189, 248, 0.08);
}
.fmt-name {
  font-size: 12px;
  font-weight: 600;
}
.fmt-desc {
  font-size: 10px;
  color: var(--text-dim);
  margin-bottom: 4px;
}
.status {
  font-size: 11px;
  color: var(--primary);
}
.report {
  border: 1px solid rgba(52, 211, 153, 0.25);
  background: rgba(52, 211, 153, 0.06);
  border-radius: 10px;
  padding: 10px;
}
.report-title {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 8px;
}
.metrics {
  display: grid;
  gap: 6px;
}
.metrics > div {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
}
.metrics span {
  color: var(--text-dim);
}
.metrics strong {
  text-align: right;
  font-weight: 600;
}
.metrics strong.ok {
  color: var(--success);
}
.pass {
  margin-top: 8px;
  font-size: 11px;
  color: var(--success);
  font-weight: 600;
}
</style>
