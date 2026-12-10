import { cx } from '@dumpster/blocks'
import type { Doc } from '@dumpster/schema'
import { useMemo } from 'react'
import { grass, todayKst } from '../core/home'
import { dateLong } from '../ui/format'
import { HEADING } from './styles'

// 잔디 (12-11) — 하루 칸 = 그날 손댄 글 수 (새 글 + 고친 글, core/home grass). 색 = 강조색 단계(라이트 검정 쪽 · 다크 흰색 쪽)
// 폭: 칸 10px + 틈 2px로 53주 = 634px.
//   넓은 칸(@[722px] — 본문 760px에서 좌우 여백 88px을 빼면 634px 이상): 53주가 본문 폭을 꽉 채운다(칸이 조금 커짐).
//     고정 10px로 오른쪽에 붙였더니 왼쪽에 빈 띠가 남았다 (12-11 사용자)
//   좁으면 10px 그대로 오른쪽(이번 주)에 붙이고 오래된 주가 왼쪽에서 잘린다(흐리게)
// 53은 grass()의 기본값과 같아야 한다 — Tailwind가 클래스 글자를 읽으므로 repeat(53, …)을 글자 그대로 둔다
const COLS = 'grid-flow-col auto-cols-[10px] @[722px]:grid-cols-[repeat(53,minmax(0,1fr))]'
const LEVEL = ['bg-accent-100', 'bg-accent-300', 'bg-accent-400', 'bg-accent-500', 'bg-accent-700'] as const

const tip = (date: string, created: number, edited: number) =>
  [dateLong(date), created && `새 글 ${created}`, edited && `고침 ${edited}`].filter(Boolean).join(' · ')

export function Grass({ docs }: { docs: Doc[] }) {
  const g = useMemo(() => grass(docs, todayKst()), [docs])
  return (
    <section data-home-grass>
      <div className="mb-2.5 mt-7 flex items-baseline justify-between gap-3">
        <h2 className={HEADING}>쓰고 고친 날</h2>
        <span className="text-[11.5px] tabular-nums text-slate-400">
          최근 1년 · 새 글 {g.created} · 고침 {g.edited}
        </span>
      </div>
      <div className="flex justify-end overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_32px)] @[722px]:[mask-image:none]">
        <div className="flex shrink-0 flex-col gap-1 @[722px]:w-full @[722px]:shrink">
          <div className={cx('grid h-3 gap-x-[2px] text-[10px] leading-none text-slate-400', COLS)} aria-hidden>
            {/* 달 이름(약 20px)은 칸 밖으로 넘친다 — 끝 두 열은 오른쪽이 잘리니 왼쪽으로 넘치게 ('12월'이 '12'로 잘렸다) */}
            {g.months.map((m, i) => (
              <span key={i} className={cx('whitespace-nowrap', i >= g.months.length - 2 && 'justify-self-end')}>
                {m ? `${m}월` : ''}
              </span>
            ))}
          </div>
          <div
            className={cx('grid gap-[2px] grid-rows-[repeat(7,10px)] @[722px]:grid-rows-[repeat(7,auto)]', COLS)}
            role="img"
            aria-label={`최근 1년 동안 새 글 ${g.created}편, 고친 글 ${g.edited}번`}
          >
            {g.weeks.flatMap((w, wi) =>
              w.map((d, di) =>
                d ? (
                  <span
                    key={`${wi}-${di}`}
                    className={cx('aspect-square rounded-[2px]', LEVEL[d.level])}
                    data-level={d.level}
                    {...(d.level ? { 'data-tt': tip(d.date, d.created, d.edited), 'data-tt-tap': '' } : {})}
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
