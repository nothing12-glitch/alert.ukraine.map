// Генератор Figma-імпортних макетів нового UI в стилі сайту.
// Використання: node design/figma/generate.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const ukraine = require('@svg-maps/ukraine/index.js')
const { locations } = ukraine.default ?? ukraine

const SANS = 'Bahnschrift, Segoe UI, sans-serif'
const MONO = 'Consolas, Courier New, monospace'

const themes = {
  light: {
    canvas: '#f2f5f0', ink: '#17231e', muted: '#748078', line: '#d8e0da',
    teal: '#245c4e', tealSoft: '#e3efe9', alert: '#d94d3d', alertSoft: 'rgba(217,77,61,0.12)',
    yellow: '#8a6210', yellowSoft: 'rgba(229,178,60,0.16)',
    card: '#fff', cardSoft: '#fbfdfb', chipBg: '#e9efea', btnText: '#f1fff8',
    mapActive: '#e85a46', mapYellow: '#e5b23c', mapClear: '#c5d4cb', mapUnknown: '#d2d9d4',
    mapStroke: '#f2f5f0',
  },
  dark: {
    canvas: '#0e1714', ink: '#e4eee8', muted: '#8fa39a', line: '#2a3d36',
    teal: '#74d3ae', tealSoft: '#1f3a31', alert: '#f26a54', alertSoft: 'rgba(242,106,84,0.16)',
    yellow: '#d8a52f', yellowSoft: 'rgba(216,165,47,0.18)',
    card: '#17261f', cardSoft: '#14211d', chipBg: '#1c2c28', btnText: '#0e1714',
    mapActive: '#d95a43', mapYellow: '#d8a52f', mapClear: '#2c423a', mapUnknown: '#35473f',
    mapStroke: '#0e1714',
  },
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const txt = (x, y, s, o = {}) =>
  `<text x="${x}" y="${y}" font-family="${o.mono ? MONO : SANS}" font-size="${o.size ?? 13}" fill="${o.fill}" font-weight="${o.weight ?? 400}" letter-spacing="${o.ls ?? 0}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}>${esc(s)}</text>`
const rect = (x, y, w, h, o = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx ?? 0}"${o.fill ? ` fill="${o.fill}"` : ' fill="none"'}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw ?? 1}"` : ''}${o.opacity ? ` opacity="${o.opacity}"` : ''}/>`
const dot = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`
const hline = (x1, x2, y, stroke, sw = 1) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${stroke}" stroke-width="${sw}"/>`
const spark = (x, y, points, stroke) => `<polyline points="${points.map(([px, py]) => `${(x + px).toFixed(1)},${(y + py).toFixed(1)}`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="1.4"/>`

const statusFill = (t, st) => st === 'red' ? t.mapActive : st === 'yellow' ? t.mapYellow : st === 'unknown' ? t.mapUnknown : t.mapClear

const mapState = {
  kharkiv: 'red', donetsk: 'red', luhansk: 'red', crimea: 'red', kherson: 'red',
  kyiv: 'yellow', cherkasy: 'yellow', dnipropetrovsk: 'yellow', zhytomyr: 'yellow', sumy: 'yellow',
  chernihiv: 'yellow',
  vinnytsia: 'partial', odesa: 'partial',
  lviv: 'clear', ternopil: 'clear', khmelnytskyi: 'clear', rivne: 'clear', lutsk: 'clear',
  ivanoFrankivsk: 'clear', chernivtsi: 'clear', uzhhorod: 'clear',
  poltava: 'clear', mykolaiv: 'clear', zaporizhzhia: 'clear', kirovohrad: 'clear',
 Lvsk: 'clear',
}

const regionRows = [
  { name: 'Харківська область', st: 'red', dng: '91', mins: '3 год 40 хв', spark: [[0, 8], [4, 5], [8, 6], [12, 3], [16, 4], [20, 2], [24, 2], [28, 1]] },
  { name: 'Донецька область', st: 'red', dng: '87', mins: '3 год 10 хв', spark: [[0, 9], [4, 7], [8, 7], [12, 4], [16, 5], [20, 3], [24, 2], [28, 2]] },
  { name: 'Луганська область', st: 'red', dng: '80', mins: '2 год 55 хв', spark: [[0, 7], [4, 8], [8, 5], [12, 5], [16, 3], [20, 4], [24, 2], [28, 3]] },
  { name: 'Автономна Республіка Крим', st: 'red', dng: '76', mins: '1 год 50 хв', spark: [[0, 6], [4, 4], [8, 5], [12, 3], [16, 3], [20, 2], [24, 3], [28, 1]] },
  { name: 'м. Київ', st: 'yellow', dng: '58', mins: '55 хв', spark: [[0, 9], [4, 9], [8, 7], [12, 8], [16, 5], [20, 6], [24, 4], [28, 5]] },
  { name: 'Київська область', st: 'yellow', dng: '61', mins: '48 хв', spark: [[0, 8], [4, 9], [8, 6], [12, 7], [16, 5], [20, 6], [24, 5], [28, 4]] },
  { name: 'Дніпропетровська область', st: 'yellow', dng: '49', mins: '35 хв', spark: [[0, 9], [4, 8], [8, 9], [12, 7], [16, 8], [20, 6], [24, 7], [28, 6]] },
  { name: 'Львівська область', st: 'clear', dng: '—', mins: '0 хв', spark: [[0, 10], [4, 10], [8, 10], [12, 10], [16, 10], [20, 10], [24, 10], [28, 10]] },
]

const weekDays = [
  { d: '22', act: 46, red: 18 }, { d: '23', act: 62, red: 30 }, { d: '24', act: 38, red: 12 },
  { d: '25', act: 71, red: 34 }, { d: '26', act: 55, red: 22 }, { d: '27', act: 84, red: 44 }, { d: '28', act: 66, red: 26 },
]

const topRaions = [
  { name: 'Харківський район', mins: '3 год 40 хв' },
  { name: 'Кальміуський район', mins: '3 год 05 хв' },
  { name: 'Словʼянський район', mins: '2 год 50 хв' },
  { name: 'Києво-Святошинський', mins: '1 год 55 хв' },
]

const chip = (x, y, label, t, o = {}) => {
  const w = o.w ?? (label.length * (o.size ?? 11) * 0.62 + 20)
  const h = o.h ?? 26
  const active = o.active ?? false
  const fill = active ? t.teal : (o.solid ? t.chipBg : t.card)
  const stroke = active ? t.teal : t.line
  const text = active ? (o.darkBtnText ? t.btnText : '#f1fff8') : (o.solid ? t.ink : t.muted)
  const body = rect(x, y, w, h, { rx: 7, fill, stroke }) +
    txt(x + w / 2, y + h / 2 + 4, label, { size: o.size ?? 11, fill: text, anchor: 'middle', mono: o.mono ?? true, ls: o.ls ?? 0.4 })
  return { svg: body, w: w + (o.gap ?? 8) }
}

function drawMap(t, x, y, scale) {
  const parts = []
  for (const loc of locations) {
    const st = mapState[loc.id] ?? 'clear'
    const fill = st === 'partial' ? t.mapYellow : statusFill(t, st === 'partial' ? 'yellow' : st)
    const op = st === 'partial' ? 0.55 : 1
    parts.push(`<path d="${loc.path}" fill="${fill}" opacity="${op}" stroke="${t.mapStroke}" stroke-width="${(1.1 / scale).toFixed(2)}"/>`)
  }
  // пульс на Харківщині
  const px = x + 770 * scale
  const py = y + 200 * scale
  const pulse = `<circle cx="${px}" cy="${py}" r="10" fill="${t.mapActive}" opacity="0.3"/>` + dot(px, py, 6, t.mapActive)
  return `<g transform="translate(${x},${y}) scale(${scale})">${parts.join('')}</g>${pulse}`
}

function desktop(t, name) {
  const W = 1540
  const parts = []
  parts.push(rect(0, 0, W, 1090, { fill: t.canvas }))

  // ——— topbar ———
  parts.push(txt(42, 34, 'ПОВІТРЯНА МАПА', { mono: true, size: 16, fill: t.ink, ls: 2, weight: 600 }))
  parts.push(txt(42, 52, 'УКРАЇНА · LIVE', { mono: true, size: 9, fill: t.muted, ls: 3 }))
  // status chips
  const conn = chip(560, 24, 'ДАНІ ОНЛАЙН · 18:04 UTC', t, { solid: true, h: 30, w: 210, size: 10 })
  parts.push(dot(573, 39, 3.5, t.teal), conn.svg)
  parts.push(chip(784, 24, '18:04:31  UTC+02', t, { solid: true, h: 30, w: 150, size: 10 }).svg)
  // lang switch
  parts.push(rect(956, 25, 110, 28, { rx: 6, fill: t.chipBg, stroke: t.line }))
  parts.push(rect(958, 27, 34, 24, { rx: 5, fill: t.teal }))
  parts.push(txt(975, 43, 'UA', { mono: true, size: 10, fill: t.btnText, anchor: 'middle' }))
  parts.push(txt(1011, 43, 'EN', { mono: true, size: 10, fill: t.muted, anchor: 'middle' }))
  parts.push(txt(1045, 43, 'PL', { mono: true, size: 10, fill: t.muted, anchor: 'middle' }))
  // buttons
  parts.push(chip(1190, 24, 'СПОВІЩЕННЯ', t, { h: 30, w: 130, size: 10 }).svg)
  parts.push(rect(1332, 24, 130, 30, { rx: 7, fill: t.teal }))
  parts.push(txt(1397, 43, 'НАЛАШТУВАННЯ', { mono: true, size: 10, fill: t.btnText, anchor: 'middle', ls: 0.6 }))
  parts.push(hline(0, W, 76, t.line))

  // ——— metric strip ———
  const metrics = [
    { label: 'ПОТОЧНИХ', value: '63', accent: t.ink },
    { label: 'ЧЕРВОНИХ', value: '05', accent: t.alert },
    { label: 'ЖОВТИХ', value: '07', accent: t.yellow },
    { label: 'ЧАСТКОВИХ', value: '02', accent: t.muted },
    { label: 'СЬОГОДНІ', value: '4 год 12 хв', accent: t.ink, small: true },
    { label: 'ОСТАННЯ ГОДИНА', value: null, accent: t.teal },
  ]
  metrics.forEach((m, i) => {
    const x = 42 + i * 248
    parts.push(rect(x, 96, 236, 76, { rx: 10, fill: t.card, stroke: t.line }))
    parts.push(txt(x + 14, 118, m.label, { mono: true, size: 9, fill: t.muted, ls: 1 }))
    if (m.value !== null) parts.push(txt(x + 14, 154, m.value, { size: m.small ? 22 : 30, fill: m.accent, weight: 600 }))
    else parts.push(spark(x + 14, 138, [[0, 4], [18, 10], [36, 6], [54, 14], [72, 12], [90, 20], [108, 16], [126, 24], [144, 22], [162, 30], [180, 26], [196, 34]], t.teal))
  })

  // ——— left rail: region list ———
  const railX = 42
  parts.push(rect(railX, 188, 300, 612, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(rect(railX + 14, 204, 272, 36, { rx: 8, fill: t.cardSoft, stroke: t.line }))
  parts.push(txt(railX + 30, 227, 'Пошук області', { size: 12, fill: t.muted }))
  parts.push(rect(railX + 254, 214, 18, 18, { rx: 4, fill: t.chipBg }))
  parts.push(txt(railX + 263, 227, '/', { mono: true, size: 10, fill: t.muted, anchor: 'middle' }))
  // filters
  let cx = railX + 14
  for (const [label, active] of [['УСІ', true], ['ЗІ СТАТУСОМ', false], ['ОБРАНІ 0', false]]) {
    const c = chip(cx, 254, label, t, { h: 24, size: 9, active })
    parts.push(c.svg); cx += c.w - 4
  }
  cx = railX + 14
  let cy = 288
  for (const [label, active] of [['ЗА ЗАГРОЗОЮ', true], ['ЗА ІНДЕКСОМ', false], ['ЗА ТРИВАЛІСТЮ', false], ['ЗА НАЗВОЮ', false]]) {
    const c = chip(cx, cy, label, t, { h: 22, size: 9, active })
    parts.push(c.svg); cx += c.w - 4
    if (cx > railX + 210) { cx = railX + 14; cy += 26 }
  }
  parts.push(txt(railX + 14, 352, 'РЕГІОНИ · 26/26', { mono: true, size: 9, fill: t.muted, ls: 1 }))
  regionRows.forEach((r, i) => {
    const y = 366 + i * 52
    const stCol = r.st === 'red' ? t.mapActive : r.st === 'yellow' ? t.mapYellow : t.mapClear
    parts.push(dot(railX + 22, y + 16, 5, stCol))
    parts.push(txt(railX + 38, y + 20, r.name, { size: 13, fill: t.ink, weight: r.st !== 'clear' ? 600 : 400 }))
    parts.push(txt(railX + 38, y + 36, r.mins, { mono: true, size: 9, fill: t.muted }))
    parts.push(spark(railX + 196, y + 8, r.spark, stCol))
    const chipBg = r.st === 'red' ? t.alertSoft : r.st === 'yellow' ? t.yellowSoft : t.chipBg
    const chipFg = r.st === 'red' ? t.alert : r.st === 'yellow' ? t.yellow : t.muted
    parts.push(rect(railX + 244, y + 6, 42, 20, { rx: 5, fill: chipBg }))
    parts.push(txt(railX + 265, y + 20, r.dng, { mono: true, size: 10, fill: chipFg, anchor: 'middle' }))
    if (i < regionRows.length - 1) parts.push(hline(railX + 14, railX + 286, y + 48, t.line, 0.6))
  })

  // ——— map card ———
  const mapX = 354
  parts.push(rect(mapX, 188, 828, 612, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(txt(mapX + 16, 214, 'ОБЛАСТІ 26 · ТРИВОГА 12', { mono: true, size: 10, fill: t.muted, ls: 0.8 }))
  cx = mapX + 500
  for (const [label, active] of [['ЗАЛИВКА', false], ['КРАПКИ', false], ['ЖАР-МАПА', false]]) {
    const c = chip(cx, 196, label, t, { h: 26, size: 9, active })
    parts.push(c.svg); cx += c.w
  }
  parts.push(chip(cx, 196, 'РОЗГОРНУТИ (F)', t, { h: 26, size: 9, w: 116 }).svg)
  // map geometry viewBox 0 0 1000 670 → 740×496 at (mapX+24, 238)
  const scale = 0.74
  parts.push(drawMap(t, mapX + 24, 238, scale))
  // minimap
  const mmX = mapX + 20, mmY = 664
  parts.push(rect(mmX, mmY, 92, 62, { rx: 6, fill: t.cardSoft, stroke: t.line }))
  parts.push(`<g transform="translate(${mmX + 3},${mmY + 4}) scale(0.086)">`)
  for (const loc of locations) parts.push(`<path d="${loc.path}" fill="${statusFill(t, mapState[loc.id] === 'red' ? 'red' : 'clear')}" opacity="0.5"/>`)
  parts.push('</g>')
  parts.push(rect(mmX + 20, mmY + 14, 52, 34, { rx: 2, stroke: t.teal, sw: 1.4 }))
  // legend
  const legendY = 756
  let lx = mapX + 16
  for (const [label, col, op] of [
    ['Червона тривога', t.mapActive, 1], ['Жовта тривога', t.mapYellow, 1],
    ['Часткова (окремі райони)', t.mapYellow, 0.55], ['Спокій', t.mapClear, 1], ['Немає даних', t.mapUnknown, 1],
  ]) {
    parts.push(dot(lx + 5, legendY - 4, 5, col))
    if (op < 1) parts.push(`<circle cx="${lx + 5}" cy="${legendY - 4}" r="5" fill="${col}" opacity="${op}"/>`)
    parts.push(txt(lx + 16, legendY, label, { size: 11, fill: t.muted }))
    lx += 16 + label.length * 6.1 + 22
  }
  parts.push(hline(mapX + 16, mapX + 812, 776, t.line, 0.6))
  parts.push(txt(mapX + 16, 796, 'Колір — тип загрози; насичений відтінок — червоний рівень, світлий — жовтий; сірий — даних немає', { size: 11, fill: t.muted }))
  parts.push(txt(mapX + 16, 816, 'Клік по області — деталі та райони · подвійний клік — наблизити · стрілки — навігація', { size: 11, fill: t.muted, opacity: 0.8 }))

  // ——— right rail ———
  const rx = 1194
  parts.push(rect(rx, 188, 304, 330, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(txt(rx + 16, 214, 'ОБРАНА ОБЛАСТЬ', { mono: true, size: 9, fill: t.muted, ls: 1 }))
  parts.push(txt(rx + 16, 242, 'Київська область', { size: 17, fill: t.ink, weight: 600 }))
  parts.push(rect(rx + 16, 256, 168, 24, { rx: 5, fill: t.alert }))
  parts.push(txt(rx + 100, 272, 'ЧЕРВОНА ТРИВОГА', { mono: true, size: 10, fill: t.btnText, anchor: 'middle', ls: 0.8 }))
  parts.push(txt(rx + 16, 308, 'Триває', { size: 12, fill: t.muted }))
  parts.push(txt(rx + 288, 308, '1 год 20 хв', { mono: true, size: 12, fill: t.ink, anchor: 'end' }))
  parts.push(txt(rx + 16, 332, 'Індекс небезпеки', { size: 12, fill: t.muted }))
  parts.push(rect(rx + 246, 318, 42, 20, { rx: 5, fill: t.alertSoft }))
  parts.push(txt(rx + 267, 332, '74', { mono: true, size: 10, fill: t.alert, anchor: 'middle' }))
  parts.push(txt(rx + 16, 364, 'РАЙОНИ-ВОГНИЩА · 3 З 25', { mono: true, size: 9, fill: t.muted, ls: 0.8 }))
  let bx = rx + 16
  for (const b of ['Біла Церква', 'Бориспіль', 'Буча', 'Фастів', 'Обухів']) {
    const w = b.length * 6.2 + 16
    if (bx + w > rx + 288) { bx = rx + 16; continue }
    parts.push(rect(bx, 376, w, 22, { rx: 5, fill: t.chipBg }))
    parts.push(txt(bx + w / 2, 391, b, { size: 10, fill: t.ink, anchor: 'middle' }))
    bx += w + 6
  }
  parts.push(rect(rx + 16, 412, 272, 30, { rx: 7, fill: t.cardSoft, stroke: t.line }))
  parts.push(txt(rx + 28, 431, 'Нотатка для обраного…', { size: 11, fill: t.muted }))
  parts.push(hline(rx + 16, rx + 288, 460, t.line, 0.6))
  parts.push(txt(rx + 16, 484, 'ТРЕНД БЕЗ ТРИВОГ 18 ХВ · ЧЕРВОНИХ 12 ХВ', { mono: true, size: 9, fill: t.muted, ls: 0.6 }))
  parts.push(txt(rx + 16, 504, '↑ +6 до 30 хв тому', { size: 11, fill: t.alert }))

  parts.push(rect(rx, 534, 304, 266, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(txt(rx + 16, 560, 'РАЙОНИ-ЛІДЕРИ ЗАРАЗ', { mono: true, size: 9, fill: t.muted, ls: 1 }))
  topRaions.forEach((r, i) => {
    const y = 590 + i * 50
    parts.push(txt(rx + 16, y, String(i + 1).padStart(2, '0'), { mono: true, size: 11, fill: t.teal }))
    parts.push(txt(rx + 40, y, r.name, { size: 12.5, fill: t.ink }))
    parts.push(txt(rx + 40, y + 16, r.mins, { mono: true, size: 9, fill: t.muted }))
    parts.push(rect(rx + 40, y + 24, 248, 3, { rx: 1.5, fill: t.chipBg }))
    parts.push(rect(rx + 40, y + 24, [248, 210, 186, 120][i], 3, { rx: 1.5, fill: t.mapActive }))
    if (i < topRaions.length - 1) parts.push(hline(rx + 16, rx + 288, y + 36, t.line, 0.6))
  })

  // ——— bottom band ———
  // digest
  const by = 824
  parts.push(rect(42, by, 440, 160, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(rect(42, by, 4, 160, { rx: 2, fill: t.teal }))
  parts.push(txt(64, by + 26, 'ПІДСУМОК ДОБИ', { mono: true, size: 9, fill: t.muted, ls: 1 }))
  parts.push(txt(64, by + 62, '4 год 12 хв', { size: 26, fill: t.ink, weight: 600 }))
  parts.push(txt(212, by + 62, '↑ на 18% більше, ніж учора', { size: 12, fill: t.alert }))
  parts.push(txt(466, by + 62, 'учора: 3 год 30 хв', { mono: true, size: 9, fill: t.muted, anchor: 'end' }))
  parts.push(hline(64, 466, by + 82, t.line, 0.6))
  parts.push(txt(64, by + 106, 'найдовше під загрозою: Харківська область — 3 год 40 хв', { size: 11.5, fill: t.ink }))
  parts.push(txt(64, by + 128, 'червоних хвилин: 214 · без тривог: 9 год 05 хв', { mono: true, size: 10, fill: t.muted }))
  parts.push(txt(64, by + 148, 'Мапа накопичує дані, доки вкладка відкрита', { size: 10, fill: t.muted, opacity: 0.75 }))

  // week chart
  parts.push(rect(502, by, 480, 160, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(txt(520, by + 26, 'ТИЖДЕНЬ ТРИВОГ', { mono: true, size: 9, fill: t.muted, ls: 1 }))
  parts.push(txt(974, by + 26, '7 днів · UTC', { mono: true, size: 9, fill: t.muted, anchor: 'end' }))
  weekDays.forEach((d, i) => {
    const x = 526 + i * 62
    const hAct = d.act * 0.95
    const hRed = d.red * 0.95
    parts.push(rect(x, by + 116 - hAct, 38, hAct, { rx: 3, fill: t.mapYellow, opacity: 0.9 }))
    parts.push(rect(x, by + 116 - hAct, 38, hRed, { rx: 3, fill: d.d === '27' ? t.alert : t.mapActive }))
    parts.push(txt(x + 19, by + 134, d.d, { mono: true, size: 9, fill: d.d === '27' ? t.ink : t.muted, anchor: 'middle' }))
    if (d.d === '27') parts.push(txt(x + 19, by + 150, 'найгірший', { mono: true, size: 8, fill: t.alert, anchor: 'middle' }))
  })

  // accordions
  parts.push(rect(1002, by, 496, 160, { rx: 12, fill: t.card, stroke: t.line }))
  const accs = [['ІСТОРІЯ ЗА ДОБУ', '26 періодів · покрито 84%'], ['ПРОФІЛЬ ЗАГРОЗ', 'повітряні 63 · обстріли 6'], ['ПРО ДАНІ', 'джерело, затримка, рівні, приватність']]
  accs.forEach((a, i) => {
    const y = by + 34 + i * 44
    parts.push(txt(1020, y, a[0], { mono: true, size: 11, fill: t.ink, ls: 0.6 }))
    parts.push(txt(1020, y + 15, a[1], { size: 10, fill: t.muted }))
    parts.push(`<path d="M${1470} ${y - 4} l6 6 6 -6" fill="none" stroke="${t.muted}" stroke-width="1.4"/>`)
    if (i < accs.length - 1) parts.push(hline(1020, 1480, y + 26, t.line, 0.6))
  })

  parts.push(hline(0, W, 1012, t.line))
  parts.push(txt(42, 1036, 'ДЖЕРЕЛО: ОФІЦІЙНИЙ КАНАЛ ПОВІТРЯНИХ ТРИВОГ · ОНОВЛЕНО 18:03 UTC', { mono: true, size: 9, fill: t.muted, ls: 0.6 }))
  parts.push(txt(1498, 1036, 'ВІДЖЕТ · API · PWA', { mono: true, size: 9, fill: t.teal, anchor: 'end' }))

  return svgFile(W, 1090, name, parts.join('\n'))
}

function mobile(t, name) {
  const W = 390
  const parts = []
  parts.push(rect(0, 0, W, 844, { fill: t.canvas }))
  parts.push(txt(16, 30, 'ПОВІТРЯНА МАПА', { mono: true, size: 12, fill: t.ink, ls: 1.5, weight: 600 }))
  parts.push(txt(16, 44, 'УКРАЇНА · LIVE', { mono: true, size: 8, fill: t.muted, ls: 2 }))
  parts.push(rect(210, 18, 92, 26, { rx: 6, fill: t.chipBg, stroke: t.line }))
  parts.push(rect(212, 20, 28, 22, { rx: 5, fill: t.teal }))
  parts.push(txt(226, 35, 'UA', { mono: true, size: 9, fill: t.btnText, anchor: 'middle' }))
  parts.push(txt(251, 35, 'EN', { mono: true, size: 9, fill: t.muted, anchor: 'middle' }))
  parts.push(txt(276, 35, 'PL', { mono: true, size: 9, fill: t.muted, anchor: 'middle' }))
  parts.push(rect(314, 18, 26, 26, { rx: 7, fill: t.teal }))
  parts.push(txt(327, 35, '⚙', { size: 12, fill: t.btnText, anchor: 'middle' }))
  parts.push(rect(350, 18, 26, 26, { rx: 7, fill: t.card, stroke: t.line }))
  parts.push(txt(363, 35, '◐', { size: 12, fill: t.muted, anchor: 'middle' }))
  hline(0, W, 56, t.line)
  parts.push(rect(0, 56, W, 1, { fill: t.line }))

  const m = [['ПОТОЧНИХ', '63'], ['ЧЕРВОНИХ', '05'], ['ЖОВТИХ', '07'], ['СЬОГОДНІ', '4 год 12 хв']]
  m.forEach((mm, i) => {
    const x = 16 + i * 92
    const small = i === 3
    if (small) return
    parts.push(rect(x, 70, 84, 56, { rx: 9, fill: t.card, stroke: t.line }))
    parts.push(txt(x + 10, 88, mm[0], { mono: true, size: 8, fill: t.muted, ls: 0.6 }))
    parts.push(txt(x + 10, 114, mm[1], { size: 20, fill: i === 1 ? t.alert : i === 2 ? t.yellow : t.ink, weight: 600 }))
  })
  parts.push(rect(292, 70, 84, 56, { rx: 9, fill: t.card, stroke: t.line }))
  parts.push(txt(302, 88, 'СЬОГОДНІ', { mono: true, size: 8, fill: t.muted, ls: 0.6 }))
  parts.push(txt(302, 110, '4 год', { size: 16, fill: t.ink, weight: 600 }))
  parts.push(txt(302, 122, '12 хв', { mono: true, size: 9, fill: t.muted }))

  // map
  parts.push(rect(16, 140, 358, 330, { rx: 12, fill: t.card, stroke: t.line }))
  const s2 = 0.34
  parts.push(drawMap(t, 22, 152, s2))
  parts.push(rect(24, 424, 60, 38, { rx: 5, fill: t.cardSoft, stroke: t.line }))
  parts.push(`<g transform="translate(26,425) scale(0.055)">`)
  for (const loc of locations) parts.push(`<path d="${loc.path}" fill="${statusFill(t, mapState[loc.id] === 'red' ? 'red' : 'clear')}" opacity="0.5"/>`)
  parts.push('</g>')
  parts.push(rect(320, 424, 44, 18, { rx: 5, fill: t.chipBg }))
  parts.push(txt(342, 436, 'ЖАР', { mono: true, size: 8, fill: t.muted, anchor: 'middle' }))
  // legend 2 rows
  parts.push(dot(24, 400, 4, t.mapActive), txt(34, 404, 'Червона', { size: 10, fill: t.muted }))
  parts.push(dot(110, 400, 4, t.mapYellow), txt(120, 404, 'Жовта', { size: 10, fill: t.muted }))
  parts.push(dot(190, 400, 4, t.mapClear), txt(200, 404, 'Спокій', { size: 10, fill: t.muted }))
  parts.push(dot(276, 400, 4, t.mapUnknown), txt(286, 404, 'Немає', { size: 10, fill: t.muted }))

  // list
  parts.push(rect(16, 512, 358, 210, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(txt(30, 534, 'РЕГІОНИ · 26/26', { mono: true, size: 9, fill: t.muted, ls: 1 }))
  regionRows.slice(0, 3).forEach((r, i) => {
    const y = 552 + i * 54
    const stCol = r.st === 'red' ? t.mapActive : r.st === 'yellow' ? t.mapYellow : t.mapClear
    parts.push(dot(32, y + 14, 5, stCol))
    parts.push(txt(46, y + 12, r.name, { size: 12.5, fill: t.ink, weight: 600 }))
    parts.push(txt(46, y + 28, r.mins, { mono: true, size: 9, fill: t.muted }))
    parts.push(rect(320, y + 4, 40, 18, { rx: 4, fill: r.st === 'red' ? t.alertSoft : t.yellowSoft }))
    parts.push(txt(340, y + 16, r.dng, { mono: true, size: 9, fill: r.st === 'red' ? t.alert : t.yellow, anchor: 'middle' }))
    if (i < 2) parts.push(hline(30, 360, y + 42, t.line, 0.6))
  })

  // digest mini
  parts.push(rect(16, 736, 358, 76, { rx: 12, fill: t.card, stroke: t.line }))
  parts.push(rect(16, 736, 3, 76, { rx: 1.5, fill: t.teal }))
  parts.push(txt(34, 760, 'ПІДСУМОК ДОБИ', { mono: true, size: 8, fill: t.muted, ls: 1 }))
  parts.push(txt(34, 788, '4 год 12 хв', { size: 20, fill: t.ink, weight: 600 }))
  parts.push(txt(150, 788, '↑ на 18%, ніж учора', { size: 11, fill: t.alert }))
  parts.push(txt(360, 760, 'учора: 3 год 30 хв', { mono: true, size: 8, fill: t.muted, anchor: 'end' }))

  return svgFile(W, 844, name, parts.join('\n'))
}

function svgFile(w, h, title, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<title>${esc(title)}</title>
${body}
</svg>
`
}

writeFileSync(join(here, 'desktop-light.svg'), desktop(themes.light, 'Повітряна мапа — Desktop (light)'))
writeFileSync(join(here, 'desktop-dark.svg'), desktop(themes.dark, 'Повітряна мапа — Desktop (dark)'))
writeFileSync(join(here, 'mobile-light.svg'), mobile(themes.light, 'Повітряна мапа — Mobile (light)'))
console.log('written:', 'desktop-light.svg desktop-dark.svg mobile-light.svg')
