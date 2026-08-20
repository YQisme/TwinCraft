import type { LeftTool, LightKind, MaterialProps, Phase2Menu, PrimitiveKind } from '@/types'

export interface LibraryModel {
  id: string
  name: string
  category: string
  color: string
  desc: string
}

export const MODEL_LIBRARY: LibraryModel[] = [
  { id: 'pump', name: '水泵', category: '设备', color: '#38bdf8', desc: '离心泵 / 给排水' },
  { id: 'fan', name: '风机', category: '设备', color: '#67e8f9', desc: '轴流风机' },
  { id: 'motor', name: '电机', category: '设备', color: '#fbbf24', desc: '三相电机' },
  { id: 'transformer', name: '变压器', category: '设备', color: '#a78bfa', desc: '配电变压器' },
  { id: 'robot', name: '机器人', category: '设备', color: '#34d399', desc: '六轴工业机器人' },
  { id: 'cctv', name: '摄像头', category: '设备', color: '#fb7185', desc: '监控摄像机' },
]

/** 素材库 · 预设材质 */
export interface PresetMaterial {
  id: string
  name: string
  desc: string
  material: MaterialProps
}

export const PRESET_MATERIALS: PresetMaterial[] = [
  {
    id: 'mat-steel',
    name: '不锈钢',
    desc: '高金属度冷灰',
    material: { color: '#c0c8d0', opacity: 1, metalness: 0.92, roughness: 0.28, emissive: '#000000', emissiveIntensity: 0 },
  },
  {
    id: 'mat-painted',
    name: '工业漆蓝',
    desc: '设备外壳涂层',
    material: { color: '#2563eb', opacity: 1, metalness: 0.15, roughness: 0.55, emissive: '#000000', emissiveIntensity: 0 },
  },
  {
    id: 'mat-plastic',
    name: '工程塑料',
    desc: '哑光塑料件',
    material: { color: '#94a3b8', opacity: 1, metalness: 0.05, roughness: 0.72, emissive: '#000000', emissiveIntensity: 0 },
  },
  {
    id: 'mat-rubber',
    name: '橡胶',
    desc: '深色磨砂',
    material: { color: '#1e293b', opacity: 1, metalness: 0, roughness: 0.9, emissive: '#000000', emissiveIntensity: 0 },
  },
  {
    id: 'mat-glass',
    name: '玻璃',
    desc: '半透明面板',
    material: { color: '#bae6fd', opacity: 0.35, metalness: 0.1, roughness: 0.05, emissive: '#000000', emissiveIntensity: 0 },
  },
  {
    id: 'mat-emissive',
    name: '指示灯',
    desc: '自发光绿色',
    material: { color: '#22c55e', opacity: 1, metalness: 0.2, roughness: 0.4, emissive: '#22c55e', emissiveIntensity: 1.2 },
  },
  {
    id: 'mat-copper',
    name: '铜',
    desc: '导电金属',
    material: { color: '#b87333', opacity: 1, metalness: 0.95, roughness: 0.35, emissive: '#000000', emissiveIntensity: 0 },
  },
  {
    id: 'mat-concrete',
    name: '水泥',
    desc: '地面 / 墙体',
    material: { color: '#9ca3af', opacity: 1, metalness: 0, roughness: 0.95, emissive: '#000000', emissiveIntensity: 0 },
  },
]

/** 素材库子库标签 */
export const ASSET_LIBRARY_TABS: Array<{ id: 'material' | 'image' | 'video' | 'sequence'; label: string }> = [
  { id: 'material', label: '材质库' },
  { id: 'image', label: '图片库' },
  { id: 'video', label: '视频库' },
  { id: 'sequence', label: '序列帧库' },
]

export const PRIMITIVE_KINDS: PrimitiveKind[] = [
  'empty',
  'plane',
  'cube',
  'sphere',
  'cylinder',
  'cone',
  'disc',
  'torus',
  'terrain',
  'text3d',
  'torusKnot',
  'line',
]

