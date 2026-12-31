import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { useI18n } from './i18n-context'
import { cachedBand } from './outline-band'
import { heatFill, markerRadius, pathCentroid } from './map-utils'
import type { RaionOverlay } from './App'
import type { AlertState, Pulse, ThreatKind, ThreatLevel } from './map-types'

type MapRegion = { id: string; title: string; path: string }
type Outline = { id: string; halo: string | null; line: string | null; select: string | null }
type Viewport = { x: number; y: number; width: number; height: number }
type Props = {
  regions: MapRegion[]
  statuses: Record<string, AlertState>
  levels: Record<string, ThreatLevel>
  kinds: Record<string, ThreatKind>
  labels: Record<string, string>
  raionOverlays: Record<string, RaionOverlay>
  focusedRaionName: string | null
  selectedId: string | null
  focusRequest: { regionId: string; token: number } | null
  pulse: Pulse
  dotMode: boolean
  heatMode: boolean
  dark: boolean
  scores: Record<string, number>
  onSelect: (regionId: string | null) => void
  onFocusRegion: (regionId: string) => void
  viewBox: string
}

const MAX_ZOOM = 6
const ZOOM_STEP = 1.5
const WHEEL_DURATION = 180
const BUTTON_DURATION = 240
const RESET_DURATION = 280
const FOCUS_DURATION = 420

// Контури — це заповнені стрічки, а не штрих: Chrome на складних межах іноді
// домальовує штрих лише частиною. Ширини ростуть від межі області назовні, тому
// вони менші за колишні ширини штриха, що лежали по обидва боки від лінії.
const HALO_WIDTH = 5
const LINE_WIDTH = 2.6
const SELECT_WIDTH = 3.2
const PULSE_WIDTH = 7
const BAND_SCALE_STEPS = 100

function parseViewBox(viewBox: string): Viewport {
  const [x, y, width, height] = viewBox.trim().split(/[\s,]+/).map(Number)
  return { x, y, width, height }
}

function clampViewport(viewport: Viewport, base: Viewport): Viewport {
  const width = Math.min(base.width, Math.max(base.width / MAX_ZOOM, viewport.width))
  const height = width * (base.height / base.width)
  const spareX = base.width - width
  const spareY = base.height - height
  return {
    x: spareX <= 0.01 ? base.x + spareX / 2 : Math.min(base.x + spareX, Math.max(base.x, viewport.x)),
    y: spareY <= 0.01 ? base.y + spareY / 2 : Math.min(base.y + spareY, Math.max(base.y, viewport.y)),
    width,
    height,
  }
}

function scaleViewport(current: Viewport, base: Viewport, nextWidth: number, anchor: { x: number; y: number }): Viewport {
  const width = Math.min(base.width, Math.max(base.width / MAX_ZOOM, nextWidth))
  const height = width * (base.height / base.width)
  const ratioX = (anchor.x - current.x) / current.width
  const ratioY = (anchor.y - current.y) / current.height
  return clampViewport({ x: anchor.x - ratioX * width, y: anchor.y - ratioY * height, width, height }, base)
}

function toSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number) {
  const point = svg.createSVGPoint()
  point.x = clientX
  point.y = clientY
  const matrix = svg.getScreenCTM()
  return matrix ? point.matrixTransform(matrix.inverse()) : null
}

