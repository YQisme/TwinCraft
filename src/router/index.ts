import { createRouter, createWebHistory } from 'vue-router'
import Workspace from '@/views/Workspace.vue'
import SharePreview from '@/views/SharePreview.vue'
import PublishPreview from '@/views/PublishPreview.vue'
import LoginView from '@/views/admin/LoginView.vue'
import AdminProjects from '@/views/admin/AdminProjects.vue'
import { useAuthStore } from '@/stores/auth'
import { setProjectId } from '@/services/api'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/admin/login', name: 'login', component: LoginView, meta: { public: true } },
    { path: '/admin', name: 'admin', component: AdminProjects, meta: { requiresAuth: true } },
    { path: '/', name: 'workspace', component: Workspace, meta: { requiresAuth: true } },
    { path: '/s/:shareId', name: 'share', component: SharePreview, meta: { public: true } },
    { path: '/p/:publishId', name: 'publish', component: PublishPreview, meta: { public: true } },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.bootstrapped) await auth.bootstrap()

  if (to.name === 'workspace') {
    const project = typeof to.query.project === 'string' ? to.query.project : ''
    if (project) setProjectId(project)
  }

  if (to.meta.public) {
    if (to.name === 'login' && auth.isLoggedIn) return { path: '/admin' }
    return true
  }

  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { path: '/admin/login', query: { redirect: to.fullPath } }
  }
  return true
})

export default router
