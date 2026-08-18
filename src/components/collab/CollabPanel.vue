<script setup lang="ts">
import { useCollabStore } from '@/stores/collab'

const collab = useCollabStore()

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString()
}

const typeLabel: Record<string, string> = {
  join: '加入',
  leave: '离开',
  select: '选中',
  transform: '变换',
  import: '导入',
  delete: '删除',
  rename: '重命名',
  version: '版本',
}
</script>

<template>
  <div class="panel-card collab">
    <div class="panel-title">
      <span>多人协同</span>
      <span class="tag" :class="collab.connected ? 'tag-success' : ''">
        {{ collab.connected ? collab.roomId : '离线' }}
      </span>
    </div>
    <div class="body">
      <div class="users">
        <div
          v-for="u in collab.allUsers"
          :key="u.id"
          class="user"
          :class="{ offline: !u.online }"
        >
          <span class="avatar" :style="{ background: u.color }">{{ u.name.slice(0, 1) }}</span>
          <div class="info">
            <div class="name">{{ u.name }}{{ u.id === collab.localUser.id ? ' (我)' : '' }}</div>
            <div class="meta">{{ u.online ? '在线编辑中' : '已离线' }}</div>
          </div>
        </div>
        <div v-if="!collab.connected" class="hint">加入房间后会模拟多位同事同时编辑。</div>
        <div class="row">
          <button v-if="!collab.connected" class="btn btn-primary btn-sm" @click="collab.connect()">加入协同</button>
          <button v-else class="btn btn-ghost btn-sm" @click="collab.disconnect()">离开房间</button>
        </div>
      </div>

      <div class="feed-title">操作流 / 变更追溯</div>
      <div class="feed">
        <div v-for="ev in collab.events.slice(0, 40)" :key="ev.id" class="event">
          <span class="dot" />
          <div>
            <div class="line">
              <strong>{{ ev.userName }}</strong>
              <span class="act">{{ typeLabel[ev.type] || ev.type }}</span>
              <span v-if="ev.payload?.nodeName" class="target">{{ ev.payload.nodeName }}</span>
              <span v-if="ev.payload?.label" class="target">{{ ev.payload.label }}</span>
            </div>
            <div class="time">{{ formatTime(ev.timestamp) }}</div>
          </div>
        </div>
        <div v-if="!collab.events.length" class="hint">暂无协同事件</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.body {
  padding: 10px;
}
.users {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.user {
  display: flex;
  align-items: center;
  gap: 8px;
}
.user.offline {
  opacity: 0.45;
}
.avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  color: #0b1220;
}
.name {
  font-size: 12px;
  font-weight: 600;
}
.meta {
  font-size: 10px;
  color: var(--text-dim);
}
.feed-title {
  font-size: 11px;
  color: var(--text-dim);
  margin-bottom: 6px;
}
.feed {
  max-height: 220px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.event {
  display: flex;
  gap: 8px;
  font-size: 11px;
}
.dot {
  width: 6px;
  height: 6px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--primary);
  flex-shrink: 0;
}
.line {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.act {
  color: var(--accent);
}
.target {
  color: var(--warning);
}
.time {
  color: var(--text-dim);
  font-size: 10px;
}
.hint {
  font-size: 11px;
  color: var(--text-dim);
  padding: 8px 0;
}
.row {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
</style>
