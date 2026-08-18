const DB_NAME = 'digital-twin-editor'
const STORE = 'assets'
const THUMB_STORE = 'thumbnails'
const VERSION = 2

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      if (!db.objectStoreNames.contains(THUMB_STORE)) db.createObjectStore(THUMB_STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function idbPut(id: string, data: ArrayBuffer): Promise<void> {
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(new Uint8Array(data), id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function idbGet(id: string): Promise<ArrayBuffer | undefined> {
  const db = await openDB()
  const data = await new Promise<unknown>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(id)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return toArrayBuffer(data)
}

export async function idbListIds(): Promise<string[]> {
  const db = await openDB()
  const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).getAllKeys()
    req.onsuccess = () => resolve(req.result ?? [])
    req.onerror = () => reject(req.error)
  })
  db.close()
  return keys.map(String)
}

export async function toArrayBuffer(data: unknown): Promise<ArrayBuffer | undefined> {
  if (!data) return undefined
  if (data instanceof ArrayBuffer) return data.byteLength ? data : undefined
  if (ArrayBuffer.isView(data)) {
    const view = data as ArrayBufferView
    return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength)
  }
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    const buf = await data.arrayBuffer()
    return buf.byteLength ? buf : undefined
  }
  return undefined
}

export async function idbDelete(id: string): Promise<void> {
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function idbPutThumb(id: string, dataUrl: string): Promise<void> {
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(THUMB_STORE, 'readwrite')
    tx.objectStore(THUMB_STORE).put(dataUrl, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function idbGetThumb(id: string): Promise<string | undefined> {
  const db = await openDB()
  const data = await new Promise<unknown>((resolve, reject) => {
    const tx = db.transaction(THUMB_STORE, 'readonly')
    const req = tx.objectStore(THUMB_STORE).get(id)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return typeof data === 'string' && data.startsWith('data:') ? data : undefined
}

export async function idbDeleteThumb(id: string): Promise<void> {
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(THUMB_STORE, 'readwrite')
    tx.objectStore(THUMB_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}
