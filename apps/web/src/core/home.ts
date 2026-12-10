import type { Doc, GraphIndex } from '@dumpster/schema'
import { ymd } from '../ui/format'

// 첫 화면 꾸미기 (12-11) — 숫자 띠 · 잔디 · 최근 글 타임라인 · 아무 글 꺼내기. 화면 없이 계산만 (test/home.test.ts)
// 날짜는 글쓴이 벽시계 글자 그대로 자른다(ui/format과 같음 — 보는 사람 시간대로 안 바꿈)

const DAY = 86_400_000
const toDay = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
const fromDay = (t: number) => new Date(t).toISOString().slice(0, 10)

// 오늘 (KST 날짜) — 글 날짜가 KST 글자라 같은 기준으로
export const todayKst = (now = Date.now()) => fromDay(now + 9 * 3_600_000)

// ---- 숫자 띠 ----
export interface SiteStats {
  docs: number
  collections: number
  since: string // 첫 글을 쓴 달 'YYYY.MM'
  lastUpdated: string // 가장 늦게 고친 글의 updatedAt (ISO)
}

export function siteStats(ix: GraphIndex): SiteStats {
  const { docs, collections } = ix.graph
  let first = ''
  let last = ''
  for (const d of docs) {
    if (!first || d.createdAt < first) first = d.createdAt
    if (!last || Date.parse(d.updatedAt) > Date.parse(last)) last = d.updatedAt
  }
  return { docs: docs.length, collections: collections.length, since: first.slice(0, 7).replace('-', '.'), lastUpdated: last }
}

// ---- 잔디 (쓰고 고친 날) ----
// 열 = 주(일요일 시작), 맨 오른쪽 열이 이번 주. 오늘 뒤 칸은 null. 단계 0~4 (0편 · 1 · 2 · 3~4 · 5+)
// 하루 칸 = 그날 손댄 글 수 — 새 글(쓴 날) + 고친 글(git이 건드린 날, 그날 쓴 글이면 새 글로만 센다).
// 볼트를 한꺼번에 고친 날(기호 바꾸기 등)은 그날 하나만 진해진다. edits가 없는 옛 graph.json이면 마지막 고친 날 하나
export interface GrassDay {
  date: string
  created: number
  edited: number
  level: 0 | 1 | 2 | 3 | 4
}
export interface Grass {
  weeks: (GrassDay | null)[][]
  months: (number | null)[] // 열마다 — 달이 바뀐 첫 주에만 그 달(1~12)
  created: number // 칸 안에 든 새 글
  edited: number // 칸 안에 든 고친 글 (하루 한 글 = 1)
}

const levelOf = (n: number): GrassDay['level'] => (n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4)

export function grass(docs: Pick<Doc, 'createdAt' | 'updatedAt' | 'edits'>[], today: string, weeks = 53): Grass {
  const made = new Map<string, number>()
  const fixed = new Map<string, number>()
  const add = (m: Map<string, number>, day: string) => m.set(day, (m.get(day) ?? 0) + 1)
  for (const d of docs) {
    const born = ymd(d.createdAt)
    add(made, born)
    for (const day of new Set(d.edits ?? [ymd(d.updatedAt)])) if (day !== born) add(fixed, day)
  }
  const end = toDay(today)
  const weekday = new Date(end).getUTCDay()
  const start = end - (weekday + (weeks - 1) * 7) * DAY // 첫 열의 일요일
  const out: Grass = { weeks: [], months: [], created: 0, edited: 0 }
  let prevMonth = -1
  for (let w = 0; w < weeks; w++) {
    const col: (GrassDay | null)[] = []
    for (let i = 0; i < 7; i++) {
      const t = start + (w * 7 + i) * DAY
      if (t > end) {
        col.push(null)
        continue
      }
      const date = fromDay(t)
      const created = made.get(date) ?? 0
      const edited = fixed.get(date) ?? 0
      out.created += created
      out.edited += edited
      col.push({ date, created, edited, level: levelOf(created + edited) })
    }
    // 달 이름은 그 주 일요일 기준. 첫 열은 달 중간이어도 적지 않는다(잘린 달 이름이 왼쪽 끝에 붙어 보여서)
    const month = new Date(start + w * 7 * DAY).getUTCMonth() + 1
    out.months.push(w > 0 && month !== prevMonth ? month : null)
    prevMonth = month
    out.weeks.push(col)
  }
  return out
}

// ---- 최근 글 타임라인 ----
// 고친 순 n편, 같은 날끼리 묶는다 — 날짜는 묶음 첫 줄에만
export interface TimelineRow {
  doc: Doc
  day: string | null // 'MM.DD' — 묶음 첫 줄만
  isNew: boolean // 쓴 날 = 고친 날 (처음 올린 글)
}

export function timeline(docs: Doc[], n = 10): TimelineRow[] {
  const sorted = [...docs].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.title.localeCompare(b.title, 'ko')).slice(0, n)
  return sorted.map((doc, i) => {
    const day = ymd(doc.updatedAt)
    return { doc, day: i > 0 && ymd(sorted[i - 1].updatedAt) === day ? null : day.slice(5).replace('-', '.'), isNew: ymd(doc.createdAt) === day }
  })
}

// ---- 아무 글 꺼내기 ----
// 매니페스트·MOC(목차 글) 말고 보통 글에서. 바로 전에 꺼낸 글은 다시 안 나오게 (글이 하나뿐이면 그것)
export function pickable(docs: Doc[]): string[] {
  const plain = docs.filter((d) => d.kind === 'doc').map((d) => d.id)
  return plain.length ? plain : docs.map((d) => d.id)
}

export function pickRandom(ids: string[], avoid: string | null, rand = Math.random): string | null {
  const pool = ids.length > 1 && avoid ? ids.filter((id) => id !== avoid) : ids
  return pool.length ? pool[Math.floor(rand() * pool.length)] : null
}
