import { docHref } from '@dumpster/blocks'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { EASE_CSS, reducedMotion } from '../ui/motion'

// 선택 바탕(shared SelBg)이 옛 줄에서 새 줄로 미끄러진다 (12-11) — 이전/다음·j/k·목록에서 고르기·뒤로가기.
// 굵은 글자·점은 바로 바뀌고 바탕만 따라간다 (FLIP: 새 줄을 그린 직후 옛 줄과의 세로 거리만큼 옮겨 두었다가 0으로).
//
// 미끄러지는 건 진짜 바탕이 아니라 목록 상자(SidebarList styles.fill)에 잠깐 붙인 사본이다 (12-12).
//   트리 줄은 저마다 접기 상자(overflow-hidden, framer 높이 접기) 안이라 진짜 바탕을 옮기면 새 줄 상자에 잘려 '안에서 차올랐다'.
//   사본은 접기 상자 밖이라 안 잘리고, 목록 상자 isolate 기준 -z-10이라 지나가는 줄 글자 밑으로 간다. 진짜 바탕은 그동안 투명
//   (둘 다 Web Animations — React가 그린 DOM은 안 건드린다, 합성 스레드에서 돈다)
//   빨리 연달아 바꾸면(j 꾹) 다음 미끄러짐은 날던 사본의 지금 자리에서 출발한다
// 세로만 — 하위 컬렉션 줄은 10px 들여 있어 왼쪽 끝은 바로 옮겨 간다
// 그냥 나타나는 때: 옛 줄이 목록에 없음(접힌 컬렉션·다른 탭) · 8줄 넘게 멂(멀리서 휙 날아오면 정신없다) ·
//   새 줄이 막 펼쳐지는 중(갈래가 높이 0에서 자람) · 폰(서랍은 닫혀 있다) · 움직임 줄이기
const MAX_ROWS = 8

export function useSelGlide(listRef: RefObject<HTMLElement>, sel: string | null, off: boolean) {
  const last = useRef(sel)
  const ghost = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const from = last.current
    last.current = sel
    const list = listRef.current
    if (off || !list || !from || !sel || from === sel || reducedMotion()) return
    const flying = ghost.current?.isConnected ? ghost.current : null
    const old = flying ?? list.querySelector(`[data-row="${CSS.escape(from)}"]`) ?? list.querySelector(`a[href="${docHref(from)}"]`)
    const start = old?.getBoundingClientRect() // 사본을 떼기 전에 (날던 중이면 그 자리)
    ghost.current?.remove()
    ghost.current = null
    const bg = list.querySelector<HTMLElement>('[data-sel-bg]')
    const row = bg?.parentElement
    const host = list.firstElementChild as HTMLElement | null // 목록 상자
    if (!bg || !row || !host || !start) return
    const wrap = row.parentElement // 트리 줄은 접기 상자 안 — 펼쳐지는 중이면 줄보다 낮다
    if (wrap && wrap.getBoundingClientRect().height < row.offsetHeight - 1) return
    const to = bg.getBoundingClientRect()
    const dy = start.top - to.top
    if (Math.abs(dy) < 1 || Math.abs(dy) > to.height * MAX_ROWS) return
    const h = host.getBoundingClientRect()
    const g = bg.cloneNode() as HTMLElement // 같은 모양(색·둥글기·-z-10) — 자리만 목록 상자 기준으로
    g.removeAttribute('data-sel-bg')
    g.dataset.selGhost = ''
    Object.assign(g.style, { inset: 'auto', top: `${to.top - h.top}px`, left: `${to.left - h.left}px`, width: `${to.width}px`, height: `${to.height}px` })
    host.append(g)
    ghost.current = g
    const opts = { duration: 200, easing: EASE_CSS }
    bg.animate({ opacity: [0, 0] }, opts) // 진짜 바탕은 사본이 도착할 때까지 숨김 — 같은 프레임에 끝나 그대로 이어진다
    const drop = () => {
      g.remove()
      if (ghost.current === g) ghost.current = null
    }
    g.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], opts).finished.then(drop, drop)
  }, [sel, off, listRef])
}
