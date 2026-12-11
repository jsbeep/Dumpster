import { cx } from '@dumpster/blocks'
import type { Doc, GraphIndex } from '@dumpster/schema'
import { ArrowLeft, ArrowRight, GitBranch, History } from 'lucide-react'
import type { ReactNode } from 'react'
import { branchInfo, nextBranch } from '../core/links'
import type { Action, Slot } from '../core/view'
import { DocLink } from '../ui/DocLink'
import { ago } from '../ui/format'

// 이전/다음 — 지금 칸 안에서 (흐름 칸이면 흐름 글, 연관 칸이면 펼친 탭만 바뀜). 다음 글이 여럿이면 갈래 목록,
// 갈래 끝 글이면 '이 갈래의 마지막 글' 안내 + 남은 갈래(없으면 본줄기)로 바로 가는 카드 (core/links nextBranch)
// 이전 글이 없으면: OT는 그 자리에 컬렉션에서 최근 고친 글(다시 온 사람이 새로 쓴 데로), 아니면 다음 카드가 두 칸을 다 쓴다 (12-11)
// 폰(좁은 칸 한 줄)에선 다음이 위 — 엄지가 먼저 닿게 (12-11 사용자)

const pg = {
  card: 'group flex min-w-0 flex-col gap-1 rounded-lg border border-line px-4 py-3 transition-colors hover:border-slate-300 hover:bg-hover',
  // 카드에 마우스 → 화살표가 갈 쪽으로 2px (12-11) — 칸이 그 쪽에서 들어오는 것과 짝
  toR: 'transition-transform duration-200 ease-[cubic-bezier(0.2,0,0,1)] group-hover:translate-x-0.5 motion-reduce:transition-none',
  toL: 'transition-transform duration-200 ease-[cubic-bezier(0.2,0,0,1)] group-hover:-translate-x-0.5 motion-reduce:transition-none',
  k: 'flex items-center gap-1.5 text-[12.5px] text-slate-500',
  t: 'line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900',
  xc: 'w-fit whitespace-nowrap text-[11.5px] text-slate-400', // 다른 컬렉션 — 알약 대신 흐린 글자
} as const

