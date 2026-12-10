import { cx } from '@dumpster/blocks'
import type { GraphIndex } from '@dumpster/schema'
import { m } from 'framer-motion'
import { Menu } from 'lucide-react'
import { forwardRef, useLayoutEffect } from 'react'
import { paneVariants, QUICK } from './ui/motion'
import { frame } from './pane/styles'
import { IconButton } from './ui/IconButton'
import { SITE } from './ui/site'
import { DocLink } from './ui/DocLink'
import { ago, dateLong } from './ui/format'
import { collectionTree, firstDocOf } from './core/collections'
import { siteStats } from './core/home'
import { Grass } from './home/Grass'
import { Rummage } from './home/Rummage'
import { HEADING } from './home/styles'
import { Timeline } from './home/Timeline'

// 첫 화면 — 컬렉션 카드 + 최근 글 (design.md 11-24). 칸 하나에 담는다. 폰은 머리에 ☰ (목록 열기)
// 12-11 꾸미기: 제목 옆 아무 글 꺼내기 · 숫자 띠 · 쓴 날 잔디 · 카드에 최근 고친 때 · 최근 글 타임라인
const NUM = 'font-semibold tabular-nums text-slate-700'
export const Home = forwardRef<HTMLElement, { ix: GraphIndex; z: number; phone: boolean; onMenu?: () => void; onOpen: (id: string) => void }>(function Home(
  { ix, z, phone, onMenu, onOpen },
  ref,
) {
  const colls = collectionTree(ix)
  const stats = siteStats(ix)
  // 폰은 문서가 스크롤된다(pane/styles frame) — 지난 글의 스크롤 자리가 남아 있으니 맨 위로. 움직임도 없음
  useLayoutEffect(() => {
    if (phone) scrollTo(0, 0)
  }, [phone])
  const motion = phone ? {} : { custom: 0, variants: paneVariants, initial: 'enter', animate: 'center', exit: 'exit', transition: QUICK }
  return (
    <m.section ref={ref} {...motion} style={{ zIndex: z }} className={cx(frame.card, phone ? frame.phone : cx(frame.clip, frame.cq), frame.grow, !phone && frame.edge)} data-slot="home">
      {onMenu && (
        <div className={cx(frame.header, 'border-transparent', phone && cx(frame.sticky, frame.push, frame.slide))} data-sticky>
          <IconButton label="목록 열기" onClick={onMenu} data-menu>
            <Menu size={18} />
          </IconButton>
        </div>
      )}
      <div className={phone ? cx(frame.scrollPage, frame.cq, frame.push, frame.slide) : frame.scroll} style={phone ? { paddingTop: frame.head } : undefined}>
        <article className={cx(frame.page, frame.padEven)}>
          <div className="mt-8 flex items-end justify-between gap-3">
            <h1 className="text-[24px] font-bold leading-[1.3] tracking-[-0.02em] text-slate-900 @[560px]:text-[28px]">{SITE.title}</h1>
            <Rummage ix={ix} onOpen={onOpen} />
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-500">블로그 만들려고 온몸비틀기</p>
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1 border-y border-line py-2.5 text-[12.5px] text-slate-400" data-home-stats>
            <span>
              글 <b className={cx(NUM, 'font-mono')}>{stats.docs}</b>
            </span>
            <span>
              컬렉션 <b className={cx(NUM, 'font-mono')}>{stats.collections}</b>
            </span>
            <span>
              <b className={cx(NUM, 'font-mono')}>{stats.since}</b>부터
            </span>
            {stats.lastUpdated && (
              <span data-tt={dateLong(stats.lastUpdated)} data-tt-tap>
                마지막 정리 <b className={NUM}>{ago(stats.lastUpdated)}</b>
              </span>
            )}
          </p>
          <Grass docs={ix.graph.docs} />
          <h2 className={cx(HEADING, 'mb-3 mt-9')}>컬렉션</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
            {colls.top.map((c) => {
              // 최상위 컬렉션만. 개수 = 하위 컬렉션 글까지. 자기 글이 없으면 첫 하위 컬렉션의 첫 글로
              const first = firstDocOf(ix, c.id)
              const kids = colls.kids.get(c.id) ?? []
              const latest = colls.latest.get(c.id) ?? 0
              const when = latest ? new Date(latest).toISOString() : ''
              const card = (
                <>
                  {c.path.length > 1 && <span className="text-[11.5px] text-slate-400">{c.path.slice(0, -1).join(' / ')}</span>}
                  <span className="text-[16px] font-bold text-slate-900">{c.title}</span>
                  {c.description && <span className="line-clamp-3 text-[13px] leading-relaxed text-slate-500">{c.description}</span>}
                  {kids.length > 0 && (
                    <span className="line-clamp-2 text-[12.5px] leading-relaxed text-slate-500" data-home-kids>
                      {kids.map((k) => k.title).join(' · ')}
                    </span>
                  )}
                  <span className="mt-1.5 text-[11px] tabular-nums text-slate-400" data-home-meta>
                    <span className="font-mono">{colls.total.get(c.id) ?? 0}편</span>
                    {when && ` · ${ago(when)} 고침`}
                  </span>
                </>
              )
              const cls = 'flex flex-col gap-1 rounded-lg border border-line px-4 py-3.5 transition-colors'
              return first ? (
                <DocLink key={c.id} id={first} onGo={() => onOpen(first)} className={`${cls} hover:border-slate-300 hover:bg-hover`} data-home-card>
                  {card}
                </DocLink>
              ) : (
                <div key={c.id} className={cls} data-home-card>
                  {card}
                </div>
              )
            })}
          </div>
          <h2 className={cx(HEADING, 'mb-2 mt-9')}>최근 글</h2>
          <Timeline ix={ix} onOpen={onOpen} />
        </article>
      </div>
    </m.section>
  )
})
