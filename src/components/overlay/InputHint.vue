<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const chips = ref<string[]>([])
const heldKeys = new Set<string>()
const heldMouse = new Set<string>()
let wheelTimer = 0
let lingerTimer = 0

function flush(linger = false) {
  window.clearTimeout(lingerTimer)
  const next = [...heldMouse, ...heldKeys]
  if (next.length) {
    chips.value = next
    return
  }
  if (linger && chips.value.length) {
    lingerTimer = window.setTimeout(() => {
      if (!heldKeys.size && !heldMouse.size) chips.value = []
    }, 700)
    return
  }
  chips.value = []
}

function keyName(e: KeyboardEvent) {
  if (e.key === 'Control' || e.code === 'ControlLeft' || e.code === 'ControlRight') return 'Ctrl'
  if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') return 'Shift'
  if (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight') return 'Alt'
  if (e.key === 'Meta' || e.code === 'MetaLeft' || e.code === 'MetaRight') return 'Win'
  const mods: string[] = []
  if (e.ctrlKey || e.metaKey) mods.push(e.metaKey ? 'Cmd' : 'Ctrl')
  if (e.altKey) mods.push('Alt')
  if (e.shiftKey) mods.push('Shift')
  let main = e.code
  if (e.code.startsWith('Key')) main = e.code.slice(3)
  else if (e.code.startsWith('Digit')) main = e.code.slice(5)
  else if (e.code === 'Space') main = 'Space'
  else if (e.code.startsWith('Arrow')) main = e.code.slice(5)
  else if (e.code === 'Escape') main = 'Esc'
  else if (e.code === 'Backspace') main = 'Backspace'
  else if (e.code === 'Delete') main = 'Delete'
  else if (e.key.length === 1) main = e.key.toUpperCase()
  if (['Ctrl', 'Shift', 'Alt', 'Win', 'Cmd'].includes(main)) return main
  return mods.length ? `${mods.join('+')}+${main}` : main
}

function mouseName(button: number) {
  if (button === 0) return '左键'
  if (button === 1) return '中键'
  if (button === 2) return '右键'
  if (button === 3) return '侧键4'
  if (button === 4) return '侧键5'
  return `鼠标${button}`
}

function onKeyDown(e: KeyboardEvent) {
  heldKeys.add(keyName(e))
  flush()
}

function onKeyUp(e: KeyboardEvent) {
  heldKeys.delete(keyName(e))
  flush(true)
}

function onPointerDown(e: PointerEvent) {
  heldMouse.add(mouseName(e.button))
  flush()
}

function onPointerUp(e: PointerEvent) {
  heldMouse.delete(mouseName(e.button))
  flush(true)
}

function onPointerMove(e: PointerEvent) {
  if (!e.buttons) {
    if (heldMouse.has('拖动')) {
      heldMouse.delete('拖动')
      flush(true)
    }
    return
  }
  heldMouse.add('拖动')
  flush()
}

function onWheel(e: WheelEvent) {
  const label = e.deltaY < 0 ? '滚轮↑' : e.deltaY > 0 ? '滚轮↓' : '滚轮'
  heldMouse.add(label)
  flush()
  window.clearTimeout(wheelTimer)
  wheelTimer = window.setTimeout(() => {
    heldMouse.delete(label)
    flush(true)
  }, 280)
}

function onBlur() {
  heldKeys.clear()
  heldMouse.clear()
  flush()
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', onKeyUp, true)
  window.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('pointerup', onPointerUp, true)
  window.addEventListener('pointermove', onPointerMove, true)
  window.addEventListener('wheel', onWheel, { capture: true, passive: true })
  window.addEventListener('blur', onBlur)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown, true)
  window.removeEventListener('keyup', onKeyUp, true)
  window.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('pointerup', onPointerUp, true)
  window.removeEventListener('pointermove', onPointerMove, true)
  window.removeEventListener('wheel', onWheel, true)
  window.removeEventListener('blur', onBlur)
  window.clearTimeout(wheelTimer)
  window.clearTimeout(lingerTimer)
})
</script>

<template>
  <div class="input-hint" aria-live="polite">
    <span class="label">操作</span>
    <template v-if="chips.length">
      <kbd v-for="c in chips" :key="c">{{ c }}</kbd>
    </template>
    <span v-else class="idle">点击视口后按键</span>
  </div>
</template>

<style scoped>
.input-hint {
  position: absolute;
  bottom: 42px;
  left: 10px;
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 4px 8px;
  border-radius: 10px;
  font-size: 11px;
  background: rgba(7, 11, 20, 0.78);
  border: 1px solid var(--border);
  backdrop-filter: blur(8px);
  pointer-events: none;
  color: var(--text-dim);
}
.label {
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-mute, #64748b);
}
.idle {
  color: #64748b;
}
kbd {
  display: inline-flex;
  align-items: center;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(56, 189, 248, 0.12);
  color: #e2e8f0;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
}
</style>
