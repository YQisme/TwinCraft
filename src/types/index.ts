export type AppMode = 'edit' | 'preview'

export type ImportFormat = 'gltf' | 'glb' | 'obj' | 'fbx' | 'stl'

export type TransformMode = 'translate' | 'rotate' | 'scale'

/** 编辑视口标准视图：透视 / 正交顶视 / 左视 / 正视 */
export type EditorViewMode = 'perspective' | 'top' | 'left' | 'front'

/** 视口着色模式（对齐 Blender）：线框 / 实体 / 材质预览 / 渲染预览 */
export type ViewportShadingMode = 'wireframe' | 'solid' | 'material' | 'rendered'

export type SceneNodeType = 'group' | 'primitive' | 'model' | 'light' | 'camera'

/** 兼容旧快照里的 mesh 类型 */
export type LegacyNodeType = SceneNodeType | 'mesh'

export type PrimitiveKind =
  | 'empty'
  | 'plane'
  | 'cube'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'disc'
  | 'torus'
  | 'terrain'
  | 'text3d'
  | 'torusKnot'
  | 'line'

/** 立方体 / 球体 / 圆柱的尺寸定义模式 */
export type PrimitiveSizeMode = 'uniform' | 'separate'

export type LightKind = 'directional' | 'point' | 'spot' | 'hemisphere'

/** 模型走模型库；素材库为材质 / 图片 / 视频 / 序列帧（其余为兼容旧数据） */
export type AssetKind =
  | 'model'
  | 'material'
  | 'image'
  | 'video'
  | 'sequence'
  | 'texture'
  | 'hdr'
  | 'audio'
  | 'ui'

export type SkyboxPreset = 'none' | 'color' | 'studio' | 'dusk' | 'industrial'

export type Phase2Menu =
  | 'script'
  | 'globals'
  | 'api'
  | 'sim'
  | 'iot'
  | 'lod'
  | 'tiles'
  | 'gis'
  | 'perf'
  | 'access'
  | 'collab'
  | 'publish'

export type LeftTool =
  | 'models'
  | 'assets'
  | 'camera'
  | 'lights'
  | 'primitives'
  | 'effects'
  | 'ui2d'
  | 'events'
  | 'animation'
  | 'particles'
  | 'media'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface MaterialProps {
  color: string
  opacity: number
  metalness: number
  roughness: number
  emissive: string
  emissiveIntensity: number
}

export interface LightProps {
  kind: LightKind
  /** 平行光/点光/聚光颜色；半球光为天空色 */
  color: string
  /** 半球光地面色 */
  groundColor: string
  intensity: number
  distance: number
  angle: number
  penumbra: number
  castShadow: boolean
}

export interface CameraProps {
  fov: number
  near: number
  far: number
}

/** 几何体自定义参数（按 kind 选用字段） */
export interface PrimitiveProps {
  kind: PrimitiveKind
  /** size 切换：uniform=统一尺寸，separate=分轴/分端面 */
  sizeMode: PrimitiveSizeMode
  /** 平面长度 / 立方体长度（米） */
  length: number
  /** 平面宽度 / 立方体宽度（米） */
  width: number
  /** 立方体 / 圆柱 / 圆锥高度（米） */
  height: number
  /** 立方体体积模式（立方米） */
  volume: number
  /** 统一直径（米） */
  diameter: number
  diameterX: number
  diameterY: number
  diameterZ: number
  /** 圆盘 / 环形结半径（米） */
  radius: number
  /** 圆环 / 管道厚度（米） */
  thickness: number
  topDiameter: number
  bottomDiameter: number
  /** 细分（面数） */
  segments: number
  /** 径向精度 */
  precision: number
  /** 圆环 / 环形结管道分段 */
  tubularSegments: number
  /** 球体 / 圆盘弧度（弧度，最大 2π） */
  phiLength: number
  /** 球体切割点（theta 长度，弧度） */
  thetaLength: number
  /** 圆柱两端开口（面切分） */
  openEnded: boolean
  /** 环形结绕组 */
  p: number
  q: number
  /** 3D 文字 */
  text: string
  depth: number
  fontSize: number
  /** 差值：文字轮廓微调 */
  bevelSize: number
  /** 提取范围：文字挤出微调 */
  bevelThickness: number
  fontFile: string
  /** 地形起伏强度 */
  heightScale: number
  /** 线条管道半径 */
  lineRadius: number
  lineClosed: boolean
  /** 线条控制点 */
  points: Vec3[]
}

