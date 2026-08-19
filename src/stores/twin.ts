import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import { useSceneStore } from '@/stores/scene'
import {
  defaultDataSource,
  emptyTwinProject,
  type ActionType,
  type AlarmRecord,
  type AnimClip,
  type BindProperty,
  type DataSource,
  type DataSourceKind,
  type EventTrigger,
  type GlobalVariable,
  type PropertyBinding,
  type ScriptDoc,
  type TwinAction,
  type TwinEvent,
  type TwinProject,
  type UiKind,
  type UiWidget,
  type VarType,
} from '@/types/twin'

function blankAction(): TwinAction {
  return {
    type: 'alarm',
    nodeId: '',
    targetKind: 'node',
    targetId: '',
    animationId: '',
    variableId: '',
    scriptId: '',
    color: '#ef4444',
    visible: true,
    value: 0,
    message: '告警',
    level: 'danger',
  }
}

export const useTwinStore = defineStore('twin', () => {
  const variables = ref<GlobalVariable[]>([])
  const sources = ref<DataSource[]>([])
  const bindings = ref<PropertyBinding[]>([])
  const events = ref<TwinEvent[]>([])
  const animations = ref<AnimClip[]>([])
  const widgets = ref<UiWidget[]>([])
  const scripts = ref<ScriptDoc[]>([])
  const selectedWidgetId = ref<string | null>(null)
  const running = ref(false)
  const sourceStatus = ref<Record<string, 'idle' | 'ok' | 'error' | 'live'>>({})
  const alarms = ref<AlarmRecord[]>([])
  const history = ref<Record<string, number[]>>({})
  const playingAnimIds = ref<string[]>([])

  const selectedWidget = computed(
    () => widgets.value.find((w) => w.id === selectedWidgetId.value) ?? null,
  )
  const globalMap = computed(() => {
    const map: Record<string, number | string | boolean> = {}
    for (const v of variables.value) map[v.name] = v.value
    return map
  })

  function mark() {
    useSceneStore().markDirty()
  }

  function reset() {
    applyProject(emptyTwinProject())
    alarms.value = []
    history.value = {}
    playingAnimIds.value = []
    running.value = false
    sourceStatus.value = {}
    selectedWidgetId.value = null
  }

  function applyProject(data: TwinProject) {
    variables.value = JSON.parse(JSON.stringify(data.variables ?? []))
    sources.value = JSON.parse(JSON.stringify(data.sources ?? []))
    bindings.value = JSON.parse(JSON.stringify(data.bindings ?? []))
    events.value = JSON.parse(JSON.stringify(data.events ?? []))
    animations.value = JSON.parse(JSON.stringify(data.animations ?? []))
    widgets.value = JSON.parse(JSON.stringify(data.widgets ?? []))
    scripts.value = JSON.parse(JSON.stringify(data.scripts ?? []))
  }

  function toProject(): TwinProject {
    return JSON.parse(
      JSON.stringify({
        variables: variables.value,
        sources: sources.value,
        bindings: bindings.value,
        events: events.value,
        animations: animations.value,
        widgets: widgets.value,
        scripts: scripts.value,
      }),
    ) as TwinProject
  }

  function addVariable(name = 'Value', type: VarType = 'number') {
    const used = new Set(variables.value.map((v) => v.name))
    let n = name
    let i = 1
    while (used.has(n)) n = `${name}${i++}`
    const item: GlobalVariable = {
      id: uuid(),
      name: n,
      type,
      value: type === 'number' ? 0 : type === 'boolean' ? false : '',
      unit: type === 'number' ? '' : '',
    }
    variables.value.push(item)
    mark()
    return item
  }

  function patchVariable(id: string, patch: Partial<GlobalVariable>) {
    const item = variables.value.find((v) => v.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeVariable(id: string) {
    variables.value = variables.value.filter((v) => v.id !== id)
    bindings.value = bindings.value.filter((b) => b.variableId !== id)
    mark()
  }

  function setValue(id: string, value: number | string | boolean, recordHistory = true) {
    const item = variables.value.find((v) => v.id === id)
    if (!item) return
    if (item.type === 'number') item.value = Number(value)
    else if (item.type === 'boolean') item.value = Boolean(value)
    else item.value = String(value)
    if (recordHistory && item.type === 'number') {
      const list = history.value[id] ? [...history.value[id]] : []
      list.push(Number(item.value))
      history.value[id] = list.slice(-40)
    }
  }

  function addSource(kind: DataSourceKind) {
    const names: Record<DataSourceKind, string> = {
      sim: '模拟数据',
      http: 'HTTP接口',
      websocket: 'WebSocket',
      mqtt: 'MQTT',
    }
    const src: DataSource = {
      id: uuid(),
      name: names[kind],
      ...defaultDataSource(kind),
    }
    if (variables.value[0]) {
      src.mappings = [{ path: kind === 'sim' ? 'value' : 'temperature', variableId: variables.value[0].id }]
    }
    sources.value.push(src)
    mark()
    return src
  }

  function patchSource(id: string, patch: Partial<DataSource>) {
    const src = sources.value.find((s) => s.id === id)
    if (!src) return
    Object.assign(src, patch)
    mark()
  }

  function removeSource(id: string) {
    sources.value = sources.value.filter((s) => s.id !== id)
    mark()
  }

  function addBinding(partial: Partial<PropertyBinding> & Pick<PropertyBinding, 'variableId' | 'targetId'>) {
    const item: PropertyBinding = {
      id: uuid(),
      targetKind: 'ui',
      property: 'text',
      threshold: 80,
      colorLow: '#38bdf8',
      colorHigh: '#ef4444',
      ...partial,
    }
    bindings.value.push(item)
    mark()
    return item
  }

  function patchBinding(id: string, patch: Partial<PropertyBinding>) {
    const item = bindings.value.find((b) => b.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeBinding(id: string) {
    bindings.value = bindings.value.filter((b) => b.id !== id)
    mark()
  }

  function addEvent(trigger: EventTrigger = 'click') {
    const item: TwinEvent = {
      id: uuid(),
      name: trigger === 'data' ? '数据变化' : trigger === 'timer' ? '定时事件' : '点击事件',
      enabled: true,
      trigger,
      nodeId: '',
      variableId: variables.value[0]?.id ?? '',
      intervalMs: 5000,
      conditions: [],
      actions: [{ ...blankAction(), type: 'alarm', message: '触发事件' }],
    }
    events.value.push(item)
    mark()
    return item
  }

  function patchEvent(id: string, patch: Partial<TwinEvent>) {
    const item = events.value.find((e) => e.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeEvent(id: string) {
    events.value = events.value.filter((e) => e.id !== id)
    mark()
  }

  function addCondition(eventId: string) {
    const item = events.value.find((e) => e.id === eventId)
    if (!item) return
    item.conditions.push({
      variableId: variables.value[0]?.id ?? '',
      operator: 'gt',
      value: 80,
    })
    mark()
  }

  function addAction(eventId: string, type: ActionType = 'setColor') {
    const item = events.value.find((e) => e.id === eventId)
    if (!item) return
    item.actions.push({ ...blankAction(), type })
    mark()
  }

  function addAnimation() {
    const scene = useSceneStore()
    const target = scene.selectedId || Object.keys(scene.nodes)[0] || ''
    const item: AnimClip = {
      id: uuid(),
      name: '旋转动画',
      targetId: target,
      property: 'rotation',
      axis: 'y',
      from: 0,
      to: 360,
      duration: 4,
      loop: true,
      autoPlay: false,
    }
    animations.value.push(item)
    mark()
    return item
  }

  function patchAnimation(id: string, patch: Partial<AnimClip>) {
    const item = animations.value.find((a) => a.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeAnimation(id: string) {
    animations.value = animations.value.filter((a) => a.id !== id)
    playingAnimIds.value = playingAnimIds.value.filter((x) => x !== id)
    mark()
  }

  function addWidget(kind: UiKind) {
    const names: Record<UiKind, string> = {
      text: '文本',
      panel: '面板',
      button: '按钮',
      label: '标签',
      progress: '进度条',
      gauge: '仪表',
      chart: '图表',
    }
    const count = widgets.value.filter((w) => w.kind === kind).length + 1
    const item: UiWidget = {
      id: uuid(),
      name: `${names[kind]}${String(count).padStart(2, '0')}`,
      kind,
      x: 4 + (widgets.value.length % 3) * 22,
      y: 6 + Math.floor(widgets.value.length / 3) * 16,
      width: kind === 'panel' ? 28 : kind === 'chart' ? 26 : 22,
      height: kind === 'panel' ? 22 : kind === 'chart' ? 16 : kind === 'progress' ? 8 : 8,
      text:
        kind === 'button'
          ? '查看详情'
          : kind === 'text' || kind === 'label'
            ? '温度：{{Temperature}}℃'
            : names[kind],
      visible: true,
      color: '#e2e8f0',
      background: kind === 'button' ? 'rgba(56,189,248,0.25)' : 'rgba(7,11,20,0.72)',
      fontSize: 13,
      bindVariableId: variables.value.find((v) => v.name === 'Temperature')?.id ?? variables.value[0]?.id ?? '',
      min: 0,
      max: 100,
    }
    widgets.value.push(item)
    selectedWidgetId.value = item.id
    useSceneStore().select(null)
    mark()
    return item
  }

  function patchWidget(id: string, patch: Partial<UiWidget>) {
    const item = widgets.value.find((w) => w.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeWidget(id: string) {
    widgets.value = widgets.value.filter((w) => w.id !== id)
    if (selectedWidgetId.value === id) selectedWidgetId.value = null
    mark()
  }

  function selectWidget(id: string | null) {
    selectedWidgetId.value = id
    if (id) useSceneStore().select(null)
  }

  function addScript() {
    const item: ScriptDoc = {
      id: uuid(),
      name: '脚本',
      runOn: 'data',
      code: `// Global.Temperature / scene.setColor(nodeId, color)\nif (Global.Temperature > 80) {\n  alarm('温度过高', 'danger')\n}\n`,
    }
    scripts.value.push(item)
    mark()
    return item
  }

  function patchScript(id: string, patch: Partial<ScriptDoc>) {
    const item = scripts.value.find((s) => s.id === id)
    if (!item) return
    Object.assign(item, patch)
    mark()
  }

  function removeScript(id: string) {
    scripts.value = scripts.value.filter((s) => s.id !== id)
    mark()
  }

  function pushAlarm(message: string, level: AlarmRecord['level'] = 'warning') {
    alarms.value.unshift({ id: uuid(), message, level, at: Date.now() })
    alarms.value = alarms.value.slice(0, 30)
  }

  function seedFactoryDemo(ids: { pumpId: string; fanId: string }) {
    const temperature: GlobalVariable = {
      id: uuid(),
      name: 'Temperature',
      type: 'number',
      value: 20,
      unit: '℃',
    }
    const pressure: GlobalVariable = {
      id: uuid(),
      name: 'Pressure',
      type: 'number',
      value: 0.42,
      unit: 'MPa',
    }
    const alarmCount: GlobalVariable = {
      id: uuid(),
      name: 'AlarmCount',
      type: 'number',
      value: 0,
      unit: '',
    }
    variables.value = [temperature, pressure, alarmCount]

    sources.value = [
      {
        id: uuid(),
        name: '温度模拟',
        ...defaultDataSource('sim'),
        intervalMs: 1200,
        sequence: [20, 25, 32, 40, 52, 65, 80, 88, 72, 45],
        mappings: [{ path: 'value', variableId: temperature.id }],
      },
      {
        id: uuid(),
        name: '压力模拟',
        ...defaultDataSource('sim'),
        intervalMs: 1800,
        mode: 'sine',
        min: 0.35,
        max: 0.82,
        mappings: [{ path: 'value', variableId: pressure.id }],
      },
    ]

    const panel = addWidget('panel')
    panel.x = 3
    panel.y = 8
    panel.width = 24
    panel.height = 36
    panel.text = '设备监控'
    panel.name = '监控面板'

    const t = addWidget('text')
    t.x = 4.5
    t.y = 14
    t.width = 21
    t.height = 6
    t.text = '温度：{{Temperature}}℃'
    t.bindVariableId = temperature.id

    const p = addWidget('text')
    p.x = 4.5
    p.y = 20
    p.width = 21
    p.height = 6
    p.text = '压力：{{Pressure}}MPa'
    p.bindVariableId = pressure.id

    const bar = addWidget('progress')
    bar.x = 4.5
    bar.y = 27
    bar.width = 21
    bar.height = 6
    bar.text = '温度'
    bar.bindVariableId = temperature.id
    bar.max = 100

    const gauge = addWidget('gauge')
    gauge.x = 78
    gauge.y = 8
    gauge.width = 18
    gauge.height = 20
    gauge.text = '温度'
    gauge.bindVariableId = temperature.id

    const chart = addWidget('chart')
    chart.x = 72
    chart.y = 32
    chart.width = 24
    chart.height = 16
    chart.text = '温度趋势'
    chart.bindVariableId = temperature.id

    const alarmUi = addWidget('label')
    alarmUi.x = 38
    alarmUi.y = 6
    alarmUi.width = 24
    alarmUi.height = 7
    alarmUi.text = '⚠ 温度过高'
    alarmUi.color = '#fecaca'
    alarmUi.background = 'rgba(239,68,68,0.85)'
    alarmUi.visible = false
    alarmUi.name = '报警条'

    const btn = addWidget('button')
    btn.x = 4.5
    btn.y = 34
    btn.width = 21
    btn.height = 7
    btn.text = '复位报警'
    btn.name = '复位按钮'

    selectedWidgetId.value = null

    bindings.value = [
      {
        id: uuid(),
        variableId: temperature.id,
        targetKind: 'node',
        targetId: ids.pumpId,
        property: 'color',
        threshold: 80,
        colorLow: '#38bdf8',
        colorHigh: '#ef4444',
      },
    ]

    const fanSpin: AnimClip = {
      id: uuid(),
      name: '风机旋转',
      targetId: ids.fanId,
      property: 'rotation',
      axis: 'y',
      from: 0,
      to: 360,
      duration: 2.4,
      loop: true,
      autoPlay: true,
    }
    animations.value = [fanSpin]

    events.value = [
      {
        id: uuid(),
        name: '超温报警',
        enabled: true,
        trigger: 'data',
        nodeId: '',
        variableId: temperature.id,
        intervalMs: 0,
        conditions: [{ variableId: temperature.id, operator: 'gt', value: 80 }],
        actions: [
          { ...blankAction(), type: 'setColor', nodeId: ids.pumpId, color: '#ef4444' },
          { ...blankAction(), type: 'setVisible', targetKind: 'ui', targetId: alarmUi.id, visible: true },
          { ...blankAction(), type: 'alarm', message: '水泵温度过高', level: 'danger' },
          { ...blankAction(), type: 'setVariable', variableId: alarmCount.id, value: 1 },
        ],
      },
      {
        id: uuid(),
        name: '温度恢复',
        enabled: true,
        trigger: 'data',
        nodeId: '',
        variableId: temperature.id,
        intervalMs: 0,
        conditions: [{ variableId: temperature.id, operator: 'lte', value: 80 }],
        actions: [
          { ...blankAction(), type: 'setColor', nodeId: ids.pumpId, color: '#38bdf8' },
          { ...blankAction(), type: 'setVisible', targetKind: 'ui', targetId: alarmUi.id, visible: false },
        ],
      },
      {
        id: uuid(),
        name: '点击水泵',
        enabled: true,
        trigger: 'click',
        nodeId: ids.pumpId,
        variableId: '',
        intervalMs: 0,
        conditions: [],
        actions: [{ ...blankAction(), type: 'alarm', message: '已打开水泵信息', level: 'info' }],
      },
      {
        id: uuid(),
        name: '复位报警',
        enabled: true,
        trigger: 'click',
        nodeId: btn.id,
        variableId: '',
        intervalMs: 0,
        conditions: [],
        actions: [
          { ...blankAction(), type: 'setVisible', targetKind: 'ui', targetId: alarmUi.id, visible: false },
          { ...blankAction(), type: 'setVariable', variableId: temperature.id, value: 36 },
          { ...blankAction(), type: 'alarm', message: '报警已复位', level: 'info' },
        ],
      },
    ]

    scripts.value = [
      {
        id: uuid(),
        name: '超温脚本',
        runOn: 'data',
        code: `if (Global.Temperature > 80) {\n  scene.setColor('${ids.pumpId}', '#ef4444')\n}\n`,
      },
    ]
    mark()
  }

  return {
    variables,
    sources,
    bindings,
    events,
    animations,
    widgets,
    scripts,
    selectedWidgetId,
    selectedWidget,
    running,
    sourceStatus,
    alarms,
    history,
    playingAnimIds,
    globalMap,
    reset,
    applyProject,
    toProject,
    addVariable,
    patchVariable,
    removeVariable,
    setValue,
    addSource,
    patchSource,
    removeSource,
    addBinding,
    patchBinding,
    removeBinding,
    addEvent,
    patchEvent,
    removeEvent,
    addCondition,
    addAction,
    addAnimation,
    patchAnimation,
    removeAnimation,
    addWidget,
    patchWidget,
    removeWidget,
    selectWidget,
    addScript,
    patchScript,
    removeScript,
    pushAlarm,
    seedFactoryDemo,
  }
})
