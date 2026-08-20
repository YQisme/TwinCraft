import * as THREE from 'three'
import type { LightKind, LightProps, MaterialProps, SceneNode } from '@/types'
import {
  createEmptyHelperObject,
  createPrimitiveGeometryFromProps,
  resolvePrimitiveProps,
} from '@/engines/primitiveGeometry'

/** 编辑器强度是观感档位。Three r155+ 点光/聚光按 candela 衰减，直接填 1~2 几乎无效果。 */
export function toPhysicalIntensity(kind: LightKind, intensity: number): number {
  const v = Math.max(0, intensity)
  if (kind === 'directional' || kind === 'hemisphere') return v
  return v * 40
}

export function applyLightProps(root: THREE.Object3D, props: LightProps) {
  root.traverse((child) => {
    const light = child as THREE.Light
    if (light.isLight) {
      light.color.set(props.color)
      const base = toPhysicalIntensity(props.kind, props.intensity)
      light.userData.baseIntensity = base
      const mul = typeof light.userData.shadingMul === 'number' ? light.userData.shadingMul : 1
      light.intensity = base * mul
      const canShadow = props.kind !== 'hemisphere' && props.castShadow
      light.userData.baseCastShadow = canShadow
      light.castShadow = canShadow && light.userData.shadingMul !== 0
      // shadingMul===0 时由引擎关阴影；rendered 时 mul=1 恢复 castShadow
      light.position.set(0, 0, 0)
      if (light instanceof THREE.HemisphereLight) {
        light.groundColor.set(props.groundColor ?? '#1e293b')
      }
      if (light instanceof THREE.DirectionalLight || light instanceof THREE.SpotLight) {
        light.target.position.set(0, -1, 0)
      }
      if (light instanceof THREE.PointLight || light instanceof THREE.SpotLight) {
        light.distance = props.distance
        light.decay = 2
      }
      if (light instanceof THREE.SpotLight) {
        light.angle = props.angle
        light.penumbra = props.penumbra
      }
    }
    if (child.userData.lightTint && (child as THREE.Mesh).isMesh) {
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
      if (mat?.color) mat.color.set(props.color)
    }
    if (child.userData.hemiGroundTint && (child as THREE.Mesh).isMesh) {
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
      if (mat?.color) mat.color.set(props.groundColor ?? '#1e293b')
    }
    if (child.userData.spotCone && (child as THREE.Mesh).isMesh) {
      const h = 1.6
      const t = Math.tan(props.angle)
      child.scale.set(t * h, h, t * h)
    }
  })
}

export function applyStandardMaterial(
  mat: THREE.MeshStandardMaterial,
  props?: MaterialProps,
) {
  if (!props) return
  mat.color.set(props.color)
  mat.opacity = props.opacity
  mat.transparent = props.opacity < 0.999
  mat.metalness = props.metalness
  mat.roughness = props.roughness
  mat.emissive.set(props.emissive)
  mat.emissiveIntensity = props.emissiveIntensity
  mat.needsUpdate = true
}

export function makeStandard(props?: MaterialProps): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: props?.color ?? '#4ade80',
    metalness: props?.metalness ?? 0.35,
    roughness: props?.roughness ?? 0.45,
  })
  applyStandardMaterial(mat, props)
  return mat
}

function mesh(
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  tint = false,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  if (tint) m.userData.tint = true
  return m
}

export function createPrimitiveObject(node: SceneNode): THREE.Object3D {
  const props = resolvePrimitiveProps(node)
  if (props.kind === 'empty') {
    return createEmptyHelperObject(node.id)
  }

  const geo = createPrimitiveGeometryFromProps(props)
  const mat = makeStandard(node.material)
  const mapUrl = typeof node.meta?.mapUrl === 'string' ? node.meta.mapUrl : ''
  if (mapUrl) applyMapUrl(mat, mapUrl)

  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  m.receiveShadow = true
  m.userData.tint = true

  const mediaPlane = !!mapUrl && props.kind === 'plane'
  if ((props.kind === 'plane' || props.kind === 'disc') && !mediaPlane) {
    m.rotation.x = -Math.PI / 2
    m.castShadow = false
  }
  if (mediaPlane) {
    m.castShadow = false
    m.receiveShadow = false
  }
  if (props.kind === 'terrain') {
    m.castShadow = true
    m.receiveShadow = true
  }
  if (props.kind === 'text3d') {
    m.userData.awaitingFont = true
  }

  m.userData.nodeId = node.id
  m.userData.primitive = props.kind
  m.userData.mapUrl = mapUrl || undefined
  return m
}

