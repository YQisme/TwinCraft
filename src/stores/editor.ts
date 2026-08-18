import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { LeftTool, Phase2Menu } from '@/types'
import { LEFT_TOOLS } from '@/data/catalog'

export const useEditorStore = defineStore('editor', () => {
  const leftTool = ref<LeftTool>('models')
  const phase2Open = ref<Phase2Menu | null>(null)
  const moreOpen = ref(false)

  const leftToolMeta = computed(() => LEFT_TOOLS.find((t) => t.id === leftTool.value)!)
  const isPhase2Tool = computed(() => leftToolMeta.value.phase === 2)

  function setLeftTool(id: LeftTool) {
    leftTool.value = id
  }

  function openPhase2(id: Phase2Menu) {
    phase2Open.value = id
  }

  function closePhase2() {
    phase2Open.value = null
  }

  return {
    leftTool,
    phase2Open,
    moreOpen,
    leftToolMeta,
    isPhase2Tool,
    setLeftTool,
    openPhase2,
    closePhase2,
  }
})
