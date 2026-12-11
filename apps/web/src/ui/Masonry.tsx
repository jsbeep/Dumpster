import { Children, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

// 벽돌 쌓기 (12-11 첫 화면 컬렉션 카드) — 칸마다 높이를 맞추면 짧은 카드에 빈 데가 생겨서, 세로 열 여러 개에 나눠 쌓는다.
//   열 수 = 폭에 min(220px) 카드가 몇 개 들어가나 (전의 grid auto-fill minmax(220px)와 같은 수)
//   나누기 = 차례대로 지금 가장 낮은 열에 — 높이는 부르는 쪽이 대충 어림한 값(weights). 재서 다시 나누면 한 번 튀어서 어림으로 둔다
//   차례: 앞 카드들이 왼쪽부터 첫 줄을 채우니 위에서 아래·왼쪽에서 오른쪽으로 대략 순서대로 읽힌다 (CSS columns는 열 순서라 안 씀)
export function Masonry({ weights, min = 220, gap = 12, children }: { weights: number[]; min?: number; gap?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [n, setN] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setN(Math.max(1, Math.floor((el.clientWidth + gap) / (min + gap))))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [min, gap])
  const items = Children.toArray(children)
  const cols = Array.from({ length: n }, () => ({ h: 0, list: [] as ReactNode[] }))
  items.forEach((it, i) => {
    const c = cols.reduce((a, b) => (b.h < a.h ? b : a))
    c.list.push(it)
    c.h += (weights[i] ?? 0) + gap
  })
  return (
    <div ref={ref} className="flex items-start" style={{ gap }}>
      {cols.map((c, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col" style={{ gap }}>
          {c.list}
        </div>
      ))}
    </div>
  )
}
