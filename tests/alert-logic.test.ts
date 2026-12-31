import { describe, expect, it } from 'vitest'
import {
  alertSessions,
  alertCsvRows,
  appendHourlySample,
  buildRaionIndex,
  buildSnapshotPayload,
  clampHour,
  bucketClock,
  dangerScore,
  dangerTierClass,
  dayTotals,
  filterActivityEvents,
  kindTotals,
  pushToast,
  radarPolygon,
  topRaions,
  trendDelta,
  toggleCompare,
  getAlertLevel,
  getAlertScope,
  groupHistoryByDay,
  groupToastEvents,
  hourCellsFromDay,
  lastFortnightDays,
  isQuietHour,
  normalizeLocation,
  normalizeMapMode,
  normalizeSoundTone,
  nextDensity,
  nextMapMode,
  nextPalette,
  orderRaionTiles,
  raionBaseName,
  replayView,
  setFavNote,
  sparkPoints,
  sparkSeries,
  toneFrequencies,
  topDangerEntries,
  typeaheadIndex,
  removeViewFrom,
  saveViewInto,
  digestCompare,
  topMinutesEntry,
  upsertWeekTotal,
  weekShares,
  worstDayIndex,
  worstThreat,
  zoneClockAt,
  zoneClockSeconds,
  type ActivityEvent,
  type SavedView,
  type OfficialAlert,
  type ToastEvent,
} from '../src/App'
import { heatFill, markerRadius, nearestRegionIds, pathCentroid } from '../src/map-utils'

function makeAlert(overrides: Partial<OfficialAlert> = {}): OfficialAlert {
  return {
    location: 'Лубни',
    region: 'Полтавська область',
    type: 'Повітряна тривога',
    startedAt: '5 хв тому',
    startedAtIso: '2026-12-27T05:00:00Z',
    duration: '5 хв',
    alertLevel: 'red',
    ...overrides,
  }
}

describe('normalizeLocation', () => {
  it('lowercases, trims and collapses whitespace', () => {
    expect(normalizeLocation('  Полтавська   Область ')).toBe('полтавська область')
  })

  it('unifies apostrophes', () => {
    expect(normalizeLocation('Золотоноша’')).toBe('золотоноша\'')
  })
})

describe('getAlertLevel / getAlertScope', () => {
  it('treats missing level as red', () => {
    expect(getAlertLevel(makeAlert({ alertLevel: undefined }))).toBe('red')
  })

  it('reads yellow case-insensitively', () => {
    expect(getAlertLevel(makeAlert({ alertLevel: 'YELLOW' }))).toBe('yellow')
  })

  it('detects oblast scope when location equals region', () => {
    expect(getAlertScope(makeAlert({ location: 'Полтавська область' }))).toBe('oblast')
  })

  it('detects raion scope when location differs', () => {
    expect(getAlertScope(makeAlert({ location: 'Лубни' }))).toBe('raion')
  })

  it('respects explicit scope over names', () => {
    expect(getAlertScope(makeAlert({ location: 'Полтавська область', scope: 'raion' }))).toBe('raion')
  })
})

describe('worstThreat', () => {
  it('takes the alert when there is no current threat', () => {
    expect(worstThreat(undefined, makeAlert({ type: 'Повітряна тривога' }))).toEqual({ kind: 'air', level: 'red' })
  })

  it('keeps the higher-kind threat but never downgrades red', () => {
    const current = { kind: 'air' as const, level: 'red' as const }
    const next = worstThreat(current, makeAlert({ type: 'Хімічна тривога', alertLevel: 'yellow' }))
    expect(next.kind).toBe('chemical')
    expect(next.level).toBe('red')
  })

  it('escalates to red inside the same kind', () => {
    const current = { kind: 'air' as const, level: 'yellow' as const }
    expect(worstThreat(current, makeAlert({ type: 'Повітряна тривога', alertLevel: 'red' }))).toEqual({ kind: 'air', level: 'red' })
  })
})

describe('groupToastEvents', () => {
  it('collapses identical rows into a count', () => {
    const alert = makeAlert()
    const events: ToastEvent[] = [
      { id: '1', action: 'new', alert },
      { id: '2', action: 'new', alert },
      { id: '3', action: 'new', alert },
    ]
    const groups = groupToastEvents(events, () => 'Сумська область')
    expect(groups).toHaveLength(1)
    expect(groups[0].count).toBe(3)
  })

  it('keeps different actions apart', () => {
    const alert = makeAlert()
    const groups = groupToastEvents(
      [
        { id: '1', action: 'new', alert },
        { id: '2', action: 'ended', alert },
      ],
      () => 'Сумська область',
    )
    expect(groups).toHaveLength(2)
  })
})

