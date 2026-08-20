import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { AppMode } from '@/types'

export const useWorkspaceStore = defineStore('workspace', () => {
  const mode = ref<AppMode>('edit')
  const shareOpen = ref(false)
  const exportOpen = ref(false)
  const toast = ref('')
  const readOnly = ref(false)
  const publishedView = ref(false)
  const shareTitle = ref('数字孪生场景')
  const loading = ref('')
  const backendOnline = ref(false)
  /** 视口半透明（X-Ray），Alt+Z 切换 */
  const xrayEnabled = ref(false)

  const isEdit = computed(() => mode.value === 'edit')
  const isPreview = computed(() => mode.value === 'preview')

  function setMode(next: AppMode) {
    mode.value = next
    if (next === 'edit') {
      shareOpen.value = false
      exportOpen.value = false
    }
  }

  function showToast(message: string, ms = 2200) {
    toast.value = message
    window.setTimeout(() => {
      if (toast.value === message) toast.value = ''
    }, ms)
  }

  return {
    mode,
    shareOpen,
    exportOpen,
    toast,
    readOnly,
    publishedView,
    shareTitle,
    loading,
    backendOnline,
    xrayEnabled,
    isEdit,
    isPreview,
    setMode,
    showToast,
  }
})
