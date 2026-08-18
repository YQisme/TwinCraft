import { v4 as uuid } from 'uuid'
import type { ShareRecord, SceneSnapshot } from '@/types'

const PREFIX = 'dt-share:'

export function shareUrl(id: string): string {
  const origin = window.location.origin
  return `${origin}/s/${id}`
}

export function createShare(input: {
  title: string
  author: string
  snapshot: SceneSnapshot
}): ShareRecord {
  const record: ShareRecord = {
    id: uuid().replace(/-/g, '').slice(0, 10),
    title: input.title,
    author: input.author,
    createdAt: Date.now(),
    snapshot: input.snapshot,
  }
  localStorage.setItem(PREFIX + record.id, JSON.stringify(record))
  return record
}

export function loadShare(id: string): ShareRecord | null {
  const raw = localStorage.getItem(PREFIX + id)
  if (!raw) return null
  try {
    return JSON.parse(raw) as ShareRecord
  } catch {
    return null
  }
}

export function listShares(): ShareRecord[] {
  const items: ShareRecord[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(PREFIX)) continue
    const record = loadShare(key.slice(PREFIX.length))
    if (record) items.push(record)
  }
  return items.sort((a, b) => b.createdAt - a.createdAt)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const el = document.createElement('textarea')
      el.value = text
      el.style.position = 'fixed'
      el.style.left = '-9999px'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      el.remove()
      return ok
    } catch {
      return false
    }
  }
}
