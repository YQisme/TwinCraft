import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'

export type PanelId = 'hierarchy' | 'library' | 'inspector'
export type DockSide = 'left' | 'right' | 'top' | 'bottom'
export type PanelMode = 'dock' | 'float'

export interface PanelState {
  visible: boolean
  mode: PanelMode
  dockSide: DockSide
  order: number
  width: number
  height: number
  x: number
  y: number
}

export const PANEL_IDS: PanelId[] = ['hierarchy', 'library', 'inspector']
export const DOCK_SIDES: DockSide[] = ['left', 'right', 'top', 'bottom']

const STORAGE_KEY = 'twin-panel-layout-v3'
const LEGACY_KEYS = ['twin-panel-layout-v2', 'twin-panel-layout-v1']
const MIN_W = 220
const MAX_W = 560
const MIN_H = 160
const MAX_H = 900
const HEADER_H = 48
const STATUS_H = 28
const TOOLBAR_W = 64
const DOCK_ZONE = 110

function defaults(): Record<PanelId, PanelState> {
  return {
    hierarchy: {
      visible: true,
      mode: 'dock',
      dockSide: 'left',
      order: 0,
      width: 268,
      height: 280,
      x: 80,
      y: 64,
    },
    library: {
      visible: true,
      mode: 'dock',
      dockSide: 'left',
      order: 1,
      width: 268,
      height: 360,
      x: 100,
      y: 120,
    },
    inspector: {
      visible: true,
      mode: 'dock',
      dockSide: 'right',
      order: 0,
      width: 300,
      height: 520,
      x: 420,
      y: 64,
    },
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function isDockSide(v: unknown): v is DockSide {
  return v === 'left' || v === 'right' || v === 'top' || v === 'bottom'
}

function migrateLegacy(): Partial<Record<PanelId, Partial<PanelState>>> | null {
  for (const key of LEGACY_KEYS) {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const old = JSON.parse(raw) as Record<string, Partial<PanelState>>
      if (old.hierarchy || old.library || old.inspector) {
        return old as Partial<Record<PanelId, Partial<PanelState>>>
      }
      if (old.explorer) {
        const e = old.explorer
        return {
          hierarchy: {
            visible: e.visible ?? true,
            mode: e.mode ?? 'dock',
            dockSide: isDockSide(e.dockSide) ? e.dockSide : 'left',
            order: 0,
            width: e.width,
            height: Math.min(e.height ?? 280, 320),
            x: e.x,
            y: e.y,
          },
          library: {
            visible: e.visible ?? true,
            mode: e.mode ?? 'dock',
            dockSide: isDockSide(e.dockSide) ? e.dockSide : 'left',
            order: 1,
            width: e.width,
            height: Math.max(280, (e.height ?? 480) - 160),
            x: (e.x ?? 80) + 24,
            y: (e.y ?? 64) + 40,
          },
          inspector: old.inspector
            ? { ...old.inspector, dockSide: isDockSide(old.inspector.dockSide) ? old.inspector.dockSide : 'right' }
            : undefined,
        }
      }
    } catch {
      /* try next */
    }
  }
  return null
}

function load(): Record<PanelId, PanelState> {
  const base = defaults()
  try {
    let parsed: Partial<Record<PanelId, Partial<PanelState>>> | null = null
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) parsed = JSON.parse(raw) as Partial<Record<PanelId, Partial<PanelState>>>
    else parsed = migrateLegacy()

    if (parsed) {
      for (const id of PANEL_IDS) {
        if (!parsed[id]) continue
        base[id] = { ...base[id], ...parsed[id] }
        if (!isDockSide(base[id].dockSide)) base[id].dockSide = defaults()[id].dockSide
        base[id].width = clamp(base[id].width, MIN_W, MAX_W)
        base[id].height = clamp(base[id].height, MIN_H, MAX_H)
        base[id].order = Number.isFinite(base[id].order) ? base[id].order : 0
      }
    }
  } catch {
    /* ignore */
  }
  return base
}

