import { cx } from '@dumpster/blocks'
import type { Collection, GraphIndex } from '@dumpster/schema'
import { m } from 'framer-motion'
import { Folder, Menu } from 'lucide-react'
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
import { Masonry } from './ui/Masonry'

// 첫 화면 — 컬렉션 카드 + 최근 글 (design.md 11-24). 칸 하나에 담는다. 폰은 머리에 ☰ (목록 열기)
// 12-11 꾸미기: 제목 옆 아무 글 꺼내기 · 숫자 띠 · 쓴 날 잔디 · 카드에 최근 고친 때 · 최근 글 타임라인
// 12-11 다듬기 11: 하위 컬렉션이 있는 카드는 하위 컬렉션을 한 줄씩 골라 들어간다
const NUM = 'font-semibold tabular-nums text-slate-700'
const CARD = 'flex flex-col rounded-lg border border-line'
// 벽돌 쌓기(ui/Masonry)에 넘길 카드 높이 어림(px) — 머리 · 설명 줄(한 줄 약 28자, 최대 3줄) · 하위 컬렉션 줄
const cardWeight = (c: Collection, kids: number) =>
  88 + (c.path.length > 1 ? 18 : 0) + (c.description ? 22 * Math.min(3, Math.ceil(c.description.length / 28)) : 0) + (kids ? 13 + 36 * kids : 0)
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
        <article className={cx(frame.page, frame.end, frame.padEven)}>
          <div className="mt-2 md:mt-10 flex items-end justify-between gap-3">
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
              <b className={cx(NUM, 'font-mono')}>{SITE.since}</b>부터
            </span>
            {stats.lastUpdated && (
              <span data-tt={dateLong(stats.lastUpdated)} data-tt-tap>
                마지막 정리 <b className={NUM}>{ago(stats.lastUpdated)}</b>
              </span>
            )}
          </p>
          <Grass docs={ix.graph.docs} />
          <h2 className={cx(HEADING, 'mb-3 mt-9')}>컬렉션</h2>
          <Masonry weights={colls.top.map((c) => cardWeight(c, colls.kids.get(c.id)?.length ?? 0))}>
            {colls.top.map((c) => {
              // 최상위 컬렉션만. 개수 = 하위 컬렉션 글까지
              const kids = colls.kids.get(c.id) ?? []
              const latest = colls.latest.get(c.id) ?? 0
              const when = latest ? new Date(latest).toISOString() : ''
              const head = (
                <>
                  {c.path.length > 1 && <span className="text-[11.5px] text-slate-400">{c.path.slice(0, -1).join(' / ')}</span>}
                  <span className="text-[16px] font-bold text-slate-900">{c.title}</span>
                  {c.description && <span className="line-clamp-3 text-[13px] leading-relaxed text-slate-500">{c.description}</span>}
                  <span className="mt-1.5 text-[11px] tabular-nums text-slate-400" data-home-meta>
                    <span className="font-mono">{colls.total.get(c.id) ?? 0}편</span>
                    {when && ` · ${ago(when)} 고침`}
                  </span>
                </>
              )
              const pad = 'flex flex-col gap-1 px-4 py-3.5'
              const hover = 'transition-colors press:bg-hover'
              // 하위 컬렉션이 없으면 카드 전체 = 그 컬렉션 첫 글(OT)
              if (!kids.length) {
                const first = firstDocOf(ix, c.id)
                return first ? (
                  <DocLink key={c.id} id={first} onGo={() => onOpen(first)} className={cx(CARD, pad, hover, 'press:border-slate-300')} data-home-card>
                    {head}
                  </DocLink>
                ) : (
                  <div key={c.id} className={cx(CARD, pad)} data-home-card>
                    {head}
                  </div>
                )
              }
              // 하위 컬렉션이 있으면 (12-11) 어디로 갈지 카드에서 고른다 — 하위 컬렉션 줄마다 그 컬렉션 첫 글(OT)로.
              // 머리는 자기 글이 있을 때만 링크(자기 OT). 폴더만 있는 컬렉션을 누르면 최근 고친 하위 OT로 바로 가서, 어디 왔는지·옆에 뭐가 있는지 몰랐다
              const own = ix.docsByCollection.get(c.id)?.length ? firstDocOf(ix, c.id) : null
              return (
                <div key={c.id} className={cx(CARD, 'overflow-hidden')} data-home-card>
                  {own ? (
                    <DocLink id={own} onGo={() => onOpen(own)} className={cx(pad, hover)} data-home-head>
                      {head}
                    </DocLink>
                  ) : (
                    <div className={pad}>{head}</div>
                  )}
                  <div className="flex flex-col border-t border-line p-1.5" data-home-kids>
                    {kids.map((k) => {
                      const first = firstDocOf(ix, k.id)
                      const kt = colls.latest.get(k.id) ?? 0
                      const row = (
                        <>
                          <Folder size={13} className="shrink-0 text-slate-400" aria-hidden />
                          <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-slate-700">{k.title}</span>
                          <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                            <span className="font-mono">{colls.total.get(k.id) ?? 0}편</span>
                            {kt > 0 && ` · ${ago(new Date(kt).toISOString())}`}
                          </span>
                        </>
                      )
                      const cls = 'flex min-h-9 items-center gap-2 rounded-md px-2.5'
                      return first ? (
                        <DocLink key={k.id} id={first} onGo={() => onOpen(first)} className={cx(cls, hover)} data-home-kid={k.id}>
                          {row}
                        </DocLink>
                      ) : (
                        <div key={k.id} className={cls} data-home-kid={k.id}>
                          {row}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </Masonry>
          <h2 className={cx(HEADING, 'mb-2 mt-9')}>최근 글</h2>
          <Timeline ix={ix} onOpen={onOpen} />
        </article>
      </div>
    </m.section>
  )
})
