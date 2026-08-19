<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import {
  createProjectRemote,
  deleteProjectRemote,
  deletePublicationRemote,
  listProjectPublicationsRemote,
  listProjectsRemote,
  renameProjectRemote,
  republishPublicationRemote,
  setProjectId,
  unpublishPublicationRemote,
  type ProjectListItem,
  type PublicationListItem,
} from '@/services/api'
import { clearProjectLocal } from '@/services/persistence'

const PUBLISH_LOCAL_PREFIX = 'dt-publish:'

function clearLocalPublish(id: string) {
  try {
    localStorage.removeItem(PUBLISH_LOCAL_PREFIX + id)
  } catch {
    /* ignore */
  }
}

const auth = useAuthStore()
const router = useRouter()

const items = ref<ProjectListItem[]>([])
const loading = ref(false)
const error = ref('')
const creating = ref(false)
const newName = ref('未命名场景')
const selectedId = ref<string | null>(null)
const pubs = ref<PublicationListItem[]>([])
const pubsLoading = ref(false)
const renameDraft = ref('')

const selected = computed(() => items.value.find((p) => p.id === selectedId.value) ?? null)

function formatTime(ts: number) {
  if (!ts) return '-'
  return new Date(ts).toLocaleString('zh-CN', { hour12: false })
}

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    items.value = await listProjectsRemote()
    if (selectedId.value && !items.value.some((p) => p.id === selectedId.value)) {
      selectedId.value = null
      pubs.value = []
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function selectProject(id: string) {
  selectedId.value = id
  renameDraft.value = items.value.find((p) => p.id === id)?.name || ''
  pubsLoading.value = true
  try {
    pubs.value = await listProjectPublicationsRemote(id)
  } catch {
    pubs.value = []
  } finally {
    pubsLoading.value = false
  }
}

async function createProject() {
  if (creating.value) return
  creating.value = true
  error.value = ''
  try {
    const created = await createProjectRemote(newName.value.trim() || '未命名场景')
    newName.value = '未命名场景'
    await refresh()
    await selectProject(created.id)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建失败'
  } finally {
    creating.value = false
  }
}

async function renameSelected() {
  if (!selected.value) return
  const name = renameDraft.value.trim()
  if (!name) return
  try {
    await renameProjectRemote(selected.value.id, name)
    await refresh()
    renameDraft.value = name
  } catch (err) {
    error.value = err instanceof Error ? err.message : '重命名失败'
  }
}

async function removeSelected() {
  if (!selected.value) return
  if (!window.confirm(`确定删除项目「${selected.value.name}」？此操作不可恢复。`)) return
  try {
    const id = selected.value.id
    await deleteProjectRemote(id)
    clearProjectLocal(id)
    selectedId.value = null
    pubs.value = []
    await refresh()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除失败'
  }
}

function openInEditor(id: string) {
  setProjectId(id)
  window.location.assign(`/?project=${encodeURIComponent(id)}`)
}

function openPublish(id: string) {
  window.open(`/p/${id}`, '_blank', 'noopener')
}

async function unpublishOne(p: PublicationListItem) {
  if (p.unpublished) return
  if (!window.confirm(`确定下线「${p.title || p.id}」？运行页链接将失效，记录仍会保留。`)) return
  error.value = ''
  try {
    await unpublishPublicationRemote(p.id)
    clearLocalPublish(p.id)
    if (selectedId.value) await selectProject(selectedId.value)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '下线失败'
  }
}

async function republishOne(p: PublicationListItem) {
  if (!p.unpublished) return
  if (!window.confirm(`确定重新上线「${p.title || p.id}」？将恢复原有运行页链接与快照内容。`)) return
  error.value = ''
  try {
    await republishPublicationRemote(p.id)
    clearLocalPublish(p.id)
    if (selectedId.value) await selectProject(selectedId.value)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '重新上线失败'
  }
}

async function deleteOne(p: PublicationListItem) {
  if (!window.confirm(`确定永久删除发布「${p.title || p.id}」？此操作不可恢复。`)) return
  error.value = ''
  try {
    await deletePublicationRemote(p.id)
    clearLocalPublish(p.id)
    if (selectedId.value) await selectProject(selectedId.value)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除失败'
  }
}

async function logout() {
  await auth.logout()
  await router.replace('/admin/login')
}

onMounted(async () => {
  await refresh()
})
</script>

<template>
  <div class="admin">
    <header class="top">
      <div class="brand">
        <div class="logo">◈</div>
        <div>
          <div class="title">项目中心</div>
          <div class="sub">管理项目与场景（一份工程 = 一个可编辑场景）</div>
        </div>
      </div>
      <div class="user">
        <span>{{ auth.user?.displayName || auth.user?.username }}</span>
        <button class="btn btn-ghost btn-sm" @click="logout">退出登录</button>
      </div>
    </header>

    <main class="body">
      <section class="panel list-panel">
        <div class="panel-title">
          <span>项目列表</span>
          <button class="btn btn-ghost btn-sm" :disabled="loading" @click="refresh">刷新</button>
        </div>
        <div class="create">
          <input v-model="newName" maxlength="40" placeholder="新项目名称" @keydown.enter="createProject" />
          <button class="btn btn-primary btn-sm" :disabled="creating" @click="createProject">
            {{ creating ? '创建中…' : '新建项目' }}
          </button>
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <p v-if="loading" class="empty">加载中…</p>
        <p v-else-if="!items.length" class="empty">暂无项目，先新建一个场景工程。</p>
        <ul v-else class="list">
          <li
            v-for="item in items"
            :key="item.id"
            :class="{ on: item.id === selectedId }"
            @click="selectProject(item.id)"
          >
            <strong>{{ item.name }}</strong>
            <span>{{ formatTime(item.updatedAt) }}</span>
          </li>
        </ul>
      </section>

      <section class="panel detail-panel">
        <div class="panel-title">
          <span>场景详情</span>
        </div>
        <div v-if="!selected" class="empty pad">从左侧选择一个项目</div>
        <div v-else class="detail">
          <div class="field">
            <label>场景名称</label>
            <div class="row">
              <input v-model="renameDraft" maxlength="40" />
              <button class="btn btn-ghost btn-sm" @click="renameSelected">保存名称</button>
            </div>
          </div>
          <div class="meta">
            <div><span>项目 ID</span><code>{{ selected.id }}</code></div>
            <div><span>更新时间</span><em>{{ formatTime(selected.updatedAt) }}</em></div>
          </div>
          <div class="actions">
            <button class="btn btn-primary" @click="openInEditor(selected.id)">打开编辑器</button>
            <button class="btn btn-danger btn-sm" @click="removeSelected">删除项目</button>
          </div>

          <div class="pubs">
            <div class="pubs-title">发布记录</div>
            <p v-if="pubsLoading" class="empty">加载发布记录…</p>
            <p v-else-if="!pubs.length" class="empty">该项目尚无发布记录。可在编辑器「高级 → 发布」上线。</p>
            <ul v-else>
              <li v-for="p in pubs" :key="p.id">
                <div>
                  <strong>{{ p.title || p.id }}</strong>
                  <span class="tag" :class="{ 'tag-warning': p.unpublished }">
                    {{ p.unpublished ? '已下线' : p.public ? '公开' : '未公开' }}
                  </span>
                </div>
                <div class="pub-meta">
                  <span>{{ formatTime(p.publishedAt) }}</span>
                  <div class="pub-actions">
                    <button
                      class="btn btn-ghost btn-sm"
                      :disabled="p.unpublished"
                      @click="openPublish(p.id)"
                    >
                      打开运行页
                    </button>
                    <button
                      v-if="!p.unpublished"
                      class="btn btn-ghost btn-sm"
                      @click="unpublishOne(p)"
                    >
                      下线
                    </button>
                    <button
                      v-else
                      class="btn btn-primary btn-sm"
                      @click="republishOne(p)"
                    >
                      重新上线
                    </button>
                    <button class="btn btn-danger btn-sm" @click="deleteOne(p)">删除</button>
                  </div>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.admin {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(ellipse at 10% 0%, rgba(14, 165, 233, 0.12), transparent 40%),
    var(--bg-0);
}
.top {
  height: var(--header-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(180deg, #101a2e, #0c1424);
}
.brand {
  display: flex;
  gap: 10px;
  align-items: center;
}
.logo {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #0ea5e9, #6366f1);
}
.title {
  font-size: 13px;
  font-weight: 700;
}
.sub {
  font-size: 11px;
  color: var(--text-dim);
}
.user {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-dim);
}
.body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(280px, 360px) 1fr;
  gap: 12px;
  padding: 12px;
}
.panel {
  min-height: 0;
  overflow: auto;
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 12px;
}
.create {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}
.create input,
.row input {
  flex: 1;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px 8px;
}
.list {
  list-style: none;
}
.list li {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
}
.list li:hover {
  background: rgba(56, 189, 248, 0.06);
}
.list li.on {
  background: rgba(56, 189, 248, 0.12);
}
.list strong {
  font-size: 13px;
}
.list span,
.empty,
.pub-meta {
  font-size: 11px;
  color: var(--text-dim);
}
.empty.pad {
  padding: 24px;
}
.error {
  color: var(--danger);
  font-size: 12px;
  padding: 8px 12px;
}
.detail {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.row {
  display: flex;
  gap: 8px;
}
.meta {
  display: grid;
  gap: 8px;
  font-size: 12px;
}
.meta span {
  color: var(--text-dim);
  margin-right: 8px;
}
.meta code {
  font-size: 11px;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.pubs {
  border-top: 1px solid var(--border);
  padding-top: 12px;
}
.pubs-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}
.pubs ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pubs li {
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-1);
}
.pubs li > div:first-child {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.pub-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.pub-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
@media (max-width: 860px) {
  .body {
    grid-template-columns: 1fr;
  }
}
</style>