export function Pager({ ix, doc, slot, dispatch }: { ix: GraphIndex; doc: Doc; slot: Slot; dispatch: (action: Action) => void }) {
  const prevId = ix.prevOf.get(doc.id)
  const prev = prevId ? ix.docsById.get(prevId) : undefined
  const nexts = ix.nextOf.get(doc.id) ?? []
  const latest = !prev && doc.kind === 'manifest' ? recentIn(ix, doc) : undefined
  if (!prev && !nexts.length && !latest) return null
  const step = (id: string) => () => dispatch({ type: 'step', slot, id })
  const after = nextBranch(ix, doc.id)
  const colTitle = (cid: string) => ix.collectionsById.get(cid)?.title

  let right: ReactNode = null
  if (nexts.length === 1) {
    const nx = nexts[0]
    right = (
      <DocLink id={nx.id} onGo={step(nx.id)} className={cx(pg.card, 'items-end text-right')} data-pg="next">
        <span className={pg.k}>
          다음
          <ArrowRight size={14} className={pg.toR} aria-hidden />
        </span>
        <span className={pg.t}>{nx.title}</span>
        {nx.collectionId !== doc.collectionId && <span className={pg.xc}>{colTitle(nx.collectionId)}로 넘어감</span>}
      </DocLink>
    )
  } else if (nexts.length > 1) {
    right = (
      <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-line px-2 pb-2 pt-2.5">
        <span className={cx(pg.k, 'justify-end px-2 pb-1')}>
          다음 · 갈래 {nexts.length}
          <GitBranch size={14} aria-hidden />
        </span>
        {nexts.map((nx, k) => {
          const cross = nx.collectionId !== doc.collectionId
          const info = cross ? null : branchInfo(ix, nx.id)
          return (
            <DocLink key={nx.id} id={nx.id} onGo={step(nx.id)} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-hover" data-pg="branch">
              <span className="shrink-0 font-mono text-[13px] leading-none text-slate-400">{k < nexts.length - 1 ? '├' : '└'}</span>
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-slate-900" data-pg-title>
                {nx.title}
              </span>
              {info ? (
                <>
                  <span className="whitespace-nowrap text-[12px] tabular-nums text-slate-400">
                    {info.count}편{info.forks > 0 && ` · 분기 ${info.forks}`}
                  </span>
                  {info.exits.map((x) => (
                    <span key={x} className={pg.xc}>
                      → {colTitle(x)}
                    </span>
                  ))}
                </>
              ) : (
                <span className={pg.xc}>{colTitle(nx.collectionId)}로 넘어감</span>
              )}
            </DocLink>
          )
        })}
      </div>
    )
  } else if (after) {
    right = (
      <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line" data-pg-end>
        <span className="border-b border-dashed border-line px-4 py-2 text-right text-[12.5px] text-slate-400">이 갈래의 마지막 글</span>
        <DocLink id={after.doc.id} onGo={step(after.doc.id)} className="group flex min-w-0 flex-col items-end gap-1 px-4 py-3 text-right transition-colors hover:bg-hover" data-pg={after.trunk ? 'trunk' : 'next-branch'}>
          <span className={pg.k}>
            {after.trunk ? '본줄기 이어 읽기' : '다음 갈래'}
            {after.trunk ? <ArrowRight size={14} className={pg.toR} aria-hidden /> : <GitBranch size={14} aria-hidden />}
          </span>
          <span className={pg.t}>{after.doc.title}</span>
          <span className="line-clamp-1 text-[11.5px] text-slate-400">
            ‹{after.fork.title}›에서 {after.trunk ? '이어짐' : '갈라짐'}
          </span>
        </DocLink>
      </div>
    )
  } else if (prev) {
    right = <span className="flex items-center justify-center rounded-lg border border-dashed border-line px-4 py-3 text-[13px] text-slate-400">마지막 글</span>
  }

  const left = prev ? (
    <DocLink id={prev.id} onGo={step(prev.id)} className={pg.card} data-pg="prev">
      <span className={pg.k}>
        <ArrowLeft size={14} className={pg.toL} aria-hidden />
        이전
      </span>
      <span className={pg.t}>{prev.title}</span>
      {prev.collectionId !== doc.collectionId && <span className={pg.xc}>{colTitle(prev.collectionId)}</span>}
    </DocLink>
  ) : latest ? (
    <DocLink id={latest.id} onGo={step(latest.id)} className={pg.card} data-pg="latest">
      <span className={pg.k}>
        <History size={14} aria-hidden />
        최근 고친 글
      </span>
      <span className={pg.t}>{latest.title}</span>
      <span className={pg.xc}>{ago(latest.updatedAt)}</span>
    </DocLink>
  ) : null

  // 좁은 칸은 한 줄로 쌓되 다음(right)이 위 — flex-col-reverse. 넓으면 둘씩 (이전 | 다음)
  return (
    // 두 카드 높이는 따로 — 맞추면 짧은 쪽이 빈 상자가 된다 (12-11 사용자, 첫 화면 카드 벽돌 쌓기와 같은 생각)
    <nav
      className="flex flex-col-reverse gap-3 @[470px]:grid @[470px]:grid-cols-[repeat(2,minmax(0,360px))] @[470px]:items-start @[470px]:justify-between"
      aria-label="이전·다음 글"
    >
      {left}
      {right && <div className={cx('flex min-w-0 flex-col', !left && '@[470px]:col-span-2')}>{right}</div>}
    </nav>
  )
}

// 컬렉션에서 가장 최근에 고친 글 (자기 빼고) — OT 글 끝 왼쪽 칸
function recentIn(ix: GraphIndex, doc: Doc): Doc | undefined {
  let best: Doc | undefined
  for (const d of ix.docsByCollection.get(doc.collectionId) ?? []) {
    if (d.id !== doc.id && (!best || Date.parse(d.updatedAt) > Date.parse(best.updatedAt))) best = d
  }
  return best
}
