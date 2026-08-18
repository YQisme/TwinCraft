import type { DataSource } from '@/types/twin'
import { asNumber, getPath, mockEquipment } from '@/services/jsonPath'

export type PayloadHandler = (payload: Record<string, unknown>) => void

export interface AdapterHandle {
  stop: () => void
}

function payloadFromValue(value: number): Record<string, unknown> {
  return { value }
}

export function startSim(source: DataSource, onData: PayloadHandler): AdapterHandle {
  let i = 0
  const tick = () => {
    let value = 0
    if (source.mode === 'sequence' && source.sequence.length) {
      value = source.sequence[i % source.sequence.length]
      i += 1
    } else if (source.mode === 'random') {
      value = source.min + Math.random() * (source.max - source.min)
    } else {
      const t = Date.now() / 1000
      const mid = (source.min + source.max) / 2
      const amp = (source.max - source.min) / 2
      value = mid + Math.sin(t) * amp
    }
    onData(payloadFromValue(Number(value.toFixed(2))))
  }
  tick()
  const timer = window.setInterval(tick, Math.max(300, source.intervalMs || 1500))
  return { stop: () => window.clearInterval(timer) }
}

function readMock(source: DataSource): Record<string, unknown> {
  if (source.url.startsWith('mock://')) return mockEquipment() as unknown as Record<string, unknown>
  return {}
}

export function startHttp(source: DataSource, onData: PayloadHandler): AdapterHandle {
  let stopped = false
  const pull = async () => {
    if (stopped) return
    try {
      if (source.url.startsWith('mock://')) {
        onData(readMock(source))
        return
      }
      const res = await fetch(source.url, { method: source.method || 'GET' })
      const json = (await res.json()) as unknown
      if (json && typeof json === 'object') onData(json as Record<string, unknown>)
      else onData({ value: asNumber(json) })
    } catch {
      if (source.url.startsWith('mock://')) onData(readMock(source))
    }
  }
  void pull()
  const timer = window.setInterval(() => void pull(), Math.max(800, source.intervalMs || 3000))
  return {
    stop: () => {
      stopped = true
      window.clearInterval(timer)
    },
  }
}

export function startWebSocket(source: DataSource, onData: PayloadHandler): AdapterHandle {
  if (source.url.startsWith('mock://')) {
    const timer = window.setInterval(() => onData(readMock(source)), Math.max(800, source.intervalMs || 1500))
    onData(readMock(source))
    return { stop: () => window.clearInterval(timer) }
  }
  let ws: WebSocket | null = null
  let closed = false
  const connect = () => {
    if (closed) return
    try {
      ws = new WebSocket(source.url)
      ws.onmessage = (ev) => {
        try {
          const json = JSON.parse(String(ev.data)) as unknown
          if (json && typeof json === 'object') onData(json as Record<string, unknown>)
          else onData({ value: asNumber(json) })
        } catch {
          onData({ value: asNumber(ev.data) })
        }
      }
      ws.onerror = () => undefined
      ws.onclose = () => {
        if (!closed) window.setTimeout(connect, 2000)
      }
    } catch {
      onData(readMock(source))
    }
  }
  connect()
  return {
    stop: () => {
      closed = true
      ws?.close()
    },
  }
}

export function startMqtt(source: DataSource, onData: PayloadHandler): AdapterHandle {
  if (source.url.startsWith('mock://') || !source.url) {
    const timer = window.setInterval(() => {
      const data = readMock(source)
      onData({ topic: source.topic, ...data })
    }, Math.max(800, source.intervalMs || 1500))
    onData({ topic: source.topic, ...readMock(source) })
    return { stop: () => window.clearInterval(timer) }
  }

  let ws: WebSocket | null = null
  let closed = false
  const connect = () => {
    if (closed) return
    try {
      ws = new WebSocket(source.url)
      ws.onmessage = (ev) => {
        try {
          const json = JSON.parse(String(ev.data)) as Record<string, unknown>
          if (source.topic && json.topic && json.topic !== source.topic) return
          const payload = json.payload
          if (payload && typeof payload === 'object') onData(payload as Record<string, unknown>)
          else onData(json)
        } catch {
          onData({ value: asNumber(ev.data) })
        }
      }
      ws.onclose = () => {
        if (!closed) window.setTimeout(connect, 2000)
      }
    } catch {
      onData(readMock(source))
    }
  }
  connect()
  return {
    stop: () => {
      closed = true
      ws?.close()
    },
  }
}

export function startAdapter(source: DataSource, onData: PayloadHandler): AdapterHandle {
  if (source.kind === 'http') return startHttp(source, onData)
  if (source.kind === 'websocket') return startWebSocket(source, onData)
  if (source.kind === 'mqtt') return startMqtt(source, onData)
  return startSim(source, onData)
}

export { getPath }
