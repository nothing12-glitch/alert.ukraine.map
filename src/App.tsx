import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Accessibility,
  Activity,
  ArrowUpRight,
  Bell,
  Bookmark,
  Check,
  CircleCheck,
  CircleDot,
  Braces,
  Clock3,
  Contrast,
  Copy,
  Download,
  Expand,
  FileSpreadsheet,
  Flame,
  History,
  ImageDown,
  Keyboard,
  Layers,
  Link2,
  List,
  MapPinned,
  Maximize2,
  Monitor,
  Music,
  Moon,
  Printer,
  RadioTower,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Scale,
  Star,
  Sun,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react'
import ukraineMap from '@svg-maps/ukraine'
import UkraineMap from './UkraineMap'
import type { RaionShape } from './ukraine-raion-shapes'
import { exportMapImage } from './export-map-image'
import {
  alertTypeLabel,
  districtWord,
  formatClock,
  formatDateTime,
  formatDuration,
  formatAge,
  formatMinutes,
  languageOptions,
  regionTitle,
  regionWord,
  translate,
  type Language,
  type MessageKey,
} from './i18n'
import { useI18n } from './i18n-context'
import type { AlertState, Pulse, ThreatKind, ThreatLevel } from './map-types'
import './App.css'

type ConnectionState = 'loading' | 'live' | 'error'
type SvgLocation = { id: string; name: string; path: string }
type Region = SvgLocation & { title: string; reportTitle: string }
type AlertScope = 'oblast' | 'raion'
export type OfficialAlert = {
  location: string
  region: string
  scope?: AlertScope
  type: string
  startedAt: string
  startedAtIso: string
  duration: string
  alertLevel?: string
}
type AlertFeed = { source: string; fetchedAt: string; alerts: OfficialAlert[] }
type TypeFilter = 'all' | 'air' | 'other'
type RegionFilter = 'all' | 'active' | 'favorite'
type RegionSort = 'severity' | 'danger' | 'longest' | 'name'
type UpdateMode = 'poll' | 'live'
type Theme = 'light' | 'dark'
type ThemeMode = 'auto' | Theme
export type PaletteMode = 'default' | 'cb'

export type DensityMode = 'comfort' | 'compact'

// Режим щільності інтерфейсу: компакт вміщує більше рядків на екран.
export function nextDensity(density: DensityMode): DensityMode {
  return density === 'comfort' ? 'compact' : 'comfort'
}

// Паліта Окібе-Іто: сумісна з найпоширенішими типами дальтонізму.
export function nextPalette(current: PaletteMode): PaletteMode {
  return current === 'default' ? 'cb' : 'default'
}
export type ActivityEvent = { id: string; action: 'new' | 'ended'; alert: OfficialAlert; at: string }
export type ToastEvent = { id: string; action: 'new' | 'ended'; alert: OfficialAlert }

// Кілька районів однієї області з однаковою тривогою в тості виглядають як
// дублікати, тому згортаємо однакові рядки в один з лічильником.
export function groupToastEvents(events: ToastEvent[], label: (alert: OfficialAlert) => string) {
  const groups = new Map<string, { event: ToastEvent; count: number }>()
  for (const event of events) {
    const key = `${event.action}|${label(event.alert)}|${normalizeLocation(event.alert.type)}`
    const found = groups.get(key)
    if (found) found.count += 1
    else groups.set(key, { event, count: 1 })
  }
  return [...groups.values()]
}
export type HourlySample = { minute: number; active: number; red: number }
type DayBucket = { minute: number; active: string[]; red: string[] }
type RegionVisual = { state: AlertState; level: ThreatLevel | null; kind: ThreatKind | null }

const apiBaseUrl = (import.meta.env.VITE_ALERTS_API_URL ?? '').replace(/\/$/, '')
// Без власного бекенду мапа читає хвилинні знімки, які публікує workflow у гілці feed.
const feedSnapshotBase = (import.meta.env.VITE_ALERTS_FEED_URL ?? '').trim() ||
  'https://raw.githubusercontent.com/nothing12-glitch/alert.ukraine.map/feed/'
const useProxyFeed = import.meta.env.DEV || Boolean(apiBaseUrl)

// Офіційне джерело дає не більше одного запиту на хвилину, тож знімок свіжає щохвилини.
// Понад три пропущені хвилини — це вже збій публікації, а не просто спокійне небо.
const staleAfterMs = 4 * 60_000
// «Тихі години»: 23:00–07:00 за локальним часом пристрою — без тостів, звуку та пушів.
export function clampHour(value: number): number {
  if (!Number.isFinite(value)) return 23
  return Math.min(23, Math.max(0, Math.round(value)))
}

// Тихі години можуть перетинати північ: 23→7 це ніч, 2→6 — коротке ранкове вікно.
export function isQuietHour(at: number, fromHour = 23, toHour = 7): boolean {
  const hour = new Date(at).getHours()
  if (fromHour === toHour) return false
  if (fromHour < toHour) return hour >= fromHour && hour < toHour
  return hour >= fromHour || hour < toHour
}
// Після п'ятнадцяти хвилин мовчання публікатора пропонуємо повідомити про збій.
const reportAfterMs = 15 * 60_000
const requestTimeoutMs = 12_000
const lastFeedKey = 'alert-map-last-feed'

// Позначка знімка збігається з назвою файла у гілці feed (shared/feed-snapshots.mjs).
function minuteStampAt(offsetMinutes: number) {
  const date = new Date(Date.now() + offsetMinutes * 60_000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}`
}

// Хвилинний знімок ніколи не переписують, тому його можна брати з кешу браузера:
// часті опитування не перетворюються на зайві мережеві запити. Попередню хвилину
// беремо тому, що поточну публікують лише на початку наступної.
function feedRequests() {
  if (useProxyFeed) return [{ url: `${apiBaseUrl}/api/alerts`, cache: 'no-store' as RequestCache }]
  return [
    { url: `${feedSnapshotBase}alerts-${minuteStampAt(-1)}.json`, cache: 'default' as RequestCache },
    { url: `${feedSnapshotBase}alerts-${minuteStampAt(-2)}.json`, cache: 'default' as RequestCache },
    { url: `${feedSnapshotBase}alerts.json`, cache: 'no-store' as RequestCache },
  ]
}

// Коротка назва знімка з URL для журналу спроб: видно, яку саме хвилину не віддало.
function requestLabel(url: string) {
  const stamp = url.match(/alerts-(\d{8}-\d{4})\.json/)?.[1]
  return stamp ? `${stamp.slice(9, 11)}:${stamp.slice(11, 13)}` : 'alerts.json'
}

// Позначка знімка у форматі «ГГ:ХХ» за UTC — той самий час, що й у назві файла.
function minuteStampOf(iso: string) {
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return '--:--'
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

const channelLogLimit = 60
const themeColors = { light: '#f2f5f0', dark: '#0e1714' } as const

type ChannelEntry = {
  at: number
  stamp: string
  misses: string[]
  fromCache: boolean
  ok: boolean
}

type FeedReadResult = { feed: AlertFeed; fromCache: boolean; misses: string[] }

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// Останній вдалий знімок переживає і перезавантаження сторінки: перший рендер при
// мертвому каналу показує відомих стан, а не порожню мапу без жодного вогнища.
function readCachedFeed(): AlertFeed | null {
  const cached = readStored<AlertFeed | null>(lastFeedKey, null)
  return cached && Array.isArray(cached.alerts) && cached.fetchedAt ? cached : null
}

// Помилка читання теж має нести список спроб: без нього діагностика каналу показувала б
// лише вдалі запити, а збій виглядав би як тиша.
function readFailure(message: string, misses: string[]) {
  const error = new Error(message) as Error & { misses?: string[] }
  error.misses = misses
  return error
}

// День за UTC: назви знімків теж у UTC, тож «не з цього дня» має збігатися з файлом.
function utcDayOf(at: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`
}

const reportIssueUrl = 'https://github.com/nothing12-glitch/alert.ukraine.map/issues/new'

async function readFeedSnapshot(): Promise<FeedReadResult> {
  const misses: string[] = []
  let lastError: unknown

  for (const { url, cache } of feedRequests()) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        cache,
        signal: AbortSignal.timeout(requestTimeoutMs),
      })

      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const feed = await response.json() as AlertFeed
      if (!Array.isArray(feed.alerts) || !feed.fetchedAt) throw new Error('Некоректна відповідь джерела.')
      writeStored(lastFeedKey, feed)
      return { feed, fromCache: false, misses }
    } catch (error) {
      lastError = error
      misses.push(requestLabel(url))
    }
  }

  // Замість порожньої карти й «немає зв'язку» показуємо останній вдалий знімок з
  // локального кешу: навіть добовий розрив каналу краще читати як «дані старі», ніж
  // як «небезпеки немає».
  const cached = readCachedFeed()
  if (cached) {
    return { feed: cached, fromCache: true, misses }
  }

  throw readFailure(
    lastError instanceof Error ? lastError.message : 'Не вдалося отримати знімок.',
    misses,
  )
}

const regionMetadata: Record<string, { title: string; reportTitle: string }> = {
  cherkasy: { title: 'Черкаська область', reportTitle: 'Черкаська область' },
  chernihiv: { title: 'Чернігівська область', reportTitle: 'Чернігівська область' },
  chernivtsi: { title: 'Чернівецька область', reportTitle: 'Чернівецька область' },
  crimea: { title: 'Автономна Республіка Крим', reportTitle: 'Автономна Республіка Крим' },
  dnipropetrovsk: { title: 'Дніпропетровська область', reportTitle: 'Дніпропетровська область' },
  donetsk: { title: 'Донецька область', reportTitle: 'Донецька область' },
  'ivano-frankivsk': { title: 'Івано-Франківська область', reportTitle: 'Івано-Франківська область' },
  kharkiv: { title: 'Харківська область', reportTitle: 'Харківська область' },
  kherson: { title: 'Херсонська область', reportTitle: 'Херсонська область' },
  khmelnytskyi: { title: 'Хмельницька область', reportTitle: 'Хмельницька область' },
  kirovohrad: { title: 'Кіровоградська область', reportTitle: 'Кіровоградська область' },
  kyiv: { title: 'Київська область', reportTitle: 'Київська область' },
  'kyiv-city': { title: 'м. Київ', reportTitle: 'м. Київ' },
  luhansk: { title: 'Луганська область', reportTitle: 'Луганська область' },
  lviv: { title: 'Львівська область', reportTitle: 'Львівська область' },
  mykolaiv: { title: 'Миколаївська область', reportTitle: 'Миколаївська область' },
  odessa: { title: 'Одеська область', reportTitle: 'Одеська область' },
  poltava: { title: 'Полтавська область', reportTitle: 'Полтавська область' },
  rivne: { title: 'Рівненська область', reportTitle: 'Рівненська область' },
  sumy: { title: 'Сумська область', reportTitle: 'Сумська область' },
  ternopil: { title: 'Тернопільська область', reportTitle: 'Тернопільська область' },
  vinnytsia: { title: 'Вінницька область', reportTitle: 'Вінницька область' },
  volyn: { title: 'Волинська область', reportTitle: 'Волинська область' },
  zakarpattia: { title: 'Закарпатська область', reportTitle: 'Закарпатська область' },
  zaporizhia: { title: 'Запорізька область', reportTitle: 'Запорізька область' },
  zhytomyr: { title: 'Житомирська область', reportTitle: 'Житомирська область' },
}

const regions: Region[] = (ukraineMap.locations as SvgLocation[]).map((location) => ({
  ...location,
  ...(regionMetadata[location.id] ?? { title: location.name, reportTitle: location.name }),
}))

const statusKeys: Record<AlertState, MessageKey> = {
  active: 'status.active',
  partial: 'status.partial',
  clear: 'status.clear',
  unknown: 'status.unknown',
}

const levelKeys: Record<ThreatLevel, MessageKey> = {
  red: 'level.red',
  yellow: 'level.yellow',
}

const kindKeys: Record<ThreatKind, MessageKey> = {
  air: 'threatKind.air',
  artillery: 'threatKind.artillery',
  urban: 'threatKind.urban',
  chemical: 'threatKind.chemical',
  radiation: 'threatKind.radiation',
  other: 'threatKind.other',
}

const legendKinds: ThreatKind[] = ['artillery', 'urban', 'chemical', 'radiation', 'other']

export const radarKinds: ThreatKind[] = ['air', 'artillery', 'urban', 'chemical', 'radiation', 'other']

// Кількість активних тривог кожного виду для радар-профілю загроз.
export function kindTotals(alerts: OfficialAlert[]): Record<ThreatKind, number> {
  const totals = { air: 0, artillery: 0, urban: 0, chemical: 0, radiation: 0, other: 0 } as Record<ThreatKind, number>
  for (const alert of alerts) totals[getThreatKind(alert)] += 1
  return totals
}

// Вершини багатокутника радара: вісь 0 спрямована вгору, найбільше значення — за радіус.
export function radarPolygon(values: number[], radius: number): { x: number; y: number }[] {
  const max = Math.max(1, ...values)
  return values.map((value, index) => {
    const angle = (Math.PI * 2 * index) / Math.max(1, values.length) - Math.PI / 2
    const r = (value / max) * radius
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r }
  })
}

// Порядок, за яким одна загроза перекриває іншу кольором на мапі: повітряна тривога
// майже завжди супровідна, тож спеціальні загрози (радіація, хімія) головують.
const kindPriority: Record<ThreatKind, number> = {
  radiation: 5,
  chemical: 4,
  urban: 3,
  artillery: 2,
  air: 1,
  other: 0,
}

const statusOrder: Record<AlertState, number> = {
  active: 0,
  partial: 1,
  clear: 2,
  unknown: 3,
}

// Індекс небезпеки 0–100: рівень + вага типу + ширина охоплення + тривалість.
// Це ранжування для списку й панелі, а не офіційна характеристика загрози.
export function dangerScore(level: ThreatLevel | null, kind: ThreatKind | null, raionCount: number, ageMinutes: number): number {
  if (!level) return 0
  const base = level === 'red' ? 45 : 25
  const kindWeight = kind ? kindPriority[kind] * 3 : 0
  const breadth = Math.min(25, raionCount * 3)
  const age = Math.min(15, Math.floor(Math.max(0, ageMinutes) / 5))
  return Math.min(100, base + kindWeight + breadth + age)
}

export function dangerTierClass(score: number): string {
  return score >= 70 ? 'd-high' : score >= 40 ? 'd-mid' : score > 0 ? 'd-low' : 'd-none'
}

// Тільки для друкованого зводу: нульові та «тихі» області до списку не беруться.
export { markerRadius, pathCentroid } from './map-utils'
import { nearestRegionIds, pathCentroid } from './map-utils'

const regionCentroids: Record<string, { x: number; y: number }> = {}
for (const region of regions) {
  const center = pathCentroid(region.path)
  if (center) regionCentroids[region.id] = center
}

export function topDangerEntries(dangerById: Record<string, number>, limit = 10) {
  return Object.entries(dangerById)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
}

const CLEARED_NOTICE_MS = 5 * 60_000
const pollIntervalMs = 20_000
const livePollIntervalMs = 5_000
// Понад шість кілець на мапі вже читаються як шум, а не як зміна.
const pulseLimit = 6
// Графік тримає по одному зрізу на хвилинний знімок за останню годину.
const hourlyBucketCount = 60
// Добова історія — це 288 п'ятихвилинних кошиків; саме стільки вміщає добу без дірок.
const dayBucketMs = 5 * 60_000
const dayBucketCount = 288
const dayHistoryKey = 'alert-map-day-history'
const tickerLimit = 8

export function normalizeLocation(value: string) {
  return value.trim().toLocaleLowerCase('uk').replaceAll('’', "'").replace(/\s+/g, ' ')
}

// Джерело може не передати рівень; тоді рахуємо червоним — недооцінка небезпеки гірша за переоцінку.
export function getAlertLevel(alert: OfficialAlert): ThreatLevel {
  return alert.alertLevel?.toLowerCase() === 'yellow' ? 'yellow' : 'red'
}

export function getAlertScope(alert: OfficialAlert): AlertScope {
  if (alert.scope) return alert.scope
  return normalizeLocation(alert.location) === normalizeLocation(alert.region) ? 'oblast' : 'raion'
}

export function worstLevel(current: ThreatLevel | undefined, next: ThreatLevel): ThreatLevel {
  return current === 'red' || next === 'red' ? 'red' : 'yellow'
}

type RegionSummary = {
  wholeLevel?: ThreatLevel
  partialLevel?: ThreatLevel
  wholeThreat?: Threat
  partialThreat?: Threat
  raions: OfficialAlert[]
}

type Threat = { kind: ThreatKind; level: ThreatLevel }

export type RaionTile = { name: string; d: string; level: ThreatLevel | null; kind: ThreatKind | null }
export type RaionOverlay = { tiles: RaionTile[]; unmatched: boolean }

// Найгірша загроза scope: спочатку за типом, у межах одного типу — за рівнем.
export function worstThreat(current: Threat | undefined, alert: OfficialAlert): Threat {
  const kind = getThreatKind(alert)
  const level = getAlertLevel(alert)
  if (!current) return { kind, level }
  if (kindPriority[kind] > kindPriority[current.kind]) return { kind, level: current.level === 'red' ? 'red' : level }
  if (kindPriority[kind] < kindPriority[current.kind]) return current
  return { kind: current.kind, level: current.level === 'red' || level === 'red' ? 'red' : 'yellow' }
}

export function summarizeRegions(alerts: OfficialAlert[]) {
  const summaries: Record<string, RegionSummary> = {}

  for (const alert of alerts) {
    const regionId = getAlertRegionId(alert)
    if (!regionId) continue

    const summary = (summaries[regionId] ??= { raions: [] })
    const level = getAlertLevel(alert)

    if (getAlertScope(alert) === 'raion') {
      summary.partialLevel = worstLevel(summary.partialLevel, level)
      summary.partialThreat = worstThreat(summary.partialThreat, alert)
      summary.raions.push(alert)
    } else {
      summary.wholeLevel = worstLevel(summary.wholeLevel, level)
      summary.wholeThreat = worstThreat(summary.wholeThreat, alert)
    }
  }

  return summaries
}

function snapshotCounts(alerts: OfficialAlert[]) {
  const summaries = Object.values(summarizeRegions(alerts))
  return {
    active: summaries.filter((summary) => summary.wholeLevel || summary.partialLevel).length,
    red: summaries.filter((summary) => summary.wholeLevel === 'red' || summary.partialLevel === 'red').length,
  }
}

// Добовий кошик запам'ятовує імена областей, а не лічильники: так перелік лідерів
// можна порахувати за будь-яким зрізом, навіть якщо набір регіонів зміниться.
function daySnapshot(alerts: OfficialAlert[]) {
  const entries = Object.entries(summarizeRegions(alerts))
  return {
    active: entries.filter(([, summary]) => summary.wholeLevel || summary.partialLevel).map(([id]) => id).sort(),
    red: entries.filter(([, summary]) => summary.wholeLevel === 'red' || summary.partialLevel === 'red').map(([id]) => id).sort(),
  }
}