describe('appendHourlySample', () => {
  it('ignores samples older than the newest minute', () => {
    const samples = [{ minute: 100, active: 1, red: 0 }]
    expect(appendHourlySample(samples, { minute: 99, active: 0, red: 0 })).toBe(samples)
  })

  it('replaces a sample for the same minute', () => {
    const samples = [{ minute: 100, active: 1, red: 0 }]
    const next = appendHourlySample(samples, { minute: 100, active: 3, red: 1 })
    expect(next).toEqual([{ minute: 100, active: 3, red: 1 }])
  })

  it('drops samples older than the rolling window', () => {
    let samples: { minute: number; active: number; red: number }[] = []
    for (let minute = 0; minute < 120; minute += 1) {
      samples = appendHourlySample(samples, { minute, active: 1, red: 0 })
    }
    expect(samples).toHaveLength(60)
    expect(samples[0].minute).toBe(60)
  })
})

describe('raionBaseName', () => {
  it('strips the raion suffix down to the stem', () => {
    expect(raionBaseName('лубенський район')).toBe('лубенськ')
  })

  it('strips the громада suffix down to the stem', () => {
    expect(raionBaseName('золотошинська міська громада')).toBe('золотошинськ')
  })

  it('keeps the raion stem for adjective forms', () => {
    expect(raionBaseName('лубенський')).toBe('лубенськ')
  })
})

describe('buildRaionIndex', () => {
  const shapes = [
    { id: 'pol', name: 'Лубенський район', d: 'M0 0' },
    { id: 'pol', name: 'Пирятинський район', d: 'M1 1' },
  ]

  it('finds shapes by exact normalized name', () => {
    const index = buildRaionIndex(shapes as never)
    expect(index.findRaionShape('pol', 'Лубенський район')?.name).toBe('Лубенський район')
  })

  it('finds shapes by base name when the feed drops the suffix', () => {
    const index = buildRaionIndex(shapes as never)
    expect(index.findRaionShape('pol', 'Лубенськ')?.name).toBe('Лубенський район')
  })

  it('returns null for unknown regions', () => {
    const index = buildRaionIndex(shapes as never)
    expect(index.findRaionShape('lviv', 'Лубенськ')).toBeNull()
  })
})

describe('dangerScore', () => {
  it('is zero without a threat level', () => {
    expect(dangerScore(null, null, 5, 120)).toBe(0)
  })

  it('ranks red above yellow for equal inputs', () => {
    expect(dangerScore('red', 'air', 0, 0)).toBeGreaterThan(dangerScore('yellow', 'air', 0, 0))
  })

  it('weighs dangerous kinds higher', () => {
    expect(dangerScore('red', 'radiation', 0, 0)).toBeGreaterThan(dangerScore('red', 'air', 0, 0))
  })

  it('caps the total at 100', () => {
    expect(dangerScore('red', 'radiation', 999, 9999)).toBeLessThanOrEqual(100)
  })

  it('maps scores to tiers', () => {
    expect(dangerTierClass(85)).toBe('d-high')
    expect(dangerTierClass(50)).toBe('d-mid')
    expect(dangerTierClass(10)).toBe('d-low')
    expect(dangerTierClass(0)).toBe('d-none')
  })
})

describe('replayView', () => {
  it('marks only bucket regions active with correct levels', () => {
    const view = replayView({ minute: 10, active: ['crimea', 'cherkasy'], red: ['crimea'] })
    expect(view.statuses.crimea).toBe('active')
    expect(view.levels.crimea).toBe('red')
    expect(view.levels.cherkasy).toBe('yellow')
    expect(view.statuses.lviv).toBe('clear')
  })

  it('covers every map region', () => {
    const view = replayView({ minute: 0, active: [], red: [] })
    expect(Object.keys(view.statuses).length).toBeGreaterThanOrEqual(24)
  })
})

