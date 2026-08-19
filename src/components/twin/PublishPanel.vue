<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAdvancedStore } from '@/stores/advanced'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import { useWorkspaceStore } from '@/stores/workspace'
import { copyText } from '@/services/share'
import { publishCurrentProject, publishUrl, unpublishCurrentProject } from '@/services/publish'

const adv = useAdvancedStore()
const scene = useSceneStore()
const collab = useCollabStore()
const workspace = useWorkspaceStore()

const copied = ref(false)
const busy = ref(false)
const cfg = computed(() => adv.state.publish)
const canPublish = computed(() => adv.state.role !== 'viewer' && !workspace.readOnly)
const url = computed(() => (cfg.value.publishId ? publishUrl(cfg.value.publishId) : ''))
const statusLabel = computed(() => {
  if (cfg.value.status === 'published') {
    const at = cfg.value.publishedAt
      ? new Date(cfg.value.publishedAt).toLocaleString('zh-CN', { hour12: false })
      : ''
    return at ? `已发布 · ${at}` : '已发布'
  }
  if (cfg.value.status === 'unpublished') return '已下线'
  return '未发布'
})
const primaryLabel = computed(() => {
  if (cfg.value.status === 'published') return '更新发布'
  if (cfg.value.status === 'unpublished') return '重新发布'
  return '发布上线'
})

function setTitle(e: Event) {
  adv.patchPublish({ title: (e.target as HTMLInputElement).value })
}

function setAuthor(e: Event) {
  adv.patchPublish({ author: (e.target as HTMLInputElement).value })
}

async function publish() {
  if (!canPublish.value || busy.value) return
  busy.value = true
  copied.value = false
  try {
    adv.patchPublish({
      title: cfg.value.title || scene.settings.name,
      author: cfg.value.author || collab.localUser.name,
    })
    const result = await publishCurrentProject()
    workspace.showToast(
      result.remote
        ? '已发布到后台，可跨设备打开运行页'
        : '本机已发布；后台未写入成功，请重启 yarn dev 后再点「更新发布」',
    )
  } catch (err) {
    workspace.showToast(err instanceof Error ? err.message : '发布失败')
  } finally {
    busy.value = false
  }
}

async function unpublish() {
  if (!canPublish.value || busy.value || !cfg.value.publishId) return
  busy.value = true
  try {
    await unpublishCurrentProject()
    copied.value = false
    workspace.showToast('已下线，运行页链接失效')
  } catch (err) {
    workspace.showToast(err instanceof Error ? err.message : '下线失败')
  } finally {
    busy.value = false
  }
}

async function copy() {
  if (!url.value) return
  copied.value = await copyText(url.value)
  workspace.showToast(copied.value ? '运行页链接已复制' : '复制失败，请手动复制')
}

function openPage() {
  if (!url.value || cfg.value.status !== 'published') return
  window.open(url.value, '_blank', 'noopener')
}
</script>

<template>
  <div class="pane">
    <div class="compare">
      <div>
        <strong>发布</strong>
        <span>把完整孪生工程上线为可运行页：数据、HUD、事件都会生效。更新同一链接。</span>
      </div>
      <div>
        <strong>分享</strong>
        <span>预览顶栏的临时场景快照，只看外观，不含数据驱动。两者互不影响。</span>
      </div>
    </div>

    <div class="status" :class="cfg.status">{{ statusLabel }}</div>

    <div class="field">
      <label>发布标题</label>
      <input :value="cfg.title" :disabled="!canPublish" @change="setTitle" />
    </div>
    <div class="field">
      <label>作者</label>
      <input :value="cfg.author" :disabled="!canPublish" @change="setAuthor" />
    </div>
    <label class="check">
      <input
        type="checkbox"
        :checked="cfg.public"
        :disabled="!canPublish"
        @change="adv.patchPublish({ public: !cfg.public })"
      />
      公开运行（关闭后链接仍可用，页面会标记为未公开）
    </label>
    <label class="check">
      <input
        type="checkbox"
        :checked="cfg.allowCopy"
        :disabled="!canPublish"
        @change="adv.patchPublish({ allowCopy: !cfg.allowCopy })"
      />
      允许复制场景（关闭后运行页不能导出 JSON / GLB）
    </label>
    <label class="check">
      <input
        type="checkbox"
        :checked="cfg.watermark"
        :disabled="!canPublish"
        @change="adv.patchPublish({ watermark: !cfg.watermark })"
      />
      运行页水印
    </label>

    <div class="row">
      <button class="btn btn-primary btn-sm" :disabled="!canPublish || busy" @click="publish">
        {{ busy ? '处理中…' : primaryLabel }}
      </button>
      <button
        class="btn btn-ghost btn-sm"
        :disabled="!canPublish || busy || cfg.status !== 'published'"
        @click="unpublish"
      >
        下线
      </button>
      <button class="btn btn-ghost btn-sm" :disabled="!url || cfg.status !== 'published'" @click="copy">
        {{ copied ? '已复制' : '复制链接' }}
      </button>
      <button class="btn btn-ghost btn-sm" :disabled="!url || cfg.status !== 'published'" @click="openPage">
        打开运行页
      </button>
    </div>
    <input v-if="url" class="url" readonly :value="url" />
    <p v-if="!canPublish" class="hint">当前为只读角色，无法发布。</p>
    <p class="hint">
      发布走独立地址 <code>/p/:id</code>，分享仍是 <code>/s/:id</code>。后台在线时运行页可跨设备打开；离线时仅本机浏览器有效。
    </p>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 10px; }
.compare {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.compare div {
  padding: 10px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.compare strong { font-size: 12px; }
.compare span { font-size: 11px; color: var(--text-dim); line-height: 1.45; }
.status {
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--bg-1);
  border: 1px solid var(--border);
  color: var(--text-dim);
}
.status.published {
  color: var(--primary);
  border-color: rgba(56, 189, 248, 0.35);
}
.status.unpublished { color: #fbbf24; }
.field label { font-size: 11px; color: var(--text-dim); display: block; margin-bottom: 4px; }
.field input, .url { width: 100%; background: var(--bg-1); border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; }
.check { display: flex; gap: 8px; align-items: flex-start; font-size: 12px; line-height: 1.4; }
.check input { margin-top: 2px; }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.hint { font-size: 12px; color: var(--text-dim); line-height: 1.5; }
.hint code { font-size: 11px; }
</style>
