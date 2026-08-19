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

function projectInitial(name: string) {
  const text = (name || '项').trim()
  return text.charAt(0).toUpperCase()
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
      <section class="panel projects-panel">
        <div class="panel-head">
          <div>
            <div class="panel-title">我的项目</div>
            <div class="panel-sub">共 {{ items.length }} 个场景</div>
          </div>
          <button class="btn btn-ghost btn-sm" :disabled="loading" @click="refresh">刷新</button>
        </div>

        <div class="create">
          <input v-model="newName" maxlength="40" placeholder="新项目名称" @keydown.enter="createProject" />
          <button class="btn btn-primary btn-sm" :disabled="creating" @click="createProject">
            {{ creating ? '创建中…' : '新建项目' }}
          </button>
        </div>

        <p v-if="error" class="error">{{ error }}</p>
        <p v-if="loading" class="empty pad">加载中…</p>
        <p v-else-if="!items.length" class="empty pad">暂无项目，先新建一个场景工程。</p>

        <div v-else class="card-grid">
          <article
            v-for="item in items"
            :key="item.id"
            class="project-card"
            :class="{ on: item.id === selectedId }"
            @click="selectProject(item.id)"
            @dblclick="openInEditor(item.id)"
          >
            <div class="cover">
              <img v-if="item.thumbnail" class="cover-img" :src="item.thumbnail" :alt="item.name" loading="lazy" />
              <div v-else class="cover-ph">
                <span class="cover-letter">{{ projectInitial(item.name) }}</span>
              </div>
              <div class="cover-actions">
                <button class="btn btn-primary btn-sm" @click.stop="openInEditor(item.id)">打开</button>
              </div>
            </div>
            <div class="card-body">
              <strong class="card-name">{{ item.name }}</strong>
              <span class="card-time">更新于 {{ formatTime(item.updatedAt) }}</span>
            </div>
          </article>
        </div>
      </section>

      <section class="panel detail-panel">
        <div class="panel-title">场景详情</div>
        <div v-if="!selected" class="empty pad">从左侧选择一个项目</div>
        <div v-else class="detail">
          <div class="detail-preview">
            <img v-if="selected.thumbnail" :src="selected.thumbnail" :alt="selected.name" />
            <div v-else class="detail-preview-ph">{{ projectInitial(selected.name) }}</div>
          </div>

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
  grid-template-columns: 1fr minmax(300px, 380px);
  gap: 12px;
  padding: 12px;
}
.panel {
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 12px;
  min-height: 0;
}
.projects-panel {
  overflow: auto;
}
.detail-panel {
  overflow: auto;
  display: flex;
  flex-direction: column;
}
.detail-panel .panel-title {
  flex-shrink: 0;
  padding: 14px 14px 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 14px 0;
}
.panel-title {
  font-size: 13px;
  font-weight: 600;
}
.panel-sub {
  font-size: 11px;
  color: var(--text-dim);
  margin-top: 2px;
}
.create {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  margin-top: 10px;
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
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  padding: 14px;
}
.project-card {
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-1);
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
}
.project-card:hover {
  border-color: var(--border-strong);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  transform: translateY(-1px);
}
.project-card.on {
  border-color: rgba(56, 189, 248, 0.65);
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
}
.cover {
  position: relative;
  aspect-ratio: 16 / 10;
  background: #0b1220;
  overflow: hidden;
}
.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cover-ph {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.25), rgba(99, 102, 241, 0.18));
}
.cover-letter {
  font-size: 32px;
  font-weight: 700;
  color: rgba(186, 230, 253, 0.85);
}
.cover-actions {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(11, 18, 32, 0.55);
  opacity: 0;
  transition: opacity 0.15s;
}
.project-card:hover .cover-actions {
  opacity: 1;
}
.card-body {
  padding: 10px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.card-name {
  font-size: 13px;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-time {
  font-size: 11px;
  color: var(--text-dim);
}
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
  padding: 8px 14px;
}
.detail {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.detail-preview {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #0b1220;
}
.detail-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.detail-preview-ph {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  font-size: 48px;
  font-weight: 700;
  color: rgba(186, 230, 253, 0.85);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.25), rgba(99, 102, 241, 0.18));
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
    grid-template-rows: 1fr auto;
  }
  .detail-panel {
    max-height: 50vh;
  }
}
@media (max-width: 640px) {
  .card-grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 10px;
    padding: 10px;
  }
}
</style>