describe('hourCellsFromDay', () => {
  it('folds five-minute buckets into 24 UTC hour cells', () => {
    const cells = hourCellsFromDay(
      [
        { minute: 0, active: ['kharkiv'], red: ['kharkiv'] },
        { minute: 60, active: ['kharkiv'], red: [] },
        { minute: 60, active: ['lviv'], red: ['lviv'] },
      ],
      'kharkiv',
    )
    expect(cells).toHaveLength(24)
    expect(cells[0]).toBe('red')
    expect(cells[5]).toBe('yellow')
    expect(cells.filter((cell) => cell === null).length).toBeGreaterThanOrEqual(22)
  })

  it('lets a red bucket override yellow in the same hour', () => {
    const cells = hourCellsFromDay(
      [
        { minute: 1, active: ['sumy'], red: [] },
        { minute: 2, active: ['sumy'], red: ['sumy'] },
      ],
      'sumy',
    )
    expect(cells[0]).toBe('red')
  })

  it('leaves calm regions empty', () => {
    const cells = hourCellsFromDay([{ minute: 0, active: ['odessa'], red: ['odessa'] }], 'lviv')
    expect(cells.every((cell) => cell === null)).toBe(true)
  })
})

describe('pathCentroid', () => {
  it('finds the middle of an absolute polygon', () => {
    expect(pathCentroid('M0 0L10 0 10 10 0 10Z')).toEqual({ x: 5, y: 5 })
  })

  it('follows relative segments', () => {
    expect(pathCentroid('M10 10l5 0 0 5')).toEqual({ x: 12.5, y: 12.5 })
  })

  it('handles horizontal and vertical shorthand', () => {
    expect(pathCentroid('M0 0H10V10z')).toEqual({ x: 5, y: 5 })
  })

  it('returns null for an unusable path', () => {
    expect(pathCentroid('')).toBeNull()
  })
})

describe('markerRadius', () => {
  it('is zero without danger', () => {
    expect(markerRadius(0)).toBe(0)
  })

  it('grows with the score and caps at 100', () => {
    expect(markerRadius(50)).toBe(7.5)
    expect(markerRadius(100)).toBe(12)
    expect(markerRadius(500)).toBe(12)
  })
})

describe('nearestRegionIds', () => {
  const centroids = {
    a: { x: 0, y: 0 },
    b: { x: 1, y: 0 },
    c: { x: 10, y: 0 },
    d: { x: 0, y: 2 },
  }

  it('orders regions by centroid distance and excludes the origin', () => {
    expect(nearestRegionIds(centroids, 'a', 3)).toEqual(['b', 'd', 'c'])
  })

  it('respects the limit', () => {
    expect(nearestRegionIds(centroids, 'a', 1)).toEqual(['b'])
  })

  it('returns empty for an unknown region', () => {
    expect(nearestRegionIds(centroids, 'zzz', 4)).toEqual([])
  })
})

describe('nextPalette', () => {
  it('cycles between the default and color-blind palettes', () => {
    expect(nextPalette('default')).toBe('cb')
    expect(nextPalette('cb')).toBe('default')
  })
})

describe('nextDensity', () => {
  it('toggles between comfortable and compact spacing', () => {
    expect(nextDensity('comfort')).toBe('compact')
    expect(nextDensity('compact')).toBe('comfort')
  })
})

describe('dayTotals', () => {
  it('sums active and red region-buckets', () => {
    expect(dayTotals([
      { minute: 0, active: ['kharkiv', 'sumy'], red: ['kharkiv'] },
      { minute: 1, active: ['sumy'], red: [] },
    ])).toEqual({ active: 3, red: 1 })
  })

  it('is zero for an empty day', () => {
    expect(dayTotals([])).toEqual({ active: 0, red: 0 })
  })
})

describe('orderRaionTiles', () => {
  const tile = (name: string, level: 'red' | 'yellow' | null) => ({ name, d: 'M0 0', level, kind: null })

  it('puts red tiles first, then yellow', () => {
    const ordered = orderRaionTiles([tile('Буча', 'yellow'), tile('Ірпінь', 'red'), tile('Ворзель', null)])
    expect(ordered.map((t) => t.name)).toEqual(['Ірпінь', 'Буча'])
  })

  it('drops calm tiles without a threat level', () => {
    const ordered = orderRaionTiles([tile('Лубни', null), tile('Гадяч', 'yellow')])
    expect(ordered).toHaveLength(1)
    expect(ordered[0].name).toBe('Гадяч')
  })

  it('sorts equal levels alphabetically', () => {
    const ordered = orderRaionTiles([tile('Чорнобай', 'yellow'), tile('Лубни', 'yellow')])
    expect(ordered.map((t) => t.name)).toEqual(['Лубни', 'Чорнобай'])
  })
})

