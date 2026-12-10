import { cx } from '@dumpster/blocks'
import type { Doc } from '@dumpster/schema'
import { useMemo } from 'react'
import { grass, todayKst } from '../core/home'
import { dateLong } from '../ui/format'
import { HEADING } from './styles'

// 쓴 날 잔디 (12-11) — 글을 처음 쓴 날(createdAt)만 센다. 고친 날까지 세면 볼트를 한꺼번에 고친 날 하루에 몰린다
// 칸 10px + 틈 2px로 53주 = 634px — PC 본문(760px)엔 다 들어가고, 좁으면 오래된 주가 왼쪽에서 잘린다(흐리게)
// 색 = 강조색 단계(라이트 검정 쪽 · 다크 흰색 쪽)
const LEVEL = ['bg-accent-100', 'bg-accent-300', 'bg-accent-400', 'bg-accent-500', 'bg-accent-700'] as const

export function Grass({ docs }: { docs: Doc[] }) {
  const g = useMemo(() => grass(docs, todayKst()), [docs])
  return (
    <section data-home-grass>
      <div className="mb-2.5 mt-7 flex items-baseline justify-between gap-3">
        <h2 className={HEADING}>쓴 날</h2>
        <span className="text-[11.5px] tabular-nums text-slate-400">최근 1년 · {g.total}편</span>
      </div>
      <div className="flex justify-end overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_32px)]">
        <div className="flex shrink-0 flex-col gap-1">
          <div className="grid h-3 auto-cols-[10px] grid-flow-col gap-x-[2px] text-[10px] leading-none text-slate-400" aria-hidden>
            {/* 달 이름(약 20px)은 10px 칸 밖으로 넘친다 — 끝 두 열은 오른쪽이 잘리니 왼쪽으로 넘치게 ('12월'이 '12'로 잘렸다) */}
            {g.months.map((m, i) => (
              <span key={i} className={cx('whitespace-nowrap', i >= g.months.length - 2 && 'justify-self-end')}>
                {m ? `${m}월` : ''}
              </span>
            ))}
          </div>
          <div className="grid auto-cols-[10px] grid-flow-col grid-rows-[repeat(7,10px)] gap-[2px]" role="img" aria-label={`최근 1년 동안 쓴 글 ${g.total}편`}>
            {g.weeks.flatMap((w, wi) =>
              w.map((d, di) =>
                d ? (
                  <span
                    key={`${wi}-${di}`}
                    className={cx('rounded-[2px]', LEVEL[d.level])}
                    data-level={d.level}
                    {...(d.count ? { 'data-tt': `${dateLong(d.date)} · ${d.count}편`, 'data-tt-tap': '' } : {})}
                  />
                ) : (
                  <span key={`${wi}-${di}`} />
                ),
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
