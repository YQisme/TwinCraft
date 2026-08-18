<script setup lang="ts">
import { useAdvancedStore } from '@/stores/advanced'
import { useWorkspaceStore } from '@/stores/workspace'
import type { UserRole } from '@/types/advanced'

const adv = useAdvancedStore()
const workspace = useWorkspaceStore()
const roles: Array<{ id: UserRole; name: string; desc: string }> = [
  { id: 'admin', name: '管理员', desc: '全部编辑与发布' },
  { id: 'editor', name: '编辑者', desc: '可改场景，不可改权限' },
  { id: 'viewer', name: '只读预览', desc: '强制进入预览，无法编辑' },
]

function pick(role: UserRole) {
  adv.setRole(role)
  if (role === 'viewer') {
    workspace.readOnly = true
    workspace.setMode('preview')
    workspace.showToast('已切换为只读预览')
    return
  }
  workspace.readOnly = false
}
</script>

<template>
  <div class="pane">
    <p class="hint">当前角色：{{ roles.find((r) => r.id === adv.state.role)?.name }}</p>
    <button
      v-for="r in roles"
      :key="r.id"
      class="role"
      :class="{ on: adv.state.role === r.id }"
      @click="pick(r.id)"
    >
      <strong>{{ r.name }}</strong>
      <span>{{ r.desc }}</span>
    </button>
    <label class="check">
      <input type="checkbox" :checked="adv.state.physics.enabled" @change="adv.patchPhysics({ enabled: !adv.state.physics.enabled })" />
      简易物理（重力落地，仅预览时作用于带 LOD 的物体）
    </label>
  </div>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; gap: 8px; }
.hint { font-size: 12px; color: var(--text-dim); }
.role {
  text-align: left; padding: 10px; border-radius: 10px;
  background: var(--bg-1); border: 1px solid var(--border); display: flex; flex-direction: column; gap: 2px;
}
.role.on { border-color: var(--border-strong); background: rgba(56, 189, 248, 0.1); }
.role span { font-size: 11px; color: var(--text-dim); }
.check { display: flex; gap: 8px; align-items: center; font-size: 12px; color: var(--text-dim); margin-top: 8px; }
</style>
