export function getPath(data: unknown, path: string): unknown {
  if (!path) return data
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== 'object') return undefined
    return (acc as Record<string, unknown>)[key]
  }, data)
}

export function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function mockEquipment() {
  const t = 40 + Math.round(Math.sin(Date.now() / 4000) * 35 + Math.random() * 8)
  return {
    temperature: Math.max(12, Math.min(95, t)),
    pressure: Number((0.45 + Math.random() * 0.3).toFixed(2)),
    speed: 1400 + Math.round(Math.random() * 120),
    status: t > 80 ? 2 : 1,
  }
}
