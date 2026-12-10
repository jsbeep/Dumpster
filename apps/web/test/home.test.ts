import { buildGraphIndex, SCHEMA_VERSION, type Doc, type Graph } from '@dumpster/schema'
import { describe, expect, it } from 'vitest'
import { grass, pickable, pickRandom, siteStats, timeline, todayKst } from '../src/core/home'

const doc = (id: string, createdAt: string, updatedAt = createdAt, kind: Doc['kind'] = 'doc'): Doc => ({
  id, title: id, aliases: [], collectionId: 'c', kind, order: null, tags: [], description: null,
  createdAt, updatedAt, blocks: [], sections: [],
})

describe('오늘 (KST)', () => {
  it('UTC 15시가 넘으면 다음 날', () => {
    expect(todayKst(Date.parse('2026-12-10T14:59:00Z'))).toBe('2026-12-10')
    expect(todayKst(Date.parse('2026-12-10T15:00:00Z'))).toBe('2026-12-11')
  })
})

describe('잔디 — 쓴 날', () => {
  // 2026-12-11 = 금요일 → 마지막 열은 일~금 6칸 + 토 null
  const docs = [
    doc('a', '2026-12-11T09:00:00+09:00'),
    doc('b', '2026-12-11T23:59:00+09:00'),
    doc('c', '2026-12-06T00:00:00+09:00'), // 이번 주 일요일
    ...['d', 'e', 'f', 'g', 'h'].map((id) => doc(id, '2026-11-02T10:00:00+09:00')),
    doc('old', '2025-01-01T10:00:00+09:00'), // 53주 밖
  ]
  const g = grass(docs, '2026-12-11')

  it('53주 × 7일, 마지막 열은 오늘까지', () => {
    expect(g.weeks).toHaveLength(53)
    expect(g.weeks.every((w) => w.length === 7)).toBe(true)
    const lastCol = g.weeks[52]
    expect(lastCol[0]?.date).toBe('2026-12-06')
    expect(lastCol[5]?.date).toBe('2026-12-11')
    expect(lastCol[6]).toBeNull()
    expect(g.weeks[0][0]?.date).toBe('2025-12-07') // 52주(364일) 전 일요일
  })

  it('글 수 → 단계 (1 · 2 · 3~4 · 5+)', () => {
    const at = (date: string) => g.weeks.flat().find((d) => d?.date === date)
    expect(at('2026-12-11')).toMatchObject({ created: 2, edited: 0, level: 2 })
    expect(at('2026-12-06')).toMatchObject({ created: 1, level: 1 })
    expect(at('2026-11-02')).toMatchObject({ created: 5, level: 4 })
    expect(at('2026-11-03')).toMatchObject({ created: 0, edited: 0, level: 0 })
  })

  it('칸 밖 글은 안 센다', () => {
    expect(g.created).toBe(8)
  })

  it('달 이름은 달이 바뀐 첫 주에만, 첫 열엔 없음', () => {
    expect(g.months[0]).toBeNull()
    expect(g.months.filter((m) => m !== null)).toHaveLength(12)
    const dec = g.months.lastIndexOf(12)
    expect(g.weeks[dec][0]?.date).toBe('2026-12-06') // 12월 첫 일요일이 있는 열
  })
})

