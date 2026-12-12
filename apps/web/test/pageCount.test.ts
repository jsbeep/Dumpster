import { describe, expect, it } from 'vitest'
import { hitsOf } from '../src/hooks/usePageCount'

// 방문 집계 — 칸에 새로 들어온 글만 센다 ('' = 첫 화면)
describe('hitsOf', () => {
  it('처음엔 보이는 글 전부, 없으면 첫 화면', () => {
    expect(hitsOf(null, ['a', 'b'])).toEqual(['a', 'b'])
    expect(hitsOf(null, [])).toEqual([''])
  })
  it('새로 들어온 글만', () => {
    expect(hitsOf(['a'], ['a', 'b'])).toEqual(['b'])
    expect(hitsOf(['a', 'b'], ['a', 'c'])).toEqual(['c'])
    expect(hitsOf(['a', 'b'], ['a'])).toEqual([]) // 연관 칸 닫기
  })
  it('첫 화면은 다시 왔을 때만', () => {
    expect(hitsOf(['a'], [])).toEqual([''])
    expect(hitsOf([], [])).toEqual([])
    expect(hitsOf([], ['a'])).toEqual(['a'])
  })
})