describe('topDangerEntries', () => {
  it('drops calm regions and orders the rest by score', () => {
    const entries = topDangerEntries({ lviv: 0, kharkiv: 82, cherkasy: 44 })
    expect(entries).toEqual([
      ['kharkiv', 82],
      ['cherkasy', 44],
    ])
  })

  it('breaks ties by region id and respects the limit', () => {
    const entries = topDangerEntries({ odessa: 30, cherkasy: 30, kyiv: 30 }, 2)
    expect(entries).toEqual([
      ['cherkasy', 30],
      ['kyiv', 30],
    ])
  })
})

describe('upsertWeekTotal', () => {
  it('replaces the total for an existing day', () => {
    const next = upsertWeekTotal({ '2026-12-25': { active: 10, red: 4 } }, '2026-12-25', { active: 20, red: 9 })
    expect(next['2026-12-25']).toEqual({ active: 20, red: 9 })
  })

  it('prunes the oldest days beyond the retention window', () => {
    const totals: Record<string, { active: number; red: number }> = {}
    for (let day = 1; day <= 10; day += 1) {
      totals[`2026-12-${String(day).padStart(2, '0')}`] = { active: day, red: 0 }
    }
    const next = upsertWeekTotal(totals, '2026-12-11', { active: 1, red: 1 }, 8)
    expect(Object.keys(next)).toHaveLength(8)
    expect(next['2026-12-01']).toBeUndefined()
    expect(next['2026-12-11']).toEqual({ active: 1, red: 1 })
  })

  it('does not mutate the incoming map', () => {
    const totals = { '2026-12-25': { active: 10, red: 4 } }
    upsertWeekTotal(totals, '2026-12-26', { active: 5, red: 2 })
    expect(Object.keys(totals)).toEqual(['2026-12-25'])
  })
})

describe('groupHistoryByDay', () => {
  const alert = makeAlert()
  const now = Date.UTC(2026, 11, 27, 12, 0)
  const event = (id: string, atMs: number): ActivityEvent => ({
    id,
    action: 'new',
    alert,
    at: new Date(atMs).toISOString(),
  })

  it('labels the two freshest UTC days as today and yesterday', () => {
    const groups = groupHistoryByDay(
      [event('a', now - 60_000), event('b', now - 86_400_000)],
      now,
      'en-US',
    )
    expect(groups.map((group) => group.label)).toEqual(['today', 'yesterday'])
  })

  it('merges consecutive same-day events into one group', () => {
    const groups = groupHistoryByDay(
      [event('a', now - 60_000), event('b', now - 120_000), event('c', now - 86_400_000)],
      now,
      'en-US',
    )
    expect(groups).toHaveLength(2)
    expect(groups[0].events).toHaveLength(2)
  })

  it('renders older days with a localized date instead of a keyword', () => {
    const groups = groupHistoryByDay([event('a', now - 3 * 86_400_000)], now, 'en-US')
    expect(groups[0].label).not.toBe('today')
    expect(groups[0].label).not.toBe('yesterday')
    expect(groups[0].label).toContain('Dec')
  })
})

describe('filterActivityEvents', () => {
  const events: ActivityEvent[] = [
    { id: '1', action: 'new', alert: makeAlert({ location: 'Лубни', type: 'Повітряна тривога' }), at: '2026-12-27T05:00:00Z' },
    { id: '2', action: 'ended', alert: makeAlert({ location: 'Ірпінь', type: 'Хімічна тривога' }), at: '2026-12-27T04:00:00Z' },
  ]
  const labelOf = (alert: OfficialAlert) => alert.region

  it('keeps everything by default', () => {
    expect(filterActivityEvents(events, 'all', '', labelOf)).toHaveLength(2)
  })

  it('filters by action type', () => {
    expect(filterActivityEvents(events, 'ended', '', labelOf).map((e) => e.id)).toEqual(['2'])
  })

  it('matches the query against location and type case-insensitively', () => {
    expect(filterActivityEvents(events, 'all', 'Лубн', labelOf).map((e) => e.id)).toEqual(['1'])
    expect(filterActivityEvents(events, 'all', 'Хімічн', labelOf).map((e) => e.id)).toEqual(['2'])
    expect(filterActivityEvents(events, 'all', 'радіаційна', labelOf)).toEqual([])
  })
})

