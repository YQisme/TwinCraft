import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { SceneSnapshot } from '@/types'
import { useSceneStore } from './scene'

const MAX_STACK = 60
const COALESCE_MS = 700

function cloneSnap(snap: SceneSnapshot): SceneSnapshot {
  return JSON.parse(JSON.stringify(snap)) as SceneSnapshot
}

function snapKey(snap: SceneSnapshot) {
  return JSON.stringify({
    nodes: snap.nodes,
    rootIds: snap.rootIds,
    settings: snap.settings,
  })
}

export const useHistoryStore = defineStore('history', () => {
  const past = ref<SceneSnapshot[]>([])
  const future = ref<SceneSnapshot[]>([])
  const restoring = ref(false)
  const suspended = ref(false)
  const batchDepth = ref(0)

  let lastCoalesceKey: string | null = null
  let lastCoalesceAt = 0
  let lastPushedKey = ''

  const canUndo = computed(() => past.value.length > 0)
  const canRedo = computed(() => future.value.length > 0)

  function currentSnapshot() {
    return cloneSnap(useSceneStore().getSnapshot())
  }

  /** 在场景发生变更前调用，把当前状态压入撤销栈 */
  function capture(coalesceKey?: string) {
    if (restoring.value || suspended.value || batchDepth.value > 0) return

    const now = Date.now()
    if (
      coalesceKey &&
      coalesceKey === lastCoalesceKey &&
      now - lastCoalesceAt < COALESCE_MS
    ) {
      lastCoalesceAt = now
      return
    }

    const snap = currentSnapshot()
    const key = snapKey(snap)
    if (key === lastPushedKey) {
      lastCoalesceKey = coalesceKey ?? null
      lastCoalesceAt = now
      return
    }

    past.value.push(snap)
    if (past.value.length > MAX_STACK) past.value.shift()
    future.value = []
    lastPushedKey = key
    lastCoalesceKey = coalesceKey ?? null
    lastCoalesceAt = now
  }

  function beginBatch() {
    if (batchDepth.value === 0) capture()
    batchDepth.value += 1
  }

  function endBatch() {
    batchDepth.value = Math.max(0, batchDepth.value - 1)
    if (batchDepth.value === 0) {
      lastCoalesceKey = null
      lastPushedKey = snapKey(useSceneStore().getSnapshot())
    }
  }

  function suspend() {
    suspended.value = true
  }

  function resume() {
    suspended.value = false
  }

  function clear() {
    past.value = []
    future.value = []
    lastCoalesceKey = null
    lastCoalesceAt = 0
    lastPushedKey = ''
    batchDepth.value = 0
  }

  function undo() {
    if (!past.value.length || restoring.value) return false
    const scene = useSceneStore()
    const current = currentSnapshot()
    const prev = past.value.pop()!
    future.value.push(current)
    restoring.value = true
    try {
      scene.applySnapshot(prev)
      scene.dirty = true
      lastPushedKey = snapKey(prev)
      lastCoalesceKey = null
    } finally {
      restoring.value = false
    }
    return true
  }

  function redo() {
    if (!future.value.length || restoring.value) return false
    const scene = useSceneStore()
    const current = currentSnapshot()
    const next = future.value.pop()!
    past.value.push(current)
    restoring.value = true
    try {
      scene.applySnapshot(next)
      scene.dirty = true
      lastPushedKey = snapKey(next)
      lastCoalesceKey = null
    } finally {
      restoring.value = false
    }
    return true
  }

  /** 加载/新建后同步基线，避免下一次编辑把空栈误判 */
  function resetBaseline() {
    clear()
    lastPushedKey = snapKey(useSceneStore().getSnapshot())
  }

  return {
    past,
    future,
    restoring,
    suspended,
    canUndo,
    canRedo,
    capture,
    beginBatch,
    endBatch,
    suspend,
    resume,
    clear,
    resetBaseline,
    undo,
    redo,
  }
})
