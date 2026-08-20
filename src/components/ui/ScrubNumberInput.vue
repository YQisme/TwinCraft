<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number
    step?: number
    min?: number
    max?: number
    precision?: number
    axis?: string
    disabled?: boolean
  }>(),
  {
    step: 0.1,
    precision: 3,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: number]
  change: [value: number]
}>()

const inputEl = ref<HTMLInputElement | null>(null)
const scrubbing = ref(false)

const display = computed(() => {
  const v = props.modelValue
  if (!Number.isFinite(v)) return ''
  const p = props.precision
  return String(Math.round(v * 10 ** p) / 10 ** p)
})

function clamp(v: number) {
  let next = v
  if (props.min != null) next = Math.max(props.min, next)
  if (props.max != null) next = Math.min(props.max, next)
  return next
}

function roundToStep(v: number) {
  const s = props.step
  if (!s) return v
  const digits = Math.max(0, Math.ceil(-Math.log10(s)) + 1)
  return Number((Math.round(v / s) * s).toFixed(digits))
}

function commit(raw: number) {
  if (!Number.isFinite(raw)) return
  const next = clamp(roundToStep(raw))
  emit('update:modelValue', next)
  emit('change', next)
}

function onInputChange(e: Event) {
  const val = Number((e.target as HTMLInputElement).value)
  if (Number.isNaN(val)) return
  commit(val)
}

function pixelsPerStep(ev: PointerEvent) {
  return ev.altKey ? 20 : 8
}

function stepSize(ev: PointerEvent) {
  return ev.shiftKey ? props.step * 0.1 : props.step
}

function onPointerDown(e: PointerEvent) {
  if (props.disabled || e.button !== 0) return

  const startX = e.clientX
  const startY = e.clientY
  const startVal = Number.isFinite(props.modelValue) ? props.modelValue : 0
  let active = false
  let last = startVal
  const root = e.currentTarget as HTMLElement

  const onMove = (ev: PointerEvent) => {
    const dx = ev.clientX - startX
    const dy = ev.clientY - startY
    if (!active) {
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return
      // 纵向拖更像在选文字，放弃 scrub
      if (Math.abs(dy) > Math.abs(dx) * 1.2) {
        cleanup()
        return
      }
      active = true
      scrubbing.value = true
      inputEl.value?.blur()
      try {
        root.setPointerCapture(ev.pointerId)
      } catch {
        /* ignore */
      }
      document.body.style.cursor = 'ew-resize'
      document.body.style.userSelect = 'none'
      ev.preventDefault()
    }
    const delta = Math.round(dx / pixelsPerStep(ev)) * stepSize(ev)
    last = clamp(roundToStep(startVal + delta))
    emit('update:modelValue', last)
  }

  const onUp = () => {
    if (active) emit('change', last)
    cleanup()
  }

  function cleanup() {
    scrubbing.value = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}
</script>

<template>
  <div
    class="scrub"
    :class="{ scrubbing, disabled }"
    :title="axis ? `${axis} · 左右拖动调节（Shift 精细 / Alt 粗调）` : '左右拖动调节（Shift 精细 / Alt 粗调）'"
    @pointerdown="onPointerDown"
  >
    <span v-if="axis" class="axis">{{ axis }}</span>
    <input
      ref="inputEl"
      type="number"
      :step="step"
      :min="min"
      :max="max"
      :disabled="disabled"
      :value="display"
      @change="onInputChange"
    />
  </div>
</template>

<style scoped>
.scrub {
  display: flex;
  align-items: stretch;
  min-width: 0;
  background: var(--bg-1);
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
  cursor: ew-resize;
}
.scrub:focus-within {
  border-color: var(--primary);
}
.scrub.scrubbing {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 12%, var(--bg-1));
}
.scrub.disabled {
  opacity: 0.5;
  pointer-events: none;
}
.axis {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  min-width: 18px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-dim);
  background: var(--bg-0);
  border-right: 1px solid var(--border);
  user-select: none;
  cursor: ew-resize;
}
.scrub input {
  flex: 1;
  min-width: 0;
  width: 100%;
  border: none !important;
  background: transparent;
  border-radius: 0;
  padding: 4px 6px;
  font-size: 12px;
  cursor: ew-resize;
}
.scrub input:focus {
  border: none !important;
  outline: none;
  cursor: text;
}
.scrub input::-webkit-outer-spin-button,
.scrub input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
.scrub input[type='number'] {
  -moz-appearance: textfield;
  appearance: textfield;
}
</style>
