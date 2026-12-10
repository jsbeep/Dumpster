import type { GraphIndex } from '@dumpster/schema'
import { useReducedMotion } from 'framer-motion'
import { Dices } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { pickable, pickRandom } from '../core/home'

// 아무 글 꺼내기 (12-11) — 수거함을 뒤지듯 제목 몇 개가 빠르게 스치다 하나에서 멈추고 그 글을 연다 (약 0.6초)
// 움직임 줄이기 설정이면 바로 연다. 버튼 폭은 원래 글자(안 보이게 남김)가 잡고, 스치는 제목은 그 폭에서 잘린다
const STEPS = 6
let last: string | null = null // 바로 전에 꺼낸 글 — 첫 화면을 다시 열어도 같은 글이 연달아 안 나오게 모듈에 둔다

export function Rummage({ ix, onOpen }: { ix: GraphIndex; onOpen: (id: string) => void }) {
  const ids = useMemo(() => pickable(ix.graph.docs), [ix])
  const [peek, setPeek] = useState<string | null>(null)
  const timer = useRef(0)
  const still = useReducedMotion()
  useEffect(() => () => clearTimeout(timer.current), [])

  const go = () => {
    if (peek !== null) return
    const id = pickRandom(ids, last)
    if (!id) return
    last = id
    const open = () => {
      setPeek(null)
      onOpen(id)
    }
    if (still) return open()
    const titleOf = (x: string | null) => (x && ix.docsById.get(x)?.title) || ''
    let n = 0
    const step = () => {
      n++
      if (n < STEPS) {
        setPeek(titleOf(pickRandom(ids, id)))
        timer.current = window.setTimeout(step, 45 + n * 12) // 점점 느려지게
      } else {
        setPeek(titleOf(id))
        timer.current = window.setTimeout(open, 240)
      }
    }
    step()
  }

  return (
    <button
      type="button"
      onClick={go}
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-line px-3 text-[13px] text-slate-600 transition-colors hover:bg-hover hover:text-slate-900 max-[720px]:h-10"
      aria-label="아무 글 꺼내기"
      data-tt="수거함에서 아무 글이나 하나"
      data-rummage
    >
      <Dices size={16} aria-hidden />
      <span className="relative">
        <span className={peek !== null ? 'invisible' : undefined}>아무 글 꺼내기</span>
        {peek !== null && (
          <span className="absolute inset-0 truncate font-medium text-slate-900" data-peek>
            {peek}
          </span>
        )}
      </span>
    </button>
  )
}
