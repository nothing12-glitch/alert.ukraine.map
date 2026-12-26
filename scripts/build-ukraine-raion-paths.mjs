// Генерує shared/ukraine-raion-paths.mjs: SVG-контури районів (після реформи 2020)
// у системі координат мапи @svg-maps/ukraine (viewBox 0 0 1000 670).
// Джерело геометрії — OpenStreetMap через Overpass (admin_level=6 — райони,
// admin_level=4 — області). Кеш сирого JSON — у scripts/.cache/ (не в гоні).
//
// Запуск: npm run sync:raion-paths   (потрібен вихід у мережу, 5–10 хв)
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ukraineMap from '@svg-maps/ukraine'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const cacheDir = join(root, 'scripts', '.cache')
const outputFile = join(root, 'src', 'ukraine-raion-shapes.ts')

const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]

const oblastToRegionId = {
  'Вінницька область': 'vinnytsia', 'Волинська область': 'volyn', 'Дніпропетровська область': 'dnipropetrovsk',
  'Донецька область': 'donetsk', 'Житомирська область': 'zhytomyr', 'Закарпатська область': 'zakarpattia',
  'Запорізька область': 'zaporizhia', 'Івано-Франківська область': 'ivano-frankivsk', 'Київська область': 'kyiv',
  'Кіровоградська область': 'kirovohrad', 'Луганська область': 'luhansk', 'Львівська область': 'lviv',
  'Миколаївська область': 'mykolaiv', 'Одеська область': 'odessa', 'Полтавська область': 'poltava',
  'Рівненська область': 'rivne', 'Сумська область': 'sumy', 'Тернопільська область': 'ternopil',
  'Харківська область': 'kharkiv', 'Херсонська область': 'kherson', 'Хмельницька область': 'khmelnytskyi',
  'Черкаська область': 'cherkasy', 'Чернігівська область': 'chernihiv', 'Чернівецька область': 'chernivtsi',
  'Автономна Республіка Крим': 'crimea', 'Київ': 'kyiv-city', 'Севастополь': 'crimea',
}

