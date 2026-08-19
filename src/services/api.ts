import type { AssetItem, ProjectFile, PublishRecord } from '@/types'

export const API_BASE = '/api'
export const PROJECT_KEY = 'dt-editor-project-id'
export const DEFAULT_PROJECT_ID = 'default'

let online = false

export function isBackendOnline() {
  return online
}

export function getProjectId() {
  const saved = localStorage.getItem(PROJECT_KEY)
  if (saved) return saved
  localStorage.setItem(PROJECT_KEY, DEFAULT_PROJECT_ID)
  return DEFAULT_PROJECT_ID
}

function assetUrl(assetId: string) {
  return `${API_BASE}/projects/${encodeURIComponent(getProjectId())}/assets/${encodeURIComponent(assetId)}`
}

export async function pingBackend(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`, { cache: 'no-store' })
    online = res.ok
  } catch {
    online = false
  }
  return online
}

export async function fetchProject(): Promise<ProjectFile | null> {
  if (!(await pingBackend())) return null
  try {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(getProjectId())}`)
    if (res.status === 404) return null
    if (!res.ok) return null
    return (await res.json()) as ProjectFile
  } catch {
    online = false
    return null
  }
}

export async function saveProjectRemote(project: ProjectFile): Promise<boolean> {
  try {
    const slim = {
      ...project,
      assets: (project.assets ?? []).map(({ thumbnail, ...rest }) => rest),
      assetData: undefined,
    }
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(getProjectId())}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(slim),
    })
    online = res.ok
    return res.ok
  } catch {
    online = false
    return false
  }
}

export async function listRemoteAssets(): Promise<Array<{ id: string; name: string; format?: string; mime?: string; size: number }>> {
  try {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(getProjectId())}/assets`)
    if (!res.ok) return []
    online = true
    const body = (await res.json()) as { items?: Array<{ id: string; name: string; format?: string; mime?: string; size: number }> }
    return body.items ?? []
  } catch {
    online = false
    return []
  }
}

export async function uploadAsset(
  id: string,
  data: ArrayBuffer,
  meta?: Pick<AssetItem, 'name' | 'format' | 'mime'>,
): Promise<boolean> {
  try {
    const res = await fetch(assetUrl(id), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Asset-Name': encodeURIComponent(meta?.name || id),
        'X-Asset-Format': meta?.format || '',
        'X-Asset-Mime': meta?.mime || 'application/octet-stream',
      },
      body: new Blob([new Uint8Array(data)]),
    })
    online = res.ok
    return res.ok
  } catch {
    online = false
    return false
  }
}

export async function downloadAsset(id: string): Promise<ArrayBuffer | undefined> {
  try {
    const res = await fetch(assetUrl(id))
    if (res.status === 404) return undefined
    if (!res.ok) return undefined
    online = true
    return await res.arrayBuffer()
  } catch {
    online = false
    return undefined
  }
}

export async function deleteRemoteAsset(id: string): Promise<void> {
  try {
    await fetch(assetUrl(id), { method: 'DELETE' })
  } catch {
    online = false
  }
}

export async function fetchPublication(id: string): Promise<PublishRecord | null> {
  if (!(await pingBackend())) return null
  try {
    const res = await fetch(`${API_BASE}/publications/${encodeURIComponent(id)}`)
    if (res.status === 404) return null
    if (!res.ok) return null
    online = true
    return (await res.json()) as PublishRecord
  } catch {
    online = false
    return null
  }
}

export async function savePublicationRemote(record: PublishRecord): Promise<boolean> {
  try {
    const payload = {
      ...record,
      project: {
        ...record.project,
        assets: (record.project.assets ?? []).map(({ thumbnail, ...rest }) => rest),
        assetData: undefined,
      },
    }
    const res = await fetch(`${API_BASE}/publications/${encodeURIComponent(record.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    online = res.ok
    return res.ok
  } catch {
    online = false
    return false
  }
}

export async function unpublishRemote(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/publications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
    online = res.ok
    return res.ok
  } catch {
    online = false
    return false
  }
}
