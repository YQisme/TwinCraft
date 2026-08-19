export type UserRole = 'admin' | 'editor' | 'viewer'

export type ParticleKind = 'smoke' | 'spark' | 'snow' | 'fire'

export interface LodConfig {
  enabled: boolean
  d0: number
  d1: number
}

export interface TilesConfig {
  enabled: boolean
  grid: number
  tileSize: number
  loadDistance: number
  originX: number
  originZ: number
}

export interface ParticleEmitter {
  id: string
  name: string
  kind: ParticleKind
  x: number
  y: number
  z: number
  enabled: boolean
  size: number
  count: number
}

export interface MediaItem {
  id: string
  name: string
  kind: 'video' | 'audio'
  x: number
  y: number
  z: number
  url: string
  playing: boolean
  loop: boolean
  volume: number
}

export interface GisConfig {
  enabled: boolean
  latitude: number
  longitude: number
  metersPerUnit: number
}

export interface PostConfig {
  vignette: boolean
  outline: boolean
  fxaa: boolean
  shadows: boolean
}

export interface PhysicsConfig {
  enabled: boolean
  gravity: number
}

export type PublishStatus = 'draft' | 'published' | 'unpublished'

export interface PublishConfig {
  title: string
  author: string
  public: boolean
  allowCopy: boolean
  watermark: boolean
  status: PublishStatus
  publishId: string | null
  publishedAt: number | null
}

export interface TimelineState {
  duration: number
  time: number
  playing: boolean
}

export interface PerfSnapshot {
  fps: number
  calls: number
  triangles: number
  geometries: number
  textures: number
  lod0: number
  lod1: number
  lod2: number
  tilesLoaded: number
  tilesTotal: number
}

export interface AdvancedProject {
  lod: LodConfig
  tiles: TilesConfig
  particles: ParticleEmitter[]
  media: MediaItem[]
  gis: GisConfig
  post: PostConfig
  physics: PhysicsConfig
  publish: PublishConfig
  role: UserRole
}

export function defaultAdvanced(): AdvancedProject {
  return {
    lod: { enabled: false, d0: 20, d1: 100 },
    tiles: {
      enabled: false,
      grid: 10,
      tileSize: 8,
      loadDistance: 48,
      originX: 0,
      originZ: -40,
    },
    particles: [],
    media: [],
    gis: { enabled: false, latitude: 31.2304, longitude: 121.4737, metersPerUnit: 1 },
    post: { vignette: false, outline: true, fxaa: false, shadows: true },
    physics: { enabled: false, gravity: 9.8 },
    publish: {
      title: '数字孪生场景',
      author: '',
      public: true,
      allowCopy: true,
      watermark: false,
      status: 'draft',
      publishId: null,
      publishedAt: null,
    },
    role: 'admin',
  }
}
