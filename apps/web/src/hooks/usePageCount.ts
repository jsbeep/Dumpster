import { useEffect, useRef } from 'react'
import { shownDocs, type View } from '../core/view'

// 방문 집계(GoatCounter) — vite.config sitePages가 index.html에 window.goatcounter({no_onload})와 count.js를 넣었을 때만.
// 앱은 pushState로 글을 옮겨 hashchange가 안 생긴다 → 칸에 글이 새로 들어올 때마다 직접 센다 (경로 /d/<id>, 이름 = 글 제목).
// 빈 화면(첫 화면)은 '/'. 두 칸 사이 초점만 옮기는 건 안 센다
// 들어온 곳(referrer)은 처음 한 번만 — 그 뒤는 앱 안에서 옮긴 것이라 비운다 (안 비우면 카톡에서 온 사람이 넘긴 글마다 카톡이 찍힌다)

interface Hit {
  path: string
  title: string
}
interface GoatCounter {
  count?: (vars: { path: string; title: string; referrer?: () => string }) => void
}
declare global {
  interface Window {
    goatcounter?: GoatCounter
  }
}

let landed = false
const queue: Hit[] = []

function send(hit: Hit) {
  const gc = window.goatcounter
  if (!gc) return // 집계 안 하는 빌드(개발 서버·코드 없음)
  if (!gc.count) {
    // count.js(async)가 아직 — 받으면 한꺼번에
    if (!queue.length) document.querySelector('script[data-goatcounter]')?.addEventListener('load', flush, { once: true })
    queue.push(hit)
    return
  }
  gc.count(landed ? { ...hit, referrer: () => '' } : hit)
  landed = true
}
function flush() {
  for (const hit of queue.splice(0)) send(hit)
}

// 지난번에 없던 글만 (처음엔 보이는 글 전부). 아무 글도 없으면 첫 화면 — 직전도 첫 화면이면 안 센다
export function hitsOf(before: readonly string[] | null, now: readonly string[]): string[] {
  if (!now.length) return before && !before.length ? [] : ['']
  return now.filter((id) => !before?.includes(id))
}

export function usePageCount(view: View, titleOf: (id: string) => string | undefined, home: string) {
  const before = useRef<string[] | null>(null)
  const now = shownDocs(view)
  const key = now.join('\n')
  useEffect(() => {
    const shown = key ? key.split('\n') : []
    for (const id of hitsOf(before.current, shown)) {
      if (!id) send({ path: '/', title: home })
      else {
        const title = titleOf(id)
        if (title) send({ path: `/d/${id}`, title }) // 없는 글(옛 주소)은 안 센다
      }
    }
    before.current = shown
    // titleOf는 매번 새 함수 — 보이는 글이 바뀔 때만 센다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, home])
}
