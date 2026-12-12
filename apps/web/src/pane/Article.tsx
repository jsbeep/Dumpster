import { BlockRenderer, cx } from '@dumpster/blocks'
import type { Doc, GraphIndex } from '@dumpster/schema'
import { ArrowDownLeft, ArrowUpRight, CornerUpLeft, GitFork, Link2 } from 'lucide-react'
import { memo, useCallback, type RefObject } from 'react'
import { backlinks, outLinks, seeAlso } from '../core/links'
import type { Action, Slot, View } from '../core/view'
import type { Land } from '../hooks/useView'
import type { Zoom } from '../Lightbox'
import { DocLink } from '../ui/DocLink'
import { dateTip, ymd } from '../ui/format'
import { Crumbs } from './Crumbs'
import { Links } from './Links'
import { Pager } from './Pager'
import { ShareTitle } from './ShareTitle'
import { Peek, peekWorth } from './Peek'
import { frame } from './styles'

// 칸 본문: 컬렉션 이름(→ 트리에서 보기, 트리가 안 보이면 브레드크럼 — Crumbs) · 이어진 곳 · 제목(= 공유 버튼, ShareTitle) · 날짜·태그·↙↗·함께 볼 글 개수 · 블록
//   · (OT면) 컬렉션 미리보기 Peek · 이전/다음 카드 · 연결 목록 · 글 끝 여백(frame.tail)

const styles = {
  cfrom: 'mt-1.5 flex w-fit max-w-full items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-[12.5px] text-slate-500 transition-colors press:text-slate-900',
  title: 'mt-2 text-[24px] font-bold leading-[1.3] tracking-[-0.02em] text-slate-900 [text-wrap:balance] @[560px]:text-[28px]',
  // 메타 줄 = 묶음 셋(날짜 | #태그 | ⑂↙↗🔗). 좁으면 묶음째 다음 줄로, | 는 같은 줄 묶음 사이에만 (12-12):
  // 묶음마다 왼쪽 여백 + 그 가운데 |, 줄을 같은 폭만큼 왼쪽으로 당기고 바깥에서 잘라 줄 맨 앞 | 는 안 보인다.
  // 바깥 -mx-1 px-1 = 버튼 마우스 바탕(-mx-1)이 잘리지 않게
  meta: '-mx-1 mb-[26px] mt-2.5 overflow-hidden px-1 text-[13px] tabular-nums text-slate-500',
  metaRow: '-ml-[21px] flex flex-wrap items-center gap-y-1',
  metaGroup: "relative ml-[21px] flex flex-wrap items-center gap-x-3 gap-y-1 before:absolute before:-left-[13px] before:top-0 before:text-slate-300 before:content-['|']",
  // 날짜(툴팁 = 쓴 날 자세히 · 얼마 전 · 고친 날)·#태그(→ 사이드바 태그 목록) — 글자 그대로, 누를 수 있는 티는 마우스 바탕만
  metaBtn: '-mx-1 rounded px-1 transition-colors press:bg-hover press:text-slate-900',
  // ↙↗·함께 볼 글 개수 — 알약 대신 글자 + 아이콘
  count: 'inline-flex items-center gap-0.5 rounded px-1 -mx-1 font-medium text-slate-500 transition-colors press:bg-hover press:text-slate-900',
  gone: 'm-auto p-6 text-center text-[14px] text-slate-500',
} as const

interface Props {
  ix: GraphIndex
  doc: Doc
  slot: Slot
  view: View
  crumbs: boolean // 사이드바 트리가 화면에 없음 → 맨 위 줄을 브레드크럼으로
  tocRail: boolean // 오른쪽 위 목차 줄이 있음 → 좁은 칸에서 오른쪽 여백을 그만큼 (pane/styles frame.padToc)
  articleRef: RefObject<HTMLElement> // 칸 폭 따라가기(useWidthFollow)·찾기가 재는 본문
  dispatch: (action: Action, land?: Land) => void
  onJump: (anchor: string) => void // 이 칸 안의 그 id까지 스크롤
  onReveal: (docId: string) => void
  onZoom: (z: Zoom) => void
  onTag: (tag: string) => void // #태그 → 사이드바 태그 목록에서 그 태그
}

