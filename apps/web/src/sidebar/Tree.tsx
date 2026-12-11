import { cx } from '@dumpster/blocks'
import type { GraphIndex, TreeRow } from '@dumpster/schema'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronRight, CornerUpLeft } from 'lucide-react'
import type { LinkMark } from '../core/links'
import { foldedAway, shownTree } from '../core/treeRows'
import { collapseNow, collapseY } from '../ui/motion'
import { DocLink } from '../ui/DocLink'
import type { DotState } from '../ui/dots'
import { shapeOf, TreeGraph } from '../ui/TreeGraph'
import { activeOf, type View } from '../core/view'
import { SelBg } from './shared'

// 컬렉션 트리 한 개 (design.md §3 "트리 표시") — 행 모양은 mongolive 사이드바 트리(DatabaseTree)
//   점 모양 = 글 종류 (일반 / 분기점 / 매니페스트), 칠·고리 = 어느 칸에 열려 있나 (11-27 초록 → 무채색 강조색)
//   흐름 글 = 꽉 찬 점 + 행 바탕 + 굵게, 펼친 탭 = 꽉 찬 점 + 고리 + `연관`, 띠에 있는 탭 = 고리만
//   행 바탕(흐름 글)은 행 밑에 깐 층(shared SelBg) — 글이 바뀌면 옛 줄에서 미끄러져 온다 (useSelGlide, 12-11)
//   본문 링크·띠에 마우스 → 그 글 제목 밑에 밑줄이 왼쪽부터 그어진다(떼면 흐려짐). '트리에서 보이기'도 같은 밑줄
//   (12-11 — 전엔 테두리, 잠깐 호박색 칠이었다가 과해서 밑줄. 본문 링크에 마우스를 올렸을 때 밑줄 색 accent-600과 같다)
//   점에 마우스를 올리면 범례 (TooltipLayer가 data-legend를 보고 ui/dots의 DotLegend를 띄운다)
//   흐름 글·펼친 탭 글의 조상 갈래는 접어 둬도 항상 펼친다
// 줄(git graph식)·점은 ui/TreeGraph (OT 아래 미리보기와 같이 쓴다)
// 점의 속(속 빈 점)과 고리 틈은 --dot-bg = 그 행의 바탕색 (행 바탕이 바뀌면 같이 바뀐다 — 불투명 색만)

const styles = {
  // 바탕 층(SelBg, -z-10)은 행마다가 아니라 목록 전체(SidebarList 목록 상자 isolate) 기준으로 깐다 — 행이 제 쌓임 맥락이면
  // 아래로 미끄러지는 바탕이 지나가는 위 행 글자를 덮는다(뒤 행이 앞 행 위에 그려져서)
  row: 'group relative flex h-7 max-[720px]:h-9 items-center gap-0.5 rounded-md pr-1 text-[13px] transition-colors',
  rowIdle: 'hover:bg-side-hover',
  // 점의 속·고리 틈(--dot-bg) = 그 행에 보이는 바탕 — 둘 중 하나만
  dotIdle: '[--dot-bg:var(--side)] hover:[--dot-bg:var(--side-hover)]',
  dotSel: '[--dot-bg:rgb(var(--c-selected))]',
  // 제목 밑줄 — 제목 글자 폭만큼(글자를 감싼 inline 상자 안, 잘린 제목이면 같이 잘림). 켜지면 왼쪽부터 0.28초에 그어지고,
  // 꺼지면 0.12초 흐려진 뒤(그동안은 다 그어진 채) 왼쪽 끝으로 되감아 둔다
  // 글자 상자 끝에서 1.5px 더 아래 — 본문 링크 밑줄(underline-offset 3px)만큼 띄운다. 제목 상자(줄 높이 19.5px)가 2.25px 남아 안 잘림
  line: 'pointer-events-none absolute inset-x-0 bottom-[-1.5px] h-[1.5px] bg-accent-600 motion-reduce:[transition:none]',
  lineOn: '[clip-path:inset(0_0_0_0)] [transition:clip-path_280ms_cubic-bezier(0.2,0,0,1)]',
  lineOff: 'opacity-0 [clip-path:inset(0_100%_0_0)] [transition:opacity_120ms_linear,clip-path_0s_linear_120ms]',
  link: 'flex min-w-0 flex-1 items-stretch self-stretch pl-1',
  // 글자색·굵기는 셋 중 하나만 (cx는 겹치는 클래스를 정리하지 않는다 — 겹치면 CSS 순서로 엉뚱한 게 이김)
  title: 'min-w-0 flex-1 self-center truncate px-1.5 transition-colors',
  titleIdle: 'text-slate-600',
  titleHl: 'text-slate-900', // 밑줄 그은 줄
  titleSel: 'font-bold text-slate-900',
  titleAct: 'font-semibold text-slate-900',
  badge: 'shrink-0 whitespace-nowrap px-1 text-[11px] font-semibold text-slate-500',
  mark: 'grid h-5 w-5 shrink-0 place-items-center text-slate-500',
  from: 'flex max-w-[44%] items-center gap-1 overflow-hidden whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11.5px] text-slate-500 transition-colors hover:bg-hover hover:text-slate-900',
  fold: 'flex h-5 shrink-0 items-center gap-px rounded px-1 text-[11px] tabular-nums text-slate-400 transition-colors hover:bg-hover hover:text-slate-900',
  sep: 'mx-2 mb-1 mt-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400',
} as const

