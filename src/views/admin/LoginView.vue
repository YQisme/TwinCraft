<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const username = ref('admin')
const password = ref('123456')
const error = ref('')
const busy = ref(false)

async function submit() {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    await auth.login(username.value.trim(), password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin'
    await router.replace(redirect || '/admin')
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="panel">
      <div class="brand">
        <div class="logo">◈</div>
        <div>
          <h1>孪生智造 · 项目中心</h1>
          <p>登录后管理项目与场景</p>
        </div>
      </div>
      <form class="form" @submit.prevent="submit">
        <div class="field">
          <label>账号</label>
          <input v-model="username" autocomplete="username" placeholder="admin" />
        </div>
        <div class="field">
          <label>密码</label>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            placeholder="密码"
          />
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn btn-primary submit" :disabled="busy" type="submit">
          {{ busy ? '登录中…' : '登录' }}
        </button>
        <p class="hint">演示账号：admin / 123456（首次启动自动创建）</p>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  padding: 24px;
  background:
    radial-gradient(ellipse at 20% 10%, rgba(14, 165, 233, 0.18), transparent 45%),
    radial-gradient(ellipse at 80% 90%, rgba(37, 99, 235, 0.16), transparent 40%),
    var(--bg-0);
}
.panel {
  width: min(420px, 100%);
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: var(--shadow);
  padding: 22px;
}
.brand {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 18px;
}
.logo {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #0ea5e9, #6366f1);
  color: white;
  font-size: 18px;
}
h1 {
  font-size: 18px;
  margin-bottom: 4px;
}
.brand p,
.hint {
  font-size: 12px;
  color: var(--text-dim);
}
.form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.submit {
  width: 100%;
  margin-top: 8px;
  padding: 10px 12px;
}
.error {
  color: var(--danger);
  font-size: 12px;
  margin: 4px 0;
}
.hint {
  margin-top: 12px;
  line-height: 1.5;
}
</style>