export default function UkraineMap({
  regions,
  statuses,
  levels,
  kinds,
  labels,
  raionOverlays,
  focusedRaionName,
  selectedId,
  focusRequest,
  pulse,
  dotMode,
  heatMode,
  dark,
  scores,
  onSelect,
  onFocusRegion,
  viewBox,
}: Props) {
  const { t } = useI18n()
  const base = useMemo(() => parseViewBox(viewBox), [viewBox])
  const [viewport, setViewport] = useState<Viewport>(base)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [tipPos, setTipPos] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [isPanning, setIsPanning] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const zoomLabelRef = useRef<HTMLSpanElement>(null)
  const minimapRef = useRef<SVGRectElement>(null)
  const viewportRef = useRef<Viewport>(base)
  const frameRef = useRef(0)
  const pathRefs = useRef<Record<string, SVGPathElement | null>>({})
  const drag = useRef<{ pointerId: number; startX: number; startY: number; viewport: Viewport; scale: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number } | null>(null)
  const minimapDrag = useRef<number | null>(null)

  const isFullyZoomedOut = viewport.width >= base.width - 0.01
  const zoomPercent = Math.round((base.width / viewport.width) * 100)
  const hatchScale = viewport.width / base.width
  const hatchTile = 12 * hatchScale
  const hoveredRegion = hoveredId ? regions.find((region) => region.id === hoveredId) : undefined
  const selectedRegion = selectedId ? regions.find((region) => region.id === selectedId) : undefined

  // Ширина стрічки в одиницях viewBox, щоб на екрані контур лишався однаково
  // тонким за будь-якого зуму. Квантування (BAND_SCALE_STEPS) + завершений, а не
  // анімований viewport: під час жесту стрічки не перераховуються, інакше кожен
  // кадр блокував би карту.
  const outlines = useMemo(() => {
    const scale = Math.round((viewport.width / base.width) * BAND_SCALE_STEPS) / BAND_SCALE_STEPS
    const items: Outline[] = []
    const find = (region: MapRegion) => {
      let item = items.find((candidate) => candidate.id === region.id)
      if (!item) {
        item = { id: region.id, halo: null, line: null, select: null }
        items.push(item)
      }
      return item
    }
    if (selectedRegion) find(selectedRegion).select = cachedBand(selectedRegion.id, selectedRegion.path, SELECT_WIDTH * scale)
    if (hoveredRegion) {
      const item = find(hoveredRegion)
      item.halo = cachedBand(hoveredRegion.id, hoveredRegion.path, HALO_WIDTH * scale)
      item.line = cachedBand(hoveredRegion.id, hoveredRegion.path, LINE_WIDTH * scale)
    }
    return items
  }, [hoveredRegion, selectedRegion, viewport.width, base.width])

  // Кільце-імпульс — та сама стрічка, що й контур, анімується лише прозорість.
  // Геометрія перераховується лише на зміну списку імпульсів, а не на кожен кадр.
  const pulseRings = useMemo(() => {
    const scale = Math.round((viewport.width / base.width) * BAND_SCALE_STEPS) / BAND_SCALE_STEPS
    return pulse.items.flatMap((item) => {
      const region = regions.find((candidate) => candidate.id === item.regionId)
      if (!region) return []
      const band = cachedBand(region.id, region.path, PULSE_WIDTH * scale)
      return band ? [{ ...item, band }] : []
    })
  }, [pulse, regions, viewport.width, base.width])

  // Режим крапок: розмір кружальця — індекс небезпеки, колір — найгірший рівень.
  const dots = useMemo(() => {
    if (!dotMode) return []
    const items: { id: string; x: number; y: number; r: number; level: ThreatLevel }[] = []
    for (const region of regions) {
      const r = markerRadius(scores[region.id] ?? 0)
      if (r <= 0) continue
      const center = pathCentroid(region.path)
      if (!center) continue
      items.push({ id: region.id, x: center.x, y: center.y, r, level: levels[region.id] ?? 'yellow' })
    }
    return items
  }, [dotMode, regions, scores, levels])

  const applyViewport = useCallback((next: Viewport) => {
    viewportRef.current = next
    const svg = svgRef.current
    if (svg) {
      svg.setAttribute('viewBox', `${next.x} ${next.y} ${next.width} ${next.height}`)
      // Обводки рахуються в одиницях viewBox, щоб не залежати від non-scaling-stroke:
      // на ньому Chrome іноді домальовує контур лише частково.
      svg.style.setProperty('--zoom-scale', String(next.width / base.width))
    }
    if (zoomLabelRef.current) zoomLabelRef.current.textContent = `${Math.round((base.width / next.width) * 100)}%`
    const minimapRect = minimapRef.current
    if (minimapRect) {
      minimapRect.setAttribute('x', String(next.x))
      minimapRect.setAttribute('y', String(next.y))
      minimapRect.setAttribute('width', String(next.width))
      minimapRect.setAttribute('height', String(next.height))
    }
  }, [base])

  // React-стан оновлюється лише коли жест завершився: під час анімації патерн-штри-
  // хування не перераховується, інакше кожен кадр примусово перефарбовує всю карту.
  const commitViewport = useCallback((next: Viewport) => {
    applyViewport(next)
    setViewport(next)
  }, [applyViewport])

  const animateTo = useCallback((target: Viewport, duration: number) => {
    window.cancelAnimationFrame(frameRef.current)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commitViewport(target)
      return
    }

    const from = viewportRef.current
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - progress) ** 3
      applyViewport({
        x: from.x + (target.x - from.x) * eased,
        y: from.y + (target.y - from.y) * eased,
        width: from.width + (target.width - from.width) * eased,
        height: from.height + (target.height - from.height) * eased,
      })
      if (progress < 1) {
        frameRef.current = window.requestAnimationFrame(step)
      } else {
        frameRef.current = 0
        setViewport(viewportRef.current)
      }
    }
    frameRef.current = window.requestAnimationFrame(step)
  }, [applyViewport, commitViewport])

  useEffect(() => () => window.cancelAnimationFrame(frameRef.current), [])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    const handleWheel = (event: WheelEvent) => {
      const svg = svgRef.current
      if (!svg) return
      event.preventDefault()
      const current = viewportRef.current
      // Без CTM (наприклад, вкладка у фоні) прив'язка до (0,0) зсунула б зум у
      // кут viewBox — надійніше тоді зумити до центра поточного в'юпорта.
      const anchor = toSvgPoint(svg, event.clientX, event.clientY) ?? {
        x: current.x + current.width / 2,
        y: current.y + current.height / 2,
      }
      // Firefox і миші з рядковим режимом дають deltaY ≈ 3 за прокрутку: без нормалізації
      // до одиниць-ряда мапа ледь ворушилась, тоді як у Chrome жест був повноцінним.
      const pixels = event.deltaMode === 0 ? event.deltaY : Math.sign(event.deltaY) * 100
      animateTo(scaleViewport(current, base, current.width * Math.exp(pixels * 0.0015), anchor), WHEEL_DURATION)
    }

    stage.addEventListener('wheel', handleWheel, { passive: false })
    return () => stage.removeEventListener('wheel', handleWheel)
  }, [animateTo, base])

  const zoomBy = useCallback((factor: number) => {
    const current = viewportRef.current
    animateTo(scaleViewport(current, base, current.width / factor, {
      x: current.x + current.width / 2,
      y: current.y + current.height / 2,
    }), BUTTON_DURATION)
  }, [animateTo, base])

  const resetView = useCallback(() => {
    animateTo(base, RESET_DURATION)
  }, [animateTo, base])

  useEffect(() => {
    if (!focusRequest) return
    const node = pathRefs.current[focusRequest.regionId]
    if (!node) return
    const box = node.getBBox()
    const centerX = box.x + box.width / 2
    const centerY = box.y + box.height / 2
    const width = Math.min(base.width, Math.max(box.width * 2.6, base.width / 4))
    const height = width * (base.height / base.width)
    animateTo(clampViewport({ x: centerX - width / 2, y: centerY - height / 2, width, height }, base), FOCUS_DURATION)
  }, [focusRequest, animateTo, base])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return
      // Відкритий модалочний оверлей (шорткати, налаштування) має пріоритет:
      // інакше «0» у полі чи просто поверх панелі несподівано скидав би зум мапи.
      if (document.querySelector('.modal-backdrop')) return
      // Ctrl/Cmd + «+ − 0» — це масштаб браузера: відбирати його в користувача некоректно.
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        zoomBy(ZOOM_STEP)
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault()
        zoomBy(1 / ZOOM_STEP)
      } else if (event.key === '0') {
        event.preventDefault()
        resetView()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [zoomBy, resetView])

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    if ((event.target as Element).closest('.map-controls')) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size === 2) {
      // Другий палець — це пінч: зриваємо одиночне панорамування, щоб обидва
      // жести не тягнули в'юпорт у різні боки в одному кадрі.
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) }
      drag.current = null
      setIsPanning(false)
      suppressClick.current = true
      // Захоплення обох пальців: рух за межами сцени не повинен губати кадри жеста.
      for (const id of pointers.current.keys()) {
        try {
          if (!event.currentTarget.hasPointerCapture(id)) event.currentTarget.setPointerCapture(id)
        } catch {
          // синтетичні або вже відпущені вказівники — жест працює й без захоплення
        }
      }
      return
    }
    if (pointers.current.size > 2) return
    setTipPos(null)
    window.cancelAnimationFrame(frameRef.current)
    frameRef.current = 0
    commitViewport(viewportRef.current)
    const scale = svgRef.current?.getScreenCTM()?.a ?? 1
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, viewport: viewportRef.current, scale, moved: false }
    suppressClick.current = false
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const tracked = pointers.current.get(event.pointerId)
    if (tracked) {
      tracked.x = event.clientX
      tracked.y = event.clientY
    }
    if (pinch.current && pointers.current.size >= 2) {
      const svg = svgRef.current
      if (!svg) return
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      if (dist < 4 || Math.abs(dist - pinch.current.dist) < 0.5) return
      const current = viewportRef.current
      const anchor = toSvgPoint(svg, (a.x + b.x) / 2, (a.y + b.y) / 2) ?? {
        x: current.x + current.width / 2,
        y: current.y + current.height / 2,
      }
      applyViewport(scaleViewport(current, base, current.width * (pinch.current.dist / dist), anchor))
      pinch.current.dist = dist
      return
    }
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return

    const dx = (event.clientX - current.startX) / current.scale
    const dy = (event.clientY - current.startY) / current.scale
    if (!current.moved) {
      if (Math.hypot(dx, dy) * current.scale < 4) return
      current.moved = true
      setIsPanning(true)
      event.currentTarget.setPointerCapture(event.pointerId)
    }

    applyViewport(clampViewport({ ...current.viewport, x: current.viewport.x - dx, y: current.viewport.y - dy }, base))
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (pinch.current && pointers.current.size < 2) {
      pinch.current = null
      suppressClick.current = true
      setViewport(viewportRef.current)
      if (pointers.current.size === 1) {
        // Лишився один палець — передаємо йому панорамування без паузи на другій
        // натисканні: жест «щипок, відпустив один, тягну» лишається неперервним.
        const [id, pos] = [...pointers.current.entries()][0]
        const scale = svgRef.current?.getScreenCTM()?.a ?? 1
        drag.current = { pointerId: id, startX: pos.x, startY: pos.y, viewport: viewportRef.current, scale, moved: false }
      }
    }
    if (drag.current?.pointerId !== event.pointerId) return
    if (drag.current.moved) {
      suppressClick.current = true
      setViewport(viewportRef.current)
    }
    drag.current = null
    setIsPanning(false)
  }

  const selectRegion = (regionId: string) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    onSelect(regionId)
  }

  // Мінімапа як навігатор: viewBox не змінюється, тож точка екрана прямо
  // переноситься у базові координати; центр кадра стає під курсором.
  const focusMinimap = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const current = viewportRef.current
    const p = toSvgPoint(svg, clientX, clientY)
    if (!p) return
    applyViewport(clampViewport({
      x: p.x - current.width / 2,
      y: p.y - current.height / 2,
      width: current.width,
      height: current.height,
    }, base))
  }

  const handleMinimapDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    minimapDrag.current = event.pointerId
    window.cancelAnimationFrame(frameRef.current)
    frameRef.current = 0
    focusMinimap(event.currentTarget, event.clientX, event.clientY)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // синтетичний вказівник: стрибок уже виконано, подальший drag просто не спрацює
    }
  }

  const handleMinimapMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (minimapDrag.current !== event.pointerId) return
    event.stopPropagation()
    focusMinimap(event.currentTarget, event.clientX, event.clientY)
  }

  const handleMinimapUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (minimapDrag.current !== event.pointerId) return
    event.stopPropagation()
    minimapDrag.current = null
    commitViewport(viewportRef.current)
  }

  return (
    <div
      ref={stageRef}
      className={`map-stage${isPanning ? ' is-panning' : ''}${isFullyZoomedOut ? '' : ' is-zoomed'}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <svg
        ref={svgRef}
        className="ukraine-map"
        style={{ '--zoom-scale': hatchScale } as CSSProperties}
        viewBox={`${viewport.x} ${viewport.y} ${viewport.width} ${viewport.height}`}
        role="group"
        aria-label={t('map.aria')}
      >
        <defs>
          {/* Штрихування — окрема накладка поверх кольору типу загрози: одна й та сама
              коса лінія працює за будь-якої барви й будь-якої теми. */}
          <pattern id="district-hatch" width={hatchTile} height={hatchTile} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2={hatchTile} strokeWidth={3.4 * hatchScale} className="hatch-line" />
          </pattern>
          {/* Районні контури обрізаємо межею області: навіть якщо підгонка проєкції
              десь на кілометр повзме, за межі області фарба не вийде. */}
          {regions
            .filter((region) => raionOverlays[region.id]?.tiles.length)
            .map((region) => (
              <clipPath key={`raion-clip-${region.id}`} id={`raion-clip-${region.id}`}>
                <path d={region.path} />
              </clipPath>
            ))}
        </defs>

        {regions.map((region) => {
          const state = statuses[region.id] ?? 'unknown'
          const level = levels[region.id]
          const kind = kinds[region.id]
          const label = labels[region.id] ?? ''
          const isSelected = selectedId === region.id
          const ariaLabel = `${region.title}: ${label}`

          return (
            <path
              key={region.id}
              ref={(node) => {
                pathRefs.current[region.id] = node
              }}
              className={`region-shape state-${state}${level ? ` level-${level}` : ''}${kind ? ` kind-${kind}` : ''}${isSelected ? ' is-selected' : ''}${raionOverlays[region.id]?.tiles.length ? ' has-raions' : ''}`}
              d={region.path}
              role="button"
              tabIndex={0}
              aria-label={ariaLabel}
              aria-pressed={isSelected}
              onClick={() => selectRegion(region.id)}
              onDoubleClick={() => onFocusRegion(region.id)}
              onMouseEnter={() => setHoveredId(region.id)}
              onPointerMove={(event) => {
                if (event.pointerType !== 'mouse' || isPanning) return
                const rect = stageRef.current?.getBoundingClientRect()
                if (!rect) return
                setTipPos({ x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width, h: rect.height })
              }}
              onMouseLeave={() => {
                setHoveredId((current) => (current === region.id ? null : current))
                setTipPos(null)
              }}
              onFocus={() => setHoveredId(region.id)}
              onBlur={() => setHoveredId((current) => (current === region.id ? null : current))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelect(region.id)
                }
              }}
            />
          )
        })}


        {heatMode && (
          <g className="heat-layer" aria-hidden="true">
            {regions.map((region) => (
              <path key={`heat-${region.id}`} d={region.path} fill={heatFill(scores[region.id] ?? 0, dark)} pointerEvents="none" />
            ))}
          </g>
        )}

        {regions
          .filter((region) => statuses[region.id] === 'partial' && (raionOverlays[region.id] ? raionOverlays[region.id].unmatched : true))
          .map((region) => (
            <path key={`hatch-${region.id}`} className="region-hatch" d={region.path} fill="url(#district-hatch)" aria-hidden="true" />
          ))}

        {regions.map((region) => {
          const overlay = raionOverlays[region.id]
          if (!overlay?.tiles.length || statuses[region.id] === 'unknown') return null
          return (
            <g key={`raions-${region.id}`} className="raion-layer" clipPath={`url(#raion-clip-${region.id})`} aria-hidden="true">
              {overlay.tiles.map((tile) => (
                <path
                  key={tile.name}
                  className={`raion-shape${tile.level ? ` level-${tile.level} kind-${tile.kind}` : ''}${focusedRaionName === tile.name ? ' is-focused' : ''}`}
                  d={tile.d}
                >
                  <title>{tile.name}</title>
                </path>
              ))}
            </g>
          )
        })}

        {dotMode && (
          <g className="dot-layer" aria-hidden="true">
            {dots.map((dot) => (
              <circle key={dot.id} className={`alert-dot level-${dot.level}`} cx={dot.x} cy={dot.y} r={dot.r} />
            ))}
          </g>
        )}

        {pulseRings.map((ring) => (
          <path
            key={`${ring.regionId}-${pulse.token}`}
            className={`region-pulse state-${statuses[ring.regionId] ?? 'unknown'} level-${ring.level} kind-${ring.kind}`}
            d={ring.band}
            aria-hidden="true"
          />
        ))}

        {outlines.map((outline) => (
          <g key={outline.id} className="region-outline-layer" aria-hidden="true">
            {outline.halo && <path className="region-outline-halo" d={outline.halo} />}
            {outline.select && <path className="region-outline-select" d={outline.select} />}
            {outline.line && <path className="region-outline-line" d={outline.line} />}
          </g>
        ))}
      </svg>

      {hoveredRegion && tipPos && !isPanning && (
        <div
          className="map-tip"
          aria-hidden="true"
          style={{
            left: tipPos.x + (tipPos.x > tipPos.w - 220 ? -12 : 12),
            top: tipPos.y + (tipPos.y > tipPos.h - 84 ? -12 : 12),
            transform: `translate(${tipPos.x > tipPos.w - 220 ? '-100%' : '0'}, ${tipPos.y > tipPos.h - 84 ? '-100%' : '0'})`,
          }}
        >
          <span className="map-tip-title">
            {levels[hoveredRegion.id] && <i className={`map-tip-dot dot-${levels[hoveredRegion.id]}`} />}
            {hoveredRegion.title}
          </span>
          <span className="map-tip-status">{labels[hoveredRegion.id] ?? ''}</span>
          {(raionOverlays[hoveredRegion.id]?.tiles.filter((tile) => tile.level).length ?? 0) > 0 && (
            <span className="map-tip-raions">
              {t('map.tip.raions', { n: raionOverlays[hoveredRegion.id].tiles.filter((tile) => tile.level).length })}
            </span>
          )}
        </div>
      )}

      <div className="map-controls" role="group" aria-label={t('map.zoomAria')}>
        <button
          type="button"
          onClick={() => zoomBy(ZOOM_STEP)}
          disabled={viewport.width <= base.width / MAX_ZOOM + 0.01}
          aria-label={t('map.zoomIn')}
          title={t('map.zoomInHint')}
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1 / ZOOM_STEP)}
          disabled={isFullyZoomedOut}
          aria-label={t('map.zoomOut')}
          title={t('map.zoomOutHint')}
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          onClick={resetView}
          disabled={isFullyZoomedOut}
          aria-label={t('map.zoomReset')}
          title={t('map.zoomReset')}
        >
          <RotateCcw size={15} />
        </button>
        <span className="map-zoom-level" ref={zoomLabelRef}>{zoomPercent}%</span>
      </div>

      <div className="map-stamp"><span>UA</span><span>48° 23′ N<br />31° 10′ E</span></div>

      <div className="minimap" aria-hidden="true">
        <svg
          viewBox={`${base.x} ${base.y} ${base.width} ${base.height}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handleMinimapDown}
          onPointerMove={handleMinimapMove}
          onPointerUp={handleMinimapUp}
          onPointerCancel={handleMinimapUp}
        >
          {regions.map((region) => (
            <path key={`mini-${region.id}`} d={region.path} className="minimap-shape" />
          ))}
          <rect
            ref={minimapRef}
            className="minimap-view"
            x={viewport.x}
            y={viewport.y}
            width={viewport.width}
            height={viewport.height}
          />
        </svg>
      </div>
    </div>
  )
}
