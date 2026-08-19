import type { AssetItem, ProjectFile, PublishRecord } from '@/types'

export const API_BASE = '/api'
export const PROJECT_KEY = 'dt-editor-project-id'
export const DEFAULT_PROJECT_ID = 'default'
const TOKEN_KEY = 'dt-auth-token'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  role: string
}

export interface ProjectListItem {
  id: string
  name: string
  updatedAt: number
  thumbnail?: string
}

export interface PublicationListItem {
  id: string
  projectId: string
  title: string
  author: string
  public: boolean
  allowCopy: boolean
  watermark: boolean
  unpublished: boolean
  publishedAt: number
}

let online = false

export function isBackendOnline() {
  return online
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) }
  const token = getAuthToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

export function getProjectId() {
  const saved = localStorage.getItem(PROJECT_KEY)
  if (saved) return saved
  localStorage.setItem(PROJECT_KEY, DEFAULT_PROJECT_ID)
  return DEFAULT_PROJECT_ID
}

export function setProjectId(id: string) {
  localStorage.setItem(PROJECT_KEY, id || DEFAULT_PROJECT_ID)
}

function assetUrl(assetId: string) {
  return `${API_BASE}/projects/${encodeURIComponent(getProjectId())}/assets/${encodeURIComponent(assetId)}`
}

async function parseError(res: Response) {
  try {
    const body = (await res.json()) as { error?: string }
    return body.error || `请求失败 (${res.status})`
  } catch {
    return `请求失败 (${res.status})`
  }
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

export async function loginRemote(
  username: string,
  password: string,
): Promise<{ token: string; user: AuthUser } | null> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
  return (await res.json()) as { token: string; user: AuthUser }
}

export async function logoutRemote(): Promise<void> {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: authHeaders(),
    })
  } catch {
    /* ignore */
  }
}

export async function fetchMe(): Promise<AuthUser | null> {
  try {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() })
    if (res.status === 401) return null
    if (!res.ok) return null
    online = true
    const body = (await res.json()) as { user: AuthUser }
    return body.user
  } catch {
    online = false
    return null
  }
}

export async function listProjectsRemote(): Promise<ProjectListItem[]> {
  const res = await fetch(`${API_BASE}/projects`, { headers: authHeaders() })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
  const body = (await res.json()) as { items?: ProjectListItem[] }
  return body.items ?? []
}

export async function createProjectRemote(name: string): Promise<{ id: string; name: string }> {
  const res = await fetch(`${API_BASE}/projects`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ name }),
  })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
  return (await res.json()) as { id: string; name: string }
}

export async function renameProjectRemote(id: string, name: string): Promise<void> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ name }),
  })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
}

export async function deleteProjectRemote(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
}

export async function listProjectPublicationsRemote(id: string): Promise<PublicationListItem[]> {
  const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(id)}/publications`, {
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
  const body = (await res.json()) as { items?: PublicationListItem[] }
  return body.items ?? []
}

export async function fetchProject(): Promise<ProjectFile | null> {
  if (!(await pingBackend())) return null
  try {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(getProjectId())}`, {
      headers: authHeaders(),
    })
    if (res.status === 401 || res.status === 404) return null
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
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(slim),
    })
    online = res.ok
    return res.ok
  } catch {
    online = false
    return false
  }
}

export async function listRemoteAssets(): Promise<
  Array<{ id: string; name: string; format?: string; mime?: string; size: number }>
> {
  try {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(getProjectId())}/assets`, {
      headers: authHeaders(),
    })
    if (!res.ok) return []
    online = true
    const body = (await res.json()) as {
      items?: Array<{ id: string; name: string; format?: string; mime?: string; size: number }>
    }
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
      headers: authHeaders({
        'Content-Type': 'application/octet-stream',
        'X-Asset-Name': encodeURIComponent(meta?.name || id),
        'X-Asset-Format': meta?.format || '',
        'X-Asset-Mime': meta?.mime || 'application/octet-stream',
      }),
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
    await fetch(assetUrl(id), { method: 'DELETE', headers: authHeaders() })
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
      headers: authHeaders({ 'Content-Type': 'application/json' }),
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
      headers: authHeaders(),
    })
    online = res.ok
    return res.ok
  } catch {
    online = false
    return false
  }
}

/** 下线发布（链接失效，记录保留） */
export async function unpublishPublicationRemote(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/publications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
}

/** 永久删除发布记录 */
export async function deletePublicationRemote(id: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/publications/${encodeURIComponent(id)}?hard=1`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  )
  if (!res.ok) throw new Error(await parseError(res))
  online = true
}

/** 重新上线已下线的发布（恢复原有快照，链接不变） */
export async function republishPublicationRemote(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/publications/${encodeURIComponent(id)}/republish`, {
    method: 'POST',
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error(await parseError(res))
  online = true
}