const textureCache = new Map<string, THREE.Texture>()

function applyMapUrl(mat: THREE.MeshStandardMaterial, url: string) {
  let tex = textureCache.get(url)
  if (!tex) {
    tex = new THREE.TextureLoader().load(url)
    tex.colorSpace = THREE.SRGBColorSpace
    textureCache.set(url, tex)
  }
  mat.map = tex
  mat.color.set('#ffffff')
  mat.needsUpdate = true
}

export function syncMapUrl(mesh: THREE.Mesh, mapUrl: string | undefined) {
  const mat = mesh.material as THREE.MeshStandardMaterial
  if (!mat?.isMeshStandardMaterial) return
  const prev = mesh.userData.mapUrl as string | undefined
  if (prev === mapUrl) return
  mesh.userData.mapUrl = mapUrl
  if (!mapUrl) {
    mat.map = null
    mat.needsUpdate = true
    return
  }
  applyMapUrl(mat, mapUrl)
}

export function createEquipmentObject(node: SceneNode): THREE.Group {
  const group = new THREE.Group()
  const accent = makeStandard(node.material)
  const body = makeStandard({
    color: '#1e293b',
    metalness: 0.55,
    roughness: 0.4,
    opacity: 1,
    emissive: '#000000',
    emissiveIntensity: 0,
  })
  const metal = makeStandard({
    color: '#94a3b8',
    metalness: 0.8,
    roughness: 0.25,
    opacity: 1,
    emissive: '#000000',
    emissiveIntensity: 0,
  })

  switch (node.libraryId) {
    case 'pump': {
      group.add(mesh(new THREE.BoxGeometry(1.4, 0.28, 1.1), body, 0, 0.14, 0))
      group.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 24), accent, 0, 0.75, 0, true))
      const pipe = mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 16), metal, 0.7, 0.55, 0)
      pipe.rotation.z = Math.PI / 2
      group.add(pipe)
      group.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.35, 16), metal, 0, 1.25, 0))
      break
    }
    case 'fan': {
      group.add(mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), body, 0, 0.6, 0))
      const housing = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.35, 24, 1, true), accent, 0, 1.35, 0, true)
      housing.rotation.x = Math.PI / 2
      group.add(housing)
      for (let i = 0; i < 4; i++) {
        const blade = mesh(new THREE.BoxGeometry(1.2, 0.08, 0.22), metal, 0, 1.35, 0)
        blade.rotation.z = (i * Math.PI) / 2
        group.add(blade)
      }
      break
    }
    case 'motor': {
      const cyl = mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.4, 24), accent, 0, 0.5, 0, true)
      cyl.rotation.z = Math.PI / 2
      group.add(cyl)
      group.add(mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), body, 0, 0.28, 0))
      const shaft = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 12), metal, 0.95, 0.5, 0)
      shaft.rotation.z = Math.PI / 2
      group.add(shaft)
      break
    }
    case 'transformer': {
      group.add(mesh(new THREE.BoxGeometry(1.6, 1.4, 1.0), body, 0, 0.7, 0))
      group.add(mesh(new THREE.BoxGeometry(1.7, 0.12, 1.1), accent, 0, 1.45, 0, true))
      for (let i = -1; i <= 1; i++) {
        group.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 12), metal, i * 0.4, 1.7, 0))
      }
      break
    }
    case 'robot': {
      group.add(mesh(new THREE.BoxGeometry(1.1, 0.35, 1.1), body, 0, 0.18, 0))
      group.add(mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.9, 16), accent, 0, 0.8, 0, true))
      const arm = mesh(new THREE.BoxGeometry(0.22, 0.22, 1.1), metal, 0.15, 1.15, 0.4)
      arm.rotation.y = 0.4
      group.add(arm)
      group.add(mesh(new THREE.BoxGeometry(0.18, 0.18, 0.5), accent, 0.45, 1.15, 0.95, true))
      break
    }
    case 'cctv': {
      group.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), metal, 0, 0.9, 0))
      group.add(mesh(new THREE.BoxGeometry(0.28, 0.22, 0.45), body, 0, 1.35, 0.05))
      const lens = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 16), accent, 0, 1.35, 0.3, true)
      lens.rotation.x = Math.PI / 2
      group.add(lens)
      break
    }
    default: {
      group.add(mesh(new THREE.BoxGeometry(1, 1, 1), accent, 0, 0.5, 0, true))
    }
  }

  group.userData.nodeId = node.id
  group.traverse((child) => {
    child.userData.nodeId = node.id
  })
  return group
}

