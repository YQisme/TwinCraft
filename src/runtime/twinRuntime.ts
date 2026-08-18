import { useSceneStore } from '@/stores/scene'
import { useTwinStore } from '@/stores/twin'
import { getPath, startAdapter, type AdapterHandle } from '@/runtime/adapters'
import { runScript } from '@/runtime/scriptSandbox'
import type { EventCondition, TwinAction, TwinEvent } from '@/types/twin'

const adapters = new Map<string, AdapterHandle>()
const timers: number[] = []
let animRaf = 0
let sceneBackup: string | null = null
let widgetBackup: string | null = null
const animStartedAt = new Map<string, number>()
const lastDataFired = new Map<string, string>()

function matchCondition(cond: EventCondition): boolean {
  const twin = useTwinStore()
  const item = twin.variables.find((v) => v.id === cond.variableId)
  if (!item) return true
  const left = item.value
  const right = cond.value
  if (typeof left === 'number' || item.type === 'number') {
    const a = Number(left)
    const b = Number(right)
    if (cond.operator === 'gt') return a > b
    if (cond.operator === 'gte') return a >= b
    if (cond.operator === 'lt') return a < b
    if (cond.operator === 'lte') return a <= b
    if (cond.operator === 'neq') return a !== b
    return a === b
  }
  const a = String(left)
  const b = String(right)
  if (cond.operator === 'neq') return a !== b
  return a === b
}

function conditionsOk(event: TwinEvent) {
  return event.conditions.every(matchCondition)
}

function applyAction(action: TwinAction) {
  const scene = useSceneStore()
  const twin = useTwinStore()
  if (action.type === 'setColor' && action.nodeId) {
    scene.updateMaterial(action.nodeId, { color: action.color, emissive: action.color, emissiveIntensity: 0.35 })
  } else if (action.type === 'setVisible') {
    if (action.targetKind === 'ui') twin.patchWidget(action.targetId, { visible: action.visible })
    else if (action.targetId || action.nodeId) scene.setVisible(action.targetId || action.nodeId, action.visible)
  } else if (action.type === 'playAnimation') {
    playAnimation(action.animationId)
  } else if (action.type === 'stopAnimation') {
    stopAnimation(action.animationId)
  } else if (action.type === 'setVariable' && action.variableId) {
    ingestValue(action.variableId, action.value, false)
  } else if (action.type === 'alarm') {
    twin.pushAlarm(action.message || '告警', action.level || 'warning')
  } else if (action.type === 'runScript' && action.scriptId) {
    const doc = twin.scripts.find((s) => s.id === action.scriptId)
    if (doc) runScript(doc.code)
  }
}

export function fireEvent(event: TwinEvent) {
  if (!event.enabled) return
  if (!conditionsOk(event)) return
  event.actions.forEach(applyAction)
}

export function handlePointer(kind: TwinEvent['trigger'], nodeId: string | null) {
  if (!nodeId) return
  const twin = useTwinStore()
  for (const event of twin.events) {
    if (!event.enabled || event.trigger !== kind) continue
    if (event.nodeId && event.nodeId === nodeId) fireEvent(event)
  }
}

function applyBindings(variableId: string, value: number | string | boolean) {
  const twin = useTwinStore()
  const scene = useSceneStore()
  const num = Number(value)
  for (const bind of twin.bindings) {
    if (bind.variableId !== variableId) continue
    if (bind.targetKind === 'node') {
      const node = scene.nodes[bind.targetId]
      if (!node) continue
      if (bind.property === 'color' || bind.property === 'emissive') {
        const color = Number.isFinite(num) && num > bind.threshold ? bind.colorHigh : bind.colorLow
        scene.updateMaterial(bind.targetId, {
          color,
          emissive: bind.property === 'emissive' || num > bind.threshold ? color : '#000000',
          emissiveIntensity: num > bind.threshold ? 0.45 : 0,
        })
      } else if (bind.property === 'visible') {
        scene.setVisible(bind.targetId, Boolean(num))
      } else if (bind.property === 'opacity' && node.material) {
        const t = Number.isFinite(num) ? Math.min(1, Math.max(0, num / 100)) : node.material.opacity
        scene.updateMaterial(bind.targetId, { opacity: t })
      }
    } else if (bind.property === 'visible') {
      twin.patchWidget(bind.targetId, { visible: Boolean(Number(value)) })
    }
  }
}

