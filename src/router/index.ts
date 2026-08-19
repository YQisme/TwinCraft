import { createRouter, createWebHistory } from 'vue-router'
import Workspace from '@/views/Workspace.vue'
import SharePreview from '@/views/SharePreview.vue'
import PublishPreview from '@/views/PublishPreview.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'workspace', component: Workspace },
    { path: '/s/:shareId', name: 'share', component: SharePreview },
    { path: '/p/:publishId', name: 'publish', component: PublishPreview },
  ],
})

export default router