export function createGroupObject(node: SceneNode): THREE.Group {
  const group = new THREE.Group()
  const helper = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.4),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    }),
  )
  helper.userData.helper = true
  group.add(helper)
  group.userData.nodeId = node.id
  return group
}

function tintMat(color: string, extra?: THREE.MeshBasicMaterialParameters) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra })
}

export function createLightObject(node: SceneNode): THREE.Group {
  const group = new THREE.Group()
  const kind = node.light?.kind ?? 'point'
  const color = node.light?.color ?? '#ffffff'
  const groundColor = node.light?.groundColor ?? '#1e293b'
  const intensity = toPhysicalIntensity(kind, node.light?.intensity ?? 1)
  let light: THREE.Light

  if (kind === 'directional') {
    const dir = new THREE.DirectionalLight(color, intensity)
    dir.position.set(0, 0, 0)
    dir.target.position.set(0, -1, 0)
    dir.castShadow = node.light?.castShadow ?? true
    dir.shadow.mapSize.set(2048, 2048)
    dir.shadow.bias = -0.0002
    dir.shadow.normalBias = 0.04
    dir.shadow.camera.near = 0.5
    dir.shadow.camera.far = 120
    dir.shadow.camera.left = -30
    dir.shadow.camera.right = 30
    dir.shadow.camera.top = 30
    dir.shadow.camera.bottom = -30
    group.add(dir)
    group.add(dir.target)
    light = dir
  } else if (kind === 'spot') {
    const spot = new THREE.SpotLight(
      color,
      intensity,
      node.light?.distance ?? 32,
      node.light?.angle ?? 0.55,
      node.light?.penumbra ?? 0.25,
      2,
    )
    spot.position.set(0, 0, 0)
    spot.target.position.set(0, -1, 0)
    spot.castShadow = node.light?.castShadow ?? true
    spot.shadow.bias = -0.0002
    spot.shadow.normalBias = 0.04
    group.add(spot)
    group.add(spot.target)
    light = spot
  } else if (kind === 'hemisphere') {
    const hemi = new THREE.HemisphereLight(color, groundColor, intensity)
    hemi.position.set(0, 0, 0)
    hemi.castShadow = false
    group.add(hemi)
    light = hemi
  } else {
    const point = new THREE.PointLight(color, intensity, node.light?.distance ?? 32, 2)
    point.position.set(0, 0, 0)
    point.castShadow = node.light?.castShadow ?? true
    point.shadow.bias = -0.0002
    group.add(point)
    light = point
  }

  light.userData.role = 'light'

  if (kind === 'hemisphere') {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      tintMat(color),
    )
    sky.userData.helper = true
    sky.userData.lightTint = true
    const ground = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      tintMat(groundColor),
    )
    ground.userData.helper = true
    ground.userData.hemiGroundTint = true
    group.add(sky, ground)
  } else {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), tintMat(color))
    bulb.userData.helper = true
    bulb.userData.lightTint = true
    group.add(bulb)
  }

  if (kind === 'directional' || kind === 'spot') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), tintMat(color))
    shaft.position.y = -0.55
    shaft.userData.helper = true
    shaft.userData.lightTint = true
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 12), tintMat(color))
    arrow.position.y = -1.1
    arrow.rotation.x = Math.PI
    arrow.userData.helper = true
    arrow.userData.lightTint = true
    group.add(shaft, arrow)
  }

  if (kind === 'spot') {
    const h = 1.6
    const angle = node.light?.angle ?? 0.55
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1, 1, 20, 1, true),
      tintMat(color, { wireframe: true, transparent: true, opacity: 0.32, depthWrite: false }),
    )
    cone.rotation.x = Math.PI
    cone.position.y = -h / 2
    cone.scale.set(Math.tan(angle) * h, h, Math.tan(angle) * h)
    cone.userData.helper = true
    cone.userData.lightTint = true
    cone.userData.spotCone = true
    group.add(cone)
  }

  group.userData.nodeId = node.id
  group.userData.lightKind = kind
  return group
}

