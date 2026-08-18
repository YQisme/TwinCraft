import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { v4 as uuid } from 'uuid'
import type { Collaborator, CollabEvent, Vec3 } from '@/types'

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4']

const DEMO_USERS = [
  { name: '张工', color: COLORS[0] },
  { name: '李设计', color: COLORS[1] },
  { name: '王建模', color: COLORS[2] },
]

export const useCollabStore = defineStore('collab', () => {
  const roomId = ref('factory-twin-01')
  const localUser = ref<Collaborator>({
    id: uuid(),
    name: '我',
    color: '#38bdf8',
    online: true,
    lastActiveAt: Date.now(),
  })
  const peers = ref<Collaborator[]>([])
  const events = ref<CollabEvent[]>([])
  const connected = ref(false)
  let simTimer: ReturnType<typeof setInterval> | null = null

  const onlinePeers = computed(() => peers.value.filter((p) => p.online))
  const allUsers = computed(() => [localUser.value, ...peers.value])

  function pushEvent(
    type: CollabEvent['type'],
    payload?: Record<string, unknown>,
    user?: Collaborator,
  ) {
    const u = user ?? localUser.value
    events.value.unshift({
      id: uuid(),
      type,
      userId: u.id,
      userName: u.name,
      timestamp: Date.now(),
      payload,
    })
    if (events.value.length > 200) events.value.length = 200
  }

  function connect() {
    if (connected.value) return
    connected.value = true
    peers.value = DEMO_USERS.map((u, i) => ({
      id: uuid(),
      name: u.name,
      color: u.color,
      online: true,
      selectedNodeId: null,
      cursor: { x: (i - 1) * 2, y: 0, z: i },
      lastActiveAt: Date.now(),
    }))
    pushEvent('join', { roomId: roomId.value })
    peers.value.forEach((p) => pushEvent('join', undefined, p))

    simTimer = setInterval(() => {
      if (!peers.value.length) return
      const peer = peers.value[Math.floor(Math.random() * peers.value.length)]
      peer.lastActiveAt = Date.now()
      peer.cursor = {
        x: (Math.random() - 0.5) * 10,
        y: Math.random() * 2,
        z: (Math.random() - 0.5) * 10,
      } satisfies Vec3
      const actions: CollabEvent['type'][] = ['select', 'transform']
      const action = actions[Math.floor(Math.random() * actions.length)]
      pushEvent(
        action,
        action === 'select'
          ? { nodeName: ['装配线-A', 'AGV-01', '智慧工厂'][Math.floor(Math.random() * 3)] }
          : { delta: { x: 0.1, y: 0, z: 0 } },
        peer,
      )
    }, 4500)
  }

  function disconnect() {
    connected.value = false
    if (simTimer) {
      clearInterval(simTimer)
      simTimer = null
    }
    peers.value.forEach((p) => {
      p.online = false
      pushEvent('leave', undefined, p)
    })
    peers.value = []
  }

  function broadcastLocal(type: CollabEvent['type'], payload?: Record<string, unknown>) {
    localUser.value.lastActiveAt = Date.now()
    pushEvent(type, payload)
  }

  function setLocalCursor(cursor: Vec3) {
    localUser.value.cursor = cursor
  }

  return {
    roomId,
    localUser,
    peers,
    events,
    connected,
    onlinePeers,
    allUsers,
    connect,
    disconnect,
    broadcastLocal,
    setLocalCursor,
    pushEvent,
  }
})
