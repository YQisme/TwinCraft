<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSceneStore } from '@/stores/scene'
import { useCollabStore } from '@/stores/collab'
import { useWorkspaceStore } from '@/stores/workspace'
import { copyText, createShare, shareUrl } from '@/services/share'

const scene = useSceneStore()
const collab = useCollabStore()
const workspace = useWorkspaceStore()

const copied = ref(false)
const currentUrl = ref('')

const title = computed({
  get: () => workspace.shareTitle,
  set: (v) => {
    workspace.shareTitle = v
  },
})

function generate() {
  const record = createShare({
    title: title.value.trim() || '未命名场景',
    author: collab.localUser.name,
    snapshot: { ...scene.getSnapshot(), selectedId: null },
  })
  currentUrl.value = shareUrl(record.id)
  copied.value = false
}

async function copyLink() {
  if (!currentUrl.value) generate()
  const ok = await copyText(currentUrl.value)
  copied.value = ok
  workspace.showToast(ok ? '预览链接已复制' : '复制失败，请手动复制')
}

async function nativeShare() {
  if (!currentUrl.value) generate()
  if (navigator.share) {
    try {
      await navigator.share({
        title: title.value,
        text: `预览 3D 场景：${title.value}`,
        url: currentUrl.value,
      })
    } catch {
      /* user cancelled */
    }
  } else {
    await copyLink()
  }
}

function close() {
  workspace.shareOpen = false
}
</script>

<template>
  <div class="mask" @click.self="close">
    <div class="dialog">
      <div class="panel-title">
        <span>分享预览</span>
        <button class="btn btn-ghost btn-sm" @click="close">关闭</button>
      </div>
      <div class="body">
        <p class="hint">生成只读预览链接，对方无需登录即可在浏览器中查看场景外观。不含数据绑定、HUD 与脚本。</p>
        <div class="field">
          <label>场景标题</label>
          <input v-model="title" maxlength="40" @change="currentUrl = ''" />
        </div>
        <div class="row">
          <button class="btn btn-primary" @click="generate">生成链接</button>
          <button class="btn btn-ghost" :disabled="!currentUrl" @click="copyLink">
            {{ copied ? '已复制' : '复制链接' }}
          </button>
          <button class="btn btn-ghost" :disabled="!currentUrl" @click="nativeShare">系统分享</button>
        </div>
        <div v-if="currentUrl" class="link-box">
          <input :value="currentUrl" readonly @focus="($event.target as HTMLInputElement).select()" />
        </div>
        <p class="note">分享只携带场景图，适合随手给人看一眼。完整孪生运行请用「高级 → 发布」。链接默认保存在本机浏览器。</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(2, 6, 16, 0.62);
  display: grid;
  place-items: center;
  padding: 20px;
}
.dialog {
  width: min(520px, 100%);
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: var(--shadow);
  overflow: hidden;
}
.body {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hint,
.note {
  font-size: 12px;
  color: var(--text-dim);
  line-height: 1.5;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.link-box input {
  width: 100%;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
}
</style>