export const PRIMITIVES: Array<{ kind: PrimitiveKind; name: string; desc: string; tip: string }> = [
  {
    kind: 'empty',
    name: '空节点',
    desc: '层级父物体',
    tip: '仅支持变换的空物体，常用作模型层级中的父节点，本身不渲染实体网格。',
  },
  {
    kind: 'plane',
    name: '平面',
    desc: '三维平面',
    tip: '可调长度、宽度与细分的平面，适合做地面、墙面或贴图载体。',
  },
  {
    kind: 'cube',
    name: '立方体',
    desc: '长方体 / 正方体',
    tip: '支持体积模式或长宽高模式定义尺寸的三维立方体。',
  },
  {
    kind: 'sphere',
    name: '球',
    desc: '球体 / 椭球',
    tip: '支持统一直径或 XYZ 分向直径，以及精度、弧度、切割等测试参数。',
  },
  {
    kind: 'cylinder',
    name: '圆柱',
    desc: '圆柱 / 圆台',
    tip: '可设上下直径、高度与精度；上下直径不同时形成圆台。',
  },
  {
    kind: 'cone',
    name: '圆锥',
    desc: '圆锥体',
    tip: '上部直径为 0 的圆柱变化而来，参数与圆柱类似。',
  },
  {
    kind: 'disc',
    name: '圆盘',
    desc: '圆形平面',
    tip: '可调半径、精度与弧度的圆形平面。',
  },
  {
    kind: 'torus',
    name: '圆环',
    desc: '甜甜圈',
    tip: '由直径与厚度定义的三维圆环，类似甜甜圈。',
  },
  {
    kind: 'terrain',
    name: '地形',
    desc: '深度图地形',
    tip: '通过程序化高度场生成起伏地形，可调节范围、细分与起伏强度。',
  },
  {
    kind: 'text3d',
    name: '3DText',
    desc: '三维文字',
    tip: '可自定义文字内容、字体、厚度与体积的三维文字模型。',
  },
  {
    kind: 'torusKnot',
    name: '环形结',
    desc: 'TorusKnot',
    tip: '可调半径、厚度、绕组数 p/q 与精度的三维环形结。',
  },
  {
    kind: 'line',
    name: '线条',
    desc: '路径 / 管道',
    tip: '由控制点生成的虚拟路径或管道效果，可调管道半径与是否闭合。',
  },
]

export const LIGHT_PRESETS: Array<{ kind: LightKind; name: string; desc: string; tip: string }> = [
  {
    kind: 'directional',
    name: '平行光',
    desc: '无限远处平行光线，模拟太阳光',
    tip: '模拟从无限远处的光源发出的光线，此光源投射出的阴影均为平行，常用于模拟太阳光。',
  },
  {
    kind: 'point',
    name: '点光源',
    desc: '一点向四周均匀发光，类似灯泡',
    tip: '从空间中的一个点均匀地向各个方向发射光线，工作原理类似现实世界中的灯泡。',
  },
  {
    kind: 'spot',
    name: '聚光灯',
    desc: '圆锥形照射，类似手电筒',
    tip: '从圆锥形中的单个点发出光照，工作原理类似于手电筒或舞台照明灯。',
  },
  {
    kind: 'hemisphere',
    name: '半球光',
    desc: '天空/地面漫反射，柔和自然环境光',
    tip: '物体受到的光照强度与朝向有关，朝向天空的光照最强，靠近地面为漫反射光，用于模拟较为柔和自然的环境光。',
  },
]

export const LEFT_TOOLS: Array<{
  id: LeftTool
  label: string
  phase: 1 | 2
}> = [
  { id: 'models', label: '模型库', phase: 1 },
  { id: 'assets', label: '素材库', phase: 1 },
  { id: 'camera', label: '相机', phase: 1 },
  { id: 'lights', label: '灯光', phase: 1 },
  { id: 'primitives', label: '几何体', phase: 1 },
  { id: 'effects', label: '特效', phase: 1 },
  { id: 'ui2d', label: '2D组件', phase: 1 },
  { id: 'events', label: '事件', phase: 1 },
  { id: 'animation', label: '动画', phase: 1 },
  { id: 'particles', label: '粒子', phase: 1 },
  { id: 'media', label: '音视频', phase: 1 },
]

export const UI_KINDS: Array<{ kind: import('@/types').UiKind; name: string; desc: string }> = [
  { kind: 'text', name: '文本', desc: 'Text' },
  { kind: 'label', name: '标签', desc: 'Label' },
  { kind: 'panel', name: '面板', desc: 'Panel' },
  { kind: 'button', name: '按钮', desc: 'Button' },
  { kind: 'progress', name: '进度条', desc: 'Progress' },
  { kind: 'gauge', name: '仪表', desc: 'Gauge' },
  { kind: 'chart', name: '图表', desc: 'Chart' },
]