describe('alertSessions', () => {
  it('merges adjacent active buckets into one session', () => {
    const sessions = alertSessions(
      [
        { minute: 3, active: ['sumy'], red: [] },
        { minute: 4, active: ['sumy'], red: ['sumy'] },
        { minute: 5, active: [], red: [] },
      ],
      'sumy',
    )
    expect(sessions).toEqual([{ start: 3, end: 5 }])
  })

  it('splits sessions across gaps and ignores other regions', () => {
    const sessions = alertSessions(
      [
        { minute: 0, active: ['sumy'], red: [] },
        { minute: 2, active: ['sumy', 'lviv'], red: [] },
      ],
      'sumy',
    )
    expect(sessions).toEqual([
      { start: 0, end: 1 },
      { start: 2, end: 3 },
    ])
  })

  it('formats bucket minutes as UTC clocks', () => {
    expect(bucketClock(0)).toBe('00:00')
    expect(bucketClock(13)).toBe('01:05')
    expect(bucketClock(287)).toBe('23:55')
  })

  it('applies positive and negative zone offsets with wraparound', () => {
    expect(zoneClockAt(0, 0)).toBe('00:00')
    expect(zoneClockAt(13, 120)).toBe('03:05')
    expect(zoneClockAt(287, 120)).toBe('01:55')
    expect(zoneClockAt(0, -120)).toBe('22:00')
  })
})

describe('radarPolygon', () => {
  it('scales the largest value to the full radius and points the first axis up', () => {
    const points = radarPolygon([2, 1, 0], 40)
    expect(points[0].x).toBeCloseTo(0)
    expect(points[0].y).toBeCloseTo(-40)
    expect(points[1].x).toBeCloseTo(17.32)
    expect(points[1].y).toBeCloseTo(10)
    expect(points[2].x).toBeCloseTo(0)
    expect(points[2].y).toBeCloseTo(0)
  })

  it('collapses to the center when there are no alerts', () => {
    const points = radarPolygon([0, 0, 0, 0], 44)
    expect(points.every((point) => point.x === 0 && point.y === 0)).toBe(true)
  })
})

describe('kindTotals', () => {
  it('counts alerts per threat kind', () => {
    const totals = kindTotals([
      makeAlert(),
      makeAlert({ type: 'Хімічна тривога' }),
      makeAlert({ type: 'Ракетна небезпека' }),
    ])
    expect(totals.air).toBe(1)
    expect(totals.chemical).toBe(1)
    expect(totals.other).toBe(1)
  })
})

describe('alertCsvRows', () => {
  it('writes one six-column row per alert', () => {
    const rows = alertCsvRows([makeAlert(), makeAlert({ alertLevel: 'yellow', location: 'Ірпінь' })])
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual(['2026-12-27T05:00:00Z', 'red', 'raion', 'Лубни', 'Полтавська область', 'Повітряна тривога'])
    expect(rows[1][1]).toBe('yellow')
  })
})

describe('buildSnapshotPayload', () => {
  it('counts alert levels and keeps the raw list round-trippable', () => {
    const alerts = [makeAlert(), makeAlert({ alertLevel: 'yellow', location: 'Ірпінь' })]
    const payload = buildSnapshotPayload('2026-12-27T12:00:00Z', alerts, { pol: 55 })
    expect(payload.counts).toEqual({ total: 2, red: 1, yellow: 1 })
    expect(payload.generatedAt).toBe('2026-12-27T12:00:00Z')
    expect(JSON.parse(JSON.stringify(payload)).alerts).toHaveLength(2)
  })
})

describe('toggleCompare', () => {
  it('adds a region and removes it when toggled again', () => {
    const added = toggleCompare([], 'sumy')
    expect(added).toEqual(['sumy'])
    expect(toggleCompare(added, 'sumy')).toEqual([])
  })

  it('drops the oldest region beyond the limit', () => {
    expect(toggleCompare(['a', 'b', 'c'], 'd')).toEqual(['b', 'c', 'd'])
  })
})

describe('isQuietHour', () => {
  it('is quiet at 23:30', () => {
    expect(isQuietHour(new Date(2026, 11, 27, 23, 30).getTime())).toBe(true)
  })

  it('is quiet at 06:59', () => {
    expect(isQuietHour(new Date(2026, 11, 27, 6, 59).getTime())).toBe(true)
  })

  it('is not quiet at 07:00', () => {
    expect(isQuietHour(new Date(2026, 11, 27, 7, 0).getTime())).toBe(false)
  })

  it('is not quiet at midday', () => {
    expect(isQuietHour(new Date(2026, 11, 27, 12, 0).getTime())).toBe(false)
  })
})