export interface SceneSettings {
  name: string
  ambientColor: string
  ambientIntensity: number
  background: string
  skybox: SkyboxPreset
  skyboxSize: number
  skyboxBlur: number
  skyboxIntensity: number
  skyboxRotation: number
  fogEnabled: boolean
  fogColor: string
  fogNear: number
  fogFar: number
  bloomEnabled: boolean
  bloomStrength: number
  bloomRadius: number
  bloomThreshold: number
  activeCameraId: string | null
  /** 项目中心卡片预览图（JPEG data URL） */
  thumbnail?: string
}

export interface SceneNode {
  id: string
  name: string
  type: SceneNodeType
  visible: boolean
  locked: boolean
  position: Vec3
  rotation: Vec3
  scale: Vec3
  parentId: string | null
  children: string[]
  primitive?: PrimitiveKind
  /** 几何体参数；与 primitive 同步 kind */
  primitiveProps?: PrimitiveProps
  libraryId?: string
  assetId?: string
  sourceFile?: string
  triangleCount?: number
  originalSize?: number
  compressedSize?: number
  material?: MaterialProps
  light?: LightProps
  camera?: CameraProps
  meta?: Record<string, unknown>
}

export interface AssetItem {
  id: string
  name: string
  kind: AssetKind
  format?: string
  mime?: string
  size: number
  createdAt: number
  /** @deprecated 模型已统一在模型库展示，不再依赖星标 */
  favorite?: boolean
  thumbnail?: string
  /** 图片 / 视频 / 序列帧等媒体源（data URL 或远程地址） */
  url?: string
  /** 材质库条目参数（kind === 'material'） */
  material?: MaterialProps
  /** 序列帧：帧数 */
  frameCount?: number
  /** 序列帧：帧间隔（毫秒） */
  frameInterval?: number
}

export interface ProjectFile {
  version: 1
  savedAt: number
  settings: SceneSettings
  nodes: Record<string, SceneNode>
  rootIds: string[]
  assets: AssetItem[]
  assetData?: Record<string, string>
  twin?: import('./twin').TwinProject
  advanced?: import('./advanced').AdvancedProject
}

export * from './twin'
export * from './advanced'

export interface ImportResult {
  id: string
  name: string
  format: ImportFormat
  fileSize: number
  triangleCount: number
  nodeIds: string[]
  assetId?: string
  lightweight?: LightweightReport
  thumbnail?: string
}

export interface LightweightReport {
  originalTriangles: number
  optimizedTriangles: number
  originalBytes: number
  compressedBytes: number
  compressionRatio: number
  method: string
  durationMs: number
}

export interface Collaborator {
  id: string
  name: string
  color: string
  online: boolean
  cursor?: Vec3
  selectedNodeId?: string | null
  lastActiveAt: number
}

export interface SceneSnapshot {
  nodes: Record<string, SceneNode>
  rootIds: string[]
  selectedId: string | null
  settings?: SceneSettings
}

export interface VersionRecord {
  id: string
  label: string
  author: string
  message: string
  createdAt: number
  parentId: string | null
  snapshot: SceneSnapshot
  tags?: string[]
}

export interface DiffItem {
  nodeId: string
  nodeName: string
  changeType: 'added' | 'removed' | 'modified'
  fields: Array<{
    field: string
    before: unknown
    after: unknown
  }>
}

export interface DiffResult {
  fromVersionId: string
  toVersionId: string
  items: DiffItem[]
  summary: {
    added: number
    removed: number
    modified: number
  }
}

export interface CollabEvent {
  id: string
  type: 'join' | 'leave' | 'select' | 'transform' | 'import' | 'delete' | 'rename' | 'version'
  userId: string
  userName: string
  timestamp: number
  payload?: Record<string, unknown>
}

export interface ShareRecord {
  id: string
  title: string
  author: string
  createdAt: number
  snapshot: SceneSnapshot
}

export interface PublishRecord {
  id: string
  projectId: string
  title: string
  author: string
  public: boolean
  allowCopy: boolean
  watermark: boolean
  unpublished: boolean
  publishedAt: number
  project: ProjectFile
}