interface Props {
  ix: GraphIndex
  collectionId: string
  view: View
  marks: Map<string, LinkMark>
  hl: (string | null)[] // 제목 밑줄: 본문 링크·띠에 마우스를 올린 글, 트리에서 보이기 한 글
  folds: string[] // 이 컬렉션에서 접은 분기점
  onFold: (docId: string) => void
  onOpen: (docId: string) => void
  still: boolean // 폰 — 분기점 접기·펼치기를 바로 (ui/motion collapseNow)
}

export function Tree({ ix, collectionId, view, marks, hl, folds, onFold, onOpen, still }: Props) {
  const cur = activeOf(view)
  const inTabs = new Set(view.tabs)
  const sel = view.main && ix.docsById.get(view.main)?.collectionId === collectionId ? view.main : null
  const { rows, orphans, folded, pinned } = shownTree(ix, collectionId, view, folds)

  const row = (r: TreeRow) => {
    const d = ix.docsById.get(r.docId)
    if (!d) return null
    const isSel = sel === r.docId
    const isAct = cur === r.docId
    const isFolded = folded.has(r.docId)
    const isHl = hl.includes(r.docId)
    const down = r.forks > (isFolded ? r.sides : 0) // 곁가지를 접어도 본줄기가 있으면 선이 이어진다
    const mk = marks.get(r.docId)
    const from = r.continuesFrom ? ix.docsById.get(r.continuesFrom) : undefined
    const fromCol = from && ix.collectionsById.get(from.collectionId)
    const shape = shapeOf(d.kind, r)
    const state: DotState = isSel ? 'sel' : isAct ? 'act' : inTabs.has(r.docId) ? 'open' : ''
    return (
      <m.div key={r.docId} {...(still ? collapseNow : collapseY)} className="overflow-hidden">
        <div
          className={cx(styles.row, !isSel && styles.rowIdle, isSel ? styles.dotSel : styles.dotIdle)}
          data-row={r.docId}
          data-sel={isSel || undefined}
          data-act={isAct || undefined}
          data-hl={isHl || undefined}
        >
          {isSel && <SelBg />}
          <DocLink id={r.docId} onGo={() => onOpen(r.docId)} className={styles.link}>
            <TreeGraph row={r} down={down} shape={shape} state={state} legend />
            <span className={cx(styles.title, isSel ? styles.titleSel : isAct ? styles.titleAct : isHl ? styles.titleHl : styles.titleIdle)} data-row-title>
              <span className="relative">
                {d.title}
                <span aria-hidden className={cx(styles.line, isHl ? styles.lineOn : styles.lineOff)} data-hl-line />
              </span>
            </span>
          </DocLink>
          {from && (
            <DocLink id={from.id} onGo={() => onOpen(from.id)} className={styles.from} data-tt={`${fromCol?.path.join(' › ') ?? ''} › ${from.title}에서 이어짐`}>
              <CornerUpLeft size={12} className="shrink-0" aria-hidden />
              <span className="truncate">{from.title}</span>
            </DocLink>
          )}
          {isAct && (
            <span className={styles.badge} data-badge data-tt="건너읽기 칸에 펼친 글">
              건너읽기
            </span>
          )}
          {mk?.in && (
            <span className={styles.mark} data-mark="in" data-tt="보고 있는 글을 가리키는 글">
              <ArrowDownLeft size={13} aria-hidden />
            </span>
          )}
          {mk?.out && (
            <span className={styles.mark} data-mark="out" data-tt="보고 있는 글이 가리키는 글">
              <ArrowUpRight size={13} aria-hidden />
            </span>
          )}
          {r.sides > 0 && !pinned.has(r.docId) && (
            <button
              type="button"
              className={styles.fold}
              onClick={() => onFold(r.docId)}
              aria-label={isFolded ? '갈래 펼치기' : '갈래 접기'}
              data-fold
              data-tt={isFolded ? '갈래 펼치기' : '갈래 접기'}
            >
              {isFolded && `+${foldedAway(ix, r.docId).length}`}
              {isFolded ? <ChevronRight size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
            </button>
          )}
        </div>
      </m.div>
    )
  }

  return (
    <AnimatePresence initial={false}>
      {rows.map(row)}
      {orphans.length > 0 && (
        <div key="sep" className={styles.sep}>
          따로 읽는 글
          <span className="flex-1 border-t border-dashed border-line" />
        </div>
      )}
      {orphans.map(row)}
    </AnimatePresence>
  )
}
