// Геометричні помічники мапи: і App, і UkraineMap імпортують їх сюди,
// щоб уникнути циклічного імпорту значень між компонентами.

// Центр обмежувальної рамки контуру: стійкіший за середнє арифметичне вершин
// на витягнутих формах на кшталт Луганщини.
export function pathCentroid(path: string): { x: number; y: number } | null {
  const numberRe = /-?\d*\.?\d+(?:[eE][-+]?\d+)?/y
  const commandRe = /[MmLlHhVvCcSsQqTtAaZz]/
  const arity: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }
  let x = 0
  let y = 0
  let startX = 0
  let startY = 0
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let seen = false
  let cursor = 0
  const readNumber = (): number | null => {
    while (cursor < path.length && (path[cursor] === ' ' || path[cursor] === ',' || path[cursor] === '\t' || path[cursor] === '\n' || path[cursor] === '\r')) cursor += 1
    numberRe.lastIndex = cursor
    const match = numberRe.exec(path)
    if (!match) return null
    cursor = numberRe.lastIndex
    return Number(match[0])
  }
  while (cursor < path.length) {
    const head = path[cursor]
    if (!commandRe.test(head)) {
      cursor += 1
      continue
    }
    const command = head
    const rel = command === command.toLowerCase()
    const step = arity[command.toLowerCase()] ?? 2
    cursor += 1
    if (command.toLowerCase() === 'z') {
      x = startX
      y = startY
      continue
    }
    let first = true
    for (;;) {
      const nums: number[] = []
      for (let k = 0; k < step; k += 1) {
        const value = readNumber()
        if (value === null) break
        nums.push(value)
      }
      if (nums.length < step) break
      if (command === 'H' || command === 'h') x = rel ? x + nums[0] : nums[0]
      else if (command === 'V' || command === 'v') y = rel ? y + nums[0] : nums[0]
      else {
        const nx = nums[nums.length - 2]
        const ny = nums[nums.length - 1]
        x = rel ? x + nx : nx
        y = rel ? y + ny : ny
      }
      if (first && (command === 'M' || command === 'm')) {
        startX = x
        startY = y
      }
      seen = true
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      first = false
    }
  }
  return seen ? { x: (minX + maxX) / 2, y: (minY + maxY) / 2 } : null
}

export function markerRadius(score: number) {
  return score > 0 ? 3 + (Math.min(100, score) / 100) * 9 : 0
}

// Найближчі області за евклідовою відстанню між центроїдами контурів.
export function nearestRegionIds(
  centroids: Record<string, { x: number; y: number }>,
  id: string,
  limit: number,
): string[] {
  const origin = centroids[id]
  if (!origin) return []
  return Object.entries(centroids)
    .filter(([other]) => other !== id)
    .sort((a, b) => distance(origin, a[1]) - distance(origin, b[1]) || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([other]) => other)
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

// Теплова заливка: спокій → жовтий на середині шкали → гарячий червоний.
// Світла палітра починається від майже білого; темна — від кольору спокою
// темної теми, інакше спокійні області на темній мапі світліли за фон.
export function heatFill(score: number, dark = false): string {
  const value = Math.min(100, Math.max(0, score))
  const cold = dark ? [28, 46, 40] : [231, 238, 233]
  const mid = dark ? [229, 178, 60] : [244, 185, 66]
  const hot = dark ? [217, 77, 61] : [200, 50, 43]
  const from = value <= 50 ? cold : mid
  const to = value <= 50 ? mid : hot
  const k = value <= 50 ? value / 50 : (value - 50) / 50
  const rgb = from.map((channel, index) => Math.round(channel + (to[index] - channel) * k))
  return `rgb(${rgb.join(',')})`
}