// Додаємо зріз до годинної вибірки. Та сама хвилина переглядається, а не дублюється,
// а занадто старі зрізи відсікаються. Якщо нічого не змінилось — повертаємо той самий
// масив, щоб дарма не писати в localStorage на кожному опитуванні.
export function appendHourlySample(samples: HourlySample[], sample: HourlySample) {
  // Резервний alerts.json може прийти старішим за вже намальовану хвилину:
  // такий зріз пропускаємо, інакше графік розсиплеться поза порядком осі.
  const newest = samples[samples.length - 1]
  if (newest && sample.minute < newest.minute) return samples
  const recent = samples.filter((item) => item.minute > sample.minute - hourlyBucketCount)
  const last = recent[recent.length - 1]
  if (last?.minute !== sample.minute) return [...recent, sample]
  if (last.active === sample.active && last.red === sample.red && recent.length === samples.length) return samples
  return [...recent.slice(0, -1), sample]
}

function sameRegionSet(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

// Ряд значень 0..1 для міні-спарклайна: останні N годин, нормалізовані за піком.
// Порожня історія дає порожній рядок, а не лінію спокою — без даних малювати нічого.
export function sparkSeries(samples: HourlySample[], buckets: number): number[] {
  if (!samples.length) return []
  const cells = new Array(Math.max(2, buckets)).fill(0)
  const last = samples[samples.length - 1].minute
  for (const sample of samples) {
    const index = cells.length - 1 - (last - sample.minute)
    if (index < 0) continue
    cells[index] = Math.max(cells[index], sample.active)
  }
  const peak = Math.max(1, ...cells)
  return cells.map((value) => value / peak)
}

export function sparkPoints(values: number[], width: number, height: number): string {
  if (values.length < 2) return ''
  const step = values.length === 1 ? 0 : width / (values.length - 1)
  return values.map((value, index) => `${(index * step).toFixed(1)},${(height - value * height).toFixed(1)}`).join(' ')
}

// Typeahead за назвами: цикл від останнього збігу, щоб повтор клавіш переходив далі.
export function typeaheadIndex(titles: string[], buffer: string, lastIndex: number): number {
  if (!buffer) return -1
  for (let step = 0; step < titles.length; step += 1) {
    const index = ((lastIndex + 1 + step) % titles.length + titles.length) % titles.length
    if (titles[index].startsWith(buffer)) return index
  }
  return -1
}

// Особлива нотатка до улюбленої області: одна строчка, стиснута до 80 знаків.
export function setFavNote(notes: Record<string, string>, id: string, raw: string): Record<string, string> {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, 80)
  if (!text) {
    if (!(id in notes)) return notes
    const rest = { ...notes }
    delete rest[id]
    return rest
  }
  if (notes[id] === text) return notes
  return { ...notes, [id]: text }
}

// Кошик доби оновлюється, лише коли картина справді змінилась: інакше добу поспіль
// писали б однакові рядки, і журнал ріс би без жодної нової тривоги.
// Кадр із минулого кошика: активні й червоні списки перетворюєм на статуси мапи.
export function replayView(bucket: DayBucket): { statuses: Record<string, AlertState>; levels: Record<string, ThreatLevel> } {
  const statuses: Record<string, AlertState> = {}
  const levels: Record<string, ThreatLevel> = {}
  for (const region of regions) {
    if (bucket.active.includes(region.id)) {
      statuses[region.id] = 'active'
      levels[region.id] = bucket.red.includes(region.id) ? 'red' : 'yellow'
    } else {
      statuses[region.id] = 'clear'
    }
  }
  return { statuses, levels }
}

// 24 комірки «сьогодні»: п'ятихвилинні кошики згортаємо до годин (UTC).
export function hourCellsFromDay(buckets: DayBucket[], regionId: string): (ThreatLevel | null)[] {
  const cells: (ThreatLevel | null)[] = Array.from({ length: 24 }, () => null)
  for (const bucket of buckets) {
    if (!bucket.active.includes(regionId)) continue
    const hour = Math.min(23, Math.floor((bucket.minute * 5) / 60))
    if (bucket.red.includes(regionId)) cells[hour] = 'red'
    else if (cells[hour] === null) cells[hour] = 'yellow'
  }
  return cells
}

export type AlertSession = { start: number; end: number }

