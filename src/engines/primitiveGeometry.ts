import * as THREE from 'three'
import type { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import type { PrimitiveKind, PrimitiveProps, SceneNode, Vec3 } from '@/types'

const TWO_PI = Math.PI * 2

export function defaultPrimitiveProps(kind: PrimitiveKind): PrimitiveProps {
  const base: PrimitiveProps = {
    kind,
    sizeMode: 'uniform',
    length: 1,
    width: 1,
    height: 1,
    volume: 1,
    diameter: 1,
    diameterX: 1,
    diameterY: 1,
    diameterZ: 1,
    radius: 1,
    thickness: 0.3,
    topDiameter: 1,
    bottomDiameter: 1,
    segments: 1,
    precision: 32,
    tubularSegments: 48,
    phiLength: TWO_PI,
    thetaLength: Math.PI,
    openEnded: false,
    p: 2,
    q: 3,
    text: 'Text',
    depth: 0.12,
    fontSize: 0.6,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    fontFile: 'helvetiker',
    heightScale: 1.2,
    lineRadius: 0.06,
    lineClosed: false,
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 1.2, y: 0.4, z: 0.2 },
      { x: 2.2, y: 0, z: 0.8 },
    ],
  }

  switch (kind) {
    case 'plane':
      return { ...base, length: 4, width: 4, segments: 1 }
    case 'cube':
      return { ...base, length: 1, width: 1, height: 1, volume: 1 }
    case 'sphere':
      return { ...base, diameter: 1.2, diameterX: 1.2, diameterY: 1.2, diameterZ: 1.2, precision: 32 }
    case 'cylinder':
      return { ...base, diameter: 0.9, height: 1.2, topDiameter: 0.9, bottomDiameter: 0.9, precision: 24, segments: 1 }
    case 'cone':
      return {
        ...base,
        diameter: 1,
        height: 1.2,
        topDiameter: 0,
        bottomDiameter: 1,
        precision: 24,
        segments: 1,
      }
    case 'disc':
      return { ...base, radius: 1, precision: 32, phiLength: TWO_PI }
    case 'torus':
      return { ...base, diameter: 2, thickness: 0.4, precision: 24, tubularSegments: 48 }
    case 'terrain':
      return { ...base, length: 12, width: 12, segments: 48, heightScale: 1.5 }
    case 'text3d':
      return { ...base, text: 'Twin', depth: 0.12, fontSize: 0.6, bevelSize: 0.02, bevelThickness: 0.02 }
    case 'torusKnot':
      return { ...base, radius: 0.8, thickness: 0.22, precision: 8, tubularSegments: 64, p: 2, q: 3 }
    case 'line':
      return { ...base, lineRadius: 0.06, lineClosed: false }
    default:
      return base
  }
}

export function mergePrimitiveProps(
  kind: PrimitiveKind,
  partial?: Partial<PrimitiveProps> | null,
): PrimitiveProps {
  return { ...defaultPrimitiveProps(kind), ...partial, kind }
}

/** 用于检测几何是否需要重建（不含材质） */
export function primitiveGeometrySignature(props: PrimitiveProps): string {
  const { kind } = props
  const pick = (keys: (keyof PrimitiveProps)[]) =>
    keys.map((k) => `${k}:${JSON.stringify(props[k])}`).join('|')

  switch (kind) {
    case 'empty':
      return 'empty'
    case 'plane':
      return pick(['kind', 'length', 'width', 'segments'])
    case 'cube':
      return pick(['kind', 'sizeMode', 'volume', 'length', 'width', 'height'])
    case 'sphere':
      return pick([
        'kind',
        'sizeMode',
        'diameter',
        'diameterX',
        'diameterY',
        'diameterZ',
        'precision',
        'phiLength',
        'thetaLength',
      ])
    case 'cylinder':
      return pick([
        'kind',
        'sizeMode',
        'diameter',
        'height',
        'topDiameter',
        'bottomDiameter',
        'precision',
        'segments',
        'openEnded',
      ])
    case 'cone':
      return pick(['kind', 'diameter', 'height', 'bottomDiameter', 'precision', 'segments', 'openEnded'])
    case 'disc':
      return pick(['kind', 'radius', 'precision', 'phiLength'])
    case 'torus':
      return pick(['kind', 'diameter', 'thickness', 'precision', 'tubularSegments'])
    case 'terrain':
      return pick(['kind', 'length', 'width', 'segments', 'heightScale'])
    case 'text3d':
      return pick(['kind', 'text', 'depth', 'fontSize', 'bevelSize', 'bevelThickness', 'fontFile'])
    case 'torusKnot':
      return pick(['kind', 'radius', 'thickness', 'precision', 'tubularSegments', 'p', 'q'])
    case 'line':
      return pick(['kind', 'lineRadius', 'lineClosed', 'points'])
    default:
      return JSON.stringify(props)
  }
}

