export type VarType = 'number' | 'string' | 'boolean'

export interface GlobalVariable {
  id: string
  name: string
  type: VarType
  value: number | string | boolean
  unit: string
}

export type DataSourceKind = 'sim' | 'http' | 'websocket' | 'mqtt'

export interface FieldMapping {
  path: string
  variableId: string
}

export interface DataSource {
  id: string
  name: string
  kind: DataSourceKind
  enabled: boolean
  url: string
  topic: string
  method: 'GET' | 'POST'
  intervalMs: number
  username: string
  password: string
  mode: 'sequence' | 'random' | 'sine'
  sequence: number[]
  min: number
  max: number
  mappings: FieldMapping[]
}

export type BindProperty =
  | 'text'
  | 'progress'
  | 'color'
  | 'visible'
  | 'opacity'
  | 'emissive'

export interface PropertyBinding {
  id: string
  variableId: string
  targetKind: 'node' | 'ui'
  targetId: string
  property: BindProperty
  threshold: number
  colorLow: string
  colorHigh: string
}

export type EventTrigger = 'click' | 'dblclick' | 'hover' | 'leave' | 'data' | 'timer'

export type ConditionOp = 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq'

export interface EventCondition {
  variableId: string
  operator: ConditionOp
  value: number | string
}

export type ActionType =
  | 'setColor'
  | 'setVisible'
  | 'playAnimation'
  | 'stopAnimation'
  | 'setVariable'
  | 'alarm'
  | 'runScript'

export interface TwinAction {
  type: ActionType
  nodeId: string
  targetKind: 'node' | 'ui'
  targetId: string
  animationId: string
  variableId: string
  scriptId: string
  color: string
  visible: boolean
  value: number | string
  message: string
  level: 'info' | 'warning' | 'danger'
}

export interface TwinEvent {
  id: string
  name: string
  enabled: boolean
  trigger: EventTrigger
  nodeId: string
  variableId: string
  intervalMs: number
  conditions: EventCondition[]
  actions: TwinAction[]
}

export type AnimProperty = 'position' | 'rotation' | 'scale' | 'opacity'

export interface AnimClip {
  id: string
  name: string
  targetId: string
  property: AnimProperty
  axis: 'x' | 'y' | 'z'
  from: number
  to: number
  duration: number
  loop: boolean
  autoPlay: boolean
}

export type UiKind = 'text' | 'panel' | 'button' | 'label' | 'progress' | 'gauge' | 'chart'

export interface UiWidget {
  id: string
  name: string
  kind: UiKind
  x: number
  y: number
  width: number
  height: number
  text: string
  visible: boolean
  color: string
  background: string
  fontSize: number
  bindVariableId: string
  min: number
  max: number
}

export type ScriptRunOn = 'manual' | 'data' | 'preview'

export interface ScriptDoc {
  id: string
  name: string
  code: string
  runOn: ScriptRunOn
}

export interface AlarmRecord {
  id: string
  message: string
  level: 'info' | 'warning' | 'danger'
  at: number
}

export interface TwinProject {
  variables: GlobalVariable[]
  sources: DataSource[]
  bindings: PropertyBinding[]
  events: TwinEvent[]
  animations: AnimClip[]
  widgets: UiWidget[]
  scripts: ScriptDoc[]
}

export function emptyTwinProject(): TwinProject {
  return {
    variables: [],
    sources: [],
    bindings: [],
    events: [],
    animations: [],
    widgets: [],
    scripts: [],
  }
}

export function defaultDataSource(kind: DataSourceKind): Omit<DataSource, 'id' | 'name'> {
  return {
    kind,
    enabled: true,
    url: kind === 'http' ? 'mock://equipment' : kind === 'websocket' ? 'mock://ws' : kind === 'mqtt' ? 'mock://mqtt' : '',
    topic: 'factory/pump/telemetry',
    method: 'GET',
    intervalMs: kind === 'sim' ? 1500 : 3000,
    username: '',
    password: '',
    mode: 'sequence',
    sequence: [20, 25, 32, 40, 52, 65, 80, 85, 70, 48],
    min: 10,
    max: 90,
    mappings: [],
  }
}