export function bucketClock(minute: number) {
  const total = minute * 5
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

// Час кошика (5-хв крок) зі зсувом у хвилях: 0 — UTC, додатний — східний бік.
export function zoneClockAt(minute5: number, offsetMinutes: number): string {
  const total = (((minute5 * 5 + offsetMinutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

// Тикаючий годинник верхньої панелі: HH:MM:SS у вибраному часовому поясі.
export function zoneClockSeconds(atMs: number, offsetMinutes: number): string {
  const shifted = new Date(atMs + offsetMinutes * 60_000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`
}

// Безперервні сесії тривоги області: суміжні кошики (5-хв крок) злипаються в одну.
export function alertSessions(buckets: DayBucket[], regionId: string): AlertSession[] {
  const sessions: AlertSession[] = []
  for (const bucket of [...buckets].sort((a, b) => a.minute - b.minute)) {
    if (!bucket.active.includes(regionId)) continue
    const last = sessions[sessions.length - 1]
    if (last && bucket.minute <= last.end) last.end = bucket.minute + 1
    else sessions.push({ start: bucket.minute, end: bucket.minute + 1 })
  }
  return sessions
}

// Райони вибраної області: червоні попереду, потім жовті, далі за назвою.
export function orderRaionTiles(tiles: RaionTile[]) {
  const rank = (level: ThreatLevel | null) => (level === 'red' ? 0 : level === 'yellow' ? 1 : 2)
  return tiles
    .filter((tile) => tile.level)
    .sort((a, b) => rank(a.level) - rank(b.level) || a.name.localeCompare(b.name, 'uk'))
}

// Режим порівняння: додає або прибирає область, найстаріша випадає за межі ліміту.
export type AlertTrend = { delta: number; direction: 'up' | 'down' | 'flat' }

const trendKeys: Record<AlertTrend['direction'], MessageKey> = {
  up: 'trend.up',
  down: 'trend.down',
  flat: 'trend.flat',
}

// Зміна кількості активних тривог за останні пів години: потрібен зріз щонайменше
// 30 хвилин тому, інакше про динаміку судити рано.
export function trendDelta(samples: HourlySample[], windowMinutes = 30): AlertTrend | null {
  if (samples.length < 2) return null
  const last = samples[samples.length - 1]
  const target = last.minute - windowMinutes
  let past: HourlySample | null = null
  for (const sample of samples) {
    if (sample.minute <= target) past = sample
    else break
  }
  if (!past) return null
  const delta = last.active - past.active
  return { delta, direction: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat' }
}

// Черга тостів: найновіший зверху, старі витісняються за межу.
export function pushToast<T>(queue: T[], item: T, limit = 3): T[] {
  return [item, ...queue].slice(0, limit)
}

export type SavedView = {
  name: string
  typeFilter: string
  regionFilter: string
  mapMode: MapMode
  palette: PaletteMode
  density: DensityMode
  timeZone: 'utc' | 'local'
}

// Збереження вигляду за назвою: той самий називний слот перезаписується, найстаріші зникають.
export function saveViewInto(views: SavedView[], next: SavedView, limit = 6): SavedView[] {
  const rest = views.filter((view) => view.name !== next.name)
  return [next, ...rest].slice(0, limit)
}

export function removeViewFrom(views: SavedView[], name: string): SavedView[] {
  return views.filter((view) => view.name !== name)
}

// Порівняння сьогодні з учорашнім днем для денного дайджесту.
export function digestCompare(today: number, yesterday: number | null): { delta: number; percent: number | null } | null {
  if (yesterday === null) return null
  const delta = today - yesterday
  return { delta, percent: yesterday > 0 ? Math.round((delta / yesterday) * 100) : null }
}

// Область із найбільшою кількістю хвилин тривоги за день.
export function topMinutesEntry(minutes: Record<string, number>): [string, number] | null {
  let best: [string, number] | null = null
  for (const entry of Object.entries(minutes)) {
    if (entry[1] > 0 && (best === null || entry[1] > best[1] || (entry[1] === best[1] && entry[0] < best[0]))) best = entry
  }
  return best
}

export function toggleCompare(ids: string[], id: string, limit = 3): string[] {
  if (ids.includes(id)) return ids.filter((current) => current !== id)
  return [...ids, id].slice(-limit)
}

// Рядки CSV поточних тривог: час, рівень, scope, локація, область, тип.
export function alertCsvRows(alerts: OfficialAlert[]): string[][] {
  return alerts.map((alert) => [
    alert.startedAtIso,
    getAlertLevel(alert),
    getAlertScope(alert),
    alert.location,
    alert.region,
    alert.type,
  ])
}

// Знімок поточних тривог для експорту у JSON: лічильники, індекси й повний список.
export function buildSnapshotPayload(nowIso: string, alerts: OfficialAlert[], dangerById: Record<string, number>) {
  return {
    generatedAt: nowIso,
    source: 'map.ukrainealarm.com',
    counts: {
      total: alerts.length,
      red: alerts.filter((alert) => getAlertLevel(alert) === 'red').length,
      yellow: alerts.filter((alert) => getAlertLevel(alert) === 'yellow').length,
    },
    danger: dangerById,
    alerts,
  }
}

// Сума кошиків активних областей; множник 5 — це хвилини на один кошик.
export function dayTotals(buckets: DayBucket[]) {
  let active = 0
  let red = 0
  for (const bucket of buckets) {
    active += bucket.active.length
    red += bucket.red.length
  }
  return { active, red }
}

// Тиждень тримається окремим стегом: добовий буфер на 288 кошиків для 7 днів замалий.
export function upsertWeekTotal(
  totals: Record<string, { active: number; red: number }>,
  day: string,
  fresh: { active: number; red: number },
  keep = 15,
) {
  const next = { ...totals, [day]: fresh }
  for (const key of Object.keys(next).sort().reverse().slice(keep)) delete next[key]
  return next
}

// Частки тижня у відсотках, сума завжди 100: останній рядок добирає решту після округлення.
export function weekShares(values: number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  if (total <= 0) return values.map(() => 0)
  const shares = values.map((value) => Math.round((value / total) * 100))
  const drift = 100 - shares.reduce((sum, value) => sum + value, 0)
  let fix = shares.indexOf(Math.max(...shares))
  shares[fix] += drift
  return shares
}

export function worstDayIndex(values: number[]): number {
  const peak = Math.max(...values)
  return peak > 0 ? values.indexOf(peak) : -1
}

// Останні N UTC-днів із сумарними активними кошиками; неминучі пропуски стають нулем.
export function lastFortnightDays(totals: Record<string, { active: number; red: number }>, fromDay: string, days = 15): { day: string; active: number }[] {
  const out: { day: string; active: number }[] = []
  const base = Date.parse(`${fromDay}T00:00:00Z`)
  if (!Number.isFinite(base)) return out
  for (let back = days - 1; back >= 0; back -= 1) {
    const day = new Date(base - back * 86_400_000).toISOString().slice(0, 10)
    out.push({ day, active: totals[day]?.active ?? 0 })
  }
  return out
}

// Рейтинг районів за кількістю активних тривог: назви нормалізуємо до основи,
// щоб «X район» і «X громада» не розпадалися на дві позиції.
export function topRaions(alerts: OfficialAlert[], limit = 5): { name: string; count: number; regionId: string | undefined }[] {
  const counts = new Map<string, { name: string; count: number; regionId: string | undefined }>()
  for (const alert of alerts) {
    const key = raionBaseName(normalizeLocation(alert.location))
    if (!key) continue
    const found = counts.get(key)
    if (found) found.count += 1
    else counts.set(key, { name: alert.location.trim(), count: 1, regionId: getAlertRegionId(alert) })
  }
  return [...counts.values()]
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'uk'))
    .slice(0, limit)
}

export type ActivityLogFilter = 'all' | 'new' | 'ended'

const logFilterKeys: Record<ActivityLogFilter, MessageKey> = {
  all: 'panel.logFilter.all',
  new: 'panel.logFilter.new',
  ended: 'panel.logFilter.ended',
}

// Фільтр журналу подій: за типом дії та текстом (тип/місто/область), без регістру.
export function filterActivityEvents(
  events: ActivityEvent[],
  mode: ActivityLogFilter,
  query: string,
  labelOf: (alert: OfficialAlert) => string,
): ActivityEvent[] {
  const needle = normalizeLocation(query)
  return events.filter((event) => {
    if (mode !== 'all' && event.action !== mode) return false
    if (!needle) return true
    const haystack = normalizeLocation(`${labelOf(event.alert)} ${event.alert.location} ${event.alert.type}`)
    return haystack.includes(needle)
  })
}

// Події йдуть від найсвіжішої, тож групи днів уже впорядковані без сортування.
export function groupHistoryByDay(events: ActivityEvent[], nowMs: number, locale: string) {
  const today = utcDayOf(new Date(nowMs))
  const yesterday = utcDayOf(new Date(nowMs - 86_400_000))
  const groups: { day: string; label: string; events: ActivityEvent[] }[] = []
  for (const event of events) {
    const day = utcDayOf(new Date(event.at))
    const last = groups[groups.length - 1]
    if (last && last.day === day) {
      last.events.push(event)
      continue
    }
    const label = day === today || day === yesterday
      ? day === today ? 'today' : 'yesterday'
      : new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
    groups.push({ day, label, events: [event] })
  }
  return groups
}

function appendDayBucket(buckets: DayBucket[], bucket: DayBucket): DayBucket[] {
  const last = buckets[buckets.length - 1]
  if (last && bucket.minute < last.minute) return buckets
  const recent = buckets.filter((item) => item.minute <= bucket.minute && item.minute > bucket.minute - dayBucketCount)
  const lastIndex = recent.length - 1
  const previous = recent[lastIndex]
  if (previous && previous.minute === bucket.minute) {
    if (sameRegionSet(previous.active, bucket.active) && sameRegionSet(previous.red, bucket.red)) return buckets
    return [...recent.slice(0, lastIndex), bucket]
  }
  return [...recent, bucket]
}

// Статистика доби будується з кошиків, а не з подій: порожній кошик — це спокій,
// а відсутній — прогалина, і показувати їх треба по-різному.
function buildDayStats(buckets: DayBucket[], regionIds: string[], currentMinute: number) {
  const minutes: Record<string, number> = {}
  const redById: Record<string, number> = {}
  for (const id of regionIds) {
    minutes[id] = 0
    redById[id] = 0
  }

  let redMinutes = 0
  let quietBuckets = 0

  for (const bucket of buckets) {
    redMinutes += bucket.red.length * 5
    if (bucket.active.length === 0) quietBuckets += 1
    for (const id of bucket.active) {
      if (minutes[id] !== undefined) minutes[id] += 5
    }
    for (const id of bucket.red) {
      if (redById[id] !== undefined) redById[id] += 5
    }
  }

  const span = buckets.length ? currentMinute - buckets[0].minute : 0
  return {
    minutes,
    redById,
    redMinutes,
    quiet: quietBuckets,
    span,
    coverage: buckets.length ? Math.min(100, Math.round((buckets.length / Math.max(1, span)) * 100)) : 0,
    observed: buckets.length,
  }
}

export function getAlertKey(alert: OfficialAlert) {
  return `${normalizeLocation(alert.location)}|${normalizeLocation(alert.type)}|${normalizeLocation(alert.alertLevel ?? '')}`
}

export function isAirAlert(alert: OfficialAlert) {
  return normalizeLocation(alert.type).includes('повітряна тривога')
}

// Джерело віддає тип українською підписом, тому колір мапи прив’язуємо до нього,
// а не до коду: так знімок гілки feed не потребує нової форми даних.
export function getThreatKind(alert: OfficialAlert): ThreatKind {
  const type = normalizeLocation(alert.type)
  if (type.includes('артобстріл')) return 'artillery'
  if (type.includes('вуличні бої')) return 'urban'
  if (type.includes('хімічн')) return 'chemical'
  if (type.includes('радіаційн')) return 'radiation'
  if (type.includes('повітряна тривога')) return 'air'
  return 'other'
}

const regionIdByLocation = new Map<string, string>(
  regions.flatMap((region): [string, string][] => [
    [normalizeLocation(region.title), region.id],
    [normalizeLocation(region.reportTitle), region.id],
  ]),
)

function getAlertRegionId(alert: OfficialAlert) {
  return regionIdByLocation.get(normalizeLocation(alert.region || alert.location))
    ?? regionIdByLocation.get(normalizeLocation(alert.location))
}

// Контури районів (після реформи 2020) та індекси назв: стріч оголошує тривогу
// іменем району або територіальної громади, тож мапа фарбує конкретну частину
// області, а не всю область, коли вдалося зіставити назву з контуром.
// 660 КБ геометрії завантажуються окремим чанком після першого фарбування мапи.
export function raionBaseName(normalized: string) {
  return normalized
    .replace(/ район$/, '')
    .replace(/ (територіальна |міська |селищна |сільська )?громада$/, '')
    .replace(/ськ(ий|а|е|і)$/, 'ськ')
}

type RaionIndex = {
  raionsByRegionId: Map<string, RaionShape[]>
  findRaionShape: (regionId: string, location: string) => RaionShape | null
}

export type MapMode = 'fill' | 'dots' | 'heat'

export const mapModeKeys: Record<MapMode, MessageKey> = { fill: 'settings.mapFill', dots: 'settings.mapDots', heat: 'settings.mapHeat' }

export function normalizeMapMode(stored: string): MapMode {
  return stored === 'dots' || stored === 'heat' ? stored : 'fill'
}

export function nextMapMode(mode: MapMode): MapMode {
  if (mode === 'heat') return 'fill'
  return mode === 'dots' ? 'fill' : 'dots'
}

export function buildRaionIndex(shapes: RaionShape[]): RaionIndex {
  const raionsByRegionId = new Map<string, RaionShape[]>()
  const raionByNormalName = new Map<string, RaionShape>()
  const raionBaseByShape = new Map<RaionShape, string>()

  for (const shape of shapes) {
    const norm = normalizeLocation(shape.name)
    raionByNormalName.set(norm, shape)
    raionBaseByShape.set(shape, raionBaseName(norm))
    const list = raionsByRegionId.get(shape.id)
    if (list) list.push(shape)
    else raionsByRegionId.set(shape.id, [shape])
  }

  const findRaionShape = (regionId: string, location: string) => {
    const norm = normalizeLocation(location)
    const direct = raionByNormalName.get(norm)
    if (direct) return direct
    // Назва знімка буває вже «згорнутою» (Лубенськ): порівнюємо бази без
    // раннього виходу, інакше такий збіг ніколи не знайшов би форму району.
    const base = raionBaseName(norm)
    for (const shape of raionsByRegionId.get(regionId) ?? []) {
      if (raionBaseByShape.get(shape) === base) return shape
    }
    return null
  }

  return { raionsByRegionId, findRaionShape }
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const stored = window.localStorage.getItem(key)
    return stored ? JSON.parse(stored) as T : fallback
  } catch {
    return fallback
  }
}

function writeStored(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return
  }
}

let alertAudioContext: AudioContext | null = null

export type SoundTone = 'classic' | 'rising' | 'urgent'

export function normalizeSoundTone(stored: string): SoundTone {
  return stored === 'rising' || stored === 'urgent' ? stored : 'classic'
}

const toneKeys: Record<SoundTone, MessageKey> = {
  classic: 'settings.toneClassic',
  rising: 'settings.toneRising',
  urgent: 'settings.toneUrgent',
}

// Ноти сигналу: класичне «вгору-вниз», висхідна тріоль і тривожний подвійний пульс.
export function toneFrequencies(tone: SoundTone): number[] {
  if (tone === 'rising') return [523, 659, 784]
  if (tone === 'urgent') return [1046, 784, 1046, 784]
  return [880, 660]
}

function playAlertTone(tone: SoundTone) {
  try {
    alertAudioContext ??= new AudioContext()
    const context = alertAudioContext
    if (context.state === 'suspended') void context.resume()

    const step = tone === 'urgent' ? 0.14 : 0.2
    for (const [index, frequency] of toneFrequencies(tone).entries()) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const from = context.currentTime + index * step

      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, from)
      gain.gain.exponentialRampToValueAtTime(0.12, from + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, from + 0.17)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(from)
      oscillator.stop(from + 0.18)
    }
  } catch {
    return
  }
}

function vibrateDevice(pattern: number[]) {
  const vibrate = (navigator as Navigator & { vibrate?: (pattern: number[]) => boolean }).vibrate
  vibrate?.call(navigator, pattern)
}

function notifyAboutThreats(alerts: OfficialAlert[], soundEnabled: boolean, notificationsEnabled: boolean, lang: Language, tone: SoundTone) {
  if (soundEnabled) {
    playAlertTone(tone)
    vibrateDevice([200, 90, 200])
  }

  if (!notificationsEnabled || !('Notification' in window) || Notification.permission !== 'granted') return

  const locationLabel = (alert: OfficialAlert) => {
    const regionId = getAlertRegionId(alert)
    if (!regionId) return alert.location
    const oblast = regionTitle(lang, regionId, regions.find((region) => region.id === regionId)?.title ?? alert.location)
    return getAlertScope(alert) === 'raion' && normalizeLocation(alert.location) !== normalizeLocation(oblast)
      ? `${oblast} · ${alert.location}`
      : oblast
  }
  const levelLabel = (alert: OfficialAlert) => `${translate(lang, getAlertLevel(alert) === 'yellow' ? 'levelWord.yellow' : 'levelWord.red')} ${translate(lang, 'level.word')}`

  const [first, ...rest] = alerts
  const summary = translate(lang, 'notify.summary', {
    location: locationLabel(first),
    type: alertTypeLabel(lang, first.type),
    level: levelLabel(first),
  })
  new Notification(rest.length ? translate(lang, 'notify.newCount', { count: alerts.length }) : translate(lang, 'notify.threat', { location: locationLabel(first) }), {
    body: rest.length ? `${summary}\n${translate(lang, 'notify.more', { count: rest.length })}` : summary,
    tag: 'alert-map-new-threats',
  })
}

function readInitialRegion() {
  const regionId = new URLSearchParams(window.location.search).get('region')
  if (regionId && regions.some((region) => region.id === regionId)) return regionId
  // Без ?region, але з ?raion усе одно відкриваємо область із цим районом.
  return readInitialRaion()?.regionId ?? null
}

// Глибоке посилання: «raion=відбір:Назва» відновлює сфокусований район після відкриття.
function readInitialRaion(): { regionId: string; name: string } | null {
  const raw = new URLSearchParams(window.location.search).get('raion')
  if (!raw) return null
  const [regionId, ...nameParts] = raw.split(':')
  const name = nameParts.join(':')
  if (!regionId || !name || !regions.some((region) => region.id === regionId)) return null
  return { regionId, name }
}

function readInitialFilters(): { type: TypeFilter; region: RegionFilter } {
  const params = new URLSearchParams(window.location.search)
  const type = params.get('tf')
  const region = params.get('rf')
  return {
    type: type === 'air' || type === 'other' ? type : 'all',
    region: region === 'active' || region === 'favorite' ? region : 'all',
  }
}

function readInitialThemeMode(): ThemeMode {
  const fromUrl = new URLSearchParams(window.location.search).get('theme')
  if (fromUrl === 'light' || fromUrl === 'dark') return fromUrl
  const stored = readStored<ThemeMode | null>('alert-map-theme-mode', null)
  if (stored === 'light' || stored === 'dark' || stored === 'auto') return stored
  // Класичний ключ зберігався до появи режиму «авто»: поважаємо ручний вибір старих користувачів.
  const legacy = readStored<Theme | null>('alert-map-theme', null)
  if (legacy === 'light' || legacy === 'dark') return legacy
  return 'auto'
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

// Лічильник тікає окремо від App: інакше щосекунди перемальовувалася б уся мапа.
function FreshnessClock({ lang, updatedAt, lastPollAt, intervalMs, live }: {
  lang: Language
  updatedAt: Date | null
  lastPollAt: number
  intervalMs: number
  live: boolean
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  if (!updatedAt) {
    return (
      <div className="sync-time">
        <Clock3 size={15} />
        <span>{translate(lang, 'banner.waiting')}</span>
      </div>
    )
  }

  return (
    <div className="sync-time">
      <Clock3 size={15} />
      {live ? (
        // У режимі «Наживо» не обіцяємо майбутню перевірку: мапа вже малює зміну
        // одразу, як тільки джерело видає новий знімок.
        <span>{translate(lang, 'sync.receivedShort', { time: formatClock(lang, updatedAt.toISOString()) })}</span>
      ) : (
        <span>{translate(lang, 'sync.received', {
          time: formatClock(lang, updatedAt.toISOString()),
          age: formatAge(lang, (now - updatedAt.getTime()) / 1000),
        })}</span>
      )}
      {live ? (
        <span className="sync-live" title={translate(lang, 'sync.liveHint')}>
          <i />
          {translate(lang, 'sync.live')}
        </span>
      ) : (
        <span className="sync-countdown" title={translate(lang, 'sync.nextHint')}>
          {translate(lang, 'sync.next', { seconds: Math.max(0, Math.ceil((lastPollAt + intervalMs - now) / 1000)) })}
        </span>
      )}
    </div>
  )
}

// Годинний графік: по одній парі стовпчиків на хвилинний знімок. Проміжки між
// стовпчиками показують, що публікація пропадала, а не що тривог не було.
function HourlySparkline({ samples, lang }: { samples: HourlySample[]; lang: Language }) {
  const latestMinute = samples.length ? samples[samples.length - 1].minute : 0
  const firstMinute = samples.length ? Math.max(latestMinute - hourlyBucketCount + 1, samples[0].minute) : 0
  // Поки знімків менше за годину, вікно звужується до того, що реально є: інакше
  // графік виглядав би порожнім ціну першої години після запуску сторінки.
  const span = Math.max(1, latestMinute - firstMinute + 1)
  const peak = Math.max(1, ...samples.map((sample) => sample.active))
  const slot = 100 / span
  const barWidth = Math.min(slot * 0.72, 8)

  return (
    <svg className="hourly-spark" viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label={translate(lang, 'spark.aria')}>
      {samples.filter((sample) => sample.minute >= firstMinute).map((sample) => {
        const x = Math.min((sample.minute - firstMinute) * slot, 100 - barWidth)
        const redHeight = (sample.red / peak) * 24
        const yellowHeight = ((sample.active - sample.red) / peak) * 24

        return (
          <g key={sample.minute}>
            {redHeight > 0 && <rect className="spark-red" x={x} y={24 - redHeight} width={barWidth} height={redHeight} />}
            {yellowHeight > 0 && <rect className="spark-yellow" x={x} y={24 - redHeight - yellowHeight} width={barWidth} height={yellowHeight} />}
          </g>
        )
      })}
    </svg>
  )
}

// Добовий графік: по одному стовпчику на п'ятихвилинний кошик. Порожній стовпчик —
// це спокій, а сірий — прогалина в даних; показувати їх однаково було б брехнею.
function DayHistoryChart({ buckets, currentMinute, lang }: { buckets: DayBucket[]; currentMinute: number; lang: Language }) {
  const firstMinute = currentMinute - dayBucketCount + 1
  const byMinute = new Map(buckets.map((bucket) => [bucket.minute, bucket]))
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.active.length))
  const slots = []

  for (let minute = firstMinute; minute <= currentMinute; minute += 1) {
    const bucket = byMinute.get(minute)
    const x = minute - firstMinute

    if (!bucket) {
      slots.push(<rect key={`gap-${minute}`} className="day-gap" x={x} y={0} width={1} height={60} />)
      continue
    }

    const redHeight = (bucket.red.length / peak) * 58
    const yellowHeight = ((bucket.active.length - bucket.red.length) / peak) * 58
    slots.push(
      <g key={minute}>
        <rect className="day-base" x={x} y={0} width={1} height={60} />
        {redHeight > 0 && <rect className="spark-red" x={x} y={60 - redHeight} width={0.86} height={redHeight} />}
        {yellowHeight > 0 && <rect className="spark-yellow" x={x} y={60 - redHeight - yellowHeight} width={0.86} height={yellowHeight} />}
      </g>,
    )
  }

  return (
    <svg className="day-chart" viewBox={`0 0 ${dayBucketCount} 60`} preserveAspectRatio="none" role="img" aria-label={translate(lang, 'day.aria')}>
      {slots}
    </svg>
  )
}

function App() {
  const { lang, setLang, t } = useI18n()
  const [cachedFeed] = useState(readCachedFeed)
  const [alerts, setAlerts] = useState<OfficialAlert[]>(() => (cachedFeed?.alerts ?? [])
    .filter((alert) => getAlertRegionId(alert) !== undefined))
  const [feedSource, setFeedSource] = useState(cachedFeed?.source ?? '')
  const [connection, setConnection] = useState<ConnectionState>('loading')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(() => (cachedFeed ? new Date(cachedFeed.fetchedAt) : null))
  const [isFresh, setIsFresh] = useState(() => !cachedFeed ||
    Date.now() - new Date(cachedFeed.fetchedAt).getTime() < staleAfterMs)
  const [fromCache, setFromCache] = useState(() => Boolean(cachedFeed))
  const [channelLog, setChannelLog] = useState<ChannelEntry[]>([])
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(readInitialRegion)
  const [focusRequest, setFocusRequest] = useState<{ regionId: string; token: number } | null>(null)
  const focusSequence = useRef(0)
  const [themeMode, setThemeMode] = useState<ThemeMode>(readInitialThemeMode)
  const [palette, setPalette] = useState<PaletteMode>(() => (readStored<string>('alert-map-palette', 'default') === 'cb' ? 'cb' : 'default'))
  const [systemDark, setSystemDark] = useState(systemPrefersDark)
  const theme: Theme = themeMode === 'auto' ? (systemDark ? 'dark' : 'light') : themeMode
  const [toastQueue, setToastQueue] = useState<{ id: string; events: ToastEvent[] }[]>([])
  const [savedViews, setSavedViews] = useState<SavedView[]>(() => readStored<SavedView[]>('alert-map-views', []))
  const [viewName, setViewName] = useState('')
  const [clearedAt, setClearedAt] = useState<Record<string, number>>({})
  const [pulse, setPulse] = useState<Pulse>({ token: 0, items: [] })
  const [lastPollAt, setLastPollAt] = useState(() => Date.now())
  const [hourlySamples, setHourlySamples] = useState<HourlySample[]>(() => readStored<HourlySample[]>('alert-map-hourly', []))
  const [regionHistory, setRegionHistory] = useState<Record<string, HourlySample[]>>(
    () => readStored<Record<string, HourlySample[]>>('alert-map-region-hourly', {}),
  )
  const [dayHistory, setDayHistory] = useState<DayBucket[]>(() => readStored<DayBucket[]>(dayHistoryKey, []))
  const [weekTotals, setWeekTotals] = useState<Record<string, { active: number; red: number }>>(
    () => readStored('alert-map-week-totals', {}),
  )
  const [copied, setCopied] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [mapFullscreen, setMapFullscreen] = useState(false)
  const [mapMode, setMapMode] = useState<MapMode>(() => normalizeMapMode(readStored<string>('alert-map-map-mode', 'fill')))
  const [compareIds, setCompareIds] = useState<string[]>(() => readStored<string[]>('alert-map-compare', []))
  const [timeZone, setTimeZone] = useState<'utc' | 'local'>(() => (readStored<string>('alert-map-timezone', 'utc') === 'local' ? 'local' : 'utc'))
  const [density, setDensity] = useState<DensityMode>(() => (readStored<string>('alert-map-density', 'comfort') === 'compact' ? 'compact' : 'comfort'))
  const [highContrast, setHighContrast] = useState(() => readStored('alert-map-contrast', false))
  const [replayMinute, setReplayMinute] = useState<number | null>(null)
  const [historyExpanded, setHistoryExpanded] = useState(false)
  const [logFilter, setLogFilter] = useState<ActivityLogFilter>('all')
  const [logQuery, setLogQuery] = useState('')
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const settingsCloseRef = useRef<HTMLButtonElement>(null)
  const shortcutsCloseRef = useRef<HTMLButtonElement>(null)
  const [imageState, setImageState] = useState<'idle' | 'busy' | 'error'>('idle')
  const [tickAt, setTickAt] = useState(() => Date.now())
  const [clockAt, setClockAt] = useState(() => Date.now())
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const regionListRef = useRef<HTMLDivElement>(null)
  // Typeahead: назви оновлюються щорендеру, буфер клавіш живе тут само.
  const typeaheadRef = useRef({ titles: [] as string[], ids: [] as string[], buffer: '', at: 0, lastIndex: -1 })
  const [focusedRaion, setFocusedRaion] = useState<{ regionId: string; name: string } | null>(readInitialRaion)
  const [initialFilters] = useState(readInitialFilters)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(initialFilters.type)
  const [regionFilter, setRegionFilter] = useState<RegionFilter>(initialFilters.region)
  const [regionSort, setRegionSort] = useState<RegionSort>(() => {
    const stored = readStored<string>('alert-map-region-sort', 'severity')
    return stored === 'danger' || stored === 'longest' || stored === 'name' ? stored : 'severity'
  })
  const [updateMode, setUpdateMode] = useState<UpdateMode>(() => (
    readStored<UpdateMode>('alert-map-update-mode-v2', 'poll') === 'live' ? 'live' : 'poll'
  ))
  const [favorites, setFavorites] = useState<string[]>(() => readStored('alert-map-favorites', []))
  const [favNotes, setFavNotes] = useState<Record<string, string>>(() => readStored<Record<string, string>>('alert-map-fav-notes', {}))
  const [activityHistory, setActivityHistory] = useState<ActivityEvent[]>(() => readStored('alert-map-history', []))
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => readStored('alert-map-notifications', false) && 'Notification' in window && Notification.permission === 'granted',
  )
  const [notifyFavoritesOnly, setNotifyFavoritesOnly] = useState(() => readStored('alert-map-notify-favorites-only', false))
  const [notifySound, setNotifySound] = useState(() => readStored('alert-map-notify-sound', true))
  const [notifyTone, setNotifyTone] = useState<SoundTone>(() => normalizeSoundTone(readStored<string>('alert-map-notify-tone', 'classic')))
  const [notifyQuiet, setNotifyQuiet] = useState(() => readStored('alert-map-notify-quiet', false))
  const [quietRange, setQuietRange] = useState<{ from: number; to: number }>(() => {
    const stored = readStored<number[]>('alert-map-quiet-range', [23, 7])
    return { from: clampHour(stored[0] ?? 23), to: clampHour(stored[1] ?? 7) }
  })
  const previousAlerts = useRef<Map<string, OfficialAlert> | null>(null)
  const previousStates = useRef<Record<string, RegionVisual> | null>(null)
  const notifySettings = useRef({ favoritesOnly: notifyFavoritesOnly, sound: notifySound, tone: notifyTone, quiet: notifyQuiet, favorites, lang, quietRange })
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine)
  // Районна геометрія довантажується у фон: до її появи мапа працює цілими областями.
  const [raionIndex, setRaionIndex] = useState<RaionIndex | null>(null)

  useEffect(() => {
    let alive = true
    void import('./ukraine-raion-shapes').then((module) => {
      if (alive) setRaionIndex(buildRaionIndex(module.raionShapes))
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    notifySettings.current = { favoritesOnly: notifyFavoritesOnly, sound: notifySound, tone: notifyTone, quiet: notifyQuiet, quietRange, favorites, lang }
  }, [notifyFavoritesOnly, notifySound, notifyTone, notifyQuiet, favorites, lang, quietRange])

  useEffect(() => {
    document.title = t('app.title')
  }, [t])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    writeStored('alert-map-theme', theme)
    writeStored('alert-map-theme-mode', themeMode)
    // Смартфон малює статус-бар у колір теми: інакше темна мапа починається білою смугою.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColors[theme])
  }, [theme, themeMode])

  useEffect(() => {
    if (palette === 'cb') document.documentElement.dataset.palette = 'cb'
    else delete document.documentElement.dataset.palette
    writeStored('alert-map-palette', palette)
  }, [palette])

  useEffect(() => {
    if (density === 'compact') document.documentElement.dataset.density = 'compact'
    else delete document.documentElement.dataset.density
    writeStored('alert-map-density', density)
  }, [density])

  useEffect(() => {
    if (highContrast) document.documentElement.dataset.contrast = 'high'
    else delete document.documentElement.dataset.contrast
    writeStored('alert-map-contrast', highContrast)
  }, [highContrast])

  // Модалка забирає фокус на кнопці закриття: Escape та Tab одразу працюють у діалозі.
  useEffect(() => {
    if (shortcutsOpen) shortcutsCloseRef.current?.focus()
  }, [shortcutsOpen])

  useEffect(() => {
    if (settingsOpen) settingsCloseRef.current?.focus()
  }, [settingsOpen])

  // У режимі «авто» тема реагує на системну навіть без перезавантаження сторінки.
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  // Браузер сам вирішує, коли показувати кнопку встановлення; його пропозицію треба
  // перехопити до події, інакше вона зникає й кнопка не з'явиться ніколи.
  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const onInstalled = () => setInstallPrompt(null)
    const onOnline = () => setIsOffline(false)
    const onOffline = () => setIsOffline(true)

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (selectedId) params.set('region', selectedId)
    else params.delete('region')
    if (focusedRaion) params.set('raion', `${focusedRaion.regionId}:${focusedRaion.name}`)
    else params.delete('raion')
    if (typeFilter !== 'all') params.set('tf', typeFilter)
    else params.delete('tf')
    if (regionFilter !== 'all') params.set('rf', regionFilter)
    else params.delete('rf')
    params.set('lang', lang)
    params.set('theme', theme)
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`)
  }, [selectedId, lang, theme, focusedRaion, typeFilter, regionFilter])

  useEffect(() => {
    if (!toastQueue.length) return
    const timer = window.setTimeout(() => setToastQueue((current) => current.slice(0, -1)), 9000)
    return () => window.clearTimeout(timer)
  }, [toastQueue])

  // Тривалість тривог показуємо від часу джерела, тож перемальовуємо її періодично.
  useEffect(() => {
    const timer = window.setInterval(() => setTickAt(Date.now()), 30_000)
    const clock = window.setInterval(() => setClockAt(Date.now()), 1_000)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(clock)
    }
  }, [])

  const applyFeed = useCallback(({ feed, fromCache, misses }: FeedReadResult) => {
    // Показуємо лише області, які є на мапі: Севастополь та інші окремі міста сюди не входять.
    const feedAlerts = feed.alerts.filter((alert) => getAlertRegionId(alert) !== undefined)
    const currentAlerts = new Map(feedAlerts.map((alert) => [getAlertKey(alert), alert]))
    const currentKeys = new Set(currentAlerts.keys())
    const previous = previousAlerts.current

    if (previous && !fromCache) {
      const newAlerts = feedAlerts.filter((alert) => !previous.has(getAlertKey(alert)))
      const endedAlerts = [...previous.values()].filter((alert) => !currentKeys.has(getAlertKey(alert)))
      // Підвищення рівня (жовтий→червоний) змінює ключ, тож та сама тривога
      // потрапляла і в «нові», і у «відбій» — у тості вона показується лише як нова.
      const alertIdentity = (alert: OfficialAlert) => `${normalizeLocation(alert.location)}|${normalizeLocation(alert.type)}`
      const escalated = new Set(newAlerts.map(alertIdentity))
      const endedReal = endedAlerts.filter((alert) => !escalated.has(alertIdentity(alert)))
      const now = new Date().toISOString()
      const events: ActivityEvent[] = [
        ...newAlerts.map((alert, index) => ({ id: `new-${now}-${index}`, action: 'new' as const, alert, at: now })),
        ...endedReal.map((alert, index) => ({ id: `ended-${now}-${index}`, action: 'ended' as const, alert, at: now })),
      ]

      const { favoritesOnly, sound, tone: notifyTone, quiet: quietOn, quietRange: quietRangeNow, favorites: favoriteIds, lang: notificationLang } = notifySettings.current
      // Тихі години: історія поповнюється, але тостів, звуку та пушів немає.
      const quietNow = quietOn && isQuietHour(Date.now(), quietRangeNow.from, quietRangeNow.to)

      if (events.length) {
        setActivityHistory((current) => [...events, ...current].slice(0, 300))
        if (!quietNow) setToastQueue((current) => pushToast(current, { id: now, events: events.slice(0, 4) }))
      }
      const scopedThreats = favoritesOnly
        ? newAlerts.filter((alert) => {
            const regionId = getAlertRegionId(alert)
            return regionId !== undefined && favoriteIds.includes(regionId)
          })
        : newAlerts

      if (scopedThreats.length && !quietNow) notifyAboutThreats(scopedThreats, sound, notificationsEnabled, notificationLang, notifyTone)
    }

    previousAlerts.current = currentAlerts
    setAlerts(feedAlerts)
    setFeedSource(feed.source)
    setFromCache(fromCache)
    setChannelLog((current) => [...current, {
      at: Date.now(),
      stamp: minuteStampOf(feed.fetchedAt),
      misses,
      fromCache,
      ok: true,
    }].slice(-channelLogLimit))
    const snapshotAt = new Date(feed.fetchedAt)
    setUpdatedAt(snapshotAt)
    setIsFresh(Date.now() - snapshotAt.getTime() < staleAfterMs)
    setConnection(fromCache ? 'error' : 'live')

    // Годинний графік будуємо з часу самого знімка: пропущена хвилина публікації має
    // лишити прогалину, а не виглядати як спокійне небо.
    const sampleMinute = Math.floor(snapshotAt.getTime() / 60_000)
    setHourlySamples((current) => appendHourlySample(
      current,
      { minute: sampleMinute, ...snapshotCounts(feedAlerts) },
    ))
    setDayHistory((current) => appendDayBucket(current, {
      minute: Math.floor(snapshotAt.getTime() / dayBucketMs),
      ...daySnapshot(feedAlerts),
    }))
    // Той самий знімок дає й погодинну історію по кожній області: панель області
    // показує власний спарклайн, а не лише загальнодержавний.
    const perRegion = new Map<string, { active: number; red: number }>()
    for (const alert of feedAlerts) {
      const regionId = getAlertRegionId(alert)
      if (!regionId) continue
      const acc = perRegion.get(regionId) ?? { active: 0, red: 0 }
      acc.active += 1
      if (getAlertLevel(alert) === 'red') acc.red += 1
      perRegion.set(regionId, acc)
    }
    setRegionHistory((current) => {
      const next: Record<string, HourlySample[]> = {}
      for (const region of regions) {
        const counts = perRegion.get(region.id) ?? { active: 0, red: 0 }
        next[region.id] = appendHourlySample(current[region.id] ?? [], { minute: sampleMinute, ...counts })
      }
      return next
    })
  }, [notificationsEnabled])

  const refresh = useCallback(async () => {
    setIsRefreshing(true)
    setLastPollAt(Date.now())

    try {
      applyFeed(await readFeedSnapshot())
    } catch (error) {
      setConnection('error')
      setChannelLog((current) => [...current, {
        at: Date.now(),
        stamp: '--:--',
        misses: (error as { misses?: string[] }).misses ?? [],
        fromCache: false,
        ok: false,
      }].slice(-channelLogLimit))
    } finally {
      setIsRefreshing(false)
    }
  }, [applyFeed])

  // Опитування нічого не змінює на джерелі: воно лише перевіряє, чи з'явився новий
  // хвилинний знімок. «Наживо» питає частіше, щоб мапа реагувала в перші секунди.
  useEffect(() => {
    const interval = updateMode === 'live' ? livePollIntervalMs : pollIntervalMs
    const initialRefresh = window.setTimeout(() => void refresh(), 0)
    const intervalId = window.setInterval(() => void refresh(), interval)
    return () => {
      window.clearTimeout(initialRefresh)
      window.clearInterval(intervalId)
    }
  }, [refresh, updateMode])

  useEffect(() => writeStored('alert-map-favorites', favorites), [favorites])
  useEffect(() => writeStored('alert-map-fav-notes', favNotes), [favNotes])
  useEffect(() => writeStored('alert-map-history', activityHistory), [activityHistory])
  useEffect(() => writeStored('alert-map-notifications', notificationsEnabled), [notificationsEnabled])
  useEffect(() => writeStored('alert-map-notify-favorites-only', notifyFavoritesOnly), [notifyFavoritesOnly])
  useEffect(() => writeStored('alert-map-notify-sound', notifySound), [notifySound])
  useEffect(() => writeStored('alert-map-notify-tone', notifyTone), [notifyTone])
  useEffect(() => writeStored('alert-map-notify-quiet', notifyQuiet), [notifyQuiet])
  useEffect(() => writeStored('alert-map-quiet-range', [quietRange.from, quietRange.to]), [quietRange])
  useEffect(() => writeStored('alert-map-views', savedViews), [savedViews])

  const captureView = () => {
    const name = viewName.trim().slice(0, 24)
    if (!name) return
    setSavedViews((current) => saveViewInto(current, {
      name,
      typeFilter,
      regionFilter,
      mapMode,
      palette,
      density,
      timeZone,
    }))
    setViewName('')
  }

  const applyView = (view: SavedView) => {
    setTypeFilter(view.typeFilter as TypeFilter)
    setRegionFilter(view.regionFilter as RegionFilter)
    setMapMode(view.mapMode)
    setPalette(view.palette)
    setDensity(view.density)
    setTimeZone(view.timeZone)
  }
  useEffect(() => writeStored('alert-map-region-sort', regionSort), [regionSort])
  useEffect(() => writeStored('alert-map-update-mode-v2', updateMode), [updateMode])
  useEffect(() => writeStored('alert-map-hourly', hourlySamples), [hourlySamples])
  useEffect(() => writeStored('alert-map-region-hourly', regionHistory), [regionHistory])
  useEffect(() => writeStored(dayHistoryKey, dayHistory), [dayHistory])
  useEffect(() => writeStored('alert-map-week-totals', weekTotals), [weekTotals])
  useEffect(() => writeStored('alert-map-map-mode', mapMode), [mapMode])
  useEffect(() => writeStored('alert-map-compare', compareIds), [compareIds])
  useEffect(() => writeStored('alert-map-timezone', timeZone), [timeZone])
  useEffect(() => {
    if (!dayHistory.length) return
    const day = utcDayOf(new Date(dayHistory[dayHistory.length - 1].minute * dayBucketMs))
    setWeekTotals((current) => upsertWeekTotal(current, day, dayTotals(dayHistory)))
  }, [dayHistory])

  const typeFilteredAlerts = alerts.filter((alert) => {
    if (typeFilter === 'air') return isAirAlert(alert)
    if (typeFilter === 'other') return !isAirAlert(alert)
    return true
  })
  const summaries = updatedAt ? summarizeRegions(typeFilteredAlerts) : {}
  const topRaionList = useMemo(() => topRaions(typeFilteredAlerts, 5), [typeFilteredAlerts])
  const statuses = Object.fromEntries(
    regions.map((region): [string, AlertState] => {
      if (!updatedAt) return [region.id, 'unknown']
      const summary = summaries[region.id]
      const state: AlertState = summary?.wholeLevel
        ? 'active'
        : summary?.partialLevel
          ? 'partial'
          : 'clear'
      return [region.id, state]
    }),
  ) as Record<string, AlertState>
  const regionLevels = Object.fromEntries(
    regions.flatMap((region): [string, ThreatLevel][] => {
      const summary = summaries[region.id]
      if (!summary) return []
      const level = summary.wholeLevel && summary.partialLevel
        ? worstLevel(summary.wholeLevel, summary.partialLevel)
        : summary.wholeLevel ?? summary.partialLevel
      return level ? [[region.id, level]] : []
    }),
  ) as Record<string, ThreatLevel>
  // Колір області визначає найважливіша з присутніх загроз: повітряна тривога майже
  // скрізь супровідна, тому артобстріл чи хімічна загроза перекривають її барвою.
  const regionKinds = Object.fromEntries(
    regions.flatMap((region): [string, ThreatKind][] => {
      const summary = summaries[region.id]
      const threats = [summary?.wholeThreat, summary?.partialThreat]
      const alerted = threats.filter((threat): threat is Threat => Boolean(threat))
      if (!alerted.length) return []
      const dominant = alerted.reduce((best, threat) => (kindPriority[threat.kind] > kindPriority[best.kind] ? threat : best))
      return [[region.id, dominant.kind]]
    }),
  ) as Record<string, ThreatKind>
  const partialCounts = Object.fromEntries(
    regions.flatMap((region): [string, number][] => {
      const count = summaries[region.id]?.raions.length ?? 0
      return count ? [[region.id, count]] : []
    }),
  ) as Record<string, number>
  // Базовий шар мапи — райони: малюємо всі контури області, а не лише ті, де тривога.
  // Спокійні райони лишаються прозорими (крізь них видно сіру область), а район під
  // тривогою дістає барву найгіршої загрози в ньому. Область цілком під тривогою —
  // тривають усі її райони.
  const raionOverlays = Object.fromEntries(
    regions.flatMap((region): [string, RaionOverlay][] => {
      const shapes = raionIndex?.raionsByRegionId.get(region.id)
      if (!raionIndex || !shapes?.length) return []
      const summary = summaries[region.id]
      const byShape = new Map<RaionShape, Threat>()
      if (summary?.wholeThreat) {
        for (const shape of shapes) byShape.set(shape, summary.wholeThreat)
      }
      let matched = 0
      for (const alert of summary?.raions ?? []) {
        const shape = raionIndex.findRaionShape(region.id, alert.location)
        if (!shape) continue
        matched += 1
        byShape.set(shape, worstThreat(byShape.get(shape), alert))
      }
      const unmatched = Boolean(summary?.partialLevel) && matched < (summary?.raions.length ?? 0)
      return [[region.id, {
        tiles: shapes.map((shape) => {
          const threat = byShape.get(shape)
          return { name: shape.name, d: shape.d, level: threat?.level ?? null, kind: threat?.kind ?? null }
        }),
        unmatched,
      }]]
    }),
  ) as Record<string, RaionOverlay>
  // «Відбій» тримаємо деякий час після зняття тривоги: так видно, що область щойно
  // відійшла, а не просто не має даних. Ті самі зміни дають імпульс на мапі.
  useEffect(() => {
    const current = Object.fromEntries(regions.map((region): [string, RegionVisual] => (
      [region.id, {
        state: statuses[region.id] ?? 'unknown',
        level: regionLevels[region.id] ?? null,
        kind: regionKinds[region.id] ?? null,
      }]
    ))) as Record<string, RegionVisual>
    const previous = previousStates.current
    previousStates.current = current
    if (!previous) return

    const alerted = (state: AlertState) => state === 'active' || state === 'partial'
    // Перший знімок не є зміною: без «unknown» у порівнянні мапа не спалахує кільцями
    // одразу після завантаження.
    const changed = regions.filter((region) => previous[region.id].state !== 'unknown'
      && (previous[region.id].state !== current[region.id].state
        || previous[region.id].level !== current[region.id].level
        || previous[region.id].kind !== current[region.id].kind))
    if (!changed.length) return

    const stamp = Date.now()
    setPulse({
      token: stamp,
      items: changed.slice(0, pulseLimit).map((region) => ({
        regionId: region.id,
        level: current[region.id].level ?? 'yellow',
        kind: current[region.id].kind ?? 'air',
      })),
    })

    const ended = changed.filter((region) => alerted(previous[region.id].state) && current[region.id].state === 'clear')
    const realerted = changed.filter((region) => current[region.id].state !== 'clear' && previous[region.id].state !== current[region.id].state)
    if (!ended.length && !realerted.length) return

    setClearedAt((cleared) => {
      const next = { ...cleared }
      for (const region of realerted) delete next[region.id]
      for (const region of ended) next[region.id] = stamp
      return next
    })
  }, [statuses, regionLevels, regionKinds])

  const clearedIds = new Set(
    regions
      .filter((region) => statuses[region.id] === 'clear' && tickAt - (clearedAt[region.id] ?? 0) < CLEARED_NOTICE_MS)
      .map((region) => region.id),
  )
  const visualStateOf = (regionId: string) => (clearedIds.has(regionId) ? 'cleared' : statuses[regionId] ?? 'unknown')
  const replayBucket = replayMinute !== null ? dayHistory.find((bucket) => bucket.minute === replayMinute) ?? null : null
  const replay = replayBucket ? replayView(replayBucket) : null
  const replayLabels = useMemo(() => {
    const out: Record<string, string> = {}
    if (!replayBucket) return out
    for (const region of regions) {
      out[region.id] = !replayBucket.active.includes(region.id)
        ? t('status.clear')
        : `${translate(lang, replayBucket.red.includes(region.id) ? 'levelWord.red' : 'levelWord.yellow')} ${t('level.word')}`
    }
    return out
  }, [replayBucket, lang, t])
  const weekBars = useMemo(() => {
    const locale = lang === 'uk' ? 'uk-UA' : lang === 'pl' ? 'pl-PL' : 'en-US'
    const days = [6, 5, 4, 3, 2, 1, 0].map((back) => {
      const day = utcDayOf(new Date(tickAt - back * 86_400_000))
      const totals = weekTotals[day]
      const label = new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })
      return { day, label, active: totals?.active ?? 0, red: totals?.red ?? 0 }
    })
    const peak = Math.max(1, ...days.map((d) => d.active))
    return days.map((d) => ({
      ...d,
      redPercent: (d.red / peak) * 100,
      yellowPercent: ((d.active - d.red) / peak) * 100,
    }))
  }, [weekTotals, tickAt, lang])
  const todayMinutes = dayTotals(dayHistory).active * 5
  const yesterdayDay = utcDayOf(new Date(tickAt - 86_400_000))
  const yesterdayMinutes = weekTotals[yesterdayDay] ? weekTotals[yesterdayDay].active * 5 : null
  const regionLabels = Object.fromEntries(
    regions.map((region) => {
      const state = statuses[region.id] ?? 'unknown'
      const level = regionLevels[region.id]
      const kind = regionKinds[region.id]
      const count = partialCounts[region.id]
      const threatLabel = level && kind !== 'air'
        ? `${t(kindKeys[kind ?? 'air'])} · ${t(levelKeys[level])}`
        : level ? t(levelKeys[level]) : ''
      const label = state === 'active'
        ? threatLabel || t(statusKeys[state])
        : state === 'partial' && count
          ? `${threatLabel || t('status.partial')} · ${count}`
          : clearedIds.has(region.id)
            ? t('status.cleared')
            : t(statusKeys[state])
      return [region.id, label]
    }),
  ) as Record<string, string>
  const raionAlertCount = typeFilteredAlerts.filter((alert) => getAlertScope(alert) === 'raion').length
  const activeCount = regions.filter((region) => statuses[region.id] === 'active' || statuses[region.id] === 'partial').length
  const trend = useMemo(() => trendDelta(hourlySamples), [hourlySamples])
  const redCount = Object.values(regionLevels).filter((level) => level === 'red').length
  const yellowCount = Object.values(regionLevels).filter((level) => level === 'yellow').length
  const partialRegionCount = Object.keys(partialCounts).length
  const airAlertCount = typeFilteredAlerts.filter(isAirAlert).length
  const otherThreatCount = typeFilteredAlerts.length - airAlertCount
  const { dangerById, ageById } = useMemo(() => {
    const oldestIso = new Map<string, string>()
    for (const alert of alerts) {
      const regionId = getAlertRegionId(alert)
      if (!regionId) continue
      const iso = alert.startedAtIso
      const current = oldestIso.get(regionId)
      if (iso && (!current || iso < current)) oldestIso.set(regionId, iso)
    }
    const scores: Record<string, number> = {}
    const ages: Record<string, number> = {}
    for (const region of regions) {
      const summary = summaries[region.id]
      if (!summary) {
        scores[region.id] = 0
        ages[region.id] = 0
        continue
      }
      let kind: ThreatKind | null = null
      for (const threat of [summary.wholeThreat, summary.partialThreat]) {
        if (threat && (!kind || kindPriority[threat.kind] > kindPriority[kind])) kind = threat.kind
      }
      const iso = oldestIso.get(region.id)
      const age = iso ? (tickAt - Date.parse(iso)) / 60_000 : 0
      ages[region.id] = age
      scores[region.id] = dangerScore(summary.wholeLevel ?? summary.partialLevel ?? null, kind, summary.raions.length, age)
    }
    return { dangerById: scores, ageById: ages }
  }, [alerts, summaries, tickAt])
  const printTop = topDangerEntries(dangerById)
  // Розбивка береться з повного потоку, щоб кнопки фільтра не «з’їдали» решту типів.
  const typeBreakdown = useMemo(() => {
    const counts = new Map<string, { n: number; kind: ThreatKind; isAir: boolean }>()
    for (const alert of alerts) {
      const label = alertTypeLabel(lang, alert.type)
      const prev = counts.get(label)
      if (prev) prev.n += 1
      else counts.set(label, { n: 1, kind: getThreatKind(alert), isAir: isAirAlert(alert) })
    }
    return [...counts.entries()].sort((left, right) => right[1].n - left[1].n || left[0].localeCompare(right[0], lang)).slice(0, 6)
  }, [alerts, lang])
  const selectedRegion = regions.find((region) => region.id === selectedId)
  const selectedAlerts = selectedRegion
    ? typeFilteredAlerts.filter((alert) => getAlertRegionId(alert) === selectedRegion.id && getAlertScope(alert) === 'oblast')
    : []
  const selectedRaions = selectedRegion ? summaries[selectedRegion.id]?.raions ?? [] : []
  const nearbyIds = selectedRegion ? nearestRegionIds(regionCentroids, selectedRegion.id, 4) : []
  const daySessions = useMemo(
    () => (selectedId ? alertSessions(dayHistory, selectedId) : []),
    [dayHistory, selectedId],
  )
  const sourceUrl = 'https://map.ukrainealarm.com/'
  const displayTitle = useCallback((region: Region) => regionTitle(lang, region.id, region.title), [lang])
  const mapRegions = useMemo(
    () => regions.map((region) => ({ ...region, title: regionTitle(lang, region.id, region.title) })),
    [lang],
  )
  const displayAlertLocation = useCallback((alert: OfficialAlert) => {
    const regionId = getAlertRegionId(alert)
    const region = regionId ? regions.find((item) => item.id === regionId) : undefined
    if (!region) return alert.location
    const oblast = regionTitle(lang, region.id, region.title)
    // Районні та міські назви з стрічки показуємо разом з областю: так «Сумська
    // область · Сумський район» не плутається з іншим районом тієї ж області.
    return getAlertScope(alert) === 'raion' && normalizeLocation(alert.location) !== normalizeLocation(region.title)
      ? `${oblast} · ${alert.location}`
      : oblast
  }, [lang])
  // Пошук знає й назви районів: ввів «Бучан» — бачиш Бучанський район і його область.
  const raionHits = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('uk')
    if (!raionIndex || query.length < 3) return []
    const hits: { regionId: string; name: string }[] = []
    for (const [regionId, shapes] of raionIndex.raionsByRegionId) {
      for (const shape of shapes) {
        if (normalizeLocation(shape.name).includes(query)) hits.push({ regionId, name: shape.name })
        if (hits.length >= 8) return hits
      }
    }
    return hits
  }, [search, raionIndex])
  // Перший прогін ефект пропускає: інакше він одразу знімав би район, відновлений з URL.
  const searchEffectPrimed = useRef(false)
  useEffect(() => {
    if (!searchEffectPrimed.current) {
      searchEffectPrimed.current = true
      return
    }
    setFocusedRaion(null)
  }, [search])
  const visibleRegions = [...regions]
    .filter((region) => {
      const state = statuses[region.id] ?? 'unknown'
      const matchesSearch = displayTitle(region).toLocaleLowerCase(lang).includes(search.trim().toLocaleLowerCase(lang))
        || region.title.toLocaleLowerCase('uk').includes(search.trim().toLocaleLowerCase('uk'))
        || raionHits.some((hit) => hit.regionId === region.id)
      const matchesStatus = regionFilter !== 'active' || state === 'active' || state === 'partial'
      const matchesFavorite = regionFilter !== 'favorite' || favorites.includes(region.id)
      return matchesSearch && matchesStatus && matchesFavorite
    })
    .sort((left, right) => {
      const leftStatus = statuses[left.id] ?? 'unknown'
      const rightStatus = statuses[right.id] ?? 'unknown'
      const leftRank = regionLevels[left.id] === 'yellow' ? 1 : 0
      const rightRank = regionLevels[right.id] === 'yellow' ? 1 : 0
      const byTitle = displayTitle(left).localeCompare(displayTitle(right), lang)
      if (regionSort === 'name') return byTitle
      if (regionSort === 'danger') return (dangerById[right.id] ?? 0) - (dangerById[left.id] ?? 0) || statusOrder[leftStatus] - statusOrder[rightStatus] || byTitle
      if (regionSort === 'longest') return (ageById[right.id] ?? 0) - (ageById[left.id] ?? 0) || statusOrder[leftStatus] - statusOrder[rightStatus] || byTitle
      return statusOrder[leftStatus] - statusOrder[rightStatus] || leftRank - rightRank || byTitle
    })

  const feedReady = connection === 'live'
  const pollInterval = updateMode === 'live' ? livePollIntervalMs : pollIntervalMs
  const recentEvents = activityHistory.slice(0, tickerLimit)
  const historyLocale = lang === 'uk' ? 'uk-UA' : lang === 'pl' ? 'pl-PL' : 'en-US'
  const filteredLog = useMemo(
    () => filterActivityEvents(
      activityHistory,
      logFilter,
      logQuery,
      (alert) => regionTitle(lang, getAlertRegionId(alert) ?? '', alert.region),
    ),
    [activityHistory, logFilter, logQuery, lang],
  )
  const historyGroups = useMemo(
    () => groupHistoryByDay(historyExpanded ? filteredLog : filteredLog.slice(0, 40), tickAt, historyLocale),
    [filteredLog, historyExpanded, tickAt, historyLocale],
  )

  const currentDayMinute = Math.floor(tickAt / dayBucketMs)
  const dayStats = useMemo(
    () => buildDayStats(dayHistory, regions.map((region) => region.id), currentDayMinute),
    [dayHistory, currentDayMinute],
  )
  const digest = digestCompare(todayMinutes, yesterdayMinutes)
  const digestTop = topMinutesEntry(dayStats.minutes)
  const digestText = digest === null
    ? t('digest.noBase')
    : digest.delta === 0
      ? t('digest.flat')
      : digest.percent === null
        ? `${digest.delta > 0 ? '+' : '-'}${formatMinutes(lang, Math.abs(digest.delta))}`
        : t(digest.delta > 0 ? 'digest.up' : 'digest.down', { n: Math.abs(digest.percent) })
  const compareRows = useMemo(() => compareIds.flatMap((id) => {
    const region = regions.find((item) => item.id === id)
    if (!region) return []
    return [{
      id,
      title: regionTitle(lang, region.id, region.title),
      state: clearedIds.has(id) ? 'cleared' : statuses[id] ?? 'unknown',
      level: regionLevels[id] ?? null,
      danger: dangerById[id] ?? 0,
      todayMinutes: dayStats.minutes[id] ?? 0,
      raions: summaries[id]?.raions.length ?? 0,
    }]
  }), [compareIds, lang, clearedIds, statuses, regionLevels, dangerById, dayStats, summaries])
  const tzOffset = timeZone === 'local' ? -new Date(tickAt).getTimezoneOffset() : 0
  const tzSuffix = timeZone === 'local' ? t('time.local') : 'UTC'
  const clockOffset = timeZone === 'local' ? -new Date(clockAt).getTimezoneOffset() : 0
  const dayRanking = useMemo(() => Object.entries(dayStats.minutes)
    .map(([id, minutes]) => ({ id, minutes, red: dayStats.redById[id] ?? 0 }))
    .filter((item) => item.minutes > 0)
    .sort((left, right) => right.minutes - left.minutes || right.red - left.red)
    .slice(0, 8), [dayStats])

  const showThreatBanner = feedReady && activeCount > 0
  const headline = connection === 'loading'
    ? t('headline.syncing')
    : connection === 'error'
      ? updatedAt ? t('headline.noConnection') : t('headline.fetchFailed')
      : activeCount > 0
        ? redCount
          ? t('headline.red', { count: redCount, regions: regionWord(lang, redCount, 'locative') })
          : yellowCount
            ? t('headline.yellow', { count: yellowCount, regions: regionWord(lang, yellowCount, 'locative') })
            : t('headline.partial', { count: activeCount, regions: regionWord(lang, activeCount, 'locative') })
        : t('headline.none')

  // Стан каналу рахуємо від віку знімка, а не від коду відповіді: fetch міг минути, а
  // дані на мапі вже мертві, і навпаки — кешований знімок свіжий, але канал не відповідає.
  const dataAgeMs = updatedAt ? Math.max(0, tickAt - updatedAt.getTime()) : 0
  const isSilentChannel = dataAgeMs >= reportAfterMs
  const isOtherUtcDay = Boolean(updatedAt && utcDayOf(updatedAt) !== utcDayOf(new Date(tickAt)))
  const hourEntries = channelLog.filter((entry) => entry.at >= tickAt - 3_600_000)
  const hourOk = hourEntries.filter((entry) => entry.ok && !entry.fromCache).length
  const hourMisses = hourEntries.reduce((total, entry) => total + entry.misses.length, 0)

  const toggleFavorite = (regionId: string) => {
    setFavorites((current) => current.includes(regionId)
      ? current.filter((id) => id !== regionId)
      : [...current, regionId])
    if (favorites.includes(regionId)) setFavNotes((current) => setFavNote(current, regionId, ''))
  }

  const setNote = (regionId: string, raw: string) => {
    setFavNotes((current) => {
      const next = setFavNote(current, regionId, raw)
      return next === current ? current : next
    })
  }

  const focusRegion = (regionId: string) => {
    focusSequence.current += 1
    setSelectedId(regionId)
    setFocusRequest({ regionId, token: focusSequence.current })
  }

  const copySummary = async (region?: Region) => {
    const scopedRegions = region
      ? [region]
      : regions.filter((item) => statuses[item.id] === 'active' || statuses[item.id] === 'partial')
    const lines = [t('app.title')]

    if (!scopedRegions.length) lines.push(t('headline.none'))
    for (const item of scopedRegions) {
      const parts = [displayTitle(item), regionLabels[item.id]]
      if (statuses[item.id] === 'partial') {
        const districts = (summaries[item.id]?.raions ?? []).map((alert) => alert.location)
        if (districts.length) {
          parts.push(`${districts.slice(0, 6).join(', ')}${districts.length > 6 ? ` +${districts.length - 6}` : ''}`)
        }
      }
      lines.push(`• ${parts.join(' · ')}`)
    }
    lines.push('', window.location.href)

    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Без Clipboard API залишається ручне копіювання зі списку.
    }
  }

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 2000)
    } catch {
      // Без Clipboard API користувач скопіює адресу з рядка браузера.
    }
  }

  const printReport = () => {
    // Друк розгортає всі секції, щоб друкована версія включала журнал і архів.
    const closed = Array.from(document.querySelectorAll<HTMLDetailsElement>('details:not([open])'))
    closed.forEach((panel) => panel.setAttribute('open', ''))
    window.print()
    closed.forEach((panel) => panel.removeAttribute('open'))
  }

  const typeaheadTitles = visibleRegions.map((region) => displayTitle(region).toLocaleLowerCase('uk'))
  useEffect(() => {
    typeaheadRef.current.titles = typeaheadTitles
    typeaheadRef.current.ids = visibleRegions.map((region) => region.id)
  })

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping = Boolean(target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable))
      if (event.key === 'Escape') {
        // Модалка перекриває все: перший Escape закриває саме її.
        if (shortcutsOpen) {
          setShortcutsOpen(false)
          return
        }
        if (drawerOpen) {
          setDrawerOpen(false)
          return
        }
        if (settingsOpen) {
          setSettingsOpen(false)
          return
        }
        // Toast поверх усього: перший Escape знімає його, а не вибір області.
        if (toastQueue.length) {
          setToastQueue([])
          return
        }
        if (mapFullscreen) {
          setMapFullscreen(false)
          return
        }
        if (isTyping) {
          target?.blur()
          setSearch('')
        } else {
          setSelectedId(null)
        }
        return
      }
      if (isTyping) return
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (event.key === 'f' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        setMapFullscreen((current) => !current)
        return
      }
      if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        setShortcutsOpen((current) => !current)
        return
      }
      if (event.key === 's' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        setSettingsOpen((current) => !current)
        return
      }
      // Друкований набір літер просто на сторінці переходить до області за назвою.
      if (!shortcutsOpen && !settingsOpen && /^\p{L}$/u.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const ta = typeaheadRef.current
        const now = Date.now()
        if (now - ta.at > 1500) {
          ta.buffer = ''
          ta.lastIndex = -1
        }
        ta.at = now
        ta.buffer = (ta.buffer + event.key).toLocaleLowerCase('uk')
        const index = typeaheadIndex(ta.titles, ta.buffer, ta.lastIndex)
        if (index >= 0) {
          ta.lastIndex = index
          focusSequence.current += 1
          setSelectedId(ta.ids[index])
          setFocusRequest({ regionId: ta.ids[index], token: focusSequence.current })
          event.preventDefault()
        }
        return
      }
      // Стрілки переводять фокус по списку регіонів; Enter і так активує рядок-кнопку.
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
        const rows = Array.from(regionListRef.current?.querySelectorAll<HTMLButtonElement>('.region-row') ?? [])
        if (!rows.length) return
        const active = document.activeElement
        const index = rows.findIndex((row) => row === active)
        if (index === -1 && active !== document.body) return
        event.preventDefault()
        const forward = event.key === 'ArrowDown' || event.key === 'End'
        const next = index === -1
          ? (forward ? 0 : rows.length - 1)
          : event.key === 'Home' ? 0
            : event.key === 'End' ? rows.length - 1
              : Math.min(rows.length - 1, Math.max(0, index + (forward ? 1 : -1)))
        rows[next]?.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [toastQueue, mapFullscreen, shortcutsOpen, settingsOpen, drawerOpen])

  const toggleNotifications = async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false)
      return
    }

    if (!('Notification' in window)) return
    const permission = Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission
    setNotificationsEnabled(permission === 'granted')
  }

  const downloadFile = (fileName: string, text: string, mime: string, bom: boolean) => {
    const link = document.createElement('a')
    const exportUrl = URL.createObjectURL(new Blob(bom ? ['\ufeff', text] : [text], { type: mime }))
    link.href = exportUrl
    link.download = fileName
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(exportUrl), 1000)
  }

  const downloadCsv = (fileName: string, rows: string[][]) => {
    const escapeCell = (value: string) => `"${value.replaceAll('"', '""')}"`
    const csv = rows.map((row) => row.map(escapeCell).join(';')).join('\r\n')
    downloadFile(fileName, csv, 'text/csv;charset=utf-8', true)
  }

  const exportAlerts = () => {
    downloadCsv(`povitryani-zagrozy-${new Date().toISOString().slice(0, 10)}.csv`, [
      [t('csv.location'), t('csv.threat'), t('csv.level'), t('csv.started'), t('csv.duration')],
      ...typeFilteredAlerts.map((alert) => [
        displayAlertLocation(alert),
        alertTypeLabel(lang, alert.type),
        translate(lang, getAlertLevel(alert) === 'yellow' ? 'levelWord.yellow' : 'levelWord.red'),
        formatDateTime(lang, alert.startedAtIso),
        formatDuration(lang, alert.startedAtIso),
      ]),
    ])
  }

  const exportDayHistory = () => {
    downloadCsv(`istoriya-trivog-${new Date().toISOString().slice(0, 10)}.csv`, [
      [t('day.csvStart'), t('day.csvActive'), t('day.csvRed'), t('day.csvRegions')],
      ...dayHistory.map((bucket) => [
        new Date(bucket.minute * dayBucketMs).toISOString().slice(0, 16).replace('T', ' '),
        String(bucket.active.length),
        String(bucket.red.length),
        bucket.active.map((id) => regionTitle(lang, id, regionMetadata[id]?.title ?? id)).join(', '),
      ]),
    ])
  }

  const exportJson = () => {
    const payload = buildSnapshotPayload(new Date().toISOString(), typeFilteredAlerts, dangerById)
    downloadFile(`znimok-trivog-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json', false)
  }

  const exportAlertsCsv = () => {
    downloadCsv(`trivogi-${new Date().toISOString().slice(0, 10)}.csv`, [
      [t('day.csvTime'), t('day.csvLevel'), t('day.csvScope'), t('day.csvLocation'), t('day.csvRegion'), t('day.csvType')],
      ...alertCsvRows(typeFilteredAlerts),
    ])
  }

  // Мапа живе у власному SVG, тому знімок береться з нього, а не з повторного малювання контурів.
  const exportImage = () => {
    const svg = document.querySelector<SVGSVGElement>('.ukraine-map')
    if (!svg || imageState === 'busy') return
    setImageState('busy')
    const now = new Date()
    void exportMapImage(svg, {
      fileName: `povitryani-trivogy-${now.toISOString().slice(0, 16).replace(/[-:T]/g, '')}.png`,
      title: t('app.title'),
      timestamp: t('image.received', { time: formatDateTime(lang, (updatedAt ?? now).toISOString()) }),
      headline,
      counts: t('image.counts', { red: redCount, yellow: yellowCount }),
      footer: t('image.source'),
      isRed: redCount > 0,
    })
      .then(() => setImageState('idle'))
      .catch(() => {
        setImageState('error')
        window.setTimeout(() => setImageState('idle'), 5000)
      })
  }

  const installApp = () => {
    if (!installPrompt) return
    void installPrompt.prompt()
      .then(() => installPrompt.userChoice)
      .then((choice) => {
        if (choice.outcome === 'accepted') setInstallPrompt(null)
      }, () => undefined)
  }

  return (
    <main className="app-shell">
      <a className="skip-link" href="#top">{t('a11y.skip')}</a>
      <header className="topbar">
        <div className="topbar-main">
          <a className="brand" href="#top" aria-label={t('brand.aria')}>
            <span className="brand-mark"><RadioTower size={20} strokeWidth={2.2} /></span>
            <span className="brand-copy">
              <strong>{t('brand.title')}</strong>
              <span>{t('brand.subtitle')}</span>
            </span>
          </a>
          <nav className="lang-switch" aria-label={t('lang.aria')}>
            {languageOptions.map((option) => (
              <button
                key={option.code}
                type="button"
                className={lang === option.code ? 'lang-active' : ''}
                aria-pressed={lang === option.code}
                title={option.name}
                lang={option.code}
                onClick={() => setLang(option.code)}
              >
                {option.label}
              </button>
            ))}
          </nav>
          {installPrompt && (
            <button
              type="button"
              className="install-button"
              onClick={installApp}
              title={t('pwa.installHint')}
            >
              <Download size={14} />
              <span className="install-label">{t('pwa.install')}</span>
            </button>
          )}
          <button
            type="button"
            className={`palette-toggle${palette === 'cb' ? ' filter-active' : ''}`}
            aria-pressed={palette === 'cb'}
            onClick={() => setPalette(nextPalette(palette))}
            title={t('palette.hint')}
            aria-label={t(palette === 'cb' ? 'palette.cb' : 'palette.default')}
          >
            <Contrast size={15} />
            <span className="palette-preview" aria-hidden="true">
              <i className="legend-kind-artillery" />
              <i className="legend-kind-urban" />
              <i className="legend-kind-chemical" />
              <i className="legend-kind-radiation" />
              <i className="legend-kind-other" />
            </span>
          </button>
          <button
            type="button"
            className={`feed-toggle${drawerOpen ? ' filter-active' : ''}`}
            onClick={() => setDrawerOpen((current) => !current)}
            aria-expanded={drawerOpen}
            aria-label={t('topbar.feed')}
            title={t('topbar.feed')}
          >
            <History size={15} />
          </button>
          <button
            type="button"
            className="notify-jump"
            onClick={() => document.querySelector('.notify-options')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            aria-label={t('topbar.notify')}
            title={t('topbar.notify')}
          >
            <Bell size={15} />
          </button>
          <button
            type="button"
            className={`settings-toggle${settingsOpen ? ' filter-active' : ''}`}
            onClick={() => setSettingsOpen((current) => !current)}
            aria-label={t('settings.button')}
            title={t('settings.button')}
            aria-keyshortcuts="S"
          >
            <Settings size={15} />
          </button>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setThemeMode((current) => (current === 'auto' ? 'light' : current === 'light' ? 'dark' : 'auto'))}
            aria-label={t(`theme.mode.${themeMode}`)}
            title={t(`theme.mode.${themeMode}`)}
          >
            {themeMode === 'auto' ? <Monitor size={15} /> : theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
        <div className="topbar-status" aria-live="polite">
          <span className={`connection-dot connection-${connection === 'error' || !isFresh ? 'error' : connection}`} />
          {isOffline && <WifiOff size={13} />}
          <span>{isOffline ? t('pwa.offline') : !isFresh ? t('conn.stale') : connection === 'live' ? t('conn.polling') : connection === 'error' ? t('conn.offline') : t('conn.connecting')}</span>
          {isFresh && updatedAt && <span className="conn-stamp">· {updatedAt.toISOString().slice(11, 16)} UTC</span>}
          <span className="topbar-clock" aria-hidden="true">{zoneClockSeconds(clockAt, clockOffset)} <small>{tzSuffix}</small></span>
        </div>
      </header>

      {shortcutsOpen && (
        <div className="modal-backdrop" onClick={() => setShortcutsOpen(false)}>
          <div
            className="shortcuts-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key !== 'Tab') return
              const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button'))
              if (!items.length) return
              const first = items[0]
              const last = items[items.length - 1]
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault()
                last.focus()
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first.focus()
              }
            }}
          >
            <div className="shortcuts-head">
              <Keyboard size={15} />
              <strong id="shortcuts-title">{t('shortcuts.title')}</strong>
              <button type="button" className="toast-dismiss" ref={shortcutsCloseRef} onClick={() => setShortcutsOpen(false)} aria-label={t('shortcuts.close')}>
                <X size={14} />
              </button>
            </div>
            <dl className="shortcuts-list">
              <div><dt><kbd>?</kbd></dt><dd>{t('shortcuts.help')}</dd></div>
              <div><dt><kbd>/</kbd></dt><dd>{t('shortcuts.search')}</dd></div>
              <div><dt><kbd>F</kbd></dt><dd>{t('shortcuts.fullscreen')}</dd></div>
              <div><dt><kbd>S</kbd></dt><dd>{t('shortcuts.settings')}</dd></div>
              <div><dt><kbd>А-Я</kbd></dt><dd>{t('shortcuts.typeahead')}</dd></div>
              <div><dt><kbd>Esc</kbd></dt><dd>{t('shortcuts.escape')}</dd></div>
              <div><dt><kbd>↑</kbd><kbd>↓</kbd><kbd>Home</kbd><kbd>End</kbd></dt><dd>{t('shortcuts.rows')}</dd></div>
            </dl>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div
            className="shortcuts-card settings-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key !== 'Tab') return
              const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button'))
              if (!items.length) return
              const first = items[0]
              const last = items[items.length - 1]
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault()
                last.focus()
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first.focus()
              }
            }}
          >
            <div className="shortcuts-head">
              <Settings size={15} />
              <strong id="settings-title">{t('settings.title')}</strong>
              <button type="button" className="toast-dismiss" ref={settingsCloseRef} onClick={() => setSettingsOpen(false)} aria-label={t('settings.close')}>
                <X size={14} />
              </button>
            </div>
            <div className="settings-group">
              <span className="raion-heading">{t('settings.theme')}</span>
              <p className="settings-hint">{t('settings.themeHint')}</p>
              <div className="settings-row">
                {(['auto', 'light', 'dark'] as const).map((mode) => (
                  <button key={mode} type="button" className={themeMode === mode ? 'filter-active' : ''} aria-pressed={themeMode === mode} onClick={() => setThemeMode(mode)}>
                    {mode === 'auto' ? <Monitor size={14} /> : mode === 'light' ? <Sun size={14} /> : <Moon size={14} />}
                    {mode === 'auto' ? t('settings.themeAuto') : mode === 'light' ? t('settings.themeLight') : t('settings.themeDark')}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-group">
              <span className="raion-heading">{t('settings.map')}</span>
              <p className="settings-hint">{t('settings.mapHint')}</p>
              <div className="settings-row">
                <button type="button" className={mapMode === 'fill' ? 'filter-active' : ''} aria-pressed={mapMode === 'fill'} onClick={() => setMapMode('fill')}>
                  <Layers size={14} /> {t('settings.mapFill')}
                </button>
                <button type="button" className={mapMode === 'heat' ? 'filter-active' : ''} aria-pressed={mapMode === 'heat'} onClick={() => setMapMode('heat')}>
                  <Flame size={14} /> {t('settings.mapHeat')}
                </button>
                <button type="button" className={mapMode === 'dots' ? 'filter-active' : ''} aria-pressed={mapMode === 'dots'} onClick={() => setMapMode('dots')}>
                  <CircleDot size={14} /> {t('settings.mapDots')}
                </button>
                <button type="button" className={palette === 'cb' ? 'filter-active' : ''} aria-pressed={palette === 'cb'} onClick={() => setPalette(palette === 'cb' ? 'default' : 'cb')}>
                  <Contrast size={14} /> {t('settings.paletteCb')}
                </button>
                <button type="button" className={highContrast ? 'filter-active' : ''} aria-pressed={highContrast} onClick={() => setHighContrast((current) => !current)}>
                  <Accessibility size={14} /> {t('settings.contrastHigh')}
                </button>
                <button type="button" className={density === 'compact' ? 'filter-active' : ''} aria-pressed={density === 'compact'} onClick={() => setDensity(nextDensity(density))}>
                  <List size={14} /> {t('settings.compact')}
                </button>
              </div>
            </div>
            <div className="settings-group">
              <span className="raion-heading">{t('settings.updates')}</span>
              <p className="settings-hint">{t('settings.updatesHint')}</p>
              <div className="settings-row">
                <button type="button" className={updateMode === 'poll' ? 'filter-active' : ''} aria-pressed={updateMode === 'poll'} onClick={() => setUpdateMode('poll')}>
                  <RefreshCw size={14} /> {t('mode.poll')}
                </button>
                <button type="button" className={updateMode === 'live' ? 'filter-active' : ''} aria-pressed={updateMode === 'live'} onClick={() => setUpdateMode('live')}>
                  <RadioTower size={14} /> {t('mode.live')}
                </button>
              </div>
            </div>
            <div className="settings-group">
              <span className="raion-heading">{t('settings.time')}</span>
              <p className="settings-hint">{t('settings.timeHint')}</p>
              <div className="settings-row">
                <button type="button" className={timeZone === 'utc' ? 'filter-active' : ''} aria-pressed={timeZone === 'utc'} onClick={() => setTimeZone('utc')}>
                  <Clock3 size={14} /> {t('settings.timeUtc')}
                </button>
                <button type="button" className={timeZone === 'local' ? 'filter-active' : ''} aria-pressed={timeZone === 'local'} onClick={() => setTimeZone('local')}>
                  <Clock3 size={14} /> {t('settings.timeLocal')}
                </button>
              </div>
            </div>
            <div className="settings-group">
              <span className="raion-heading">{t('settings.notifications')}</span>
              <p className="settings-hint">{t('settings.notificationsHint')}</p>
              <div className="settings-row">
                <button type="button" className={notifySound ? 'filter-active' : ''} aria-pressed={notifySound} onClick={() => setNotifySound((current) => !current)}>
                  <Bell size={14} /> {t('panel.sound')}
                </button>
                <button type="button" className={notifyQuiet ? 'filter-active' : ''} aria-pressed={notifyQuiet} onClick={() => setNotifyQuiet((current) => !current)}>
                  <Moon size={14} /> {t('panel.quiet')}
                </button>
                <button type="button" className={notifyFavoritesOnly ? 'filter-active' : ''} aria-pressed={notifyFavoritesOnly} onClick={() => setNotifyFavoritesOnly((current) => !current)}>
                  <Star size={14} /> {t('panel.favOnly', { count: favorites.length })}
                </button>
              </div>
              <div className="settings-row">
                {(['classic', 'rising', 'urgent'] as SoundTone[]).map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    className={notifyTone === tone ? 'filter-active' : ''}
                    aria-pressed={notifyTone === tone}
                    onClick={() => {
                      setNotifyTone(tone)
                      playAlertTone(tone)
                    }}
                  >
                    <Music size={14} /> {t(toneKeys[tone])}
                  </button>
                ))}
              </div>
              <div className={`settings-row quiet-range${notifyQuiet ? '' : ' is-disabled'}`}>
                <Moon size={14} />
                <span>{t('settings.quietFrom')}</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={quietRange.from}
                  aria-label={t('settings.quietFrom')}
                  disabled={!notifyQuiet}
                  onChange={(event) => setQuietRange((current) => ({ ...current, from: clampHour(Number(event.target.value)) }))}
                />
                <span>{t('settings.quietTo')}</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={quietRange.to}
                  aria-label={t('settings.quietTo')}
                  disabled={!notifyQuiet}
                  onChange={(event) => setQuietRange((current) => ({ ...current, to: clampHour(Number(event.target.value)) }))}
                />
              </div>
            </div>
            <div className="settings-group">
              <span className="raion-heading">{t('settings.views')}</span>
              <p className="settings-hint">{t('settings.viewsHint')}</p>
              <div className="settings-row">
                <input
                  className="view-name-input"
                  value={viewName}
                  maxLength={24}
                  placeholder={t('settings.viewName')}
                  aria-label={t('settings.viewName')}
                  onChange={(event) => setViewName(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && captureView()}
                />
                <button type="button" onClick={captureView} disabled={!viewName.trim()}>
                  <Bookmark size={14} /> {t('settings.viewSave')}
                </button>
              </div>
              {savedViews.length > 0 && (
                <div className="view-list">
                  {savedViews.map((view) => (
                    <div className="view-row" key={view.name}>
                      <button type="button" onClick={() => applyView(view)} title={t('settings.viewApply', { name: view.name })}>
                        {view.name}
                      </button>
                      <button
                        type="button"
                        className="compare-remove"
                        onClick={() => setSavedViews((current) => removeViewFrom(current, view.name))}
                        aria-label={t('settings.viewRemove', { name: view.name })}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {updatedAt ? t('a11y.summary', { active: activeCount, red: redCount, yellow: yellowCount }) : t('a11y.loading')}
      </p>

      {toastQueue.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toastQueue.map((toast) => (
            <div className="alert-toast" key={toast.id}>
              <div className="toast-head">
                <Zap size={15} />
                <strong>{t(toast.events[0].action === 'new' ? 'toast.new' : 'toast.ended')}</strong>
                <button type="button" className="toast-dismiss" onClick={() => setToastQueue((current) => current.filter((item) => item.id !== toast.id))} aria-label={t('toast.dismiss')}>×</button>
              </div>
              <ul>
                {groupToastEvents(toast.events, displayAlertLocation).map(({ event, count }) => (
                  <li key={event.id}>
                    <i className={event.action === 'new' ? 'event-new' : 'event-ended'} />
                    <span>{displayAlertLocation(event.alert)} · {alertTypeLabel(lang, event.alert.type)}{count > 1 ? ` ×${count}` : ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <section className={`alert-banner${showThreatBanner ? ` has-alert level-${redCount ? 'red' : 'yellow'}` : ''}`} aria-live="polite">
        <div className="banner-icon">
          {feedReady && activeCount === 0 ? <CircleCheck size={22} /> : <ShieldAlert size={22} />}
        </div>
        <div className="banner-copy">
          <span className="eyebrow">{showThreatBanner ? (redCount ? t('banner.red') : t('banner.yellow')) : t('banner.country')}</span>
          <h1>{headline}</h1>
        </div>
        <div className="banner-meta">
          {partialRegionCount > 0 && (
            <div className="banner-partial" title={t('banner.partialHint')}>
              <Layers size={15} />
              <span>{t('banner.partial', {
                regions: `${partialRegionCount} ${regionWord(lang, partialRegionCount, 'genitive')}`,
                districts: `${raionAlertCount} ${districtWord(lang, raionAlertCount)}`,
              })}</span>
            </div>
          )}
          <FreshnessClock lang={lang} updatedAt={updatedAt} lastPollAt={lastPollAt} intervalMs={pollInterval} live={updateMode === 'live'} />
          <button className="refresh-button" type="button" onClick={() => void refresh()} disabled={isRefreshing} aria-label={t('banner.refresh')} title={t('banner.refresh')}>
            <RefreshCw size={17} className={isRefreshing ? 'spin' : ''} />
          </button>
        </div>
      </section>

      <div className="update-mode-bar">
        <div className="update-mode-copy">
          <span className="eyebrow">{t('mode.eyebrow')}</span>
          <strong>{useProxyFeed ? t('mode.polling') : t('mode.snapshot')}</strong>
        </div>
        <div className="update-mode-control" role="group" aria-label={t('mode.aria')}>
          <button type="button" className={updateMode === 'poll' ? 'filter-active' : ''} aria-pressed={updateMode === 'poll'} onClick={() => setUpdateMode('poll')} title={t('mode.pollingHint')}>
            <RefreshCw size={14} /> {t('mode.poll')}
          </button>
          <button type="button" className={updateMode === 'live' ? 'filter-active' : ''} aria-pressed={updateMode === 'live'} onClick={() => setUpdateMode('live')} title={t('mode.liveHint')}>
            <RadioTower size={14} /> {t('mode.live')}
          </button>
        </div>
      </div>

      {(connection === 'error' || !isFresh) && (
        <div className={`stale-notice${isSilentChannel ? ' is-severe' : ''}`} role="status">
          <WifiOff size={16} />
          <div className="stale-copy">
            <strong>{updatedAt
              ? t(isSilentChannel ? 'stale.down' : 'conn.stale')
              : t(connection === 'error' ? 'conn.offline' : 'conn.connecting')}</strong>
            <span>{!updatedAt
              ? t('stale.polling')
              : [
                  t(isFresh ? 'stale.withData' : 'stale.frozen', { time: formatClock(lang, updatedAt.toISOString()) }),
                  t('stale.age', { age: formatDuration(lang, updatedAt.toISOString()) }),
                  fromCache ? t('stale.cached') : '',
                  isOtherUtcDay ? t('stale.otherDay') : '',
                ].filter(Boolean).join(' ')}</span>
          </div>
          <div className="stale-actions">
            <button type="button" onClick={() => void refresh()}>{t('stale.retry')}</button>
            {isSilentChannel && (
              <a className="stale-report" href={reportIssueUrl} target="_blank" rel="noreferrer">
                {t('stale.report')}
                <ArrowUpRight size={13} />
              </a>
            )}
          </div>
        </div>
      )}

      {drawerOpen && (
        <button type="button" className="drawer-scrim" aria-label={t('drawer.close')} onClick={() => setDrawerOpen(false)} />
      )}
      <aside className={`feed-drawer${drawerOpen ? ' is-open' : ''}`} aria-label={t('drawer.aria')}>
        {drawerOpen && (<>
        <div className="drawer-head">
          <span className="eyebrow">{t('drawer.title')}</span>
          <button type="button" className="drawer-close" onClick={() => setDrawerOpen(false)} aria-label={t('drawer.close')}>
            <X size={15} />
          </button>
        </div>
      {connection !== 'loading' && (
        <details className="channel-panel">
          <summary>
            <Activity size={14} />
            <span className="eyebrow">{t('channel.eyebrow')}</span>
            <span className="channel-summary">{t('channel.summary', {
              ok: hourOk,
              total: hourEntries.length,
            })}{hourMisses ? ` · ${t('channel.missTotal', { count: hourMisses })}` : ''}</span>
          </summary>
          <p className="channel-hint">{t('channel.hint')}</p>
          {hourEntries.length ? (
            <ul className="channel-log">
              {[...hourEntries].reverse().map((entry, index) => (
                <li key={`${entry.at}-${index}`} className={entry.ok ? '' : 'channel-bad'}>
                  <span className="channel-time">{formatClock(lang, new Date(entry.at).toISOString())}</span>
                  <span className="channel-stamp">{entry.ok ? entry.stamp : '—'}</span>
                  {entry.fromCache && <em className="channel-tag">{t('channel.fromCache')}</em>}
                  {!entry.ok && <em className="channel-tag bad">{t('channel.failed')}</em>}
                  <span className="channel-misses">
                    {entry.misses.length ? t('channel.missed', { list: entry.misses.join(' ') }) : t('channel.clean')}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="channel-hint">{t('channel.empty')}</p>}
        </details>
      )}

      <div className="change-ticker" aria-label={t('ticker.eyebrow')} title={t('ticker.hint')}>
        <span className="eyebrow">{t('ticker.eyebrow')}</span>
        {recentEvents.length ? (
          <ul>
            {recentEvents.map((event) => (
              <li key={event.id}>
                <button type="button" onClick={() => {
                  const regionId = getAlertRegionId(event.alert)
                  if (regionId) focusRegion(regionId)
                }}>
                  <i className={event.action === 'new' ? 'event-new' : 'event-ended'} />
                  <span className="ticker-time">{formatClock(lang, event.at)}</span>
                  <span className="ticker-place">{displayAlertLocation(event.alert)}</span>
                  <span className="ticker-type">{alertTypeLabel(lang, event.alert.type)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <span className="ticker-empty">{t('panel.logEmpty')}</span>}
      </div>
        </>)}
      </aside>

      <div className={`workspace${mapFullscreen ? ' is-map-full' : ''}`} id="top" tabIndex={-1}>
        <div className="metric-strip" aria-label={t('map.statsAria')}>
          <div><span>{t('map.current')}</span><strong>{activeCount.toString().padStart(2, '0')}</strong></div>
          <div title={t('map.redHint')}><span>{t('map.red')}</span><strong>{redCount.toString().padStart(2, '0')}</strong></div>
          <div className="metric-yellow" title={t('map.yellowHint')}><span>{t('map.yellow')}</span><strong>{yellowCount.toString().padStart(2, '0')}</strong></div>
          <div className="metric-partial" title={t('map.partialHint')}><span>{t('map.partial')}</span><strong>{partialRegionCount.toString().padStart(2, '0')}</strong></div>
          <div
            className="metric-today"
            title={yesterdayMinutes === null ? t('map.todayHintNew', { today: formatMinutes(lang, todayMinutes) }) : t('map.todayHint', { today: formatMinutes(lang, todayMinutes), yesterday: formatMinutes(lang, yesterdayMinutes) })}
          >
            <span>{t('map.today')}</span>
            <strong>{formatMinutes(lang, todayMinutes)}</strong>
          </div>
          <div className="metric-spark" title={t('spark.hint')}>
            <span>{t('spark.label')}</span>
            <HourlySparkline samples={hourlySamples} lang={lang} />
          </div>
        </div>
        <section className="map-section" aria-labelledby="map-heading">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{t('map.eyebrow')}</span>
              <h2 id="map-heading">{t('map.title')}</h2>
            </div>
            <div className="map-count">
              <MapPinned size={16} /><span>{t('regions.count', { count: regions.length, regions: regionWord(lang, regions.length) })} · {t('map.alertsCount', { count: activeCount })}</span>
              {(['fill', 'dots', 'heat'] as MapMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`map-mode-chip${mapMode === mode ? ' filter-active' : ''}`}
                  onClick={() => setMapMode(mode)}
                  aria-pressed={mapMode === mode}
                  disabled={Boolean(replay)}
                  title={replay ? t('map.modeReplayLocked') : t(mapModeKeys[mode])}
                >
                  {t(mapModeKeys[mode])}
                </button>
              ))}
              <button
                type="button"
                className={`expand-map${mapFullscreen ? ' filter-active' : ''}`}
                onClick={() => setMapFullscreen((current) => !current)}
                aria-pressed={mapFullscreen}
                aria-keyshortcuts="f"
                title={mapFullscreen ? t('map.exitFull') : t('map.enterFull')}
              >
                <Expand size={15} />
                <span className="toggle-label">{mapFullscreen ? t('map.collapse') : t('map.expand')}</span>
              </button>
            </div>
          </div>

          <div className="type-filter" role="group" aria-label={t('filter.typeAria')}>
            <button type="button" className={typeFilter === 'all' ? 'filter-active' : ''} onClick={() => setTypeFilter('all')}>{t('filter.all')} <span>{typeFilteredAlerts.length}</span></button>
            <button type="button" className={typeFilter === 'air' ? 'filter-active' : ''} onClick={() => setTypeFilter('air')}>{t('filter.air')} <span>{airAlertCount}</span></button>
            <button type="button" className={typeFilter === 'other' ? 'filter-active' : ''} onClick={() => setTypeFilter('other')}>{t('filter.other')} <span>{otherThreatCount}</span></button>
          </div>

          {favorites.length > 0 && (
            <ul className="fav-strip" aria-label={t('panel.favStrip')}>
              {favorites.map((favoriteId) => {
                const region = regions.find((item) => item.id === favoriteId)
                if (!region) return null
                const visualState = visualStateOf(region.id)
                const level = regionLevels[region.id]
                return (
                  <li key={favoriteId}>
                    <button
                      type="button"
                      className={`fav-chip${selectedId === region.id ? ' is-current' : ''}`}
                      onClick={() => focusRegion(region.id)}
                      title={`${displayTitle(region)} · ${regionLabels[region.id]}`}
                    >
                      <span className={`row-marker state-${visualState}${level ? ` level-${level}` : ''}`} />
                      {displayTitle(region)}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {dayHistory.length >= 2 && (
            <div className="replay-bar" title={t('replay.hint')}>
              <History size={14} />
              <span className="replay-label">{t('replay.label')}</span>
              <input
                type="range"
                className="replay-slider"
                min={dayHistory[0].minute}
                max={dayHistory[dayHistory.length - 1].minute}
                step={1}
                value={replayMinute ?? dayHistory[dayHistory.length - 1].minute}
                onChange={(event) => {
                  const value = Number(event.target.value)
                  setReplayMinute(value >= dayHistory[dayHistory.length - 1].minute ? null : value)
                }}
                aria-label={t('replay.label')}
              />
              <span className="replay-time">
                {replayMinute === null
                  ? t('replay.live')
                  : formatClock(lang, new Date(replayMinute * dayBucketMs).toISOString())}
              </span>
              {replayMinute !== null && (
                <button type="button" className="replay-now" onClick={() => setReplayMinute(null)}>
                  {t('replay.now')}
                </button>
              )}
            </div>
          )}

          <div className={`map-holder${feedReady && !isFresh ? ' is-stale' : ''}`}>
            <UkraineMap
              regions={mapRegions}
              statuses={replay ? replay.statuses : mapMode === 'fill' ? statuses : {}}
              levels={replay ? replay.levels : regionLevels}
              kinds={replay || mapMode !== 'fill' ? {} : regionKinds}
              labels={replay ? replayLabels : regionLabels}
              raionOverlays={replay || mapMode !== 'fill' ? {} : raionOverlays}
              focusedRaionName={focusedRaion?.name ?? null}
              selectedId={selectedId}
              focusRequest={focusRequest}
              pulse={replay || mapMode !== 'fill' ? { token: pulse.token, items: [] } : pulse}
              dotMode={mapMode === 'dots' && !replay}
              heatMode={mapMode === 'heat' && !replay}
              dark={theme === 'dark'}
              scores={dangerById}
              onSelect={setSelectedId}
              onFocusRegion={focusRegion}
              viewBox={ukraineMap.viewBox}
            />
            {/* Вік даних має бути видно там, де дивляться на мапу, а не тільки в банері над нею. */}
            {updatedAt && !isFresh && (
              <div className="map-age-badge" title={t('stale.age', { age: formatDuration(lang, updatedAt.toISOString()) })}>
                <Clock3 size={13} />
                <span>{formatDuration(lang, updatedAt.toISOString())}</span>
              </div>
            )}
          </div>

          {mapMode === 'heat' && (
            <div className="heat-legend" aria-label={t('map.heatHint')}>
              <span>{t('map.heatLow')}</span>
              <i className="heat-bar" />
              <span>{t('map.heatHigh')}</span>
            </div>
          )}

          <div className="map-legend" aria-label={t('legend.aria')}>
            <span><i className="legend-dot legend-red" />{t('level.red')}</span>
            <span><i className="legend-dot legend-yellow" />{t('level.yellow')}</span>
            {legendKinds.map((kind) => (
              <span key={kind}><i className={`legend-dot legend-kind-${kind}`} />{t(kindKeys[kind])}</span>
            ))}
            <span><i className="legend-dot legend-partial" />{t('legend.partial')}</span>
            <span><i className="legend-dot legend-clear" />{t('legend.clear')}</span>
            <span className="legend-note">{t('legend.intensity')}</span>
            {pulse.items.length > 0 && (
              <span><i className="legend-dot legend-pulse" />{t('legend.pulse')}</span>
            )}
            {(connection === 'loading' || (connection === 'error' && !updatedAt)) && (
              <span><i className="legend-dot legend-unknown" />{connection === 'loading' ? t('legend.loading') : t('legend.noData')}</span>
            )}
          </div>

          <div className="map-caveat">
            <Activity size={14} />
            <span>{t('caveat')}</span>
          </div>
        </section>

        <aside className="side-rail" aria-label={t('rail.aria')}>
          <div className="rail-card">
            <span className="eyebrow">{t('rail.selected')}</span>
            {selectedRegion ? (
            <div className="selected-region" aria-live="polite">
              <div className={`selected-indicator state-${visualStateOf(selectedRegion.id)}${regionLevels[selectedRegion.id] ? ` level-${regionLevels[selectedRegion.id]}` : ''}${regionKinds[selectedRegion.id] ? ` kind-${regionKinds[selectedRegion.id]}` : ''}`} />
              <div className="selected-region-copy">
                <strong>{displayTitle(selectedRegion)}</strong>
                <span className={`selected-level${regionLevels[selectedRegion.id] ? ` level-${regionLevels[selectedRegion.id]}` : ''}`}>{regionLabels[selectedRegion.id]}</span>
                {dangerById[selectedRegion.id] > 0 && (
                  <span className="danger-row">
                    <em>{t('selected.dangerLabel')}</em>
                    <span className={`danger-chip ${dangerTierClass(dangerById[selectedRegion.id])}`} title={t('panel.dangerHint')}>{dangerById[selectedRegion.id]}</span>
                  </span>
                )}
                {(ageById[selectedRegion.id] ?? 0) >= 1 && (
                  <span className="selected-age" title={t('selected.ongoingHint')}>
                    <Clock3 size={11} /> {t('selected.ongoing', { duration: formatMinutes(lang, ageById[selectedRegion.id]) })}
                  </span>
                )}
                {selectedAlerts.slice(0, 5).map((alert) => (
                  <span key={`${alert.location}-${alert.type}`} className="selected-alert-type">
                    {displayAlertLocation(alert)} · {alertTypeLabel(lang, alert.type)} · {translate(lang, getAlertLevel(alert) === 'yellow' ? 'levelWord.yellow' : 'levelWord.red')} {t('level.word')} · {formatDateTime(lang, alert.startedAtIso)} · {formatDuration(lang, alert.startedAtIso)}
                  </span>
                ))}
                {selectedAlerts.length > 5 && (
                  <span className="selected-alert-type">{t('selected.more', { count: selectedAlerts.length - 5 })}</span>
                )}
                {selectedRaions.length > 0 && (
                  <div className="raion-block" title={t('selected.raionsHint')}>
                    <span className="raion-heading">{t('selected.raions', { districts: `${selectedRaions.length} ${districtWord(lang, selectedRaions.length)}` })}</span>
                    <div className="raion-chips">
                      {selectedRaions.slice(0, 12).map((alert) => (
                        <span key={`${alert.location}-${alert.type}`} className={`raion-chip level-${getAlertLevel(alert)}`}>
                          {alert.location}
                        </span>
                      ))}
                      {selectedRaions.length > 12 && (
                        <span className="raion-chip raion-more">+{selectedRaions.length - 12}</span>
                      )}
                    </div>
                  </div>
                )}
                {(regionHistory[selectedRegion.id]?.length ?? 0) > 1 && (
                  <div className="region-spark-block" title={t('selected.sparkHint')}>
                    <span className="raion-heading">{t('selected.spark')}</span>
                    <HourlySparkline samples={regionHistory[selectedRegion.id]} lang={lang} />
                  </div>
                )}
                {dayHistory.length > 1 && (
                  <div className="hour-strip-block">
                    <span className="raion-heading">{t('selected.hours', { zone: tzSuffix })}</span>
                    <div className="hour-strip" role="img" aria-label={t('selected.hoursAria', { region: displayTitle(selectedRegion) })}>
                      {hourCellsFromDay(dayHistory, selectedRegion.id).map((cell, hour) => (
                        <i
                          key={hour}
                          className={`hour-cell${cell ? ` level-${cell}` : ''}`}
                          title={`${zoneClockAt(hour * 12, tzOffset)} · ${cell ? t(cell === 'red' ? 'levelWord.red' : 'levelWord.yellow') : t('status.clear')} (${tzSuffix})`}
                        />
                      ))}
                    </div>
                    {daySessions.length > 0 && (
                      <ul className="session-list" aria-label={t('selected.sessionsAria', { region: displayTitle(selectedRegion) })}>
                        {daySessions.slice(-6).map((session) => (
                          <li key={session.start}>
                            <span className="session-clock">{zoneClockAt(session.start, tzOffset)}–{zoneClockAt(session.end, tzOffset)}</span>
                            <small>{formatMinutes(lang, (session.end - session.start) * 5)}</small>
                          </li>
                        ))}
                        {daySessions.length > 6 && (
                          <li className="session-more">{t('selected.sessionsMore', { n: daySessions.length - 6 })}</li>
                        )}
                      </ul>
                    )}
                  </div>
                )}
                {(raionOverlays[selectedRegion.id]?.tiles.length ?? 0) > 0 && (
                  <div className="raion-detail">
                    <span className="raion-heading" title={t('selected.drillHint')}>{t('selected.drill', { n: raionOverlays[selectedRegion.id].tiles.filter((tile) => tile.level).length })}</span>
                    <ul>
                      {orderRaionTiles(raionOverlays[selectedRegion.id].tiles).map((tile) => (
                        <li key={tile.name}>
                          <button
                            type="button"
                            className={focusedRaion?.regionId === selectedRegion.id && focusedRaion.name === tile.name ? 'raion-chip filter-active' : 'raion-chip'}
                            onClick={() => setFocusedRaion({ regionId: selectedRegion.id, name: tile.name })}
                          >
                            <i className={`row-marker level-${tile.level}`} />
                            <span>{tile.name}</span>
                            <small>{t(kindKeys[tile.kind ?? 'air'])}</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {nearbyIds.length > 0 && (
                  <div className="nearby-block">
                    <span className="raion-heading" title={t('selected.nearbyHint')}>{t('selected.nearby')}</span>
                    <div className="nearby-row">
                      {nearbyIds.map((id) => {
                        const neighbor = regions.find((region) => region.id === id)
                        if (!neighbor) return null
                        return (
                          <button
                            key={id}
                            type="button"
                            className="raion-chip"
                            onClick={() => focusRegion(id)}
                            title={t('selected.nearbyGo', { region: displayTitle(neighbor) })}
                          >
                            <i className={`row-marker state-${statuses[id] ?? 'clear'}`} />
                            <span>{displayTitle(neighbor)}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div className="selected-actions">
                <button
                  type="button"
                  className="selected-action"
                  onClick={() => focusRegion(selectedRegion.id)}
                  aria-label={t('selected.zoom')}
                  title={t('selected.zoom')}
                >
                  <Maximize2 size={15} />
                </button>
                <button
                  type="button"
                  className={`selected-action${copied ? ' is-copied' : ''}`}
                  onClick={() => void copySummary(selectedRegion)}
                  aria-label={t('selected.copy')}
                  title={copied ? t('selected.copied') : t('selected.copy')}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                </button>
                <button
                  type="button"
                  className={`selected-action${linkCopied ? ' is-copied' : ''}`}
                  onClick={() => void copyShareLink()}
                  aria-label={t('selected.share')}
                  title={linkCopied ? t('selected.shareCopied') : t('selected.share')}
                >
                  {linkCopied ? <Check size={15} /> : <Link2 size={15} />}
                </button>
                <button
                  type="button"
                  className={`favorite-button${favorites.includes(selectedRegion.id) ? ' is-favorite' : ''}`}
                  onClick={() => toggleFavorite(selectedRegion.id)}
                  aria-label={favorites.includes(selectedRegion.id) ? t('selected.removeFav') : t('selected.addFav')}
                  title={favorites.includes(selectedRegion.id) ? t('selected.removeFav') : t('selected.addFav')}
                >
                  <Star size={16} fill={favorites.includes(selectedRegion.id) ? 'currentColor' : 'none'} />
                </button>
                <input
                  className="fav-note-input"
                  value={favNotes[selectedRegion.id] ?? ''}
                  onChange={(event) => setNote(selectedRegion.id, event.target.value)}
                  placeholder={t('fav.note')}
                  aria-label={t('fav.note')}
                  maxLength={80}
                />
                <button
                  type="button"
                  className={`selected-action${compareIds.includes(selectedRegion.id) ? ' is-copied' : ''}`}
                  onClick={() => setCompareIds((current) => toggleCompare(current, selectedRegion.id))}
                  aria-label={compareIds.includes(selectedRegion.id) ? t('compare.remove') : t('compare.add')}
                  title={compareIds.includes(selectedRegion.id) ? t('compare.remove') : t('compare.add')}
                >
                  <Scale size={15} />
                </button>
                <button type="button" className="clear-selection" onClick={() => setSelectedId(null)} aria-label={t('selected.clear')}>×</button>
              </div>
            </div>
            ) : (
              <p className="rail-empty">{t('rail.empty')}</p>
            )}
            {selectedRegion && trend && (
              <div className="rail-trend" title={t(trendKeys[trend.direction], { n: Math.abs(trend.delta) })}>
                <span>{t('rail.trendLabel')}</span>
                <strong className={`trend-${trend.direction}`}>{trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→'}{trend.delta !== 0 && Math.abs(trend.delta)}</strong>
              </div>
            )}
          </div>

          <div className="rail-card">
            <div className="week-head">
              <span className="eyebrow">{t('day.topRaions')}</span>
              <span className="day-meta">{t('day.topRaionsHint')}</span>
            </div>
            {topRaionList.length ? (
              <ol className="top-raions">
                {topRaionList.map((raion) => (
                  <li key={raion.name}>
                    <button
                      type="button"
                      disabled={!raion.regionId}
                      onClick={() => raion.regionId && focusRegion(raion.regionId)}
                      title={raion.regionId ? t('compare.open', { region: raion.name }) : undefined}
                    >
                      <span className="top-raion-name">{raion.name}</span>
                      <b>{raion.count}</b>
                      <i className="top-raion-bar" style={{ width: `${Math.round((raion.count / Math.max(1, topRaionList[0]?.count ?? 1)) * 100)}%` }} />
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="empty-results">{t('panel.logNoMatches')}</p>
            )}
          </div>
        </aside>

        <aside className="region-panel" aria-labelledby="regions-heading">
          <div className="region-panel-heading">
            <div>
              <span className="eyebrow">{t('panel.eyebrow')}</span>
              <h2 id="regions-heading">{t('panel.title')}</h2>
            </div>
            <span className="active-counter">{activeCount.toString().padStart(2, '0')} <small>{regionWord(lang, activeCount)}</small></span>
            {trend && (
              <span className={`trend-badge trend-${trend.direction}`} title={t(trendKeys[trend.direction], { n: Math.abs(trend.delta) })}>
                {trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→'}{trend.delta !== 0 && Math.abs(trend.delta)}
              </span>
            )}
          </div>

          <label className="search-box" title={t('panel.searchHint')}>
            <Search size={16} />
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('panel.search')}
              aria-label={t('panel.search')}
              aria-keyshortcuts="/"
            />
            {!search && <kbd className="search-kbd" aria-hidden="true">/</kbd>}
            {search && (
              <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label={t('panel.clearSearch')}>
                ×
              </button>
            )}
          </label>

          {raionHits.length > 0 && (
            <ul className="raion-hits" aria-label={t('panel.raionHits')}>
              {raionHits.map((hit) => (
                <li key={`${hit.regionId}-${hit.name}`}>
                  <button
                    type="button"
                    className={focusedRaion?.name === hit.name ? 'filter-active' : ''}
                    onClick={() => {
                      setFocusedRaion(hit)
                      focusRegion(hit.regionId)
                    }}
                  >
                    <MapPinned size={13} /> {hit.name}
                    <small>{regionTitle(lang, hit.regionId, regions.find((region) => region.id === hit.regionId)?.title ?? '')}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="region-filters" role="group" aria-label={t('panel.filterAria')}>
            <button type="button" className={regionFilter === 'all' ? 'filter-active' : ''} onClick={() => setRegionFilter('all')}>{t('panel.filterAll')}</button>
            <button type="button" className={regionFilter === 'active' ? 'filter-active' : ''} onClick={() => setRegionFilter('active')}>{t('panel.filterActive')}</button>
            <button type="button" className={regionFilter === 'favorite' ? 'filter-active' : ''} onClick={() => setRegionFilter('favorite')}>{t('panel.favorites')} <span>{favorites.length}</span></button>
          </div>

          <div className="region-filters region-sorts" role="group" aria-label={t('panel.sortAria')}>
            {(['severity', 'danger', 'longest', 'name'] as RegionSort[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={regionSort === mode ? 'filter-active' : ''}
                aria-pressed={regionSort === mode}
                onClick={() => setRegionSort(mode)}
                title={t(`panel.sort.${mode}Hint`)}
              >
                {t(`panel.sort.${mode}`)}
              </button>
            ))}
          </div>

          {feedReady && typeBreakdown.length > 0 && (
            <ul className="type-breakdown" aria-label={t('panel.typesTitle')}>
              {typeBreakdown.map(([label, info]) => {
                const target: TypeFilter = info.isAir ? 'air' : 'other'
                const isActive = typeFilter === target
                return (
                  <li key={label}>
                    <button
                      type="button"
                      className={isActive ? 'filter-active' : ''}
                      aria-pressed={isActive}
                      onClick={() => setTypeFilter(isActive ? 'all' : target)}
                    >
                      <i className={`legend-dot legend-kind-${info.kind}`} />
                      <span className="type-name">{label}</span>
                      <b>{info.n}</b>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="region-actions">
            <button type="button" className={notificationsEnabled ? 'filter-active' : ''} onClick={() => void toggleNotifications()} disabled={!('Notification' in window)} aria-pressed={notificationsEnabled} title={notificationsEnabled ? t('panel.notificationsOnHint') : t('panel.notificationsOffHint')}>
              <Bell size={15} /> <span>{notificationsEnabled ? t('panel.notificationsOn') : t('panel.notifications')}</span>
            </button>
            <button type="button" onClick={exportAlerts} disabled={!typeFilteredAlerts.length} title={t('panel.csvHint')}>
              <Download size={15} /> <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={exportImage}
              disabled={imageState === 'busy' || !feedReady}
              title={imageState === 'error' ? t('panel.imageError') : t('panel.imageHint')}
            >
              <ImageDown size={15} /> <span>{imageState === 'busy' ? t('panel.imageBusy') : t('panel.image')}</span>
            </button>
            <button
              type="button"
              onClick={() => void copySummary()}
              className={copied ? 'is-copied' : ''}
              title={copied ? t('selected.copied') : t('panel.copySummaryHint')}
              aria-label={t('panel.copySummary')}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />} <span>{t('panel.copySummary')}</span>
            </button>
          </div>

          <p className="panel-shortcuts">{t('panel.shortcuts')}</p>

          <div className="region-actions notify-options" role="group" aria-label={t('panel.notifyAria')}>
            <button
              type="button"
              className={notifyFavoritesOnly ? 'filter-active' : ''}
              aria-pressed={notifyFavoritesOnly}
              onClick={() => setNotifyFavoritesOnly((current) => !current)}
              title={t('panel.favOnlyHint')}
            >
              <Star size={15} /> <span>{t('panel.favOnly', { count: favorites.length })}</span>
            </button>
            <button
              type="button"
              className={notifySound ? 'filter-active' : ''}
              aria-pressed={notifySound}
              onClick={() => setNotifySound((current) => !current)}
              title={t('panel.soundHint')}
            >
              <Bell size={15} /> <span>{t('panel.sound')}</span>
            </button>
            <button
              type="button"
              className={notifyQuiet ? 'filter-active' : ''}
              aria-pressed={notifyQuiet}
              onClick={() => setNotifyQuiet((current) => !current)}
              title={t('panel.quietHint')}
            >
              <Moon size={15} /> <span>{t('panel.quiet')}</span>
            </button>
            <button
              type="button"
              className={shortcutsOpen ? 'filter-active' : ''}
              aria-pressed={shortcutsOpen}
              aria-keyshortcuts="?"
              onClick={() => setShortcutsOpen((current) => !current)}
              title={t('shortcuts.hint')}
            >
              <Keyboard size={15} /> <span>{t('shortcuts.button')}</span>
            </button>
            <button
              type="button"
              onClick={printReport}
              title={t('panel.printHint')}
            >
              <Printer size={15} /> <span>{t('panel.print')}</span>
            </button>
          </div>

          {notifyFavoritesOnly && favorites.length === 0 && (
            <p className="notify-hint">{t('panel.notifyHint')}</p>
          )}

          <div className="region-count"><span>{t('panel.countLine', { visible: visibleRegions.length, total: regions.length })}</span></div>
          <div className="region-list" ref={regionListRef}>
            {visibleRegions.map((region) => {
              const visualState = visualStateOf(region.id)
              const level = regionLevels[region.id]
              const kindClass = regionKinds[region.id] ? ` kind-${regionKinds[region.id]}` : ''
              return (
                <button
                  key={region.id}
                  className={`region-row${selectedId === region.id ? ' row-selected' : ''}`}
                  title={favNotes[region.id] || undefined}
                  type="button"
                  onClick={() => setSelectedId(region.id)}
                >
                  <span className={`row-marker state-${visualState}${level ? ` level-${level}` : ''}${kindClass}`} />
                  <span className="row-name">{displayTitle(region)}</span>
                  <span className={`row-status status-label-${visualState}${level ? ` level-${level}` : ''}`}>{regionLabels[region.id]}</span>
                  <svg className="row-spark" viewBox="0 0 46 12" preserveAspectRatio="none" aria-hidden="true">
                    <polyline points={sparkPoints(sparkSeries(regionHistory[region.id] ?? [], 60), 46, 12)} />
                  </svg>
                  {dangerById[region.id] > 0 && (
                    <b className={`danger-chip ${dangerTierClass(dangerById[region.id])}`} title={t('panel.dangerHint')}>{dangerById[region.id]}</b>
                  )}
                  <ArrowUpRight size={14} className="row-arrow" />
                </button>
              )
            })}
            {visibleRegions.length === 0 && <p className="empty-results">{t('panel.empty')}</p>}
          </div>

          {compareRows.length > 0 && (
            <div className="compare-card" role="group" aria-label={t('compare.title')}>
              <div className="compare-head">
                <Scale size={13} />
                <span className="raion-heading">{t('compare.title')}</span>
                <button type="button" className="compare-clear" onClick={() => setCompareIds([])}>{t('compare.clear')}</button>
              </div>
              {compareRows.map((row) => (
                <div className="compare-row" key={row.id}>
                  <button type="button" className="compare-name" onClick={() => focusRegion(row.id)} title={t('compare.open', { region: row.title })}>
                    <i className={`row-marker state-${row.state}${row.level ? ` level-${row.level}` : ''}`} />
                    <span>{row.title}</span>
                  </button>
                  <b className={`danger-chip ${dangerTierClass(row.danger)}`} title={t('compare.danger')}>{row.danger}</b>
                  <span className="compare-minutes" title={t('compare.today')}>{formatMinutes(lang, row.todayMinutes)}</span>
                  <span className="compare-raions" title={t('compare.raions')}>{row.raions}</span>
                  <button type="button" className="compare-remove" onClick={() => setCompareIds((current) => toggleCompare(current, row.id))} aria-label={t('compare.remove')}>×</button>
                </div>
              ))}
            </div>
          )}

          <div className="region-panel-footer">
            <a href={sourceUrl} target="_blank" rel="noreferrer" className="source-link">
              <Wifi size={14} /> {t('panel.source', { source: feedSource || 'api.ukrainealarm.com' })} <ArrowUpRight size={13} />
            </a>
          </div>

          <details className="activity-panel">
            <summary><History size={15} /> {t('panel.log')} <span>{activityHistory.length}</span></summary>
            <div className="log-tools">
              <div className="log-filter" role="group" aria-label={t('panel.logFilterAria')}>
                {(['all', 'new', 'ended'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={logFilter === mode ? 'log-filter-btn filter-active' : 'log-filter-btn'}
                    onClick={() => setLogFilter(mode)}
                  >
                    {t(logFilterKeys[mode])}
                  </button>
                ))}
              </div>
              <input
                className="log-search"
                type="search"
                value={logQuery}
                onChange={(event) => setLogQuery(event.target.value)}
                placeholder={t('panel.logSearch')}
                aria-label={t('panel.logSearch')}
              />
            </div>
            <div className="activity-list">
              {historyGroups.map((group) => (
                <div className="activity-day-block" key={group.day}>
                  <div className="activity-day">
                    {group.label === 'today' ? t('panel.logToday') : group.label === 'yesterday' ? t('panel.logYesterday') : group.label}
                  </div>
                  {group.events.map((event) => (
                    <div className="activity-event" key={event.id}>
                      <i className={event.action === 'new' ? 'event-new' : 'event-ended'} />
                      <div>
                        <strong>{event.action === 'new' ? t('panel.logNew') : t('panel.logEnded')}</strong>
                        <span>{displayAlertLocation(event.alert)} · {alertTypeLabel(lang, event.alert.type)}</span>
                        <time>{formatClock(lang, event.at)}</time>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
              {activityHistory.length === 0 && <p>{t('panel.logEmpty')}</p>}
              {activityHistory.length > 0 && filteredLog.length === 0 && <p>{t('panel.logNoMatches')}</p>}
              {filteredLog.length > 40 && !historyExpanded && (
                <button className="log-more" onClick={() => setHistoryExpanded(true)}>
                  {t('panel.logMore', { n: filteredLog.length - 40 })}
                </button>
              )}
            </div>
          </details>
        </aside>
      </div>

      <div className="bottom-band">
        <div className="band-col band-digest">
        <div className="digest-card">
          <span className="eyebrow">{t('digest.title')}</span>
          <div className="digest-row">
            <strong className="digest-value">{formatMinutes(lang, todayMinutes)}</strong>
            <span className={`digest-delta ${digest === null || digest.delta === 0 ? 'is-flat' : digest.delta > 0 ? 'is-up' : 'is-down'}`}>
              {digest === null ? '·' : digest.delta > 0 ? '↑' : digest.delta < 0 ? '↓' : '→'} {digestText}
            </span>
            <span className="digest-sub">{t('digest.yesterday')}: {yesterdayMinutes === null ? '—' : formatMinutes(lang, yesterdayMinutes)}</span>
          </div>
          {digestTop ? (
            <p className="digest-top">
              {t('digest.top', {
                region: regionTitle(lang, digestTop[0], regionMetadata[digestTop[0]]?.title ?? digestTop[0]),
                minutes: formatMinutes(lang, digestTop[1]),
              })}
            </p>
          ) : (
            <p className="digest-top">{t('digest.calm')}</p>
          )}
        </div>

        <div className="day-stats">
          <div title={t('day.observedHint')}><span>{t('day.observed')}</span><strong>{dayStats.observed}</strong></div>
          <div title={t('day.quietHint')}><span>{t('day.quiet')}</span><strong>{dayStats.quiet}</strong></div>
          <div title={t('day.gapsHint')}><span>{t('day.gaps')}</span><strong>{Math.max(0, dayStats.span - dayStats.observed)}</strong></div>
          <div title={t('day.redUnitHint')}><span>{t('day.redUnit')}</span><strong>{dayStats.redMinutes}</strong></div>
        </div>

        </div>

        <section className="band-card band-week">
        <div className="week-head">
          <span className="eyebrow">{t('week.title')}</span>
          <span className="day-meta">{t('week.hint')}</span>
          <span className="week-days-meta">{t('week.daysUtc')}</span>
        </div>
        <div className="week-chart" role="img" aria-label={t('week.aria')}>
          {(() => {
            const worstIdx = worstDayIndex(weekBars.map((item) => item.active))
            return weekBars.map((bar, barIndex) => (
            <div key={bar.day} className="week-col" title={`${bar.day} · ${formatMinutes(lang, bar.active * 5)} · ${formatMinutes(lang, bar.red * 5)}`}>
              <span className="week-bar">
                <i className="week-red" style={{ height: `${bar.redPercent}%` }} />
                <i className="week-yellow" style={{ height: `${bar.yellowPercent}%` }} />
              </span>
              <span className="week-label">{bar.label}</span>
              {barIndex === worstIdx && <span className="week-worst">{t('week.worstTag')}</span>}
            </div>
            ))
          })()}
        </div>

        {(() => {
          const fortnight = lastFortnightDays(weekTotals, utcDayOf(new Date(tickAt)), 15)
          const peak = Math.max(1, ...fortnight.map((day) => day.active))
          const values = fortnight.map((day) => day.active / peak)
          const points = sparkPoints(values, 100, 22)
          if (!points) return null
          return (
            <div className="fortnight-block">
              <span className="day-meta">{t('week.fortnight')}</span>
              <svg className="fortnight-spark" viewBox="0 0 100 22" preserveAspectRatio="none" role="img" aria-label={t('week.fortnightAria', { peak: peak * 5 })}>
                <polyline points={points} />
                {fortnight.map((day, index) => day.active === peak && (
                  <circle key={day.day} cx={(index / (fortnight.length - 1)) * 100} cy={22 - day.active / peak * 22} r={1.4} className="fortnight-peak" />
                ))}
              </svg>
            </div>
          )
        })()}

        <details className="week-table-block">
          <summary>{t('week.table')}</summary>
          <table className="week-table">
            <thead>
              <tr>
                <th>{t('week.colDay')}</th>
                <th>{t('week.colMinutes')}</th>
                <th>{t('week.colShare')}</th>
                <th>{t('week.colRed')}</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const shares = weekShares(weekBars.map((bar) => bar.active))
                const worst = worstDayIndex(weekBars.map((bar) => bar.active))
                return weekBars.map((bar, index) => (
                  <tr key={bar.day} className={index === worst ? 'is-worst' : undefined}>
                    <td>{bar.label} <small>{bar.day.slice(5)}</small></td>
                    <td>{formatMinutes(lang, bar.active * 5)}</td>
                    <td>{shares[index]}%</td>
                    <td>{formatMinutes(lang, bar.red * 5)}</td>
                  </tr>
                ))
              })()}
            </tbody>
          </table>
          {worstDayIndex(weekBars.map((bar) => bar.active)) >= 0 && (
            <p className="week-worst-note">
              {t('week.worst', { day: weekBars[worstDayIndex(weekBars.map((bar) => bar.active))].label })}
            </p>
          )}
        </details>

        </section>

        <section className="band-card band-more">
          <details className="band-acc" open>
            <summary>
              <History size={15} />
              <span className="eyebrow">{t('day.eyebrow')}</span>
              <span className="day-meta">{t('day.coverage', { buckets: dayStats.observed, percent: dayStats.coverage })}</span>
            </summary>
            <p className="day-hint">{t('day.hint')}</p>
        <div className="day-chart-wrap">
          <DayHistoryChart buckets={dayHistory} currentMinute={currentDayMinute} lang={lang} />
          <div className="day-axis">
            <span>{t('day.axisStart')}</span>
            <span>{t('day.axisMid')}</span>
            <span>{t('day.axisEnd')}</span>
          </div>
        </div>

        <div className="day-ranking-head">
          <span className="eyebrow">{t('day.ranking')}</span>
          <button type="button" onClick={exportJson} disabled={!typeFilteredAlerts.length} title={t('day.jsonHint')}>
            <Braces size={14} /> <span>{t('day.json')}</span>
          </button>
          <button type="button" onClick={exportAlertsCsv} disabled={!typeFilteredAlerts.length} title={t('day.csvLiveHint')}>
            <FileSpreadsheet size={14} /> <span>{t('day.csvLive')}</span>
          </button>
          <button type="button" onClick={exportDayHistory} disabled={!dayHistory.length}>
            <Download size={14} /> <span>{t('day.csv')}</span>
          </button>
        </div>

        {dayRanking.length ? (
          <ol className="day-ranking">
            {dayRanking.map((item, index) => (
              <li key={item.id}>
                <button type="button" onClick={() => focusRegion(item.id)}>
                  <span className="rank-index">{index + 1}</span>
                  <span className="rank-name">{regionTitle(lang, item.id, regionMetadata[item.id]?.title ?? item.id)}</span>
                  <span className="rank-bar">
                    <i className="rank-red" style={{ width: `${(item.red / dayRanking[0].minutes) * 100}%` }} />
                    <i className="rank-yellow" style={{ width: `${((item.minutes - item.red) / dayRanking[0].minutes) * 100}%` }} />
                  </span>
                  <span className="rank-value">{formatMinutes(lang, item.minutes)}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : <p className="day-hint">{t('day.empty')}</p>}

          </details>

          <details className="band-acc">
            <summary>
              <Activity size={15} />
              <span className="eyebrow">{t('radar.title')}</span>
              <span className="day-meta">{t('radar.hint')}</span>
            </summary>
        {(() => {
          const totals = kindTotals(typeFilteredAlerts)
          const values = radarKinds.map((kind) => totals[kind])
          const points = radarPolygon(values, 44)
          const labels = radarPolygon(values.map(() => 1), 56)
          const grid = [0.33, 0.66, 1].map((scale) => radarPolygon([1, 1, 1, 1, 1, 1], 44 * scale))
          const toAttr = (list: { x: number; y: number }[]) => list.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
          const hasAny = values.some((value) => value > 0)
          return (
            <div className="radar-wrap" role="img" aria-label={t('radar.aria', { kinds: radarKinds.map((kind, index) => `${t(kindKeys[kind])}: ${values[index]}`).join(', ') })}>
              <svg viewBox="-64 -64 128 128" className="radar-svg">
                {grid.map((ring, index) => (
                  <polygon key={index} points={toAttr(ring)} className="radar-grid" />
                ))}
                {radarKinds.map((kind, index) => (
                  <line key={kind} x1={0} y1={0} x2={labels[index].x} y2={labels[index].y} className="radar-axis" />
                ))}
                <polygon points={toAttr(points)} className={`radar-shape${hasAny ? '' : ' is-empty'}`} />
                {radarKinds.map((kind, index) => (
                  <text
                    key={kind}
                    x={labels[index].x}
                    y={labels[index].y}
                    className="radar-label"
                    textAnchor={Math.abs(labels[index].x) < 4 ? 'middle' : labels[index].x > 0 ? 'start' : 'end'}
                    dominantBaseline="middle"
                  >
                    {t(kindKeys[kind])} {values[index] || ''}
                  </text>
                ))}
              </svg>
            </div>
          )
        })()}

          </details>

          <details className="band-acc">
            <summary><Activity size={15} /> <span className="eyebrow">{t('about.title')}</span></summary>
        <dl className="about-list">
          <div>
            <dt>{t('about.source')}</dt>
            <dd>{t('about.sourceBody', { source: feedSource || 'api.ukrainealarm.com' })}</dd>
          </div>
          <div>
            <dt>{t('about.delay')}</dt>
            <dd>{t('about.delayBody')}</dd>
          </div>
          <div>
            <dt>{t('about.levels')}</dt>
            <dd>{t('about.levelsBody')}</dd>
          </div>
          <div>
            <dt>{t('about.score')}</dt>
            <dd>{t('about.scoreBody')}</dd>
          </div>
          <div>
            <dt>{t('about.privacy')}</dt>
            <dd>{t('about.privacyBody')}</dd>
          </div>
        </dl>
          </details>
        </section>
      </div>

      <div className="print-only" aria-hidden="true">
        <h2>{t('print.title')}</h2>
        <p>{t('print.generated', { time: formatClock(lang, new Date(tickAt).toISOString()) })}</p>
        <p>{t('print.stats', { active: activeCount, red: redCount, yellow: yellowCount, partial: partialRegionCount })}</p>
        {printTop.length ? (
          <ol className="print-list">
            {printTop.map(([regionId, score]) => {
              const title = regions.find((region) => region.id === regionId)?.title ?? regionId
              const age = ageById[regionId] ?? 0
              return (
                <li key={regionId}>
                  {title} — {t('print.score', { score })} · {t('selected.ongoing', { duration: formatMinutes(lang, age) })}
                </li>
              )
            })}
          </ol>
        ) : (
          <p>{t('print.none')}</p>
        )}

        <h3>{t('print.tableTitle')}</h3>
        <table className="print-table">
          <thead>
            <tr>
              <th>{t('print.colRegion')}</th>
              <th>{t('print.colState')}</th>
              <th>{t('print.colDanger')}</th>
              <th>{t('print.colToday')}</th>
              <th>{t('print.colRaions')}</th>
            </tr>
          </thead>
          <tbody>
            {regions.map((region) => {
              const state = statuses[region.id] ?? 'unknown'
              return (
                <tr key={region.id}>
                  <td>{displayTitle(region)}</td>
                  <td>{regionLabels[region.id] ?? t(statusKeys[state])}</td>
                  <td>{dangerById[region.id] ?? 0}</td>
                  <td>{formatMinutes(lang, dayStats.minutes[region.id] ?? 0)}</td>
                  <td>{(summaries[region.id]?.raions ?? []).length}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>


      <footer className="app-footer">
        <p className="footer-source">{t('footer.source', { time: updatedAt ? `${updatedAt.toISOString().slice(11, 16)} UTC` : '—' })}</p>
        <p>{t('footer.disclaimer')}</p>
        <span>
          {t('footer.borders')} <a href="https://mapsvg.com/maps/ukraine" target="_blank" rel="noreferrer">MapSVG</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
          {feedSource && <> · {t('footer.data')} <a href={sourceUrl} target="_blank" rel="noreferrer">{t('footer.alarmSource')}</a></>}
          {' · '}<a href={`${import.meta.env.BASE_URL}widget.html`}>{t('footer.widget')}</a>
          {' · '}<a href="https://raw.githubusercontent.com/nothing12-glitch/alert.ukraine.map/feed/alerts.json" target="_blank" rel="noreferrer">API</a>
          {' · '}<span className="footer-pwa">PWA</span>
        </span>
      </footer>
    </main>
  )
}

export default App