function clampSeg(n: number, min = 1, max = 256) {
  return Math.max(min, Math.min(max, Math.round(n)))
}

function terrainHeight(x: number, z: number, scale: number) {
  return (
    (Math.sin(x * 0.55) * Math.cos(z * 0.45) * 0.55 +
      Math.sin(x * 1.3 + z * 0.7) * 0.22 +
      Math.cos(x * 0.2 - z * 0.35) * 0.35) *
    scale
  )
}

export function createTerrainGeometry(props: PrimitiveProps): THREE.BufferGeometry {
  const w = Math.max(0.1, props.length)
  const d = Math.max(0.1, props.width)
  const seg = clampSeg(props.segments, 2, 128)
  const geo = new THREE.PlaneGeometry(w, d, seg, seg)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, terrainHeight(x, z, props.heightScale))
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

export function createLineGeometry(props: PrimitiveProps): THREE.BufferGeometry {
  const pts = (props.points?.length ? props.points : defaultPrimitiveProps('line').points).map(
    (p) => new THREE.Vector3(p.x, p.y, p.z),
  )
  if (pts.length < 2) {
    pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0))
  }
  const curve = props.lineClosed
    ? new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5)
    : new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5)
  const tubular = clampSeg(Math.max(16, pts.length * 12), 8, 256)
  const radial = clampSeg(props.precision || 8, 3, 32)
  return new THREE.TubeGeometry(curve, tubular, Math.max(0.005, props.lineRadius), radial, props.lineClosed)
}

export function createTextGeometry(props: PrimitiveProps, font: Font): THREE.BufferGeometry {
  const geo = new TextGeometry(props.text || 'Text', {
    font,
    size: Math.max(0.05, props.fontSize),
    depth: Math.max(0.01, props.depth),
    curveSegments: 8,
    bevelEnabled: props.bevelSize > 0 || props.bevelThickness > 0,
    bevelThickness: Math.max(0, props.bevelThickness),
    bevelSize: Math.max(0, props.bevelSize),
    bevelOffset: 0,
    bevelSegments: 2,
  })
  geo.computeBoundingBox()
  const box = geo.boundingBox
  if (box) {
    const cx = (box.max.x + box.min.x) / 2
    const cy = (box.max.y + box.min.y) / 2
    geo.translate(-cx, -cy, -box.min.z)
  }
  return geo
}

