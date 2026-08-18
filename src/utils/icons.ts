import type { SceneNode } from '@/types'

export const TYPE_ICON: Record<string, string> = {
  group: '▣',
  primitive: '◼',
  model: '⬡',
  light: '☀',
  camera: '◎',
  mesh: '◼',
}

export function nodeIcon(node: SceneNode): string {
  return TYPE_ICON[node.type] || '•'
}
