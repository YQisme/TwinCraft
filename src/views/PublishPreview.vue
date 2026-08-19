<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import ThreeViewer from '@/components/viewer/ThreeViewer.vue'
import HudLayer from '@/components/overlay/HudLayer.vue'
import TimelineBar from '@/components/twin/TimelineBar.vue'
import ExportMenu from '@/components/preview/ExportMenu.vue'
import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { useAdvancedStore } from '@/stores/advanced'
import { useWorkspaceStore } from '@/stores/workspace'
import { hydrateAndApplyProject } from '@/services/project'
import { loadPublish } from '@/services/publish'
import { startTwinRuntime, stopTwinRuntime } from '@/runtime/twinRuntime'
import type { PublishRecord } from '@/types'

const route = useRoute()
const scene = useSceneStore()
const twin = useTwinStore()
const advanced = useAdvancedStore()
const workspace = useWorkspaceStore()

const missing = ref(false)
const missingHint = ref('')
const ready = ref(false)
const record = ref<PublishRecord | null>(null)

const watermarkText = computed(
  () => advanced.state.publish.title || record.value?.title || scene.settings.name,
)

async function goFullscreen() {
  const el = document.querySelector('.publish-viewport')
  if (!el) return
  if (!document.fullscreenElement) await el.requestFullscreen()
  else await document.exitFullscreen()
}

function openExport() {
  if (!advanced.state.publish.allowCopy) {
    workspace.showToast('发布者已禁止复制场景')
    return
  }
  workspace.exportOpen = true
}

onMounted(async () => {
  workspace.setMode('preview')
  workspace.readOnly = true
  workspace.publishedView = true
  scene.select(null)

  const id = typeof route.params.publishId === 'string' ? route.params.publishId : ''
  if (!id) {
    missing.value = true
    missingHint.value = '发布链接无效'
    document.title = '发布不可用'
    return
  }

  try {
    const loaded = await loadPublish(id)
    if (!loaded) {
      missing.value = true
      missingHint.value = '发布链接无效或已下线（请确认用同一端口打开，或重新发布）'
      document.title = '发布不可用'
      return
    }

    record.value = loaded
    await hydrateAndApplyProject(loaded.project, { persist: false, strictAssets: true })
    advanced.patchPublish({
      title: loaded.title,
      author: loaded.author,
      public: loaded.public,
      allowCopy: loaded.allowCopy,
      watermark: loaded.watermark,
      status: 'published',
      publishId: loaded.id,
      publishedAt: loaded.publishedAt,
    })
    workspace.shareTitle = loaded.title
    document.title = loaded.title
    ready.value = true
    startTwinRuntime()
  } catch (err) {
    console.error('[publish] 打开运行页失败', err)
    missing.value = true
    missingHint.value = err instanceof Error ? `加载失败：${err.message}` : '加载发布内容失败'
    document.title = '发布不可用'
  }
})

onUnmounted(() => {
  stopTwinRuntime(false)
  workspace.publishedView = false
  workspace.readOnly = false
})
</script>

<template>
  <div class="publish-page">
    <template v-if="ready && record">
      <header class="bar">
        <div class="meta">
          <strong>{{ record.title }}</strong>
          <span>{{ record.author || '匿名' }}</span>
          <span class="tag" :class="{ off: !record.public }">{{ record.public ? '公开运行' : '未公开' }}</span>
        </div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" @click="goFullscreen">全屏</button>
          <button
            class="btn btn-ghost btn-sm"
            :disabled="!advanced.state.publish.allowCopy"
            @click="openExport"
          >
            导出
          </button>
        </div>
      </header>
      <section class="publish-viewport">
        <ThreeViewer />
        <HudLayer />
        <TimelineBar />
        <div v-if="advanced.state.publish.watermark" class="watermark">{{ watermarkText }}</div>
        <div v-if="twin.alarms[0]" class="alarm" :class="twin.alarms[0].level">
          {{ twin.alarms[0].message }}
        </div>
        <div v-if="twin.variables.length" class="live">
          <span v-for="v in twin.variables" :key="v.id">{{ v.name }} {{ v.value }}{{ v.unit }}</span>
        </div>
      </section>
      <ExportMenu v-if="workspace.exportOpen" />
      <div v-if="workspace.toast" class="toast">{{ workspace.toast }}</div>
    </template>
    <div v-else-if="missing" class="missing">{{ missingHint }}</div>
    <div v-else class="missing loading">正在加载运行页…</div>
  </div>
</template>

<style scoped>
.publish-page {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #0b1220;
}
.bar {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 12px;
  background: linear-gradient(180deg, #101a2e, #0c1424);
  border-bottom: 1px solid var(--border);
  z-index: 20;
}
.meta {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 12px;
  color: var(--text-dim);
}
.meta strong {
  color: var(--text);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tag {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  color: var(--primary);
  border: 1px solid rgba(56, 189, 248, 0.35);
}
.tag.off {
  color: var(--text-dim);
  border-color: var(--border);
}
.actions {
  display: flex;
  gap: 8px;
}
.publish-viewport {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow: hidden;
}
.watermark {
  position: absolute;
  right: 18px;
  bottom: 48px;
  z-index: 6;
  font-size: 18px;
  letter-spacing: 0.2em;
  color: rgba(148, 163, 184, 0.35);
  pointer-events: none;
  transform: rotate(-12deg);
}
.alarm {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  pointer-events: none;
}
.alarm.danger {
  background: rgba(239, 68, 68, 0.9);
}
.alarm.warning {
  background: rgba(251, 191, 36, 0.9);
  color: #111;
}
.alarm.info {
  background: rgba(56, 189, 248, 0.9);
  color: #082f49;
}
.live {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 8;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(7, 11, 20, 0.72);
  border: 1px solid var(--border);
  font-size: 11px;
  pointer-events: none;
}
.toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 80;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 12px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid var(--border-strong);
  color: var(--primary);
}
.missing {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: var(--text-dim);
  font-size: 14px;
}
.loading {
  color: var(--primary);
}
</style>
