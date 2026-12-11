import { buildGraphIndex, SCHEMA_VERSION, type Collection, type Doc, type Graph } from '@dumpster/schema'
import { describe, expect, it } from 'vitest'
import { collectionAncestors, collectionSiblings, collectionTree, firstDocOf, withinCollection } from '../src/core/collections'

const col = (path: string[], manifestId: string | null = null): Collection => ({
  id: path.join('/'),
  path,
  title: path[path.length - 1],
  manifestId,
  description: null,
  tags: [],
})
const doc = (id: string, collectionId: string, updatedAt = '2026-11-01T00:00:00+09:00'): Doc => ({
  id, title: id, aliases: [], collectionId, kind: 'doc', order: null, tags: [], description: null,
  createdAt: '2026-11-01T00:00:00+09:00', updatedAt, blocks: [], sections: [],
})

// 몽고(글 0) ⊃ 레거시(2)·병합(3) · 정처기(1) ⊃ 실기(2) ⊃ (중간 폴더 비공개) 심화(1) · 일지(4)
const graph: Graph = {
  schemaVersion: SCHEMA_VERSION,
  generatedAt: '2026-11-28T00:00:00.000Z',
  source: { vaultCommit: null },
  collections: [
    col(['몽고']),
    col(['몽고', '레거시']),
    col(['몽고', '병합'], 'm1'),
    col(['일지']),
    col(['정처기']),
    col(['정처기', '실기']),
    col(['정처기', '실기', '비공개', '심화']),
  ],
  docs: [
    doc('l1', '몽고/레거시'), doc('l2', '몽고/레거시'),
    doc('m1', '몽고/병합'), doc('m2', '몽고/병합'), doc('m3', '몽고/병합'),
    doc('j1', '일지'), doc('j2', '일지'), doc('j3', '일지'), doc('j4', '일지'),
    doc('q0', '정처기'), doc('s1', '정처기/실기'), doc('s2', '정처기/실기'), doc('h1', '정처기/실기/비공개/심화'),
  ],
  edges: [],
}
const ix = buildGraphIndex(graph)

describe('컬렉션 계층', () => {
  const t = collectionTree(ix)

  it('최상위만 top, 하위는 부모 아래 (고친 날이 같으면 graph 순서)', () => {
    expect(t.top.map((c) => c.id)).toEqual(['몽고', '일지', '정처기'])
    expect(t.kids.get('몽고')?.map((c) => c.id)).toEqual(['몽고/레거시', '몽고/병합'])
  })

  it('중간 폴더가 비공개면 가장 가까운 공개 상위에 붙는다', () => {
    expect(t.parent.get('정처기/실기/비공개/심화')).toBe('정처기/실기')
    expect(collectionAncestors(ix, '정처기/실기/비공개/심화')).toEqual(['정처기/실기', '정처기'])
  })

  it('개수 = 자기 글 + 하위 컬렉션 글 전부', () => {
    expect(t.total.get('몽고')).toBe(5)
    expect(t.total.get('정처기')).toBe(4)
    expect(t.total.get('정처기/실기')).toBe(3)
    expect(t.total.get('일지')).toBe(4)
  })

  it('withinCollection — 자기 자신·아래만', () => {
    expect(withinCollection(ix, '정처기', '정처기/실기/비공개/심화')).toBe(true)
    expect(withinCollection(ix, '정처기/실기', '정처기')).toBe(false)
    expect(withinCollection(ix, '몽고', '몽고')).toBe(true)
  })

  it('firstDocOf — 매니페스트 → 트리 첫 줄 → 하위 컬렉션', () => {
    expect(firstDocOf(ix, '몽고/병합')).toBe('m1')
    expect(firstDocOf(ix, '몽고')).toBe('l1') // 자기 글 0 → 첫 하위(레거시)의 첫 글
    expect(firstDocOf(ix, '정처기')).toBe('q0')
  })
})

describe('컬렉션 순서 — 최근 고친 글이 있는 컬렉션 먼저', () => {
  // 몽고 ⊃ 레거시(11-05)·병합(11-20) · 일지(11-10) · 정처기(11-01) ⊃ 실기 ⊃ 심화(12-01, 하위 글이 위로 끌어올림) · 빈칸(글 없음)
  const g: Graph = {
    ...graph,
    collections: [...graph.collections, col(['빈칸'])],
    docs: [
      doc('l1', '몽고/레거시', '2026-11-05T00:00:00+09:00'),
      doc('m1', '몽고/병합', '2026-11-20T00:00:00+09:00'),
      doc('j1', '일지', '2026-11-10T00:00:00+09:00'),
      doc('q0', '정처기'),
      doc('s1', '정처기/실기'),
      doc('h1', '정처기/실기/비공개/심화', '2026-12-01T00:00:00Z'),
    ],
  }
  const gx = buildGraphIndex(g)
  const t = collectionTree(gx)

  it('최상위 — 하위 컬렉션 글까지 보고, 글 없는 컬렉션은 맨 뒤', () => {
    expect(t.top.map((c) => c.id)).toEqual(['정처기', '몽고', '일지', '빈칸'])
    expect(t.latest.get('빈칸')).toBe(0)
  })

  it('하위 컬렉션도 같은 규칙', () => {
    expect(t.kids.get('몽고')?.map((c) => c.id)).toEqual(['몽고/병합', '몽고/레거시'])
  })

  it('첫 화면 카드가 여는 글도 바뀐 첫 하위를 따른다', () => {
    expect(firstDocOf(gx, '몽고')).toBe('m1') // 자기 글 0 → 첫 하위(이제 병합)의 첫 글
  })
})

describe('옆 컬렉션 (OT 아래 미리보기)', () => {
  const sib = (cid: string) => {
    const s = collectionSiblings(ix, cid)
    return { parent: s.parent?.id ?? null, list: s.list.map((c) => c.id) }
  }
  it('같은 위 컬렉션 아래 다른 컬렉션, 자기 빼고', () => {
    expect(sib('몽고/레거시')).toEqual({ parent: '몽고', list: ['몽고/병합'] })
    expect(sib('몽고/병합')).toEqual({ parent: '몽고', list: ['몽고/레거시'] })
  })
  it('최상위·외동은 없음, 중간 폴더가 비공개면 가장 가까운 공개 상위가 부모', () => {
    expect(sib('일지')).toEqual({ parent: null, list: [] })
    expect(sib('정처기/실기')).toEqual({ parent: '정처기', list: [] })
    expect(sib('정처기/실기/비공개/심화')).toEqual({ parent: '정처기/실기', list: [] })
  })
})
