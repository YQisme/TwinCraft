import type { LeftTool, LightKind, Phase2Menu, PrimitiveKind } from '@/types'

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

export const PRIMITIVES: Array<{ kind: PrimitiveKind; name: string; desc: string }> = [
  { kind: 'cube', name: '立方体', desc: 'Cube' },
  { kind: 'sphere', name: '球体', desc: 'Sphere' },
  { kind: 'cylinder', name: '圆柱', desc: 'Cylinder' },
  { kind: 'plane', name: '平面', desc: 'Plane' },
  { kind: 'cone', name: '圆锥', desc: 'Cone' },
]

export const LIGHT_PRESETS: Array<{ kind: LightKind; name: string; desc: string }> = [
  { kind: 'directional', name: '平行光', desc: 'DirectionalLight · 最常用' },
  { kind: 'point', name: '点光源', desc: 'PointLight' },
  { kind: 'spot', name: '聚光灯', desc: 'SpotLight' },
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
    summary: '第三阶段：按相机距离切换高精度 / 低精度模型，适合大型工厂与园区。',
  },
  {
    id: 'tiles',
    label: '3DTiles',
    title: '3D Tiles',
    summary: '第三阶段：按视野流式加载海量建筑与设备，适合城市 / GIS 大场景。',
  },
]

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
    summary: '第二阶段先做位置 / 旋转 / 缩放 / 透明度动画，例如风机绕 Y 轴旋转。',
  },
}
