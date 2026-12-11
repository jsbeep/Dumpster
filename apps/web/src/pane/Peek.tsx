import { cx } from '@dumpster/blocks'
import type { Collection, Doc, GraphIndex } from '@dumpster/schema'
import { ChevronRight, Folder } from 'lucide-react'
import { useMemo } from 'react'
import { collectionSiblings, collectionTree, firstDocOf } from '../core/collections'
import { peekTree } from '../core/treeRows'
import { DocLink } from '../ui/DocLink'
import { shapeOf, TreeGraph } from '../ui/TreeGraph'

// OT(매니페스트) 아래 컬렉션 미리보기 (12-11) — 이 컬렉션이 어떻게 흘러가는지 짧게 + 하위·옆 컬렉션.
// 첫 화면 카드를 누르면 OT로 오는데, 여기서 컬렉션 안이 보여야 '어디 왔는지 · 하위가 있는지'를 안다
//   트리: 사이드바와 같은 줄·점(ui/TreeGraph), 8줄 안으로 (core/treeRows peekTree — 곁가지를 접어 +n). 이 글(OT) 줄은 칠한 점
//   넘치면 맨 끝 '전체 N편 · 트리에서 보기' (사이드바 트리에서 이 글 자리 — 폰은 서랍이 열린다)
//   컬렉션 줄: 하위 컬렉션 · 같은 위 컬렉션 아래 옆 컬렉션 — 누르면 그 컬렉션 첫 글(OT)로
//   줄을 누르면 이 칸에서 그 글로 (이전/다음과 같은 이동)
//   점 속(--dot-bg)은 칸 바탕 · 마우스면 --page-hover (--hover는 반투명이라 점 틈 색이 안 맞는다)

const styles = {
  box: 'mt-10 rounded-lg border border-line px-2 py-2',
  head: 'flex items-center gap-1.5 px-2 pb-1.5 pt-1 text-[12.5px] text-slate-500',
  // 줄은 행 높이를 꽉 채워야 위아래 행과 이어진다(ui/TreeGraph 세로줄 inset-y-0) → items-stretch, 글자는 self-center
  row: 'flex h-8 max-[720px]:h-9 items-stretch gap-0.5 rounded-md pl-1 pr-2 text-[14px] [--dot-bg:var(--page-bg)]',
  link: 'transition-colors hover:bg-hover hover:[--dot-bg:var(--page-hover)]',
  title: 'min-w-0 flex-1 self-center truncate px-1.5',
  more: 'shrink-0 self-center text-[12px] tabular-nums text-slate-400',
  label: 'mt-2 border-t border-dashed border-line px-2 pb-1 pt-2.5 text-[11px] font-semibold text-slate-400',
} as const

interface Props {
  ix: GraphIndex
  doc: Doc
  onStep: (docId: string) => void
  onReveal: (docId: string) => void
  anchor: string // 글 위 '⑂ N편' 버튼이 내려올 자리 (Article)
}

// 미리보기를 그릴 만한가 — OT 하나뿐이고 하위·옆 컬렉션도 없으면 안 그린다 (글 위 '⑂ N편' 버튼도 같이)
export function peekWorth(ix: GraphIndex, cid: string): boolean {
  return (ix.docsByCollection.get(cid)?.length ?? 0) > 1 || !!collectionTree(ix).kids.get(cid)?.length || collectionSiblings(ix, cid).list.length > 0
}

export function Peek({ ix, doc, onStep, onReveal, anchor }: Props) {
  const cid = doc.collectionId
  const peek = useMemo(() => peekTree(ix, cid), [ix, cid])
  const kids = collectionTree(ix).kids.get(cid) ?? []
  const sib = collectionSiblings(ix, cid)
  const col = ix.collectionsById.get(cid)
  const more = peek.total - peek.rows.length

  return (
    <section id={anchor} className={styles.box} aria-label="이 컬렉션 미리보기" data-colpeek data-nofind>
      <p className={styles.head}>
        <Folder size={13} className="shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{col?.path.join(' › ')}</span>
        <span className="shrink-0 font-mono text-[12px] tabular-nums text-slate-400">{peek.total}편</span>
      </p>
      {peek.rows.map((r) => {
        const d = ix.docsById.get(r.docId)!
        const here = d.id === doc.id
        const fold = peek.folded.get(r.docId)
        const down = r.forks > (fold !== undefined ? r.sides : 0) // 접은 분기점은 본줄기가 있을 때만 아래로 (사이드바와 같은 규칙)
        const inner = (
          <>
            <TreeGraph row={r} down={down} shape={shapeOf(d.kind, r)} state={here ? 'sel' : ''} />
            <span className={cx(styles.title, here ? 'font-semibold text-slate-900' : 'text-slate-600')} data-colpeek-title>
              {d.title}
            </span>
            {here && <span className={styles.more}>지금 글</span>}
            {fold !== undefined && (
              <span className={styles.more} data-tt={`갈래 ${fold}편 접힘`} data-colpeek-fold={fold}>
                +{fold}
              </span>
            )}
          </>
        )
        return here ? (
          <div key={r.docId} className={styles.row} data-colpeek-row={r.docId} data-here>
            {inner}
          </div>
        ) : (
          <DocLink key={r.docId} id={r.docId} onGo={() => onStep(r.docId)} className={cx(styles.row, styles.link)} data-colpeek-row={r.docId}>
            {inner}
          </DocLink>
        )
      })}
      {more > 0 && (
        <button type="button" className={cx(styles.row, styles.link, 'w-full text-left text-[12.5px] text-slate-500 hover:text-slate-900')} onClick={() => onReveal(doc.id)} data-colpeek-all>
          <span className="w-4 shrink-0 self-center text-center leading-none text-slate-400" aria-hidden>
            ⋮
          </span>
          <span className="self-center px-1.5">
            전체 <b className="font-mono font-semibold tabular-nums">{peek.total}</b>편 · 트리에서 보기
          </span>
        </button>
      )}
      <Cols ix={ix} label="하위 컬렉션" list={kids} onStep={onStep} />
      <Cols ix={ix} label={`${sib.parent?.title ?? ''}의 다른 컬렉션`} list={sib.list} onStep={onStep} />
    </section>
  )
}

function Cols({ ix, label, list, onStep }: { ix: GraphIndex; label: string; list: Collection[]; onStep: (docId: string) => void }) {
  if (!list.length) return null
  const total = collectionTree(ix).total
  return (
    <>
      <p className={styles.label}>{label}</p>
      {list.map((c) => {
        const first = firstDocOf(ix, c.id)
        const inner = (
          <>
            <span className="grid w-4 shrink-0 place-items-center text-slate-400">
              <Folder size={13} aria-hidden />
            </span>
            <span className={cx(styles.title, 'text-slate-700')}>{c.title}</span>
            <span className={cx(styles.more, 'font-mono')}>{total.get(c.id) ?? 0}편</span>
            {first && <ChevronRight size={14} className="-mr-1 shrink-0 self-center text-slate-400" aria-hidden />}
          </>
        )
        return first ? (
          <DocLink key={c.id} id={first} onGo={() => onStep(first)} className={cx(styles.row, styles.link)} data-colpeek-col={c.id}>
            {inner}
          </DocLink>
        ) : (
          <div key={c.id} className={styles.row} data-colpeek-col={c.id}>
            {inner}
          </div>
        )
      })}
    </>
  )
}