describe('heatFill', () => {
  it('maps the endpoints of the danger scale', () => {
    expect(heatFill(0)).toBe('rgb(231,238,233)')
    expect(heatFill(50)).toBe('rgb(244,185,66)')
    expect(heatFill(100)).toBe('rgb(200,50,43)')
  })

  it('clamps out-of-range scores and interpolates between stops', () => {
    expect(heatFill(150)).toBe(heatFill(100))
    expect(heatFill(-30)).toBe(heatFill(0))
    expect(heatFill(25)).toBe('rgb(238,212,150)')
  })

  it('uses the dark-theme endpoints so calm regions stay darker than the canvas wash', () => {
    expect(heatFill(0, true)).toBe('rgb(28,46,40)')
    expect(heatFill(50, true)).toBe('rgb(229,178,60)')
    expect(heatFill(100, true)).toBe('rgb(217,77,61)')
    expect(heatFill(150, true)).toBe(heatFill(100, true))
    expect(heatFill(-30, true)).toBe(heatFill(0, true))
  })
})

describe('map mode helpers', () => {
  it('falls back to fill for unknown stored modes', () => {
    expect(normalizeMapMode('heat')).toBe('heat')
    expect(normalizeMapMode('dots')).toBe('dots')
    expect(normalizeMapMode('')).toBe('fill')
  })

  it('cycles the dot button back to plain fill from any mode', () => {
    expect(nextMapMode('fill')).toBe('dots')
    expect(nextMapMode('dots')).toBe('fill')
    expect(nextMapMode('heat')).toBe('fill')
  })
})

describe('sparkSeries and sparkPoints', () => {
  const hourly = [
    { minute: 100, active: 2, red: 0 },
    { minute: 101, active: 5, red: 1 },
    { minute: 102, active: 0, red: 0 },
  ]

  it('returns nothing without samples', () => {
    expect(sparkSeries([], 12)).toEqual([])
    expect(sparkPoints([], 46, 12)).toBe('')
  })

  it('right-aligns samples and normalizes by the peak', () => {
    const values = sparkSeries(hourly, 5)
    expect(values).toEqual([0, 0, 0.4, 1, 0])
    expect(sparkSeries(hourly, 2)).toEqual([1, 0])
  })

  it('builds a flat baseline when the window is quiet', () => {
    expect(sparkSeries([{ minute: 10, active: 0, red: 0 }], 3)).toEqual([0, 0, 0])
  })

  it('maps values onto polyline coordinates', () => {
    expect(sparkPoints([0, 1], 10, 4)).toBe('0.0,4.0 10.0,0.0')
    expect(sparkPoints([0.5], 10, 4)).toBe('')
  })
})

describe('notification sound tones', () => {
  it('falls back to the classic tone for unknown values', () => {
    expect(normalizeSoundTone('urgent')).toBe('urgent')
    expect(normalizeSoundTone('rising')).toBe('rising')
    expect(normalizeSoundTone('silence')).toBe('classic')
  })

  it('defines distinct frequency patterns per tone', () => {
    expect(toneFrequencies('classic')).toEqual([880, 660])
    const rising = toneFrequencies('rising')
    expect(rising.length).toBe(3)
    expect([...rising].sort((a, b) => a - b)).toEqual(rising)
    const urgent = toneFrequencies('urgent')
    expect(urgent.length).toBe(4)
    expect(urgent[0]).toBe(urgent[2])
    expect(urgent[1]).toBe(urgent[3])
    expect(urgent[0]).toBeGreaterThan(urgent[1])
  })
})

describe('custom quiet range', () => {
  it('keeps the default night window', () => {
    expect(isQuietHour(new Date(2026, 11, 27, 2, 0).getTime())).toBe(true)
    expect(isQuietHour(new Date(2026, 11, 27, 12, 0).getTime())).toBe(false)
  })

  it('supports windows that cross midnight and ones that do not', () => {
    const at = (hour: number) => new Date(2026, 11, 27, hour, 0).getTime()
    expect(isQuietHour(at(1), 22, 6)).toBe(true)
    expect(isQuietHour(at(6), 22, 6)).toBe(false)
    expect(isQuietHour(at(9), 8, 12)).toBe(true)
    expect(isQuietHour(at(13), 8, 12)).toBe(false)
  })

  it('treats an empty window as never quiet', () => {
    expect(isQuietHour(new Date(2026, 11, 27, 3, 0).getTime(), 5, 5)).toBe(false)
  })

  it('clamps hours into a valid clock range', () => {
    expect(clampHour(-4)).toBe(0)
    expect(clampHour(31)).toBe(23)
    expect(clampHour(7.6)).toBe(8)
    expect(clampHour(Number.NaN)).toBe(23)
  })
})