// memo — 칸은 읽는 위치(목차 줄·칸 머리 제목)가 바뀔 때마다 다시 그려진다. 헤딩이 칸 위를 지날 때마다 본문 블록을
// 전부 다시 그리면 폰에서 그 프레임이 길어져 버벅였다(11-27 측정: 헤딩 4개 글 한 번 내리는 동안 5번, 최장 프레임 35ms).
// 그래서 props는 전부 안 바뀌는 값으로 넘긴다 (Pane의 jump는 useCallback)
export const Article = memo(function Article({ ix, doc, slot, view, crumbs, tocRail, articleRef, dispatch, onJump, onReveal, onZoom, onTag }: Props) {
  const onOpenDoc = useCallback((id: string, heading?: string) => dispatch({ type: 'link', id }, heading ? { anchor: heading } : undefined), [dispatch])
  const prevId = ix.prevOf.get(doc.id)
  const prev = prevId ? ix.docsById.get(prevId) : undefined
  const crossPrev = prev && prev.collectionId !== doc.collectionId ? prev : undefined
  const bl = backlinks(ix, doc.id)
  const ol = outLinks(ix, doc.id)
  const sa = seeAlso(ix, doc.id)
  const peek = doc.kind === 'manifest' && peekWorth(ix, doc.collectionId) // OT — 본문 아래 컬렉션 미리보기 + 글 위 '⑂ N편'

  return (
    <article
      ref={articleRef}
      className={cx(frame.page, frame.tail, tocRail ? frame.padToc : frame.padEven, '[&_figure_img]:cursor-zoom-in')}
      onClick={(e) => {
        // 본문 그림 누르면 크게 (북마크 카드 그림은 링크라 제외)
        const img = (e.target as HTMLElement).closest('img')
        if (img && img.closest('figure') && !img.closest('a')) onZoom({ src: img.currentSrc || img.src, alt: img.alt })
      }}
    >
      <Crumbs ix={ix} doc={doc} trail={crumbs} onReveal={onReveal} onStep={(id) => dispatch({ type: 'step', slot, id })} />
      {crossPrev && (
        <DocLink id={crossPrev.id} onGo={() => dispatch({ type: 'step', slot, id: crossPrev.id })} className={styles.cfrom} data-cfrom data-nofind>
          <CornerUpLeft size={13} className="shrink-0" aria-hidden />
          <span className="truncate">
            <b className="font-semibold text-slate-700">
              {ix.collectionsById.get(crossPrev.collectionId)?.title} › {crossPrev.title}
            </b>
            에서 이어짐
          </span>
        </DocLink>
      )}
      <h1 className={styles.title} data-title>
        <ShareTitle id={doc.id} title={doc.title} />
      </h1>
      <div className={styles.meta} data-nofind>
        <div className={styles.metaRow}>
          <span className={styles.metaGroup}>
            {/* 날짜 — 마우스를 올리거나 손가락으로 누르면 자세히 (data-tt-tap, ui/TooltipLayer) */}
            <button type="button" className={styles.metaBtn} data-tt={dateTip(doc.createdAt, doc.updatedAt)} data-tt-tap data-tt-align="left" data-date>
              {ymd(doc.createdAt)}
            </button>
          </span>
          {doc.tags.length > 0 && (
            <span className={styles.metaGroup} data-meta="tags">
              {doc.tags.map((t) => (
                <button key={t} type="button" className={styles.metaBtn} onClick={() => onTag(t)} data-tt={`#${t} 글 모아 보기`} data-tag={t}>
                  #{t}
                </button>
              ))}
            </span>
          )}
          {(peek || bl.length > 0 || ol.length > 0 || sa.length > 0) && (
            <span className={styles.metaGroup} data-meta="links">
              {peek && (
                <button type="button" className={styles.count} onClick={() => onJump(`colpeek-${slot}`)} data-tt="이 컬렉션 미리보기로" data-count="peek">
                  <GitFork size={14} aria-hidden />
                  {ix.docsByCollection.get(doc.collectionId)?.length ?? 0}편
                </button>
              )}
              {bl.length > 0 && (
                <button type="button" className={styles.count} onClick={() => onJump(`links-in-${slot}`)} data-tt={`이 글을 가리키는 글 ${bl.length}개`} data-count="in">
                  <ArrowDownLeft size={14} aria-hidden />
                  {bl.length}
                </button>
              )}
              {ol.length > 0 && (
                <button type="button" className={styles.count} onClick={() => onJump(`links-out-${slot}`)} data-tt={`이 글이 가리키는 글 ${ol.length}개`} data-count="out">
                  <ArrowUpRight size={14} aria-hidden />
                  {ol.length}
                </button>
              )}
              {sa.length > 0 && (
                <button type="button" className={styles.count} onClick={() => onJump(`links-sa-${slot}`)} data-tt={`함께 볼 글 ${sa.length}개`} data-count="sa">
                  <Link2 size={14} aria-hidden />
                  {sa.length}
                </button>
              )}
            </span>
          )}
        </div>
      </div>
      {/* data-body: '이 글을 가리키는 글'로 왔을 때 가리키는 링크를 본문에서만 찾는다 (브레드크럼·글 끝 목록 빼고) */}
      <div data-body>
        <BlockRenderer blocks={doc.blocks} onOpenDoc={onOpenDoc} />
      </div>
      {peek && <Peek ix={ix} doc={doc} anchor={`colpeek-${slot}`} onStep={(id) => dispatch({ type: 'step', slot, id })} onReveal={onReveal} />}
      <footer className="mt-11 flex flex-col gap-7 border-t border-line pt-6">
        <Pager ix={ix} doc={doc} slot={slot} dispatch={dispatch} />
        <Links ix={ix} doc={doc} slot={slot} view={view} dispatch={dispatch} />
      </footer>
    </article>
  )
})

// 지워졌거나 공개를 내린 글 (주소로 바로 들어왔을 때 등)
export function Gone() {
  return (
    <p className={styles.gone}>
      <b className="mb-1.5 block text-[18px] text-slate-900" data-title>
        없는 글
      </b>
      지워졌거나 공개를 내린 글이에요.
    </p>
  )
}
