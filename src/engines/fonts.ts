import type { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import { TEXT3D_FONTS } from '@/data/catalog'

const cache = new Map<string, Promise<Font>>()

export function resolveFontUrl(fontFile: string): string {
  const preset = TEXT3D_FONTS.find((f) => f.id === fontFile || f.file === fontFile)
  return preset?.file ?? fontFile ?? TEXT3D_FONTS[0].file
}

export function loadTypeface(fontFile: string): Promise<Font> {
  const url = resolveFontUrl(fontFile)
  let pending = cache.get(url)
  if (!pending) {
    const loader = new FontLoader()
    pending = new Promise<Font>((resolve, reject) => {
      loader.load(url, resolve, undefined, reject)
    })
    cache.set(url, pending)
  }
  return pending
}