export const useLayoutStore = defineStore('layout', () => {
  const panels = reactive(load())
  const dockHint = ref<DockSide | null>(null)
  const chromeDrag = ref<{
    id: PanelId
    grabX: number
    grabY: number
  } | null>(null)

  watch(
    panels,
    () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(panels))
      } catch {
        /* ignore */
      }
    },
    { deep: true },
  )

  const meta: Record<PanelId, { title: string; short: string }> = {
    hierarchy: { title: '场景树', short: '场景树' },
    library: { title: '资源库', short: '资源' },
    inspector: { title: '属性', short: '属性' },
  }

  function dockedOn(side: DockSide): PanelId[] {
    return PANEL_IDS.filter(
      (id) => panels[id].visible && panels[id].mode === 'dock' && panels[id].dockSide === side,
    ).sort((a, b) => panels[a].order - panels[b].order)
  }

  function floatingIds(): PanelId[] {
    return PANEL_IDS.filter((id) => panels[id].visible && panels[id].mode === 'float')
  }

  function hiddenIds(): PanelId[] {
    return PANEL_IDS.filter((id) => !panels[id].visible)
  }

  function sideWidth(side: 'left' | 'right') {
    const ids = dockedOn(side)
    if (!ids.length) return 0
    return Math.max(...ids.map((id) => panels[id].width))
  }

  function sideHeight(side: 'top' | 'bottom') {
    const ids = dockedOn(side)
    if (!ids.length) return 0
    return Math.min(420, Math.max(...ids.map((id) => panels[id].height), 180))
  }

  const leftWidth = computed(() => sideWidth('left'))
  const rightWidth = computed(() => sideWidth('right'))
  const topHeight = computed(() => sideHeight('top'))
  const bottomHeight = computed(() => sideHeight('bottom'))

  const gridStyle = computed(() => {
    const L = dockedOn('left').length > 0
    const R = dockedOn('right').length > 0
    const T = dockedOn('top').length > 0
    const B = dockedOn('bottom').length > 0

    const cols: string[] = [`${TOOLBAR_W}px`]
    const colTags: Array<'tb' | 'L' | 'V' | 'R'> = ['tb']
    if (L) {
      cols.push(`${leftWidth.value}px`)
      colTags.push('L')
    }
    cols.push('1fr')
    colTags.push('V')
    if (R) {
      cols.push(`${rightWidth.value}px`)
      colTags.push('R')
    }

    const rows: string[] = []
    const rowTags: Array<'T' | 'M' | 'B'> = []
    if (T) {
      rows.push(`${topHeight.value}px`)
      rowTags.push('T')
    }
    rows.push('1fr')
    rowTags.push('M')
    if (B) {
      rows.push(`${bottomHeight.value}px`)
      rowTags.push('B')
    }

    const areas = rowTags.map((rk) => {
      const cells = colTags.map((cn) => {
        if (cn === 'tb') return 'toolbar'
        if (rk === 'T') return 'top'
        if (rk === 'B') return 'bottom'
        if (cn === 'L') return 'left'
        if (cn === 'R') return 'right'
        return 'view'
      })
      return `"${cells.join(' ')}"`
    })

    return {
      gridTemplateColumns: cols.join(' '),
      gridTemplateRows: rows.join(' '),
      gridTemplateAreas: areas.join(' '),
    }
  })

  function show(id: PanelId) {
    panels[id].visible = true
  }

  function hide(id: PanelId) {
    panels[id].visible = false
  }

  function toggle(id: PanelId) {
    panels[id].visible = !panels[id].visible
  }

  function reindex(side: DockSide, ordered: PanelId[]) {
    ordered.forEach((id, i) => {
      panels[id].order = i
    })
  }

  function dock(id: PanelId, side: DockSide, anchor?: { x: number; y: number }) {
    const others = dockedOn(side).filter((x) => x !== id)
    panels[id].mode = 'dock'
    panels[id].dockSide = side
    panels[id].visible = true

    if (side === 'top' || side === 'bottom') {
      panels[id].height = clamp(panels[id].height, 180, 360)
    }

    if (!others.length || !anchor) {
      panels[id].order = others.length ? Math.max(...others.map((x) => panels[x].order)) + 1 : 0
    } else {
      const mainTop = HEADER_H
      const mainLeft = TOOLBAR_W
      const mainH = Math.max(1, window.innerHeight - HEADER_H - STATUS_H)
      const mainW = Math.max(1, window.innerWidth - TOOLBAR_W)
      const t =
        side === 'left' || side === 'right'
          ? (anchor.y - mainTop) / mainH
          : (anchor.x - mainLeft) / mainW
      const insertAt = Math.max(0, Math.min(others.length, Math.round(t * others.length)))
      const ordered = [...others]
      ordered.splice(insertAt, 0, id)
      reindex(side, ordered)
    }

    dockHint.value = null
  }

  function floatPanel(id: PanelId) {
    const p = panels[id]
    if (p.mode !== 'float') {
      p.x = p.dockSide === 'right' ? Math.max(120, window.innerWidth - p.width - 40) : 72
      p.y = 60 + PANEL_IDS.indexOf(id) * 28
    }
    p.mode = 'float'
    p.visible = true
  }

  function floatAt(id: PanelId, x: number, y: number, height?: number) {
    const p = panels[id]
    p.mode = 'float'
    p.visible = true
    p.x = Math.max(0, x)
    p.y = Math.max(0, y)
    if (height != null) p.height = clamp(height, MIN_H, MAX_H)
  }

  function setDockHint(side: DockSide | null) {
    dockHint.value = side
  }

  function pickDockSide(
    clientX: number,
    clientY: number,
    panelX: number,
    panelY: number,
    panelW: number,
    panelH: number,
  ): DockSide | null {
    const cx = panelX + panelW * 0.5
    const cy = panelY + panelH * 0.5
    const distLeft = Math.min(clientX - TOOLBAR_W, cx - TOOLBAR_W)
    const distRight = Math.min(window.innerWidth - clientX, window.innerWidth - cx)
    const distTop = Math.min(clientY - HEADER_H, cy - HEADER_H)
    const distBottom = Math.min(
      window.innerHeight - STATUS_H - clientY,
      window.innerHeight - STATUS_H - cy,
    )

    const ranked: Array<{ side: DockSide; dist: number }> = [
      { side: 'left', dist: distLeft },
      { side: 'right', dist: distRight },
      { side: 'top', dist: distTop },
      { side: 'bottom', dist: distBottom },
    ].sort((a, b) => a.dist - b.dist)

    if (ranked[0].dist <= DOCK_ZONE) return ranked[0].side
    return null
  }

  function onChromeDragMove(ev: PointerEvent) {
    const drag = chromeDrag.value
    if (!drag) return
    const x = ev.clientX - drag.grabX
    const y = ev.clientY - drag.grabY
    setFloatPos(drag.id, x, y)
    const p = panels[drag.id]
    setDockHint(pickDockSide(ev.clientX, ev.clientY, x, y, p.width, p.height))
  }

  function onChromeDragEnd(ev?: Event) {
    window.removeEventListener('pointermove', onChromeDragMove)
    window.removeEventListener('pointerup', onChromeDragEnd)
    window.removeEventListener('pointercancel', onChromeDragEnd)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''

    const drag = chromeDrag.value
    chromeDrag.value = null
    if (!drag) return
    const hint = dockHint.value
    if (hint) {
      const pe = ev instanceof PointerEvent ? ev : undefined
      dock(drag.id, hint, pe ? { x: pe.clientX, y: pe.clientY } : undefined)
    } else {
      setDockHint(null)
    }
  }

  function beginChromeDrag(id: PanelId, e: PointerEvent, rect: DOMRect) {
    if (chromeDrag.value) onChromeDragEnd()

    const p = panels[id]
    let grabX = e.clientX - (p.mode === 'float' ? p.x : rect.left)
    let grabY = e.clientY - (p.mode === 'float' ? p.y : rect.top)

    const startX = e.clientX
    const startY = e.clientY
    const wasDocked = p.mode === 'dock'

    const onMoveThreshold = (ev: PointerEvent) => {
      const dx = ev.clientX - startX
      const dy = ev.clientY - startY
      if (dx * dx + dy * dy < 36) return

      window.removeEventListener('pointermove', onMoveThreshold)
      window.removeEventListener('pointerup', onCancelThreshold)
      window.removeEventListener('pointercancel', onCancelThreshold)

      if (wasDocked) {
        grabX = startX - rect.left
        grabY = startY - rect.top
        floatAt(id, rect.left, rect.top, rect.height)
      }

      chromeDrag.value = { id, grabX, grabY }
      document.body.style.cursor = 'grabbing'
      document.body.style.userSelect = 'none'
      window.addEventListener('pointermove', onChromeDragMove)
      window.addEventListener('pointerup', onChromeDragEnd)
      window.addEventListener('pointercancel', onChromeDragEnd)
      onChromeDragMove(ev)
    }

    const onCancelThreshold = () => {
      window.removeEventListener('pointermove', onMoveThreshold)
      window.removeEventListener('pointerup', onCancelThreshold)
      window.removeEventListener('pointercancel', onCancelThreshold)
    }

    window.addEventListener('pointermove', onMoveThreshold)
    window.addEventListener('pointerup', onCancelThreshold)
    window.addEventListener('pointercancel', onCancelThreshold)
  }

  function setWidth(id: PanelId, width: number) {
    panels[id].width = clamp(width, MIN_W, MAX_W)
  }

  function setHeight(id: PanelId, height: number) {
    panels[id].height = clamp(height, MIN_H, MAX_H)
  }

  function setFloatPos(id: PanelId, x: number, y: number) {
    panels[id].x = Math.max(0, x)
    panels[id].y = Math.max(0, y)
  }

  function reset() {
    const next = defaults()
    for (const id of PANEL_IDS) Object.assign(panels[id], next[id])
    dockHint.value = null
    chromeDrag.value = null
  }

  return {
    panels,
    dockHint,
    chromeDrag,
    meta,
    PANEL_IDS,
    DOCK_SIDES,
    MIN_W,
    MAX_W,
    MIN_H,
    MAX_H,
    dockedOn,
    floatingIds,
    hiddenIds,
    leftWidth,
    rightWidth,
    topHeight,
    bottomHeight,
    gridStyle,
    show,
    hide,
    toggle,
    dock,
    floatPanel,
    floatAt,
    setDockHint,
    beginChromeDrag,
    setWidth,
    setHeight,
    setFloatPos,
    reset,
  }
})