export function createPrimitiveGeometryFromProps(props: PrimitiveProps): THREE.BufferGeometry {
  const kind = props.kind
  switch (kind) {
    case 'plane': {
      const seg = clampSeg(props.segments, 1, 128)
      return new THREE.PlaneGeometry(Math.max(0.01, props.length), Math.max(0.01, props.width), seg, seg)
    }
    case 'cube': {
      if (props.sizeMode === 'uniform') {
        const side = Math.cbrt(Math.max(0.001, props.volume))
        return new THREE.BoxGeometry(side, side, side)
      }
      return new THREE.BoxGeometry(
        Math.max(0.01, props.length),
        Math.max(0.01, props.height),
        Math.max(0.01, props.width),
      )
    }
    case 'sphere': {
      const segs = clampSeg(props.precision, 4, 128)
      const phiLength = THREE.MathUtils.clamp(props.phiLength, 0.05, TWO_PI)
      const thetaLength = THREE.MathUtils.clamp(props.thetaLength, 0.05, Math.PI)
      if (props.sizeMode === 'separate') {
        const geo = new THREE.SphereGeometry(1, segs, Math.max(3, Math.round(segs * 0.75)), 0, phiLength, 0, thetaLength)
        geo.scale(
          Math.max(0.01, props.diameterX) / 2,
          Math.max(0.01, props.diameterY) / 2,
          Math.max(0.01, props.diameterZ) / 2,
        )
        return geo
      }
      return new THREE.SphereGeometry(
        Math.max(0.01, props.diameter) / 2,
        segs,
        Math.max(3, Math.round(segs * 0.75)),
        0,
        phiLength,
        0,
        thetaLength,
      )
    }
    case 'cylinder': {
      const radial = clampSeg(props.precision, 3, 128)
      const heightSeg = clampSeg(props.segments, 1, 64)
      const h = Math.max(0.01, props.height)
      if (props.sizeMode === 'separate') {
        return new THREE.CylinderGeometry(
          Math.max(0, props.topDiameter) / 2,
          Math.max(0, props.bottomDiameter) / 2,
          h,
          radial,
          heightSeg,
          props.openEnded,
        )
      }
      const r = Math.max(0.01, props.diameter) / 2
      return new THREE.CylinderGeometry(r, r, h, radial, heightSeg, props.openEnded)
    }
    case 'cone': {
      const radial = clampSeg(props.precision, 3, 128)
      const heightSeg = clampSeg(props.segments, 1, 64)
      const bottom = props.sizeMode === 'separate' ? props.bottomDiameter : props.diameter
      return new THREE.ConeGeometry(
        Math.max(0.01, bottom) / 2,
        Math.max(0.01, props.height),
        radial,
        heightSeg,
        props.openEnded,
      )
    }
    case 'disc': {
      const radial = clampSeg(props.precision, 3, 128)
      const phiLength = THREE.MathUtils.clamp(props.phiLength, 0.05, TWO_PI)
      return new THREE.CircleGeometry(Math.max(0.01, props.radius), radial, 0, phiLength)
    }
    case 'torus': {
      const radial = clampSeg(props.precision, 3, 64)
      const tubular = clampSeg(props.tubularSegments, 8, 256)
      return new THREE.TorusGeometry(
        Math.max(0.01, props.diameter) / 2,
        Math.max(0.005, props.thickness) / 2,
        radial,
        tubular,
      )
    }
    case 'terrain':
      return createTerrainGeometry(props)
    case 'torusKnot': {
      const tubular = clampSeg(props.tubularSegments, 16, 256)
      const radial = clampSeg(props.precision, 3, 32)
      return new THREE.TorusKnotGeometry(
        Math.max(0.05, props.radius),
        Math.max(0.005, props.thickness),
        tubular,
        radial,
        Math.max(1, Math.round(props.p)),
        Math.max(1, Math.round(props.q)),
      )
    }
    case 'line':
      return createLineGeometry(props)
    case 'text3d':
      // 异步字体加载前的占位
      return new THREE.BoxGeometry(
        Math.max(0.4, (props.text?.length || 1) * props.fontSize * 0.55),
        Math.max(0.2, props.fontSize),
        Math.max(0.05, props.depth),
      )
    default:
      return new THREE.BoxGeometry(1, 1, 1)
  }
}

export function createEmptyHelperObject(nodeId: string): THREE.Group {
  const group = new THREE.Group()
  const helper = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.35, 0.35),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.4,
    }),
  )
  helper.userData.helper = true
  group.add(helper)
  const axes = new THREE.AxesHelper(0.55)
  axes.userData.helper = true
  group.add(axes)
  group.userData.nodeId = nodeId
  group.userData.primitive = 'empty'
  return group
}

export function flattenPoints(points: Vec3[]): Vec3[] {
  return points.map((p) => ({ x: p.x, y: p.y, z: p.z }))
}

export function resolvePrimitiveProps(node: SceneNode): PrimitiveProps {
  const kind = node.primitiveProps?.kind ?? node.primitive ?? 'cube'
  return mergePrimitiveProps(kind, node.primitiveProps)
}
