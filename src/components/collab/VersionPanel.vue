<script setup lang="ts">
import { computed, ref } from 'vue'
import { useVersionStore } from '@/stores/version'
import { useCollabStore } from '@/stores/collab'
import type { DiffResult } from '@/types'

const version = useVersionStore()
const collab = useCollabStore()
const message = ref('')
const diff = ref<DiffResult | null>(null)
const showDiff = ref(false)

const changeTypeLabel = {
  added: '新增',
  removed: '删除',
  modified: '修改',
} as const

function formatVal(v: unknown): string {
  if (v === undefined) return '—'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function doCommit() {
  const msg = message.value.trim() || `手动提交 · ${new Date().toLocaleString()}`
  version.commit(msg)
  message.value = ''
}

function doRestore(id: string) {
  if (!window.confirm('确定恢复到该版本？当前未提交的修改将丢失。')) return
  version.restore(id)
  collab.broadcastLocal('version', { action: 'restore', versionId: id })
}

function runDiff() {
  diff.value = version.getDiff()
  showDiff.value = true
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleString()
}

const summaryText = computed(() => {
  if (!diff.value) return ''
  const s = diff.value.summary
  return `+${s.added} / ~${s.modified} / -${s.removed}`
})
</script>

<template>
  <div class="panel-card version">
    <div class="panel-title">
      <span>版本管理 & 差异对比</span>
      <button class="btn btn-ghost btn-sm" @click="runDiff">对比</button>
    </div>
    <div class="body">
      <div class="commit-box">
        <input v-model="message" placeholder="版本说明…" @keyup.enter="doCommit" />
        <button class="btn btn-primary btn-sm" @click="doCommit">提交</button>
      </div>

      <div class="compare">
        <div class="field">
          <label>对比起点</label>
          <select
            :value="version.compareFromId ?? ''"
            @change="version.setCompare(($event.target as HTMLSelectElement).value || null, version.compareToId)"
          >
            <option value="" disabled>选择版本</option>
            <option v-for="v in version.sortedVersions" :key="v.id" :value="v.id">
              {{ v.label }} · {{ v.message.slice(0, 20) }}
            </option>
          </select>
        </div>
        <div class="field">
          <label>对比终点</label>
          <select
            :value="version.compareToId ?? ''"
            @change="version.setCompare(version.compareFromId, ($event.target as HTMLSelectElement).value || null)"
          >
            <option value="" disabled>选择版本</option>
            <option v-for="v in version.sortedVersions" :key="v.id" :value="v.id">
              {{ v.label }} · {{ v.message.slice(0, 20) }}
            </option>
          </select>
        </div>
      </div>

      <div class="list">
        <div
          v-for="v in version.sortedVersions"
          :key="v.id"
          class="item"
          :class="{ current: v.id === version.currentVersionId }"
        >
          <div class="top">
            <strong>{{ v.label }}</strong>
            <span v-if="v.id === version.currentVersionId" class="tag tag-success">当前</span>
            <span v-for="t in v.tags" :key="t" class="tag tag-purple">{{ t }}</span>
          </div>
          <div class="msg">{{ v.message }}</div>
          <div class="meta">{{ v.author }} · {{ formatTime(v.createdAt) }}</div>
          <div class="ops">
            <button class="btn btn-ghost btn-sm" @click="doRestore(v.id)">恢复</button>
            <button class="btn btn-ghost btn-sm" @click="version.tag(v.id, '稳定')">打标</button>
            <button
              class="btn btn-ghost btn-sm"
              @click="version.setCompare(v.id, version.compareToId); runDiff()"
            >
              作为起点
            </button>
          </div>
        </div>
        <div v-if="!version.versions.length" class="hint">尚无版本，提交后可追溯变更</div>
      </div>

      <div v-if="showDiff && diff" class="diff">
        <div class="diff-head">
          <span>差异对比</span>
          <span class="tag">{{ summaryText }}</span>
        </div>
        <div v-if="!diff.items.length" class="hint">两个版本无差异</div>
        <div v-for="item in diff.items" :key="item.nodeId + item.changeType" class="diff-item">
          <div class="diff-title">
            <span
              class="tag"
              :class="{
                'tag-success': item.changeType === 'added',
                'tag-danger': item.changeType === 'removed',
                'tag-warning': item.changeType === 'modified',
              }"
            >
              {{ changeTypeLabel[item.changeType] }}
            </span>
            <strong>{{ item.nodeName }}</strong>
          </div>
          <div v-for="(f, i) in item.fields.slice(0, 6)" :key="i" class="field-diff">
            <code>{{ f.field }}</code>
            <span class="before">{{ formatVal(f.before) }}</span>
            <span>→</span>
            <span class="after">{{ formatVal(f.after) }}</span>
          </div>
        </div>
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
.commit-box {
  display: flex;
  gap: 6px;
}
.commit-box input {
  flex: 1;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px 8px;
  font-size: 12px;
}
.compare {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.list {
  max-height: 200px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.item {
  padding: 8px;
  border-radius: 8px;
  background: var(--bg-1);
  border: 1px solid var(--border);
}
.item.current {
  border-color: rgba(52, 211, 153, 0.4);
}
.top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.msg {
  font-size: 11px;
  margin-top: 4px;
}
.meta {
  font-size: 10px;
  color: var(--text-dim);
  margin-top: 2px;
}
.ops {
  display: flex;
  gap: 4px;
  margin-top: 6px;
}
.diff {
  border-top: 1px solid var(--border);
  padding-top: 10px;
  max-height: 220px;
  overflow: auto;
}
.diff-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
}
.diff-item {
  padding: 8px;
  margin-bottom: 6px;
  background: rgba(15, 23, 42, 0.6);
  border-radius: 8px;
  border: 1px solid var(--border);
}
.diff-title {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  margin-bottom: 6px;
}
.field-diff {
  display: grid;
  grid-template-columns: 70px 1fr auto 1fr;
  gap: 4px;
  font-size: 10px;
  align-items: start;
  margin-bottom: 2px;
}
.field-diff code {
  color: var(--primary);
}
.before {
  color: var(--danger);
  word-break: break-all;
}
.after {
  color: var(--success);
  word-break: break-all;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
}
</style>