describe('typeaheadIndex', () => {
  const titles = ['львівська', 'луганська', 'вівська', 'київська']

  it('finds the first prefix match', () => {
    expect(typeaheadIndex(titles, 'льв', -1)).toBe(0)
    expect(typeaheadIndex(titles, 'ки', -1)).toBe(3)
    expect(typeaheadIndex(titles, 'дн', -1)).toBe(-1)
    expect(typeaheadIndex(titles, '', -1)).toBe(-1)
  })

  it('cycles past the last match on repeated keys', () => {
    expect(typeaheadIndex(titles, 'л', 0)).toBe(1)
    expect(typeaheadIndex(titles, 'л', 1)).toBe(0)
    expect(typeaheadIndex([], 'л', 0)).toBe(-1)
  })
})

describe('setFavNote', () => {
  it('stores a collapsed trimmed note', () => {
    const notes = setFavNote({}, 'lviv', '  тримати \n в обраному  ')
    expect(notes).toEqual({ lviv: 'тримати в обраному' })
  })

  it('caps the note at 80 characters', () => {
    const notes = setFavNote({}, 'kyiv', 'я'.repeat(120))
    expect(notes.kyiv.length).toBe(80)
  })

  it('deletes the note when the text becomes empty', () => {
    const withNote = setFavNote({}, 'odesa', 'порт')
    expect(setFavNote(withNote, 'odesa', '   ')).toEqual({})
  })

  it('keeps the same reference when nothing changes', () => {
    const notes = { kharkiv: 'схід' }
    expect(setFavNote(notes, 'kharkiv', 'схід')).toBe(notes)
    expect(setFavNote(notes, 'sumy', '')).toBe(notes)
  })
})

describe('week table helpers', () => {
  it('rounds shares to sum exactly one hundred', () => {
    const shares = weekShares([1, 1, 1])
    expect(shares.reduce((sum, value) => sum + value, 0)).toBe(100)
    expect(shares).toEqual([34, 33, 33])
  })

  it('returns zeros for an empty week', () => {
    expect(weekShares([0, 0, 0])).toEqual([0, 0, 0])
    expect(worstDayIndex([0, 0])).toBe(-1)
  })

  it('picks the first worst day', () => {
    expect(worstDayIndex([5, 12, 12, 3])).toBe(1)
    expect(weekShares([10, 0])).toEqual([100, 0])
  })
})

describe('topRaions', () => {
  it('ranks raions by active alert count', () => {
    const list = topRaions([
      makeAlert({ location: 'Лубни район' }),
      makeAlert({ location: 'Лубни територіальна громада' }),
      makeAlert({ location: 'Глобине', region: 'Полтавська область' }),
    ])
    expect(list.length).toBe(2)
    expect(list[0].count).toBe(2)
  })

  it('caps the list at the limit and ignores empty locations', () => {
    const alerts = Array.from({ length: 8 }, (_, index) => makeAlert({ location: `Район ${index}` }))
    alerts.push(makeAlert({ location: '   ' }))
    const list = topRaions(alerts, 5)
    expect(list.length).toBe(5)
    expect(list.every((entry) => entry.count === 1)).toBe(true)
  })

  it('carries the region id for navigation', () => {
    const [entry] = topRaions([makeAlert({ location: 'Лубни' })])
    expect(entry.regionId).toBe('poltava')
  })
})

describe('zoneClockSeconds', () => {
  it('renders UTC time with seconds', () => {
    expect(zoneClockSeconds(Date.UTC(2026, 11, 27, 5, 3, 7), 0)).toBe('05:03:07')
  })

  it('applies the offset and wraps past midnight', () => {
    expect(zoneClockSeconds(Date.UTC(2026, 11, 27, 23, 30, 15), 90)).toBe('01:00:15')
    expect(zoneClockSeconds(Date.UTC(2026, 11, 27, 0, 10, 0), -30)).toBe('23:40:00')
  })
})