function ingestValue(variableId: string, raw: unknown, fromSource: boolean) {
  const twin = useTwinStore()
  const item = twin.variables.find((v) => v.id === variableId)
  if (!item) return
  let next: number | string | boolean = item.value
  if (item.type === 'number') next = Number(raw)
  else if (item.type === 'boolean') next = Boolean(raw)
  else next = String(raw ?? '')
  if (Object.is(next, item.value)) return
  twin.setValue(variableId, next, fromSource)
  applyBindings(variableId, next)
    if (fromSource) {
      for (const event of twin.events) {
        if (!event.enabled || event.trigger !== 'data') continue
        if (event.variableId && event.variableId !== variableId) continue
        const ok = conditionsOk(event)
        const prev = lastDataFired.get(event.id)
        if (ok && prev !== 'on') {
          lastDataFired.set(event.id, 'on')
          event.actions.forEach(applyAction)
        } else if (!ok) {
          lastDataFired.set(event.id, 'off')
        }
      }
    for (const doc of twin.scripts) {
      if (doc.runOn === 'data') runScript(doc.code)
    }
  }
}

function onSourcePayload(sourceId: string, payload: Record<string, unknown>) {
  const twin = useTwinStore()
  const source = twin.sources.find((s) => s.id === sourceId)
  if (!source) return
  twin.sourceStatus[sourceId] = 'live'
  for (const map of source.mappings) {
    const value = getPath(payload, map.path)
    if (value !== undefined) ingestValue(map.variableId, value, true)
  }
}

export function playAnimation(id: string) {
  const twin = useTwinStore()
  if (!twin.animations.some((a) => a.id === id)) return
  if (!twin.playingAnimIds.includes(id)) twin.playingAnimIds.push(id)
  animStartedAt.set(id, performance.now())
  ensureAnimLoop()
}

export function stopAnimation(id: string) {
  const twin = useTwinStore()
  twin.playingAnimIds = twin.playingAnimIds.filter((x) => x !== id)
  animStartedAt.delete(id)
}

function ease(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
}

function ensureAnimLoop() {
  if (animRaf) return
  const step = (now: number) => {
    const twin = useTwinStore()
    const scene = useSceneStore()
    if (!twin.playingAnimIds.length) {
      animRaf = 0
      return
    }
    for (const id of [...twin.playingAnimIds]) {
      const clip = twin.animations.find((a) => a.id === id)
      const node = clip ? scene.nodes[clip.targetId] : null
      if (!clip || !node) continue
      const start = animStartedAt.get(id) ?? now
      const dur = Math.max(0.05, clip.duration) * 1000
      let t = (now - start) / dur
      if (clip.loop) t = t % 1
      else if (t >= 1) {
        t = 1
        stopAnimation(id)
      }
      const k = ease(Math.min(1, Math.max(0, t)))
      const value = clip.from + (clip.to - clip.from) * k
      if (clip.property === 'opacity') {
        scene.updateMaterial(clip.targetId, { opacity: value })
      } else {
        const vec = { ...node[clip.property] }
        vec[clip.axis] = value
        scene.updateTransform(clip.targetId, { [clip.property]: vec })
      }
    }
    animRaf = requestAnimationFrame(step)
  }
  animRaf = requestAnimationFrame(step)
}

export function startTwinRuntime() {
  const twin = useTwinStore()
  const scene = useSceneStore()
  stopTwinRuntime(false)
  sceneBackup = JSON.stringify(scene.nodes)
  widgetBackup = JSON.stringify(twin.widgets)
  twin.running = true
  twin.alarms = []
  lastDataFired.clear()

  for (const source of twin.sources) {
    if (!source.enabled) continue
    twin.sourceStatus[source.id] = 'ok'
    const handle = startAdapter(source, (payload) => onSourcePayload(source.id, payload))
    adapters.set(source.id, handle)
  }

  for (const event of twin.events) {
    if (!event.enabled || event.trigger !== 'timer') continue
    const ms = Math.max(500, event.intervalMs || 5000)
    timers.push(window.setInterval(() => fireEvent(event), ms))
  }

  for (const clip of twin.animations) {
    if (clip.autoPlay) playAnimation(clip.id)
  }

  for (const doc of twin.scripts) {
    if (doc.runOn === 'preview') runScript(doc.code)
  }
}

export function stopTwinRuntime(restore = true) {
  adapters.forEach((h) => h.stop())
  adapters.clear()
  timers.splice(0).forEach((id) => window.clearInterval(id))
  if (animRaf) cancelAnimationFrame(animRaf)
  animRaf = 0
  animStartedAt.clear()

  const twin = useTwinStore()
  const scene = useSceneStore()
  twin.playingAnimIds = []
  twin.running = false
  Object.keys(twin.sourceStatus).forEach((id) => {
    twin.sourceStatus[id] = 'idle'
  })

  if (restore && sceneBackup) {
    try {
      scene.nodes = JSON.parse(sceneBackup)
    } catch {
      /* ignore */
    }
  }
  if (restore && widgetBackup) {
    try {
      twin.widgets = JSON.parse(widgetBackup)
    } catch {
      /* ignore */
    }
  }
  sceneBackup = null
  widgetBackup = null
}

export function runManualScript(id: string) {
  const twin = useTwinStore()
  const doc = twin.scripts.find((s) => s.id === id)
  if (doc) runScript(doc.code)
}
