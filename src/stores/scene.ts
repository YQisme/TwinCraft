import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import { MODEL_LIBRARY } from '@/data/catalog'
import type {
  CameraProps,
  LightKind,
  LightProps,
  MaterialProps,
  PrimitiveKind,
  PrimitiveProps,
  ProjectFile,
  SceneNode,
  SceneNodeType,
  SceneSettings,
  SceneSnapshot,
  TransformMode,
  Vec3,
  LegacyNodeType,
} from '@/types'
import { useHistoryStore } from './history'
import { defaultPrimitiveProps, flattenPoints, mergePrimitiveProps } from '@/engines/primitiveGeometry'

function hist() {
  return useHistoryStore()
}

function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z }
}

export function defaultMaterial(color = '#4ade80'): MaterialProps {
  return {
    color,
    opacity: 1,
    metalness: 0.35,
    roughness: 0.45,
    emissive: '#000000',
    emissiveIntensity: 0,
  }
}

export function defaultLight(kind: LightKind): LightProps {
  const isHemi = kind === 'hemisphere'
  return {
    kind,
    color: isHemi ? '#9ecbff' : '#ffffff',
    groundColor: '#1e293b',
    intensity: kind === 'directional' ? 1.8 : isHemi ? 0.8 : 2.4,
    distance: kind === 'directional' || isHemi ? 0 : 32,
    angle: 0.55,
    penumbra: 0.25,
    castShadow: !isHemi,
  }
}

export function defaultCamera(): CameraProps {
  return { fov: 55, near: 0.1, far: 2000 }
}

export function defaultSceneSettings(): SceneSettings {
  return {
    name: '未命名场景',
    ambientColor: '#8bb4ff',
    ambientIntensity: 0.28,
    background: '#0b1220',
    skybox: 'industrial',
    skyboxSize: 400,
    skyboxBlur: 0.2,
    skyboxIntensity: 1,
    skyboxRotation: 0,
    fogEnabled: true,
    fogColor: '#0b1220',
    fogNear: 50,
    fogFar: 160,
    bloomEnabled: false,
    bloomStrength: 0.55,
    bloomRadius: 0.4,
    bloomThreshold: 0.85,
    activeCameraId: null,
  }
}

const PRIMITIVE_PREFIX: Record<PrimitiveKind, string> = {
  empty: '空节点',
  plane: '平面',
  cube: '立方体',
  sphere: '球',
  cylinder: '圆柱',
  cone: '圆锥',
  disc: '圆盘',
  torus: '圆环',
  terrain: '地形',
  text3d: '3DText',
  torusKnot: '环形结',
  line: '线条',
}

const PRIMITIVE_COLOR: Record<PrimitiveKind, string> = {
  empty: '#38bdf8',
  plane: '#94a3b8',
  cube: '#38bdf8',
  sphere: '#34d399',
  cylinder: '#fbbf24',
  cone: '#fb7185',
  disc: '#67e8f9',
  torus: '#a78bfa',
  terrain: '#4ade80',
  text3d: '#f472b6',
  torusKnot: '#c084fc',
  line: '#22d3ee',
}

const LIGHT_PREFIX: Record<LightKind, string> = {
  directional: '平行光',
  point: '点光源',
  spot: '聚光灯',
  hemisphere: '半球光',
}

const LIBRARY_COLOR: Record<string, string> = {
  pump: '#38bdf8',
  fan: '#67e8f9',
  motor: '#fbbf24',
  transformer: '#a78bfa',
  robot: '#34d399',
  cctv: '#fb7185',
}

