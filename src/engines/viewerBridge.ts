import type { ThreeEngine } from '@/engines/threeEngine'

let engine: ThreeEngine | null = null

export function registerViewer(next: ThreeEngine | null) {
  engine = next
}

export function getViewer(): ThreeEngine | null {
  return engine
}