export const PHASE2_MENUS: Array<{
  id: Phase2Menu
  label: string
  title: string
  summary: string
}> = [
  {
    id: 'script',
    label: '程序',
    title: '程序 / 低代码脚本',
    summary: '用 JavaScript 扩展逻辑，例如 if (Global.Temperature > 80) scene.setColor(id, "#ef4444")。',
  },
  {
    id: 'globals',
    label: '全局变量',
    title: '全局变量',
    summary: '场景内所有对象可访问的数据，例如 Global.Temperature，UI 可写 {{Temperature}}。',
  },
  {
    id: 'api',
    label: '全局接口',
    title: '全局接口',
    summary: 'HTTP API 作为数据入口：接口 → 变量 → 3D / UI。可用 mock://equipment 做联调。',
  },
  {
    id: 'sim',
    label: '模拟数据',
    title: '模拟数据',
    summary: '无真实设备时按周期生成温度、压力等序列，用于调试报警与动画。',
  },
  {
    id: 'iot',
    label: 'IoT连接',
    title: 'IoT 连接',
    summary: 'MQTT / WebSocket / HTTP 等数据源经 DataAdapter 进入数据模型，不直接连接 3D 对象。',
  },
  {
    id: 'lod',
    label: 'LOD',
    title: 'LOD 分级',
    summary: '按相机距离切换高精度 / 中精度 / 低精度：近处 LOD0，20–100m LOD1，更远 LOD2。',
  },
  {
    id: 'tiles',
    label: '3DTiles',
    title: '3D Tiles',
    summary: '相机看到哪里就加载哪里的建筑瓦片，离开视野即卸载，适合园区 / 城市级场景。',
  },
]

export const ADVANCED_MENUS: Array<{
  id: Phase2Menu
  label: string
  title: string
  summary: string
}> = [
  {
    id: 'gis',
    label: 'GIS',
    title: 'GIS 坐标',
    summary: '设置场景原点经纬度，把局部坐标换算成地理坐标，便于园区落图。',
  },
  {
    id: 'perf',
    label: '性能',
    title: '性能面板',
    summary: 'FPS、DrawCall、三角面、LOD 分布与已加载瓦片，用于大场景优化。',
  },
  {
    id: 'access',
    label: '权限',
    title: '权限',
    summary: '管理员 / 编辑者 / 只读预览。只读角色无法进入编辑模式。',
  },
  {
    id: 'collab',
    label: '协作',
    title: '多人协作',
    summary: '房间协同、在线用户与操作流（演示）。',
  },
  {
    id: 'publish',
    label: '发布',
    title: '发布上线',
    summary: '把完整孪生工程发布为可运行页面（数据 / HUD / 事件）。与「分享」互不影响：分享只给场景外观快照。',
  },
]

export const ALL_MENUS = [...PHASE2_MENUS, ...ADVANCED_MENUS]

export const PHASE2_TOOL_COPY: Record<string, { title: string; summary: string }> = {
  ui2d: {
    title: '2D 组件',
    summary: '第二阶段将提供 Text / Panel / Button / Chart 等 HUD，用于温度、压力、告警展示。',
  },
  events: {
    title: '事件系统',
    summary: '点击、数据变化等将走 Event → Condition → Action，例如温度 > 80 时设备变红并报警。',
  },
  animation: {
    title: '动画',
    summary: '位置 / 旋转 / 缩放 / 透明度动画，例如风机绕 Y 轴旋转。',
  },
  particles: {
    title: '粒子',
    summary: '烟雾、火花、雪、火焰，叠加在设备或园区上空。',
  },
  media: {
    title: '音视频',
    summary: '视频平面（监控屏）与环境音频，可填 URL 或使用程序化画面。',
  },
}

export const TEXT3D_FONTS: Array<{ id: string; name: string; file: string }> = [
  { id: 'helvetiker', name: 'Helvetiker', file: '/fonts/helvetiker_regular.typeface.json' },
  { id: 'helvetiker_bold', name: 'Helvetiker Bold', file: '/fonts/helvetiker_bold.typeface.json' },
  { id: 'optimer', name: 'Optimer', file: '/fonts/optimer_regular.typeface.json' },
]