async function fetchOverpass(name, adminLevel) {
  const cacheFile = join(cacheDir, `${name}.json`)
  if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, 'utf8'))
  const data = `[out:json][timeout:600];area["ISO3166-1"="UA"]["admin_level"="2"]->.ua;(relation(area.ua)["boundary"="administrative"]["admin_level"="${adminLevel}"];>;);out geom qt;`
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'User-Agent': 'alert-ukraine-map-builder/1.0 (github.com/nothing12-glitch)', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(data)}`,
        signal: AbortSignal.timeout(660_000),
      })
      if (!response.ok) {
        console.warn(`${endpoint} -> HTTP ${response.status}`)
        continue
      }
      const text = await response.text()
      if (!text.startsWith('{')) {
        console.warn(`${endpoint} -> не-JSON відповідь`)
        continue
      }
      mkdirSync(cacheDir, { recursive: true })
      writeFileSync(cacheFile, text)
      return JSON.parse(text)
    } catch (error) {
      console.warn(`${endpoint} -> ${error.message}`)
    }
  }
  throw new Error(`Не вдалося отримати ${name} з жодного дзеркала Overpass`)
}

// ————— Геометрія OSM —————

function wayGeometries(payload) {
  const map = new Map()
  for (const element of payload.elements) {
    if (element.type === 'way' && Array.isArray(element.geometry)) {
      map.set(element.id, element.geometry.map((p) => [p.lon, p.lat]))
    }
  }
  return map
}

// Зчеплюємо ways у замкнені кільця; роль (outer/inner) зберігаємо.
// Спершу — строге зчеплення по квантованих кінцях (OSM-вузли совпадають точно).
// Те, що не замкнулось (розриви в OSM-межах до ~3 км), добудовуємо «найближчий
// до найближчого» з допуском — на масштабі мапи (55 px/°) це <2 px.
const LINK_TOL = 0.03
const qkey = (p) => `${Math.round(p[0] * 1000)}:${Math.round(p[1] * 1000)}`
const samePoint = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6
function assembleRings(relation, ways) {
  const segments = (relation.members ?? [])
    .map((member) => ({ role: member.role || 'outer', points: ways.get(member.ref) }))
    .filter((segment) => segment.points && segment.points.length > 3)
  const rings = []
  const used = new Array(segments.length).fill(false)

  const attachExact = (chainRef, role) => {
    const head = qkey(chainRef.v[0])
    const tail = qkey(chainRef.v[chainRef.v.length - 1])
    for (let i = 0; i < segments.length; i += 1) {
      if (used[i] || segments[i].role !== role) continue
      const pts = segments[i].points
      const first = qkey(pts[0])
      const last = qkey(pts[pts.length - 1])
      if (last === head) {
        chainRef.v = pts.slice(0, -1).concat(chainRef.v)
        used[i] = true
        return true
      }
      if (first === tail) {
        chainRef.v = chainRef.v.concat(pts.slice(1))
        used[i] = true
        return true
      }
    }
    return false
  }

  const attachLoose = (chainRef, role) => {
    const head = chainRef.v[0]
    const tail = chainRef.v[chainRef.v.length - 1]
    let best = null
    let bestDist = Infinity
    for (let i = 0; i < segments.length; i += 1) {
      if (used[i] || segments[i].role !== role) continue
      const pts = segments[i].points
      const last = pts[pts.length - 1]
      const options = [
        [Math.hypot(tail[0] - pts[0][0], tail[1] - pts[0][1]), () => chainRef.v.concat(pts.slice(1))],
        [Math.hypot(tail[0] - last[0], tail[1] - last[1]), () => chainRef.v.concat(pts.slice(0, -1).reverse())],
        [Math.hypot(head[0] - last[0], head[1] - last[1]), () => pts.slice(0, -1).concat(chainRef.v)],
        [Math.hypot(head[0] - pts[0][0], head[1] - pts[0][1]), () => pts.slice(1).reverse().concat(chainRef.v)],
      ]
      for (const [d, merge] of options) {
        if (d < bestDist) {
          bestDist = d
          best = { merge, index: i }
        }
      }
    }
    if (!best || bestDist > LINK_TOL) return false
    chainRef.v = best.merge()
    used[best.index] = true
    return true
  }

  for (let start = 0; start < segments.length; start += 1) {
    if (used[start]) continue
    used[start] = true
    const chainRef = { v: segments[start].points.slice() }
    const role = segments[start].role
    for (let guard = 0; guard < segments.length && qkey(chainRef.v[0]) !== qkey(chainRef.v[chainRef.v.length - 1]); guard += 1) {
      if (!attachExact(chainRef, role)) break
    }
    if (qkey(chainRef.v[0]) !== qkey(chainRef.v[chainRef.v.length - 1])) {
      for (let guard = 0; guard < segments.length; guard += 1) {
        if (!attachLoose(chainRef, role) || qkey(chainRef.v[0]) === qkey(chainRef.v[chainRef.v.length - 1])) break
      }
    }
    const chain = chainRef.v
    if (chain.length > 4) {
      if (!samePoint(chain[0], chain[chain.length - 1])) chain.push(chain[0].slice())
      rings.push({ role, points: chain })
    }
  }
  return rings
}

function ringArea(points) {
  let sum = 0
  for (let i = 0; i < points.length - 1; i += 1) sum += points[i][0] * points[i + 1][1] - points[i + 1][0] * points[i][1]
  return Math.abs(sum / 2)
}

// Ramer–Douglas–Peucker.
function simplify(points, epsilon) {
  if (points.length < 3) return points
  const [x1, y1] = points[0]
  const [x2, y2] = points[points.length - 1]
  const dx = x2 - x1
  const dy = y2 - y1
  const norm = Math.hypot(dx, dy) || 1e-9
  let worst = -1
  let index = 0
  for (let i = 1; i < points.length - 1; i += 1) {
    const dist = Math.abs(dy * (points[i][0] - x1) - dx * (points[i][1] - y1)) / norm
    if (dist > worst) {
      worst = dist
      index = i
    }
  }
  if (worst <= epsilon) return [points[0], points[points.length - 1]]
  const left = simplify(points.slice(0, index + 1), epsilon)
  const right = simplify(points.slice(index), epsilon)
  return left.slice(0, -1).concat(right)
}

// DP на замкненому кільці вироджується (база нульова), тому ріжемо кільце
// у найбільш протилежній точці й спрощуємо дві відкриті дуги.
function simplifyRing(points, epsilon) {
  const n = points.length
  const closed = n > 3 && Math.abs(points[0][0] - points[n - 1][0]) < 1e-9 && Math.abs(points[0][1] - points[n - 1][1]) < 1e-9
  if (!closed) return simplify(points, epsilon)
  let pivot = 1
  let far = -1
  for (let i = 1; i < n - 1; i += 1) {
    const d = Math.hypot(points[i][0] - points[0][0], points[i][1] - points[0][1])
    if (d > far) {
      far = d
      pivot = i
    }
  }
  const a = simplify(points.slice(0, pivot + 1), epsilon)
  const b = simplify(points.slice(pivot), epsilon)
  return a.slice(0, -1).concat(b)
}

function subsample(points, target) {
  const step = Math.max(1, Math.floor(points.length / target))
  const out = []
  for (let i = 0; i < points.length; i += step) out.push(points[i])
  return out
}

function ringCentroid(points) {
  let area = 0
  let x = 0
  let y = 0
  for (let i = 0; i < points.length - 1; i += 1) {
    const cross = points[i][0] * points[i + 1][1] - points[i + 1][0] * points[i][1]
    area += cross
    x += (points[i][0] + points[i + 1][0]) * cross
    y += (points[i][1] + points[i + 1][1]) * cross
  }
  if (Math.abs(area) < 1e-12) {
    let sx = 0
    let sy = 0
    for (const p of points) {
      sx += p[0]
      sy += p[1]
    }
    return [sx / points.length, sy / points.length]
  }
  return [x / (3 * area), y / (3 * area)]
}

// Кандидати для PIP: барицентр кільця + рівномірна вибірка вершин і середин.
function interiorCandidates(points) {
  const out = [ringCentroid(points)]
  const step = Math.max(1, Math.floor(points.length / 60))
  for (let i = 0; i < points.length - 1; i += step) {
    out.push(points[i])
    out.push([(points[i][0] + points[(i + step) % points.length][0]) / 2, (points[i][1] + points[(i + step) % points.length][1]) / 2])
  }
  return out
}

function pointInRings(rings, x, y) {
  let inside = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]
      const [xj, yj] = ring[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
  }
  return inside
}

// ————— SVG-геометрія @svg-maps/ukraine —————

// Шляхи MapSVG містять лише M/L/H/V/Z — розгортаємо в полілінію.
function svgPoints(d) {
  const tokens = d.match(/[MmLlZzHhVv]|-?\d*\.?\d+/g) ?? []
  let x = 0
  let y = 0
  let i = 0
  let cmd = ''
  let start = null
  const pts = []
  while (i < tokens.length) {
    const token = tokens[i]
    if (/[A-Za-z]/.test(token)) {
      cmd = token
      i += 1
      continue
    }
    const num = () => Number(tokens[i++])
    const relative = cmd === cmd.toLowerCase()
    const base = cmd.toUpperCase()
    if (base === 'M' || base === 'L') {
      let nx = num()
      let ny = num()
      if (relative) {
        nx += x
        ny += y
      }
      x = nx
      y = ny
      pts.push([x, y])
      if (base === 'M') start = [x, y]
      cmd = base === 'M' ? (relative ? 'l' : 'L') : cmd
    } else if (base === 'H') {
      let nx = num()
      if (relative) nx += x
      x = nx
      pts.push([x, y])
    } else if (base === 'V') {
      let ny = num()
      if (relative) ny += y
      y = ny
      pts.push([x, y])
    } else if (base === 'Z') {
      i += 1
      if (start) {
        x = start[0]
        y = start[1]
      }
    } else {
      i += 1
    }
  }
  return pts
}

// ————— Афінна підгонка OSM -> SVG (ICP) —————

function solveAffine(src, dst) {
  const N = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const vx = [0, 0, 0]
  const vy = [0, 0, 0]
  for (let i = 0; i < src.length; i += 1) {
    const row = [src[i][0], src[i][1], 1]
    for (let a = 0; a < 3; a += 1) {
      vx[a] += row[a] * dst[i][0]
      vy[a] += row[a] * dst[i][1]
      for (let b = 0; b < 3; b += 1) N[a][b] += row[a] * row[b]
    }
  }
  const solveColumn = (v) => {
    const M = N.map((r, i) => r.concat([v[i]]))
    for (let c = 0; c < 3; c += 1) {
      let pivot = c
      for (let r = c + 1; r < 3; r += 1) if (Math.abs(M[r][c]) > Math.abs(M[pivot][c])) pivot = r
      ;[M[c], M[pivot]] = [M[pivot], M[c]]
      for (let r = 0; r < 3; r += 1) {
        if (r === c) continue
        const factor = M[r][c] / M[c][c]
        for (let k = c; k <= 3; k += 1) M[r][k] -= factor * M[c][k]
      }
    }
    return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]]
  }
  const px = solveColumn(vx)
  const py = solveColumn(vy)
  return { a: px[0], b: px[1], c: px[2], d: py[0], e: py[1], f: py[2] }
}

function apply(T, p) {
  return [T.a * p[0] + T.b * p[1] + T.c, T.d * p[0] + T.e * p[1] + T.f]
}

function nearest(points, p) {
  let best = null
  let bd = Infinity
  for (const q of points) {
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const dd = dx * dx + dy * dy
    if (dd < bd) {
      bd = dd
      best = q
    }
  }
  return best
}

// Ітеративно хвилюємо афінну пару «точки OSM -> найближчі точки SVG».
function icpFit(pairs, initial, iterations, radius0) {
  let T = initial
  for (let iter = 0; iter < iterations; iter += 1) {
    const radius = Math.max(4, radius0 * Math.exp((-2.6 * iter) / Math.max(1, iterations - 1)))
    const src = []
    const dst = []
    let sum = 0
    let worst = 0
    let n = 0
    for (const pair of pairs) {
      for (const p of pair.osm) {
        const t = apply(T, p)
        const q = nearest(pair.svg, t)
        if (!q) continue
        const dist = Math.hypot(q[0] - t[0], q[1] - t[1])
        if (dist > worst) worst = dist
        sum += dist
        n += 1
        if (dist <= radius) {
          src.push(p)
          dst.push(q)
        }
      }
    }
    if (src.length > 12) T = solveAffine(src, dst)
    if (iter % 5 === 0 || iter === iterations - 1) {
      console.log(`  icp ${iter}: середня ${(sum / n).toFixed(2)}, гірша ${worst.toFixed(1)}`)
    }
  }
  return T
}

async function main() {
  console.log('Завантажую райони…')
  const raionPayload = await fetchOverpass('raions', '6')
  console.log('Завантажую області…')
  const oblastPayload = await fetchOverpass('oblasts', '4')

  const raionWays = wayGeometries(raionPayload)
  const oblastWays = wayGeometries(oblastPayload)
  const raions = raionPayload.elements.filter((e) => e.type === 'relation' && e.tags?.name)
  const oblasts = oblastPayload.elements.filter((e) => e.type === 'relation' && oblastToRegionId[e.tags?.name])
  console.log(`OSM: ${raions.length} районів, ${oblasts.length} областей`)

  // Кільці областей у геокоординатах: для PIP (район -> область).
  const oblastRings = new Map()
  for (const oblast of oblasts) {
    const rings = assembleRings(oblast, oblastWays)
      .filter((r) => ringArea(r.points) > 1e-6)
      .map((r) => ({ role: r.role, points: simplifyRing(r.points, 0.004) }))
    if (rings.length) oblastRings.set(oblast.tags.name, rings)
  }

  // Глобальна афінна підгонка через ICP по контурах областей.
  const start = { a: 998 / 18.09, b: 0, c: 1 - 22.14 * (998 / 18.09), d: 0, e: -668 / 8.2, f: 669 + (668 / 8.2) * 44.18 }
  const fitPairs = []
  for (const [osmName, rings] of oblastRings) {
    const svg = ukraineMap.locations.find((l) => l.id === oblastToRegionId[osmName])
    if (!svg) continue
    fitPairs.push({ osm: rings.flatMap((r) => subsample(r.points, r.points.length > 4000 ? 80 : 30)), svg: subsample(svgPoints(svg.path), 400) })
  }
  console.log('Підгонка глобальної проекції…')
  const globalT = icpFit(fitPairs, start, 25, 160)

  // Локальні поправки на кожну область: той самий ICP, стартуючи з глобальної.
  console.log('Локальні поправки областей…')
  const localT = new Map()
  for (const [osmName, rings] of oblastRings) {
    const svg = ukraineMap.locations.find((l) => l.id === oblastToRegionId[osmName])
    if (!svg) continue
    const pair = [{ osm: rings.flatMap((r) => subsample(r.points, 220)), svg: subsample(svgPoints(svg.path), 700) }]
    const corrected = icpFit(pair, globalT, 8, 30)
    localT.set(osmName, corrected)
    if (localT.size % 8 === 0) console.log(`  ${localT.size}/${oblastRings.size} областей`)
  }

  // Район -> область: PIP centroid найбільшого зовнішнього кільця.
  const shapes = []
  const seen = new Set()
  let skipped = 0
  for (const raion of raions) {
    const rings = assembleRings(raion, raionWays).filter((r) => r.points.length > 6)
    const outers = rings.filter((r) => r.role === 'outer')
    if (!outers.length) {
      skipped += 1
      continue
    }
    outers.sort((left, right) => ringArea(right.points) - ringArea(left.points))
    let oblastName = null
    for (const [cx, cy] of interiorCandidates(outers[0].points)) {
      for (const [name, allRings] of oblastRings) {
        if (pointInRings(allRings.map((r) => r.points), cx, cy)) {
          oblastName = name
          break
        }
      }
      if (oblastName) break
    }
    if (!oblastName) {
      // Fallback для рваних OSM-меж (Луганська область): bbox області навколо
      // центра району. Помилка тут коштує лише іншої групування, не геометрії.
      const [cx, cy] = ringCentroid(outers[0].points)
      let bestArea = Infinity
      for (const oblast of oblasts) {
        const b = oblast.bounds
        if (!b || cx < b.minlon || cx > b.maxlon || cy < b.minlat || cy > b.maxlat) continue
        const area = (b.maxlon - b.minlon) * (b.maxlat - b.minlat)
        if (area < bestArea) {
          bestArea = area
          oblastName = oblast.tags.name
        }
      }
      if (oblastName) console.log(`bbox-fallback: ${raion.tags.name} -> ${oblastName}`)
    }
    if (!oblastName || !oblastToRegionId[oblastName]) {
      console.warn(`Без області: ${raion.tags.name}`)
      skipped += 1
      continue
    }
    if (seen.has(raion.tags.name)) {
      skipped += 1
      continue
    }
    seen.add(raion.tags.name)
    const T = localT.get(oblastName) ?? globalT
    const parts = []
    for (const ring of outers) {
      const pts = simplifyRing(ring.points, 0.0015)
      if (pts.length < 4) continue
      let d = ''
      let last = null
      for (let i = 0; i < pts.length; i += 1) {
        const [sx, sy] = apply(T, pts[i])
        d += (i === 0 ? 'M' : 'L') + sx.toFixed(1) + ' ' + sy.toFixed(1)
        last = [sx, sy]
      }
      const [fx, fy] = apply(T, pts[0])
      if (Math.hypot(last[0] - fx, last[1] - fy) > 0.5) d += `L${fx.toFixed(1)} ${fy.toFixed(1)}`
      parts.push(d + 'Z')
    }
    if (!parts.length) {
      skipped += 1
      continue
    }
    shapes.push({ id: oblastToRegionId[oblastName], name: raion.tags.name, d: parts.join('') })
  }
  console.log(`Готово ${shapes.length} контурів, пропущено ${skipped}`)
  shapes.sort((left, right) => (left.id === right.id ? left.name.localeCompare(right.name, 'uk') : left.id.localeCompare(right.id)))
  console.log(`Розмір даних: ${(JSON.stringify(shapes).length / 1024).toFixed(1)} KB`)

  writeFileSync(
    outputFile,
    `// Автозгенеровано: npm run sync:raion-paths (джерело: OpenStreetMap через Overpass, ${new Date().toISOString().slice(0, 10)}).\n`
    + `// id — ідентифікатор області з @svg-maps/ukraine, name — офіційна назва району, d — контур у viewBox 0 0 1000 670.\n`
    + `export type RaionShape = { id: string; name: string; d: string }\n`
    + `export const raionShapes: RaionShape[] = ${JSON.stringify(shapes, null, 0)} as RaionShape[]\n`,
  )
  console.log(`Записано ${outputFile}`)
}

if (!process.env.RAION_BUILD_LIB) {
  main().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}

export { assembleRings, ringArea, simplify, pointInRings, subsample, wayGeometries, ringCentroid }
