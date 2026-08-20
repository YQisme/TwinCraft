<script setup lang="ts">
import type { LightKind } from '@/types'

defineProps<{
  kind?: LightKind | string | null
}>()
</script>

<template>
  <!-- 平行光：太阳 + 平行射线 -->
  <svg
    v-if="kind === 'directional'"
    class="ico directional"
    viewBox="0 0 32 32"
    aria-hidden="true"
  >
    <circle cx="9.5" cy="10" r="5.2" fill="#fbbf24" />
    <circle cx="9.5" cy="10" r="2.3" fill="#fde68a" />
    <g stroke="#fbbf24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M16.5 7.5h11.5l-2.4-2.4M28 7.5l-2.4 2.4" />
      <path d="M17.5 13.5h11.5l-2.4-2.4M29 13.5l-2.4 2.4" />
      <path d="M18.5 19.5h10.5l-2.4-2.4M29 19.5l-2.4 2.4" />
    </g>
  </svg>

  <!-- 聚光灯：灯头 + 锥形光斑 -->
  <svg
    v-else-if="kind === 'spot'"
    class="ico spot"
    viewBox="0 0 32 32"
    aria-hidden="true"
  >
    <path d="M14 5h4v3h-4z" fill="#c4b5fd" />
    <path d="M11.5 8h9l-1.4 3.2h-6.2z" fill="#a78bfa" />
    <path d="M12.8 12 7 27h18L19.2 12z" fill="#a78bfa" fill-opacity="0.22" stroke="#a78bfa" stroke-width="1.6" stroke-linejoin="round" />
    <path d="M16 12v10" stroke="#c4b5fd" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="2 2" />
  </svg>

  <!-- 半球光：天空半圆 + 地面半圆 -->
  <svg
    v-else-if="kind === 'hemisphere'"
    class="ico hemisphere"
    viewBox="0 0 32 32"
    aria-hidden="true"
  >
    <path d="M6 16a10 10 0 0 1 20 0Z" fill="#7dd3fc" />
    <path d="M6 16a10 10 0 0 0 20 0Z" fill="#475569" />
    <circle cx="16" cy="16" r="10" fill="none" stroke="#94a3b8" stroke-width="1.4" />
    <path d="M6 16h20" stroke="#e2e8f0" stroke-width="1.2" stroke-linecap="round" />
  </svg>

  <!-- 点光源：中心发光，四周散射 -->
  <svg
    v-else
    class="ico point"
    viewBox="0 0 32 32"
    aria-hidden="true"
  >
    <circle cx="16" cy="16" r="5.2" fill="#38bdf8" />
    <circle cx="16" cy="16" r="2.4" fill="#e0f2fe" />
    <g stroke="#7dd3fc" stroke-width="1.8" stroke-linecap="round">
      <path d="M16 4.5v4.2M16 23.3v4.2M4.5 16h4.2M23.3 16h4.2" />
      <path d="m8.1 8.1 3 3M20.9 20.9l3 3M23.9 8.1l-3 3M11.1 20.9l-3 3" />
    </g>
  </svg>
</template>

<style scoped>
.ico {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
