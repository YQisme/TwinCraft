<script setup lang="ts">
import { ref } from 'vue'
import { useAdvancedStore } from '@/stores/advanced'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import { useWorkspaceStore } from '@/stores/workspace'
import { copyText, createShare, shareUrl } from '@/services/share'

const adv = useAdvancedStore()
const scene = useSceneStore()
const collab = useCollabStore()
const workspace = useWorkspaceStore()
const url = ref('')
const copied = ref(false)

function generate() {
  adv.patchPublish({ title: adv.state.publish.title || scene.settings.name })
  const record = createShare({
    title: adv.state.publish.title || scene.settings.name,
    author: adv.state.publish.author || collab.localUser.name,
    snapshot: { ...scene.getSnapshot(), selectedId: null },
  })
  url.value = shareUrl(record.id)
  copied.value = false
  workspace.showToast('已生成只读分享链接')
}

async function copy() {
  if (!url.value) generate()
  copied.value = await copyText(url.value)
}
</script>

<template>
  <div class="pane">
    <div class="field">
      <label>发布标题</label>
      <input :value="adv.state.publish.title" @change="adv.patchPublish({ title: ($event.target as HTMLInputElement).value })" />
    </div>
    <div class="field">
      <label>作者</label>
      <input :value="adv.state.publish.author" @change="adv.patchPublish({ author: ($event.target as HTMLInputElement).value })" />
    </div>
    <label class="check"><input type="checkbox" :checked="adv.state.publish.public" @change="adv.patchPublish({ public: !adv.state.publish.public })" />公开链接</label>
    <label class="check"><input type="checkbox" :checked="adv.state.publish.allowCopy" @change="adv.patchPublish({ allowCopy: !adv.state.publish.allowCopy })" />允许复制场景</label>
    <label class="check"><input type="checkbox" :checked="adv.state.publish.watermark" @change="adv.patchPublish({ watermark: !adv.state.publish.watermark })" />预览水印</label>
    <div class="row">
      <button class="btn btn-primary btn-sm" @click="generate">生成分享链接</button>
      <button class="btn btn-ghost btn-sm" :disabled="!url" @click="copy">{{ copied ? '已复制' : '复制' }}</button>
    </div>
    <input v-if="url" class="url" readonly :value="url" />
    <p class="hint">完整工程（含数据驱动与高级配置）请用「文件 → 导出 JSON」。分享链接主要携带场景图。</p>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 10px; }
.field label { font-size: 11px; color: var(--text-dim); display: block; margin-bottom: 4px; }
.field input, .url { width: 100%; background: var(--bg-1); border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; }
.check { display: flex; gap: 8px; align-items: center; font-size: 12px; }
.row { display: flex; gap: 8px; }
.hint { font-size: 12px; color: var(--text-dim); }
</style>
