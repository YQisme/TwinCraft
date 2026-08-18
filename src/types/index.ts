export type AppMode = 'edit' | 'preview'

export type ImportFormat = 'gltf' | 'glb' | 'obj' | 'fbx' | 'stl'

export type TransformMode = 'translate' | 'rotate' | 'scale'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface SceneNode {
  id: string
  name: string
  type: 'group' | 'mesh' | 'light' | 'camera'
  visible: boolean
  locked: boolean
  position: Vec3
  rotation: Vec3
  scale: Vec3
  parentId: string | null
  children: string[]
  meta?: Record<string, unknown>
  sourceFile?: string
  triangleCount?: number
  originalSize?: number
  compressedSize?: number
}

export interface ImportResult {
  id: string
  name: string
  format: ImportFormat
  fileSize: number
  triangleCount: number
  nodeIds: string[]
  lightweight?: LightweightReport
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