describe('trendDelta', () => {
  const sample = (minute: number, active: number): HourlySample => ({ minute, active, red: 0 })

  it('compares against the nearest sample thirty minutes back', () => {
    const samples = [sample(0, 3), sample(30, 5), sample(60, 8)]
    expect(trendDelta(samples)).toEqual({ delta: 3, direction: 'up' })
    expect(trendDelta([sample(0, 8), sample(30, 8), sample(60, 5)])).toEqual({ delta: -3, direction: 'down' })
    expect(trendDelta([sample(0, 4), sample(30, 4), sample(60, 4)])).toEqual({ delta: 0, direction: 'flat' })
  })

  it('waits for a full window before reporting', () => {
    expect(trendDelta([sample(0, 4), sample(10, 9)])).toBeNull()
    expect(trendDelta([])).toBeNull()
  })
})

describe('pushToast', () => {
  it('keeps the newest toast first and caps the stack', () => {
    let queue: number[] = []
    queue = pushToast(queue, 1)
    queue = pushToast(queue, 2)
    queue = pushToast(queue, 3)
    expect(queue).toEqual([3, 2, 1])
    queue = pushToast(queue, 4)
    expect(queue).toEqual([4, 3, 2])
  })

  it('honours a custom limit', () => {
    expect(pushToast(['a'], 'b', 1)).toEqual(['b'])
  })
})

describe('lastFortnightDays', () => {
  it('builds a gapless ordered window ending today', () => {
    const days = lastFortnightDays({ '2026-12-26': { active: 40, red: 10 } }, '2026-12-27', 3)
    expect(days).toEqual([
      { day: '2026-12-25', active: 0 },
      { day: '2026-12-26', active: 40 },
      { day: '2026-12-27', active: 0 },
    ])
  })

  it('returns nothing for an invalid start day', () => {
    expect(lastFortnightDays({}, 'not-a-date', 15)).toEqual([])
  })

  it('keeps fifteen days by default retention in upsertWeekTotal', () => {
    const totals: Record<string, { active: number; red: number }> = {}
    for (let day = 1; day <= 20; day += 1) {
      totals[`2026-12-${String(day).padStart(2, '0')}`] = { active: day, red: 0 }
    }
    const next = upsertWeekTotal(totals, '2026-12-20', { active: 20, red: 5 })
    expect(Object.keys(next)).toHaveLength(15)
    expect(next['2026-12-05']).toBeUndefined()
    expect(next['2026-12-06']).toBeDefined()
  })
})

describe('saved views', () => {
  const view = (name: string): SavedView => ({
    name,
    typeFilter: 'air',
    regionFilter: 'active',
    mapMode: 'fill',
    palette: 'default',
    density: 'comfort',
    timeZone: 'utc',
  })

  it('overwrites a view with the same name and keeps the newest first', () => {
    let views = saveViewInto([], view('active'))
    views = saveViewInto(views, view('night'))
    views = saveViewInto(views, { ...view('active'), mapMode: 'heat' })
    expect(views.map((item) => item.name)).toEqual(['active', 'night'])
    expect(views[0].mapMode).toBe('heat')
  })

  it('caps the stored list', () => {
    let views: SavedView[] = []
    for (let index = 0; index < 8; index += 1) views = saveViewInto(views, view(`v${index}`), 6)
    expect(views.length).toBe(6)
    expect(views[0].name).toBe('v7')
  })

  it('removes a view by name', () => {
    const views = saveViewInto(saveViewInto([], view('a')), view('b'))
    expect(removeViewFrom(views, 'a')).toEqual([views[0]])
    expect(removeViewFrom(views, 'missing')).toEqual(views)
  })
})

describe('daily digest', () => {
  it('returns null without yesterday data', () => {
    expect(digestCompare(100, null)).toBeNull()
  })

  it('computes delta and rounded percent', () => {
    expect(digestCompare(120, 100)).toEqual({ delta: 20, percent: 20 })
    expect(digestCompare(50, 100)).toEqual({ delta: -50, percent: -50 })
    expect(digestCompare(90, 100)).toEqual({ delta: -10, percent: -10 })
  })

  it('skips percent when yesterday was zero', () => {
    expect(digestCompare(30, 0)).toEqual({ delta: 30, percent: null })
    expect(digestCompare(0, 0)).toEqual({ delta: 0, percent: null })
  })

  it('finds the region with the most alert minutes', () => {
    expect(topMinutesEntry({})).toBeNull()
    expect(topMinutesEntry({ a: 0, b: 0 })).toBeNull()
    expect(topMinutesEntry({ '05': 30, '07': 90, '09': 45 })).toEqual(['07', 90])
  })

  it('breaks ties by smaller region id', () => {
    expect(topMinutesEntry({ '09': 60, '05': 60 })).toEqual(['05', 60])
  })
})