function migrateNode(raw: Omit<SceneNode, 'type'> & { type: LegacyNodeType }): SceneNode {
  const type: SceneNodeType =
    raw.type === 'mesh' ? (raw.sourceFile || raw.assetId ? 'model' : 'primitive') : raw.type
  const primitiveKind =
    raw.primitiveProps?.kind ?? raw.primitive ?? (type === 'primitive' ? 'cube' : undefined)

  let scale = raw.scale ?? vec3(1, 1, 1)
  let primitiveProps = raw.primitiveProps

  if (type === 'primitive' && primitiveKind && primitiveKind !== 'empty') {
    if (!raw.primitiveProps) {
      const props = defaultPrimitiveProps(primitiveKind)
      // 旧版平面用 scale 表达尺寸，几何本身是 1×1
      if (primitiveKind === 'plane') {
        props.length = Math.abs(scale.x || 1)
        props.width = Math.abs(scale.z || 1)
        scale = vec3(1, 1, 1)
      }
      primitiveProps = props
    } else {
      primitiveProps = mergePrimitiveProps(primitiveKind, raw.primitiveProps)
    }
  } else if (type === 'primitive' && primitiveKind === 'empty') {
    primitiveProps = mergePrimitiveProps('empty', raw.primitiveProps)
  }

  return {
    ...raw,
    type,
    scale,
    primitive: primitiveKind,
    primitiveProps,
    material:
      raw.material ??
      ((type === 'primitive' && primitiveKind !== 'empty') || type === 'model'
        ? defaultMaterial()
        : undefined),
    light: raw.light
      ? {
          ...defaultLight(raw.light.kind ?? 'point'),
          ...raw.light,
          groundColor: raw.light.groundColor ?? '#1e293b',
        }
      : type === 'light'
        ? defaultLight('point')
        : undefined,
    camera: raw.camera ?? (type === 'camera' ? defaultCamera() : undefined),
    children: raw.children ?? [],
  }
}

