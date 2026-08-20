import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import { useSceneStore } from '@/stores/scene'
import {
  defaultAdvanced,
  type AdvancedProject,
  type LodConfig,
  type MediaItem,
  type ParticleEmitter,
  type ParticleKind,
  type PerfSnapshot,
  type UserRole,
} from '@/types/advanced'

export const useAdvancedStore = defineStore('advanced', () => {
  const state = ref<AdvancedProject>(defaultAdvanced())
  const timelineTime = ref(0)
  const timelinePlaying = ref(false)
  const timelineDuration = ref(8)
  const stats = ref<PerfSnapshot>({
    fps: 0,
    calls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    lod0: 0,
    lod1: 0,
    lod2: 0,
    tilesLoaded: 0,
    tilesTotal: 0,
  })
  const showPerf = ref(true)
  const showTimeline = ref(false)

  const lod = computed(() => state.value.lod)
  const tiles = computed(() => state.value.tiles)
  const gis = computed(() => state.value.gis)

  function mark() {
    useSceneStore().markDirty()
  }

  function patchLod(patch: Partial<LodConfig>) {
    state.value.lod = { ...state.value.lod, ...patch }
    mark()
  }

  function patchTiles(patch: Partial<AdvancedProject['tiles']>) {
    state.value.tiles = { ...state.value.tiles, ...patch }
    mark()
  }

  function patchGis(patch: Partial<AdvancedProject['gis']>) {
    state.value.gis = { ...state.value.gis, ...patch }
    mark()
  }

  function patchPost(patch: Partial<AdvancedProject['post']>) {
    state.value.post = { ...state.value.post, ...patch }
    mark()
  }

  function patchPhysics(patch: Partial<AdvancedProject['physics']>) {
    state.value.physics = { ...state.value.physics, ...patch }
    mark()
  }

  function patchPublish(patch: Partial<AdvancedProject['publish']>) {
    state.value.publish = { ...state.value.publish, ...patch }
    mark()
  }

  function setRole(role: UserRole) {
    state.value.role = role
    mark()
  }

  function addParticle(kind: ParticleKind = 'smoke') {
    const names: Record<ParticleKind, string> = {
      smoke: '烟雾',
      spark: '火花',
      snow: '雪',
      fire: '火焰',
    }
    const item: ParticleEmitter = {
      id: uuid(),
      name: names[kind],
      kind,
      x: 0,
      y: 1.2,
      z: 0,
      enabled: true,
      size: kind === 'snow' ? 0.12 : 0.22,
      count: kind === 'spark' ? 80 : 160,
    }
    state.value.particles.push(item)
    mark()
    return item
  }

  function patchParticle(id: string, patch: Partial<ParticleEmitter>) {
    const item = state.value.particles.find((p) => p.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeParticle(id: string) {
    state.value.particles = state.value.particles.filter((p) => p.id !== id)
    mark()
  }

  function addMedia(kind: 'video' | 'audio', partial?: Partial<Omit<MediaItem, 'id' | 'kind'>>) {
    const item: MediaItem = {
      id: uuid(),
      name: kind === 'video' ? '监控画面' : '环境音',
      kind,
      x: kind === 'video' ? 6 : 0,
      y: kind === 'video' ? 2.2 : 1,
      z: kind === 'video' ? 2 : 0,
      url: '',
      playing: true,
      loop: true,
      volume: 0.4,
      ...partial,
    }
    state.value.media.push(item)
    mark()
    return item
  }

  function patchMedia(id: string, patch: Partial<MediaItem>) {
    const item = state.value.media.find((m) => m.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeMedia(id: string) {
    state.value.media = state.value.media.filter((m) => m.id !== id)
    mark()
  }

  function applyProject(data?: AdvancedProject | null) {
    state.value = { ...defaultAdvanced(), ...(data ?? {}), 
      lod: { ...defaultAdvanced().lod, ...data?.lod },
      tiles: { ...defaultAdvanced().tiles, ...data?.tiles },
      gis: { ...defaultAdvanced().gis, ...data?.gis },
      post: { ...defaultAdvanced().post, ...data?.post },
      physics: { ...defaultAdvanced().physics, ...data?.physics },
      publish: { ...defaultAdvanced().publish, ...data?.publish },
      particles: data?.particles ? (JSON.parse(JSON.stringify(data.particles)) as AdvancedProject['particles']) : [],
      media: data?.media ? (JSON.parse(JSON.stringify(data.media)) as AdvancedProject['media']) : [],
    }
  }

  function toProject(): AdvancedProject {
    return JSON.parse(JSON.stringify(state.value)) as AdvancedProject
  }

  function reset() {
    applyProject(defaultAdvanced())
    timelineTime.value = 0
    timelinePlaying.value = false
    showTimeline.value = false
    showPerf.value = true
  }

  function seedCampus(attach?: { x: number; y: number; z: number }) {
    state.value.lod.enabled = true
    state.value.tiles.enabled = true
    state.value.tiles.grid = 12
    state.value.tiles.tileSize = 7
    state.value.tiles.loadDistance = 42
    state.value.tiles.originZ = -36
    state.value.gis.enabled = true
    state.value.post.outline = true
    state.value.post.vignette = true
    state.value.particles = [
      {
        id: uuid(),
        name: '设备烟',
        kind: 'smoke',
        x: attach?.x ?? -4,
        y: (attach?.y ?? 0) + 1.6,
        z: attach?.z ?? 0,
        enabled: true,
        size: 0.25,
        count: 180,
      },
    ]
    state.value.media = [
      {
        id: uuid(),
        name: '厂区监控',
        kind: 'video',
        x: 8,
        y: 2.4,
        z: 4,
        url: '',
        playing: true,
        loop: true,
        volume: 0.2,
      },
    ]
    showTimeline.value = true
    showPerf.value = true
    mark()
  }

  function worldToGeo(x: number, z: number) {
    const g = state.value.gis
    const lat = g.latitude + (z * g.metersPerUnit) / 111_320
    const lng = g.longitude + (x * g.metersPerUnit) / (111_320 * Math.cos((g.latitude * Math.PI) / 180))
    return { lat, lng }
  }

  return {
    state,
    lod,
    tiles,
    gis,
    stats,
    showPerf,
    showTimeline,
    timelineTime,
    timelinePlaying,
    timelineDuration,
    patchLod,
    patchTiles,
    patchGis,
    patchPost,
    patchPhysics,
    patchPublish,
    setRole,
    addParticle,
    patchParticle,
    removeParticle,
    addMedia,
    patchMedia,
    removeMedia,
    applyProject,
    toProject,
    reset,
    seedCampus,
    worldToGeo,
  }
})
