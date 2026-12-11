import { cx } from '@dumpster/blocks'
import type { TreeRow } from '@dumpster/schema'
import { dotClass, type DotShape, type DotState } from './dots'

// 트리 줄(git graph식) — 칸마다 16px, 세로줄·가로줄을 진짜 span으로 그린다. 사이드바 트리(sidebar/Tree)와 OT 아래 미리보기(pane/Peek)가 같이 쓴다
//   down = 점 아래로 세로줄을 이을지 — 접은 분기점은 본줄기가 있을 때만 (부르는 쪽이 접기 상태로 정한다)
//   점의 속(속 빈 점)과 고리 틈은 --dot-bg = 그 행의 바탕색 (부르는 쪽이 행에 준다)
const g = {
  cell: 'relative w-4 shrink-0',
  v: 'absolute left-[7px] border-l-[1.5px] border-slate-300', // 세로줄
  h: 'absolute top-[calc(50%-0.75px)] border-t-[1.5px] border-slate-300', // 가로줄
} as const

// 점 모양 = 글 종류 (일반 / 분기점 / 매니페스트)
export const shapeOf = (kind: string, row: TreeRow): DotShape => (kind === 'manifest' ? 'man' : row.forks > 1 ? 'fork' : 'idle')

interface Props {
  row: TreeRow
  down: boolean
  shape: DotShape
  state: DotState
  legend?: boolean // 점에 마우스 → 범례 (사이드바 트리만, ui/TooltipLayer)
}

export function TreeGraph({ row, down, shape, state, legend }: Props) {
  const up = row.branch === 'none' && !row.root
  return (
    <span className="flex shrink-0">
      {row.guides.map((on, i) => (
        <span key={i} className={g.cell}>
          {on && <span className={cx(g.v, 'inset-y-0')} />}
        </span>
      ))}
      {row.branch !== 'none' && (
        <span className={g.cell}>
          <span className={cx(g.v, 'top-0', row.branch === 'mid' ? 'bottom-0' : 'h-1/2')} />
          <span className={cx(g.h, 'left-[7px] right-0')} />
        </span>
      )}
      <span className={g.cell} data-legend={legend ? `${shape} ${state}`.trim() : undefined} data-tt-align={legend ? 'left' : undefined}>
        {row.branch !== 'none' && <span className={cx(g.h, 'left-0 w-2')} />}
        {(up || down) && <span className={cx(g.v, up && down ? 'inset-y-0' : up ? 'top-0 h-1/2' : 'bottom-0 top-1/2')} />}
        <span data-dot={state === 'act' ? 'sel' : state} className={dotClass(shape, state)} />
      </span>
    </span>
  )
}
