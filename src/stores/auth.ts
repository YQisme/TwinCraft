import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { fetchMe, loginRemote, logoutRemote, type AuthUser } from '@/services/api'

const TOKEN_KEY = 'dt-auth-token'

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '')
  const user = ref<AuthUser | null>(null)
  const bootstrapped = ref(false)

  const isLoggedIn = computed(() => Boolean(token.value && user.value))

  function setSession(nextToken: string, nextUser: AuthUser) {
    token.value = nextToken
    user.value = nextUser
    localStorage.setItem(TOKEN_KEY, nextToken)
  }

  function clearSession() {
    token.value = ''
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
  }

  async function bootstrap() {
    if (!token.value) {
      bootstrapped.value = true
      return false
    }
    const me = await fetchMe()
    if (!me) {
      clearSession()
      bootstrapped.value = true
      return false
    }
    user.value = me
    bootstrapped.value = true
    return true
  }

  async function login(username: string, password: string) {
    const result = await loginRemote(username, password)
    if (!result) throw new Error('登录失败')
    setSession(result.token, result.user)
    return result.user
  }

  async function logout() {
    await logoutRemote()
    clearSession()
  }

  return {
    token,
    user,
    bootstrapped,
    isLoggedIn,
    setSession,
    clearSession,
    bootstrap,
    login,
    logout,
  }
})
