import { mkdirSync } from 'node:fs'
import http from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import express from 'express'

const __dirname = dirname(fileURLToPath(import.meta.url))
const dataDir = join(__dirname, 'data')
mkdirSync(dataDir, { recursive: true })

const dbPath = join(dataDir, 'twin.sqlite')
const db = new DatabaseSync(dbPath)
db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA synchronous = NORMAL')
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL DEFAULT 'default',
    name TEXT NOT NULL,
    format TEXT,
    mime TEXT,
    size INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    data BLOB NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(project_id);
  CREATE TABLE IF NOT EXISTS publications (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL DEFAULT 'default',
    title TEXT NOT NULL DEFAULT '',
    author TEXT NOT NULL DEFAULT '',
    public INTEGER NOT NULL DEFAULT 1,
    allow_copy INTEGER NOT NULL DEFAULT 1,
    watermark INTEGER NOT NULL DEFAULT 0,
    unpublished INTEGER NOT NULL DEFAULT 0,
    json TEXT NOT NULL,
    published_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'admin',
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
`)

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(String(password), salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':')
  if (!salt || !hash) return false
  const next = scryptSync(String(password), salt, 64)
  const prev = Buffer.from(hash, 'hex')
  return prev.length === next.length && timingSafeEqual(prev, next)
}

function newToken() {
  return randomBytes(24).toString('hex')
}

function newShortId() {
  return randomBytes(5).toString('hex')
}

function blankProject(name) {
  const camId = 'cam-default'
  const lightId = 'light-default'
  return {
    version: 1,
    savedAt: Date.now(),
    settings: {
      name,
      ambientColor: '#8bb4ff',
      ambientIntensity: 0.28,
      background: '#0b1220',
      skybox: 'industrial',
      skyboxSize: 400,
      skyboxBlur: 0.2,
      skyboxIntensity: 1,
      skyboxRotation: 0,
      fogEnabled: true,
      fogColor: '#0b1220',
      fogNear: 50,
      fogFar: 160,
      bloomEnabled: false,
      bloomStrength: 0.55,
      bloomRadius: 0.4,
      bloomThreshold: 0.85,
      activeCameraId: camId,
    },
    nodes: {
      [camId]: {
        id: camId,
        name: '默认相机',
        type: 'camera',
        visible: true,
        locked: false,
        position: { x: 12, y: 10, z: 14 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        children: [],
        camera: { fov: 50, near: 0.1, far: 2000 },
      },
      [lightId]: {
        id: lightId,
        name: '平行光',
        type: 'light',
        visible: true,
        locked: false,
        position: { x: 8, y: 16, z: 6 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        children: [],
        light: {
          kind: 'directional',
          color: '#ffffff',
          intensity: 1.2,
          distance: 0,
          angle: 0.5,
          penumbra: 0.2,
          castShadow: true,
        },
      },
    },
    rootIds: [camId, lightId],
    assets: [],
  }
}

const getUserByUsername = db.prepare('SELECT * FROM users WHERE username = ?')
const getUserById = db.prepare(
  'SELECT id, username, display_name, role, created_at FROM users WHERE id = ?',
)
const insertUser = db.prepare(
  'INSERT INTO users (id, username, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
)
const insertSession = db.prepare(
  'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)',
)
const getSession = db.prepare('SELECT * FROM sessions WHERE token = ?')
const deleteSession = db.prepare('DELETE FROM sessions WHERE token = ?')
const deleteExpiredSessions = db.prepare('DELETE FROM sessions WHERE expires_at < ?')

const seedUser = getUserByUsername.get('admin')
const demoPasswordHash = hashPassword('123456')
if (!seedUser) {
  insertUser.run('user-admin', 'admin', demoPasswordHash, '管理员', 'admin', Date.now())
  console.log('[twin-api] 已创建默认账号 admin / 123456')
} else {
  db.prepare('UPDATE users SET password_hash = ? WHERE username = ?').run(demoPasswordHash, 'admin')
}

const upsertProject = db.prepare(`
  INSERT INTO projects (id, name, json, updated_at)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    json = excluded.json,
    updated_at = excluded.updated_at
`)
const getProject = db.prepare('SELECT id, name, json, updated_at FROM projects WHERE id = ?')
const listProjects = db.prepare(`
  SELECT id, name, updated_at, json_extract(json, '$.settings.thumbnail') AS thumbnail
  FROM projects ORDER BY updated_at DESC
`)
const deleteProject = db.prepare('DELETE FROM projects WHERE id = ?')
const upsertAsset = db.prepare(`
  INSERT INTO assets (id, project_id, name, format, mime, size, created_at, data)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    project_id = excluded.project_id,
    name = excluded.name,
    format = excluded.format,
    mime = excluded.mime,
    size = excluded.size,
    data = excluded.data
`)
const getAsset = db.prepare(
  'SELECT id, project_id, name, format, mime, size, created_at, data FROM assets WHERE id = ?',
)
const listAssets = db.prepare(
  'SELECT id, project_id, name, format, mime, size, created_at FROM assets WHERE project_id = ?',
)
const deleteAsset = db.prepare('DELETE FROM assets WHERE id = ?')
const upsertPublication = db.prepare(`
  INSERT INTO publications (
    id, project_id, title, author, public, allow_copy, watermark, unpublished, json, published_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    project_id = excluded.project_id,
    title = excluded.title,
    author = excluded.author,
    public = excluded.public,
    allow_copy = excluded.allow_copy,
    watermark = excluded.watermark,
    unpublished = excluded.unpublished,
    json = excluded.json,
    published_at = excluded.published_at
`)
const getPublication = db.prepare(
  'SELECT id, project_id, title, author, public, allow_copy, watermark, unpublished, json, published_at FROM publications WHERE id = ?',
)
const markPublicationUnpublished = db.prepare(
  'UPDATE publications SET unpublished = 1 WHERE id = ?',
)
const markPublicationRepublished = db.prepare(
  'UPDATE publications SET unpublished = 0, published_at = ? WHERE id = ?',
)
const deletePublicationHard = db.prepare('DELETE FROM publications WHERE id = ?')
const listPublicationsByProject = db.prepare(
  'SELECT id, project_id, title, author, public, allow_copy, watermark, unpublished, published_at FROM publications WHERE project_id = ? ORDER BY published_at DESC',
)

function publicationFromRow(row) {
  let project = null
  try {
    project = JSON.parse(String(row.json))
  } catch {
    return null
  }
  return {
    id: String(row.id),
    projectId: String(row.project_id || 'default'),
    title: String(row.title || ''),
    author: String(row.author || ''),
    public: Boolean(row.public),
    allowCopy: Boolean(row.allow_copy),
    watermark: Boolean(row.watermark),
    unpublished: Boolean(row.unpublished),
    publishedAt: Number(row.published_at || 0),
    project,
  }
}

const ID_RE = /^[0-9a-zA-Z._-]+$/
const PORT = Number(process.env.PORT || 8787)
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

function asId(value, fallback = '') {
  const id = String(value || fallback)
  if (!ID_RE.test(id)) return null
  return id
}

function sendJson(res, status, body) {
  res.status(status).json(body)
}

function publicUser(row) {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name || row.username),
    role: String(row.role || 'admin'),
  }
}

function readToken(req) {
  const header = String(req.headers.authorization || '')
  if (header.startsWith('Bearer ')) return header.slice(7).trim()
  return String(req.headers['x-auth-token'] || '').trim()
}

function requireAuth(req, res, next) {
  deleteExpiredSessions.run(Date.now())
  const token = readToken(req)
  if (!token) return sendJson(res, 401, { error: '未登录' })
  const session = getSession.get(token)
  if (!session || Number(session.expires_at) < Date.now()) {
    if (session) deleteSession.run(token)
    return sendJson(res, 401, { error: '登录已过期' })
  }
  const user = getUserById.get(session.user_id)
  if (!user) return sendJson(res, 401, { error: '用户不存在' })
  req.user = publicUser(user)
  req.token = token
  next()
}

const app = express()
app.disable('x-powered-by')
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,PATCH,DELETE,OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Auth-Token, X-Asset-Name, X-Asset-Format, X-Asset-Mime',
  )
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

app.get('/api/health', (_req, res) => {
  sendJson(res, 200, { ok: true, db: dbPath, engine: 'sqlite' })
})

app.post('/api/auth/login', express.json({ limit: '1mb' }), (req, res) => {
  const username = String(req.body?.username || '').trim()
  const password = String(req.body?.password || '')
  if (!username || !password) return sendJson(res, 400, { error: '请输入账号和密码' })
  const row = getUserByUsername.get(username)
  if (!row || !verifyPassword(password, row.password_hash)) {
    return sendJson(res, 401, { error: '账号或密码错误' })
  }
  const token = newToken()
  insertSession.run(token, row.id, Date.now() + SESSION_TTL_MS)
  sendJson(res, 200, { token, user: publicUser(row) })
})

app.post('/api/auth/logout', (req, res) => {
  const token = readToken(req)
  if (token) deleteSession.run(token)
  sendJson(res, 200, { ok: true })
})

app.get('/api/auth/me', requireAuth, (req, res) => {
  sendJson(res, 200, { user: req.user })
})

app.get('/api/projects', requireAuth, (_req, res) => {
  const items = listProjects.all().map((row) => {
    const thumb = row.thumbnail
    return {
      id: String(row.id),
      name: String(row.name || '未命名场景'),
      updatedAt: Number(row.updated_at || 0),
      thumbnail: typeof thumb === 'string' && thumb.startsWith('data:') ? thumb : undefined,
    }
  })
  sendJson(res, 200, { items })
})

app.post('/api/projects', requireAuth, express.json({ limit: '1mb' }), (req, res) => {
  const id = asId(req.body?.id) || `proj-${newShortId()}`
  const name = String(req.body?.name || '未命名场景').trim() || '未命名场景'
  if (getProject.get(id)) return sendJson(res, 409, { error: '项目 ID 已存在' })
  const project = blankProject(name)
  upsertProject.run(id, name, JSON.stringify(project), Date.now())
  sendJson(res, 200, { ok: true, id, name })
})

app.get('/api/projects/:id', requireAuth, (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效项目 ID' })
  const row = getProject.get(id)
  if (!row) return sendJson(res, 404, { error: '项目不存在' })
  try {
    sendJson(res, 200, JSON.parse(String(row.json)))
  } catch {
    sendJson(res, 500, { error: '项目数据损坏' })
  }
})

app.put('/api/projects/:id', requireAuth, express.json({ limit: '50mb' }), (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效项目 ID' })
  const project = req.body
  if (!project || typeof project !== 'object' || !project.nodes || !project.rootIds) {
    return sendJson(res, 400, { error: '无效的场景数据' })
  }
  const slim = { ...project, assetData: undefined }
  const name = String(slim.settings?.name || '未命名场景')
  upsertProject.run(id, name, JSON.stringify(slim), Date.now())
  sendJson(res, 200, { ok: true, id, name })
})

app.patch('/api/projects/:id', requireAuth, express.json({ limit: '1mb' }), (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效项目 ID' })
  const row = getProject.get(id)
  if (!row) return sendJson(res, 404, { error: '项目不存在' })
  const name = String(req.body?.name || '').trim()
  if (!name) return sendJson(res, 400, { error: '名称不能为空' })
  let project
  try {
    project = JSON.parse(String(row.json))
  } catch {
    return sendJson(res, 500, { error: '项目数据损坏' })
  }
  project.settings = { ...(project.settings || {}), name }
  project.savedAt = Date.now()
  const now = Date.now()
  upsertProject.run(id, name, JSON.stringify(project), now)
  sendJson(res, 200, { ok: true, id, name, updatedAt: now })
})

app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效项目 ID' })
  db.exec('BEGIN')
  try {
    db.prepare('DELETE FROM assets WHERE project_id = ?').run(id)
    deleteProject.run(id)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  sendJson(res, 200, { ok: true })
})

app.get('/api/projects/:id/publications', requireAuth, (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效项目 ID' })
  const items = listPublicationsByProject.all(id).map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title || ''),
    author: String(row.author || ''),
    public: Boolean(row.public),
    allowCopy: Boolean(row.allow_copy),
    watermark: Boolean(row.watermark),
    unpublished: Boolean(row.unpublished),
    publishedAt: Number(row.published_at || 0),
  }))
  sendJson(res, 200, { items })
})

app.get('/api/projects/:id/assets', requireAuth, (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效项目 ID' })
  sendJson(res, 200, { items: listAssets.all(id) })
})

app.put(
  '/api/projects/:id/assets/:assetId',
  requireAuth,
  express.raw({ type: '*/*', limit: '512mb' }),
  (req, res) => {
    const projectId = asId(req.params.id)
    const assetId = asId(req.params.assetId)
    if (!projectId || !assetId) return sendJson(res, 400, { error: '无效 ID' })
    const body = req.body
    if (!Buffer.isBuffer(body) || !body.length) {
      return sendJson(res, 400, { error: '缺少模型文件' })
    }
    const name = decodeURIComponent(
      String(req.headers['x-asset-name'] || req.query.name || assetId),
    )
    const format = String(req.headers['x-asset-format'] || req.query.format || '')
    const mime = String(req.headers['x-asset-mime'] || req.query.mime || 'application/octet-stream')
    upsertAsset.run(assetId, projectId, name, format, mime, body.length, Date.now(), body)
    sendJson(res, 200, { ok: true, id: assetId, size: body.length })
  },
)

app.get('/api/projects/:id/assets/:assetId', (req, res) => {
  const assetId = asId(req.params.assetId)
  if (!assetId) return sendJson(res, 400, { error: '无效 ID' })
  const row = getAsset.get(assetId)
  if (!row) return sendJson(res, 404, { error: '模型不存在' })
  const data = Buffer.from(row.data)
  res.setHeader('Content-Type', row.mime || 'application/octet-stream')
  res.setHeader('X-Asset-Name', encodeURIComponent(String(row.name || '')))
  res.setHeader('X-Asset-Format', String(row.format || ''))
  res.setHeader('Content-Length', String(data.length))
  res.send(data)
})

app.delete('/api/projects/:id/assets/:assetId', requireAuth, (req, res) => {
  const assetId = asId(req.params.assetId)
  if (!assetId) return sendJson(res, 400, { error: '无效 ID' })
  deleteAsset.run(assetId)
  sendJson(res, 200, { ok: true })
})

app.get('/api/publications/:id', (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效发布 ID' })
  const row = getPublication.get(id)
  if (!row) return sendJson(res, 404, { error: '发布不存在' })
  const record = publicationFromRow(row)
  if (!record) return sendJson(res, 500, { error: '发布数据损坏' })
  if (record.unpublished) return sendJson(res, 404, { error: '该发布已下线' })
  sendJson(res, 200, record)
})

app.put('/api/publications/:id', requireAuth, express.json({ limit: '50mb' }), (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效发布 ID' })
  const body = req.body
  const project = body?.project
  if (!project || typeof project !== 'object' || !project.nodes || !project.rootIds) {
    return sendJson(res, 400, { error: '无效的发布数据' })
  }
  const slim = { ...project, assetData: undefined }
  const title = String(body.title || slim.settings?.name || '未命名场景')
  const author = String(body.author || '')
  const projectId = asId(body.projectId, 'default') || 'default'
  upsertPublication.run(
    id,
    projectId,
    title,
    author,
    body.public === false ? 0 : 1,
    body.allowCopy === false ? 0 : 1,
    body.watermark ? 1 : 0,
    0,
    JSON.stringify(slim),
    Number(body.publishedAt) || Date.now(),
  )
  sendJson(res, 200, { ok: true, id })
})

app.delete('/api/publications/:id', requireAuth, (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效发布 ID' })
  const hard = String(req.query.hard || '') === '1' || String(req.query.hard || '') === 'true'
  const row = getPublication.get(id)
  if (!row) return sendJson(res, 404, { error: '发布不存在' })
  if (hard) {
    deletePublicationHard.run(id)
    sendJson(res, 200, { ok: true, hard: true })
    return
  }
  markPublicationUnpublished.run(id)
  sendJson(res, 200, { ok: true, hard: false })
})

app.post('/api/publications/:id/republish', requireAuth, (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效发布 ID' })
  const row = getPublication.get(id)
  if (!row) return sendJson(res, 404, { error: '发布不存在' })
  if (!row.unpublished) return sendJson(res, 400, { error: '该发布仍在线，无需重新上线' })
  const now = Date.now()
  markPublicationRepublished.run(now, id)
  sendJson(res, 200, { ok: true, id, publishedAt: now })
})

app.use((err, _req, res, _next) => {
  console.error(err)
  sendJson(res, 500, { error: err instanceof Error ? err.message : '服务器错误' })
})

const server = http.createServer(app)
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`[twin-api] 端口 ${PORT} 已被占用，请先关掉旧的 API 进程后再启动`)
  } else {
    console.error('[twin-api]', err)
  }
  process.exit(1)
})
server.listen(PORT, '127.0.0.1', () => {
  console.log(`[twin-api] SQLite http://127.0.0.1:${PORT}  (${dbPath})`)
})

function shutdown() {
  server.close(() => {
    try {
      db.close()
    } catch {
      /* ignore */
    }
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
