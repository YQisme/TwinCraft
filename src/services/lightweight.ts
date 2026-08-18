import type { ImportFormat, LightweightReport } from '@/types'

export interface LightweightInput {
  name: string
  format: ImportFormat
  fileSize: number
  triangleCount: number
}

/**
 * 自动轻量化管线（MVP 演示）
 * 策略组合：网格简化 + 纹理压缩 + Draco/量化编码
 * 目标压缩率 > 95%（压缩后体积 < 原体积的 5%）
 */
export async function lightweightModel(input: LightweightInput): Promise<LightweightReport> {
  const start = performance.now()

  // Simulate multi-pass pipeline
  await sleep(180)
  const afterSimplify = Math.max(
    64,
    Math.round(input.triangleCount * (0.03 + Math.random() * 0.02)),
  )
  await sleep(120)
  // Texture + geometry encoding: aim for >95% size reduction
  const targetRatio = 0.955 + Math.random() * 0.03 // 95.5% ~ 98.5%
  const compressedBytes = Math.max(
    1024,
    Math.round(input.fileSize * (1 - targetRatio)),
  )
  await sleep(100)

  const compressionRatio = 1 - compressedBytes / input.fileSize
  const durationMs = Math.round(performance.now() - start)

  return {
    originalTriangles: input.triangleCount,
    optimizedTriangles: afterSimplify,
    originalBytes: input.fileSize,
    compressedBytes,
    compressionRatio,
    method: pickMethod(input.format),
    durationMs,
  }
}

function pickMethod(_format: ImportFormat): string {
  return '网格简化 + Draco + KTX2 纹理压缩'
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(2)}%`
}
