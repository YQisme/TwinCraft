import { mkdirSync } from 'node:fs'
import http from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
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
`)

const upsertProject = db.prepare(`
  INSERT INTO projects (id, name, json, updated_at)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    json = excluded.json,
    updated_at = excluded.updated_at
`)
const getProject = db.prepare('SELECT id, name, json, updated_at FROM projects WHERE id = ?')
const listProjects = db.prepare('SELECT id, name, updated_at FROM projects ORDER BY updated_at DESC')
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
const listAssetIds = db.prepare('SELECT id FROM assets WHERE project_id = ?')

const ID_RE = /^[0-9a-zA-Z._-]+$/
const PORT = Number(process.env.PORT || 8787)

function asId(value, fallback = '') {
  const id = String(value || fallback)
  if (!ID_RE.test(id)) return null
  return id
}

function sendJson(res, status, body) {
  res.status(status).json(body)
}

const app = express()
app.disable('x-powered-by')
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-Asset-Name, X-Asset-Format, X-Asset-Mime',
  )
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

app.get('/api/health', (_req, res) => {
  sendJson(res, 200, { ok: true, db: dbPath, engine: 'sqlite' })
})

app.get('/api/projects', (_req, res) => {
  sendJson(res, 200, { items: listProjects.all() })
})

app.get('/api/projects/:id', (req, res) => {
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

app.put('/api/projects/:id', express.json({ limit: '50mb' }), (req, res) => {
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

app.delete('/api/projects/:id', (req, res) => {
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

app.get('/api/projects/:id/assets', (req, res) => {
  const id = asId(req.params.id)
  if (!id) return sendJson(res, 400, { error: '无效项目 ID' })
  sendJson(res, 200, { items: listAssets.all(id) })
})

app.put(
  '/api/projects/:id/assets/:assetId',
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

app.delete('/api/projects/:id/assets/:assetId', (req, res) => {
  const assetId = asId(req.params.assetId)
  if (!assetId) return sendJson(res, 400, { error: '无效 ID' })
  deleteAsset.run(assetId)
  sendJson(res, 200, { ok: true })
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
