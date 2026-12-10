import { cx } from '@dumpster/blocks'
import type { GraphIndex } from '@dumpster/schema'
import { useMemo } from 'react'
import { timeline } from '../core/home'
import { DocLink } from '../ui/DocLink'

// 최근 글 타임라인 (12-11) — 고친 순 10편을 날짜로 묶어 세로선·점으로 잇는다. 사이드바 트리 선과 같은 굵기·색
//   날짜 | 선·점 | 제목 (새 글 표시) | 컬렉션(넓을 때만)
// 줄 위아래 여백(py-2)까지 선이 이어지게 -top-2/-bottom-2. 첫 줄은 점에서 시작, 끝 줄은 점에서 끝
const LINE = 'absolute left-[7.75px] -translate-x-1/2 border-l-[1.5px] border-slate-300'
const DOT = 'absolute left-[7.75px] top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors group-hover:bg-slate-900'

export function Timeline({ ix, onOpen }: { ix: GraphIndex; onOpen: (id: string) => void }) {
  const rows = useMemo(() => timeline(ix.graph.docs), [ix])
  return (
    <div className="flex flex-col" data-home-timeline>
      {rows.map((r, i) => (
        <DocLink
          key={r.doc.id}
          id={r.doc.id}
          onGo={() => onOpen(r.doc.id)}
          className="group -mx-2.5 grid grid-cols-[38px_16px_minmax(0,1fr)] items-center gap-x-2 rounded-md px-2.5 py-2 transition-colors hover:bg-hover @[560px]:grid-cols-[38px_16px_minmax(0,1fr)_auto]"
          data-home-recent
        >
          <span className="font-mono text-[11.5px] tabular-nums text-slate-400" data-day>
            {r.day}
          </span>
          <span className="relative self-stretch" aria-hidden>
            {rows.length > 1 && <span className={cx(LINE, i === 0 ? 'top-1/2' : '-top-2', i === rows.length - 1 ? 'bottom-1/2' : '-bottom-2')} />}
            <span className={cx(DOT, r.day ? 'h-2 w-2 bg-slate-500' : 'h-1.5 w-1.5 bg-slate-400')} />
          </span>
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-[15px] font-medium text-slate-900">{r.doc.title}</span>
            {r.isNew && <span className="shrink-0 text-[11px] text-slate-400">새 글</span>}
          </span>
          <span className="hidden max-w-[220px] truncate text-[12.5px] text-slate-400 @[560px]:block">{ix.collectionsById.get(r.doc.collectionId)?.title}</span>
        </DocLink>
      ))}
    </div>
  )
}