export function createCameraObject(node: SceneNode): THREE.Group {
  const group = new THREE.Group()
  const cam = new THREE.PerspectiveCamera(
    node.camera?.fov ?? 55,
    1,
    node.camera?.near ?? 0.1,
    node.camera?.far ?? 2000,
  )
  cam.userData.role = 'camera'
  group.add(cam)

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.25, 0.5),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  )
  body.userData.helper = true
  const lens = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.28, 12),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
  )
  lens.rotation.x = -Math.PI / 2
  lens.position.z = -0.35
  lens.userData.helper = true
  group.add(body, lens)
  group.userData.nodeId = node.id
  return group
}

export function createPlaceholderModel(node: SceneNode): THREE.Group {
  const group = new THREE.Group()
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    makeStandard(node.material ?? { color: '#64748b', opacity: 1, metalness: 0.2, roughness: 0.7, emissive: '#000', emissiveIntensity: 0 }),
  )
  box.position.y = 0.5
  box.castShadow = true
  box.receiveShadow = true
  group.add(box)
  group.userData.nodeId = node.id
  group.userData.placeholder = true
  return group
}

export function stampNodeId(obj: THREE.Object3D, id: string) {
  obj.userData.nodeId = id
  obj.traverse((child) => {
    child.userData.nodeId = id
    const mesh = child as THREE.Mesh
    if (mesh.isMesh) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  })
}

export function attachLod(root: THREE.Object3D) {
  if (root.userData.hasLod) return
  const lod0 = new THREE.Group()
  lod0.userData.lodLevel = 0
  const kids = [...root.children]
  for (const child of kids) lod0.add(child)

  const box = new THREE.Box3().setFromObject(lod0)
  const size = box.isEmpty()
    ? new THREE.Vector3(1, 1, 1)
    : box.getSize(new THREE.Vector3())
  const center = box.isEmpty()
    ? new THREE.Vector3(0, 0.5, 0)
    : box.getCenter(new THREE.Vector3())

  const lod1 = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.25, size.x), Math.max(0.25, size.y), Math.max(0.25, size.z)),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.25, roughness: 0.75 }),
  )
  lod1.position.copy(center)
  lod1.userData.lodLevel = 1
  lod1.userData.lodProxy = true
  lod1.userData.tint = true
  lod1.visible = false

  const lod2 = new THREE.Mesh(
    new THREE.BoxGeometry(
      Math.max(0.18, size.x * 0.85),
      Math.max(0.12, size.y * 0.45),
      Math.max(0.18, size.z * 0.85),
    ),
    new THREE.MeshBasicMaterial({ color: 0x334155 }),
  )
  lod2.position.set(center.x, Math.max(0.1, center.y * 0.45), center.z)
  lod2.userData.lodLevel = 2
  lod2.userData.lodProxy = true
  lod2.visible = false

  root.add(lod0, lod1, lod2)
  root.userData.hasLod = true
}
