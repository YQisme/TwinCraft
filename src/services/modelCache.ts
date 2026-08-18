const buffers = new Map<string, ArrayBuffer>()

export function setModelBuffer(id: string, data: ArrayBuffer) {
  buffers.set(id, data)
}

export function getModelBuffer(id: string): ArrayBuffer | undefined {
  return buffers.get(id)
}

export function hasModelBuffer(id: string): boolean {
  return buffers.has(id)
}

export function deleteModelBuffer(id: string) {
  buffers.delete(id)
}

export function cloneBuffer(data: ArrayBuffer): ArrayBuffer {
  return data.slice(0)
}