describe('잔디 — 고친 날', () => {
  const at = (g: ReturnType<typeof grass>, date: string) => g.weeks.flat().find((d) => d?.date === date)
  const edited = (id: string, createdAt: string, edits: string[]): Doc => ({ ...doc(id, createdAt, `${edits.at(-1)}T12:00:00+09:00`), edits })

  it('고친 날마다 한 칸 — 쓴 날과 같은 날은 새 글로만', () => {
    const g = grass([edited('a', '2026-12-01T10:00:00+09:00', ['2026-12-01', '2026-12-03', '2026-12-05'])], '2026-12-11')
    expect(at(g, '2026-12-01')).toMatchObject({ created: 1, edited: 0, level: 1 })
    expect(at(g, '2026-12-03')).toMatchObject({ created: 0, edited: 1, level: 1 })
    expect(at(g, '2026-12-05')).toMatchObject({ created: 0, edited: 1 })
    expect([g.created, g.edited]).toEqual([1, 2])
  })

  it('하루 칸 = 그날 손댄 글 수 (새 글 + 고친 글)', () => {
    const g = grass(
      [
        doc('new', '2026-12-03T10:00:00+09:00'),
        edited('x', '2026-11-01T10:00:00+09:00', ['2026-11-01', '2026-12-03']),
        edited('y', '2026-11-02T10:00:00+09:00', ['2026-11-02', '2026-12-03']),
      ],
      '2026-12-11',
    )
    expect(at(g, '2026-12-03')).toMatchObject({ created: 1, edited: 2, level: 3 })
  })

  it('edits 없는 옛 graph.json — 마지막 고친 날 하나', () => {
    const g = grass([doc('old', '2026-11-01T10:00:00+09:00', '2026-12-02T03:12:33+09:00')], '2026-12-11')
    expect(at(g, '2026-12-02')).toMatchObject({ edited: 1 })
    expect(g.edited).toBe(1)
  })
})

describe('최근 글 타임라인', () => {
  const docs = [
    doc('새글', '2026-12-10T10:00:00+09:00'),
    doc('고친글', '2026-11-01T10:00:00+09:00', '2026-12-10T08:00:00+09:00'),
    doc('어제글', '2026-12-09T10:00:00+09:00'),
    doc('옛글', '2026-01-01T10:00:00+09:00'),
  ]
  const rows = timeline(docs, 3)

  it('고친 순 n편, 날짜는 같은 날 묶음 첫 줄에만', () => {
    expect(rows.map((r) => r.doc.id)).toEqual(['새글', '고친글', '어제글'])
    expect(rows.map((r) => r.day)).toEqual(['12.10', null, '12.09'])
  })

  it('쓴 날 = 고친 날이면 새 글', () => {
    expect(rows.map((r) => r.isNew)).toEqual([true, false, true])
  })
})

describe('숫자 띠', () => {
  const graph: Graph = {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: '2026-12-11T00:00:00.000Z',
    source: { vaultCommit: null },
    collections: [{ id: 'c', path: ['c'], title: 'c', manifestId: null, description: null, tags: [] }],
    docs: [doc('a', '2026-05-03T10:00:00+09:00', '2026-12-02T03:12:33+09:00'), doc('b', '2026-07-01T10:00:00+09:00', '2026-12-01T23:00:00Z')],
    edges: [],
  }
  it('글 · 컬렉션 · 첫 글 달 · 가장 늦게 고친 때 (시간대 섞여도)', () => {
    expect(siteStats(buildGraphIndex(graph))).toEqual({ docs: 2, collections: 1, since: '2026.05', lastUpdated: '2026-12-01T23:00:00Z' })
  })
})

describe('아무 글 꺼내기', () => {
  it('매니페스트·MOC는 빼고 보통 글만 (보통 글이 없으면 전부)', () => {
    const t = '2026-12-01T00:00:00+09:00'
    expect(pickable([doc('a', t), doc('m', t, t, 'manifest'), doc('o', t, t, 'moc')])).toEqual(['a'])
    expect(pickable([doc('m', t, t, 'manifest')])).toEqual(['m'])
  })
  it('바로 전 글은 피한다 — 하나뿐이면 그것', () => {
    expect(pickRandom(['a', 'b'], 'a', () => 0)).toBe('b')
    expect(pickRandom(['a', 'b'], 'a', () => 0.99)).toBe('b')
    expect(pickRandom(['a'], 'a')).toBe('a')
    expect(pickRandom([], null)).toBeNull()
    expect(pickRandom(['a', 'b', 'c'], null, () => 0.5)).toBe('b')
  })
})