export const useSceneStore = defineStore('scene', () => {
  const transformMode = ref<TransformMode>('translate')
  const nodes = ref<Record<string, SceneNode>>({})
  const rootIds = ref<string[]>([])
  const selectedId = ref<string | null>(null)
  const selectedIds = ref<string[]>([])
  const selectionAnchorId = ref<string | null>(null)
  const hoveredId = ref<string | null>(null)
  const isDragging = ref(false)
  const gridVisible = ref(true)
  const axesVisible = ref(true)
  const settings = ref<SceneSettings>(defaultSceneSettings())
  const clipboard = ref<SceneNode | null>(null)
  const dirty = ref(false)

  const selectedNode = computed(() =>
    selectedId.value ? nodes.value[selectedId.value] ?? null : null,
  )

  function syncPrimaryFromIds() {
    if (selectedId.value && selectedIds.value.includes(selectedId.value)) return
    selectedId.value = selectedIds.value[selectedIds.value.length - 1] ?? null
  }

  function setSelection(ids: string[], primary: string | null, anchor?: string | null) {
    const unique = [...new Set(ids.filter((id) => nodes.value[id]))]
    selectedIds.value = unique
    selectedId.value = primary && unique.includes(primary) ? primary : unique[unique.length - 1] ?? null
    if (anchor !== undefined) selectionAnchorId.value = anchor
  }

  const nodeList = computed(() => Object.values(nodes.value))

  const cameras = computed(() => nodeList.value.filter((n) => n.type === 'camera'))
  const lights = computed(() => nodeList.value.filter((n) => n.type === 'light'))

  const totalTriangles = computed(() =>
    Object.values(nodes.value).reduce((sum, n) => sum + (n.triangleCount ?? 0), 0),
  )

  const activeCamera = computed(() => {
    if (!settings.value.activeCameraId) return cameras.value[0] ?? null
    return nodes.value[settings.value.activeCameraId] ?? cameras.value[0] ?? null
  })

  function markDirty() {
    dirty.value = true
  }

  function nextName(prefix: string) {
    const used = new Set(Object.values(nodes.value).map((n) => n.name))
    let i = 1
    let name = `${prefix}${String(i).padStart(3, '0')}`
    while (used.has(name)) {
      i += 1
      name = `${prefix}${String(i).padStart(3, '0')}`
    }
    return name
  }

  function select(id: string | null) {
    if (!id) {
      selectedId.value = null
      selectedIds.value = []
      selectionAnchorId.value = null
      return
    }
    if (!nodes.value[id]) return
    selectedId.value = id
    selectedIds.value = [id]
    selectionAnchorId.value = id
  }

  function toggleSelect(id: string) {
    if (!nodes.value[id]) return
    const set = new Set(selectedIds.value)
    if (set.has(id)) {
      set.delete(id)
      selectedIds.value = [...set]
      syncPrimaryFromIds()
    } else {
      selectedIds.value = [...selectedIds.value, id]
      selectedId.value = id
    }
    if (!selectionAnchorId.value) selectionAnchorId.value = id
  }

  /** 按可见列表顺序，从锚点到目标做连续多选 */
  function selectRange(toId: string, orderedIds: string[], additive = false) {
    if (!nodes.value[toId]) return
    const fromId = selectionAnchorId.value ?? selectedId.value ?? toId
    const a = orderedIds.indexOf(fromId)
    const b = orderedIds.indexOf(toId)
    if (a < 0 || b < 0) {
      select(toId)
      return
    }
    const [lo, hi] = a < b ? [a, b] : [b, a]
    const range = orderedIds.slice(lo, hi + 1).filter((id) => nodes.value[id])
    if (additive) {
      const set = new Set([...selectedIds.value, ...range])
      selectedIds.value = orderedIds.filter((id) => set.has(id))
    } else {
      selectedIds.value = range
    }
    selectedId.value = toId
  }

  function isSelected(id: string) {
    return selectedIds.value.includes(id)
  }

  function setTransformMode(mode: TransformMode) {
    transformMode.value = mode
  }

  function createNode(partial: Partial<SceneNode> & Pick<SceneNode, 'name' | 'type'>): SceneNode {
    return {
      id: partial.id ?? uuid(),
      name: partial.name,
      type: partial.type,
      visible: partial.visible ?? true,
      locked: partial.locked ?? false,
      position: partial.position ?? vec3(),
      rotation: partial.rotation ?? vec3(),
      scale: partial.scale ?? vec3(1, 1, 1),
      parentId: partial.parentId ?? null,
      children: partial.children ?? [],
      primitive: partial.primitive,
      primitiveProps: partial.primitiveProps
        ? {
            ...partial.primitiveProps,
            points: flattenPoints(partial.primitiveProps.points ?? []),
          }
        : undefined,
      libraryId: partial.libraryId,
      assetId: partial.assetId,
      sourceFile: partial.sourceFile,
      triangleCount: partial.triangleCount,
      originalSize: partial.originalSize,
      compressedSize: partial.compressedSize,
      material: partial.material,
      light: partial.light,
      camera: partial.camera,
      meta: partial.meta,
    }
  }

  function addNode(partial: Partial<SceneNode> & Pick<SceneNode, 'name' | 'type'>) {
    hist().capture()
    const node = createNode(partial)
    nodes.value[node.id] = node
    if (node.parentId && nodes.value[node.parentId]) {
      nodes.value[node.parentId].children.push(node.id)
    } else {
      rootIds.value.push(node.id)
    }
    setSelection([node.id], node.id, node.id)
    markDirty()
    return node
  }

  function removeNode(id: string) {
    const node = nodes.value[id]
    if (!node) return
    hist().capture()

    const removed = new Set<string>()
    const removeRecursive = (nid: string) => {
      const n = nodes.value[nid]
      if (!n) return
      n.children.forEach(removeRecursive)
      removed.add(nid)
      delete nodes.value[nid]
    }

    removeRecursive(id)

    if (node.parentId && nodes.value[node.parentId]) {
      nodes.value[node.parentId].children = nodes.value[node.parentId].children.filter(
        (c) => c !== id,
      )
    } else {
      rootIds.value = rootIds.value.filter((r) => r !== id)
    }

    selectedIds.value = selectedIds.value.filter((sid) => !removed.has(sid))
    syncPrimaryFromIds()
    if (selectionAnchorId.value && removed.has(selectionAnchorId.value)) {
      selectionAnchorId.value = selectedId.value
    }
    if (settings.value.activeCameraId && removed.has(settings.value.activeCameraId)) {
      settings.value.activeCameraId = cameras.value[0]?.id ?? null
    }
    markDirty()
  }

  /** 删除当前多选；若父子同时选中，只删祖先，避免重复 */
  function removeSelected() {
    const ids = [...selectedIds.value]
    if (!ids.length) return
    const idSet = new Set(ids)
    const roots = ids.filter((id) => {
      let p = nodes.value[id]?.parentId ?? null
      while (p) {
        if (idSet.has(p)) return false
        p = nodes.value[p]?.parentId ?? null
      }
      return true
    })
    hist().beginBatch()
    try {
      roots.forEach((id) => removeNode(id))
    } finally {
      hist().endBatch()
    }
  }

  function updateTransform(
    id: string,
    patch: Partial<Pick<SceneNode, 'position' | 'rotation' | 'scale'>>,
  ) {
    const node = nodes.value[id]
    if (!node || node.locked) return
    hist().capture(`transform:${id}`)
    if (patch.position) node.position = { ...patch.position }
    if (patch.rotation) node.rotation = { ...patch.rotation }
    if (patch.scale) node.scale = { ...patch.scale }
    markDirty()
  }

  function renameNode(id: string, name: string) {
    const node = nodes.value[id]
    if (node && name.trim()) {
      hist().capture()
      node.name = name.trim()
      markDirty()
    }
  }

  function toggleVisible(id: string) {
    const node = nodes.value[id]
    if (node) {
      hist().capture()
      node.visible = !node.visible
      markDirty()
    }
  }

  function setVisible(id: string, visible: boolean) {
    const node = nodes.value[id]
    if (node) {
      hist().capture()
      node.visible = visible
      markDirty()
    }
  }

  function toggleLocked(id: string) {
    const node = nodes.value[id]
    if (node) {
      hist().capture()
      node.locked = !node.locked
      markDirty()
    }
  }

  function reparent(id: string, newParentId: string | null, index?: number) {
    const node = nodes.value[id]
    if (!node || id === newParentId) return

    let cursor = newParentId
    while (cursor) {
      if (cursor === id) return
      cursor = nodes.value[cursor]?.parentId ?? null
    }

    hist().capture()
    if (node.parentId && nodes.value[node.parentId]) {
      nodes.value[node.parentId].children = nodes.value[node.parentId].children.filter(
        (c) => c !== id,
      )
    } else {
      rootIds.value = rootIds.value.filter((r) => r !== id)
    }

    node.parentId = newParentId
    if (newParentId && nodes.value[newParentId]) {
      const children = nodes.value[newParentId].children
      if (typeof index === 'number') children.splice(index, 0, id)
      else children.push(id)
    } else if (typeof index === 'number') {
      rootIds.value.splice(index, 0, id)
    } else {
      rootIds.value.push(id)
    }
    markDirty()
  }

  function duplicateNode(id: string, opts?: { inPlace?: boolean; keepBatch?: boolean }) {
    const node = nodes.value[id]
    if (!node) return null

    const manageBatch = !opts?.keepBatch
    if (manageBatch) hist().beginBatch()
    try {
      const cloneTree = (source: SceneNode, parentId: string | null): SceneNode => {
        const offset = !opts?.inPlace && parentId === source.parentId ? 1.2 : 0
        const cloned = addNode({
          ...source,
          id: uuid(),
          name: nextName(source.name.replace(/\d+$/, '') || source.name),
          parentId,
          children: [],
          position: {
            x: source.position.x + offset,
            y: source.position.y,
            z: source.position.z,
          },
          material: source.material ? { ...source.material } : undefined,
          light: source.light ? { ...source.light } : undefined,
          camera: source.camera ? { ...source.camera } : undefined,
          primitiveProps: source.primitiveProps
            ? { ...source.primitiveProps, points: flattenPoints(source.primitiveProps.points ?? []) }
            : undefined,
        })
        for (const childId of source.children) {
          const child = nodes.value[childId]
          if (child) cloneTree(child, cloned.id)
        }
        return cloned
      }

      return cloneTree(node, node.parentId)
    } finally {
      if (manageBatch) hist().endBatch()
    }
  }

  function copySelected() {
    if (!selectedNode.value) return
    clipboard.value = JSON.parse(JSON.stringify(selectedNode.value)) as SceneNode
  }

  function pasteClipboard() {
    if (!clipboard.value) return null
    const src = clipboard.value
    return addNode({
      ...src,
      id: uuid(),
      name: nextName(src.name.replace(/\d+$/, '') || src.name),
      parentId: selectedNode.value?.id === src.id ? src.parentId : selectedId.value,
      children: [],
      position: { x: src.position.x + 1.2, y: src.position.y, z: src.position.z },
      material: src.material ? { ...src.material } : undefined,
      light: src.light ? { ...src.light } : undefined,
      camera: src.camera ? { ...src.camera } : undefined,
      primitiveProps: src.primitiveProps
        ? { ...src.primitiveProps, points: flattenPoints(src.primitiveProps.points ?? []) }
        : undefined,
    })
  }

  function updateMaterial(id: string, patch: Partial<MaterialProps>) {
    const node = nodes.value[id]
    if (!node) return
    hist().capture(`material:${id}`)
    node.material = { ...defaultMaterial(), ...node.material, ...patch }
    markDirty()
  }

  function updateLight(id: string, patch: Partial<LightProps>) {
    const node = nodes.value[id]
    if (!node?.light) return
    hist().capture(`light:${id}`)
    node.light = { ...node.light, ...patch }
    markDirty()
  }

  function updatePrimitive(id: string, patch: Partial<PrimitiveProps>) {
    const node = nodes.value[id]
    if (!node || node.type !== 'primitive') return
    hist().capture(`primitive:${id}`)
    const kind = patch.kind ?? node.primitiveProps?.kind ?? node.primitive ?? 'cube'
    const merged = mergePrimitiveProps(kind, { ...node.primitiveProps, ...patch, kind })
    if (patch.points) merged.points = flattenPoints(patch.points)
    node.primitive = kind
    node.primitiveProps = merged
    markDirty()
  }

  function updateCamera(id: string, patch: Partial<CameraProps>) {
    const node = nodes.value[id]
    if (!node?.camera) return
    hist().capture(`camera:${id}`)
    node.camera = { ...node.camera, ...patch }
    markDirty()
  }

  function updateSettings(patch: Partial<SceneSettings>) {
    hist().capture('settings')
    settings.value = { ...settings.value, ...patch }
    markDirty()
  }

  function setActiveCamera(id: string | null) {
    hist().capture()
    settings.value.activeCameraId = id
    markDirty()
  }

  function addPrimitive(kind: PrimitiveKind, position?: Vec3) {
    if (kind === 'empty') {
      return addNode({
        name: nextName(PRIMITIVE_PREFIX.empty),
        type: 'group',
        position: position ?? vec3(0, 0, 0),
      })
    }

    const props = defaultPrimitiveProps(kind)
    const y =
      kind === 'plane' || kind === 'disc' || kind === 'terrain'
        ? 0
        : kind === 'line'
          ? 0.2
          : kind === 'text3d'
            ? 0.3
            : props.height / 2 || props.diameter / 2 || 0.5

    return addNode({
      name: nextName(PRIMITIVE_PREFIX[kind]),
      type: 'primitive',
      primitive: kind,
      primitiveProps: props,
      position: position ?? vec3(0, y, 0),
      scale: vec3(1, 1, 1),
      material: defaultMaterial(PRIMITIVE_COLOR[kind]),
    })
  }

  function addLight(kind: LightKind, position?: Vec3) {
    const pos =
      position ??
      (kind === 'directional'
        ? vec3(8, 14, 6)
        : kind === 'spot'
          ? vec3(0, 8, 0)
          : kind === 'hemisphere'
            ? vec3(0, 6, 0)
            : vec3(0, 4.5, 0))
    return addNode({
      name: nextName(LIGHT_PREFIX[kind]),
      type: 'light',
      position: pos,
      rotation: kind === 'directional' ? vec3(-45, 30, 0) : vec3(),
      light: defaultLight(kind),
    })
  }

  function addCamera(position?: Vec3) {
    const node = addNode({
      name: nextName('相机'),
      type: 'camera',
      position: position ?? vec3(12, 8, 12),
      rotation: vec3(-20, 35, 0),
      camera: defaultCamera(),
    })
    if (!settings.value.activeCameraId) settings.value.activeCameraId = node.id
    return node
  }

  function addLibraryModel(libraryId: string, position?: Vec3) {
    const item = MODEL_LIBRARY.find((m) => m.id === libraryId)
    return addNode({
      name: nextName(item?.name ?? '设备'),
      type: 'model',
      libraryId,
      position: position ?? vec3(0, 0, 0),
      material: defaultMaterial(LIBRARY_COLOR[libraryId] ?? '#38bdf8'),
      triangleCount: 2400,
    })
  }

  /** 图片 / 序列帧拖入场景：立式贴图平面 */
  function addMediaPlane(input: {
    name: string
    mapUrl: string
    assetId?: string
    assetKind?: 'image' | 'sequence'
    position?: Vec3
    frameInterval?: number
  }) {
    const props = defaultPrimitiveProps('plane')
    props.length = 2.4
    props.width = 1.35
    return addNode({
      name: nextName(input.name),
      type: 'primitive',
      primitive: 'plane',
      primitiveProps: props,
      position: input.position ?? vec3(0, 1.2, 0),
      scale: vec3(1, 1, 1),
      material: defaultMaterial('#ffffff'),
      meta: {
        mapUrl: input.mapUrl,
        assetId: input.assetId,
        assetKind: input.assetKind ?? 'image',
        frameInterval: input.frameInterval,
      },
    })
  }

  /** 材质拖到空地时生成样板立方体 */
  function addMaterialSwatch(material: MaterialProps, name: string, position?: Vec3) {
    const props = defaultPrimitiveProps('cube')
    return addNode({
      name: nextName(name),
      type: 'primitive',
      primitive: 'cube',
      primitiveProps: props,
      position: position ?? vec3(0, props.height / 2, 0),
      scale: vec3(1, 1, 1),
      material: { ...defaultMaterial(), ...material },
    })
  }

  function addImportedModel(input: {
    name: string
    assetId: string
    sourceFile: string
    triangleCount: number
    originalSize?: number
    compressedSize?: number
    format: string
    position?: Vec3
  }) {
    return addNode({
      name: nextName(input.name),
      type: 'model',
      assetId: input.assetId,
      sourceFile: input.sourceFile,
      triangleCount: input.triangleCount,
      originalSize: input.originalSize,
      compressedSize: input.compressedSize,
      position: input.position ?? vec3(0, 0, 0),
      material: defaultMaterial('#94a3b8'),
      meta: { format: input.format },
    })
  }

  function addGroup(name = '组') {
    return addNode({
      name: nextName(name),
      type: 'group',
      position: vec3(),
    })
  }

  function getSnapshot(): SceneSnapshot {
    return {
      nodes: JSON.parse(JSON.stringify(nodes.value)) as Record<string, SceneNode>,
      rootIds: [...rootIds.value],
      selectedId: selectedId.value,
      settings: JSON.parse(JSON.stringify(settings.value)) as SceneSettings,
    }
  }

  function applySnapshot(snapshot: SceneSnapshot) {
    const next: Record<string, SceneNode> = {}
    for (const [id, node] of Object.entries(snapshot.nodes)) {
      next[id] = migrateNode(node as Omit<SceneNode, 'type'> & { type: LegacyNodeType })
    }
    nodes.value = next
    rootIds.value = [...snapshot.rootIds]
    const sid = snapshot.selectedId && next[snapshot.selectedId] ? snapshot.selectedId : null
    setSelection(sid ? [sid] : [], sid, sid)
    if (snapshot.settings) settings.value = { ...defaultSceneSettings(), ...snapshot.settings }
    dirty.value = false
    if (!hist().restoring) hist().resetBaseline()
  }

  function toProject(assets: ProjectFile['assets']): ProjectFile {
    return {
      version: 1,
      savedAt: Date.now(),
      settings: JSON.parse(JSON.stringify(settings.value)) as SceneSettings,
      nodes: JSON.parse(JSON.stringify(nodes.value)) as Record<string, SceneNode>,
      rootIds: [...rootIds.value],
      assets: JSON.parse(JSON.stringify(assets ?? [])) as ProjectFile['assets'],
    }
  }

  function applyProject(project: ProjectFile) {
    applySnapshot({
      nodes: project.nodes,
      rootIds: project.rootIds,
      selectedId: null,
      settings: project.settings,
    })
  }

  function clearScene() {
    nodes.value = {}
    rootIds.value = []
    selectedId.value = null
    selectedIds.value = []
    selectionAnchorId.value = null
    settings.value = defaultSceneSettings()
    markDirty()
  }

  function seedDefault() {
    hist().suspend()
    try {
      clearScene()
      settings.value.name = '未命名场景'
      const cam = addCamera(vec3(12, 10, 14))
      cam.name = '默认相机'
      const light = addLight('directional', vec3(8, 16, 6))
      light.name = '平行光'
      settings.value.activeCameraId = cam.id
      setSelection([], null, null)
      dirty.value = false
    } finally {
      hist().resume()
      hist().resetBaseline()
    }
  }

  function seedDemo() {
    hist().suspend()
    try {
      clearScene()
      settings.value.name = '智慧工厂演示'
      const cam = addCamera(vec3(16, 12, 18))
      cam.name = '默认相机'
      const light = addLight('directional', vec3(10, 18, 8))
      light.name = '主光源'
      const factory = addGroup('Factory')
      const pump = addLibraryModel('pump', vec3(-4, 0, 0))
      reparent(pump.id, factory.id)
      const fan = addLibraryModel('fan', vec3(0, 0, 0))
      reparent(fan.id, factory.id)
      const robot = addLibraryModel('robot', vec3(4, 0, 2))
      reparent(robot.id, factory.id)
      addPrimitive('plane', vec3(0, 0, 0))
      settings.value.activeCameraId = cam.id
      setSelection([], null, null)
      dirty.value = false
      return { pumpId: pump.id, fanId: fan.id }
    } finally {
      hist().resume()
      hist().resetBaseline()
    }
  }

  return {
    transformMode,
    nodes,
    rootIds,
    selectedId,
    selectedIds,
    selectionAnchorId,
    hoveredId,
    isDragging,
    gridVisible,
    axesVisible,
    settings,
    clipboard,
    dirty,
    selectedNode,
    nodeList,
    cameras,
    lights,
    totalTriangles,
    activeCamera,
    select,
    toggleSelect,
    selectRange,
    isSelected,
    setTransformMode,
    addNode,
    removeNode,
    removeSelected,
    updateTransform,
    renameNode,
    toggleVisible,
    setVisible,
    toggleLocked,
    reparent,
    duplicateNode,
    copySelected,
    pasteClipboard,
    updateMaterial,
    updateLight,
    updatePrimitive,
    updateCamera,
    updateSettings,
    setActiveCamera,
    addPrimitive,
    addLight,
    addCamera,
    addLibraryModel,
    addImportedModel,
    addMediaPlane,
    addMaterialSwatch,
    addGroup,
    nextName,
    getSnapshot,
    applySnapshot,
    toProject,
    applyProject,
    clearScene,
    seedDefault,
    seedDemo,
    markDirty,
  }
})
