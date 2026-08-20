<script setup lang="ts">
import type { PrimitiveKind } from '@/types'

defineProps<{
  kind?: PrimitiveKind | string | null
}>()
</script>

<template>
  <svg v-if="kind === 'empty'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="8" y="8" width="16" height="16" rx="2" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="3 2" />
    <circle cx="16" cy="16" r="2" fill="#38bdf8" />
  </svg>
  <svg v-else-if="kind === 'plane'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M5 22 16 8l11 14H5z" fill="#94a3b8" fill-opacity="0.35" stroke="#94a3b8" stroke-width="1.6" stroke-linejoin="round" />
    <path d="M8 22h16" stroke="#cbd5e1" stroke-width="1.4" />
  </svg>
  <svg v-else-if="kind === 'cube'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 5 27 11v10L16 27 5 21V11L16 5z" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8" stroke-width="1.6" stroke-linejoin="round" />
    <path d="M16 5v22M5 11l11 6 11-6" fill="none" stroke="#7dd3fc" stroke-width="1.2" />
  </svg>
  <svg v-else-if="kind === 'sphere'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="10" fill="#34d399" fill-opacity="0.3" stroke="#34d399" stroke-width="1.7" />
    <ellipse cx="16" cy="16" rx="10" ry="4" fill="none" stroke="#6ee7b7" stroke-width="1.2" />
    <ellipse cx="16" cy="16" rx="4" ry="10" fill="none" stroke="#6ee7b7" stroke-width="1.2" />
  </svg>
  <svg v-else-if="kind === 'cylinder'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <ellipse cx="16" cy="8" rx="8" ry="3.2" fill="#fbbf24" fill-opacity="0.35" stroke="#fbbf24" stroke-width="1.5" />
    <path d="M8 8v14c0 1.8 3.6 3.2 8 3.2s8-1.4 8-3.2V8" fill="#fbbf24" fill-opacity="0.2" stroke="#fbbf24" stroke-width="1.5" />
    <ellipse cx="16" cy="22" rx="8" ry="3.2" fill="none" stroke="#fcd34d" stroke-width="1.3" />
  </svg>
  <svg v-else-if="kind === 'cone'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 5 26 24H6L16 5z" fill="#fb7185" fill-opacity="0.28" stroke="#fb7185" stroke-width="1.6" stroke-linejoin="round" />
    <ellipse cx="16" cy="24" rx="10" ry="2.8" fill="none" stroke="#fda4af" stroke-width="1.3" />
  </svg>
  <svg v-else-if="kind === 'disc'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <ellipse cx="16" cy="16" rx="11" ry="6" fill="#67e8f9" fill-opacity="0.3" stroke="#67e8f9" stroke-width="1.6" />
    <ellipse cx="16" cy="16" rx="5" ry="2.6" fill="none" stroke="#a5f3fc" stroke-width="1.2" />
  </svg>
  <svg v-else-if="kind === 'torus'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <ellipse cx="16" cy="16" rx="11" ry="7" fill="none" stroke="#a78bfa" stroke-width="5" opacity="0.35" />
    <ellipse cx="16" cy="16" rx="11" ry="7" fill="none" stroke="#a78bfa" stroke-width="1.8" />
    <ellipse cx="16" cy="16" rx="5" ry="3" fill="none" stroke="#c4b5fd" stroke-width="1.4" />
  </svg>
  <svg v-else-if="kind === 'terrain'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M3 24 9 14l5 6 5-10 7 14H3z" fill="#4ade80" fill-opacity="0.35" stroke="#4ade80" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M3 24h26" stroke="#86efac" stroke-width="1.3" />
  </svg>
  <svg v-else-if="kind === 'text3d'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7 8h18v4h-7v12h-4V12H7V8z" fill="#f472b6" fill-opacity="0.35" stroke="#f472b6" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M10 24h12" stroke="#f9a8d4" stroke-width="1.4" />
  </svg>
  <svg v-else-if="kind === 'torusKnot'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M10 10c6-6 14 0 12 8-2 6-10 4-10-2 0-4 6-4 8 0 3 6-2 12-8 10S4 16 10 10z" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-linecap="round" />
  </svg>
  <svg v-else-if="kind === 'line'" class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M5 24c4-10 8-2 12-10s6 2 10-6" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" />
    <circle cx="5" cy="24" r="2" fill="#67e8f9" />
    <circle cx="17" cy="14" r="2" fill="#67e8f9" />
    <circle cx="27" cy="8" r="2" fill="#67e8f9" />
  </svg>
  <svg v-else class="ico" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="7" y="7" width="18" height="18" rx="3" fill="#64748b" fill-opacity="0.3" stroke="#94a3b8" stroke-width="1.6" />
  </svg>
</template>

<style scoped>
.ico {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
