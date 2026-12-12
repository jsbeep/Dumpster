import { useEffect, useRef } from 'react'
import { shownDocs, type View } from '../core/view'

// 방문 집계(Umami) — vite.config sitePages가 index.html에 Umami script.js(data-auto-track false)를 넣었을 때만.
// 앱은 pushState로 글을 옮겨 Umami가 스스로 못 센다 → 칸에 글이 새로 들어올 때마다 직접 센다 (주소 <사이트>/d/<id>, 이름 = 글 제목).
// 빈 화면(첫 화면)은 사이트 주소. 두 칸 사이 초점만 옮기는 건 안 센다
// 들어온 곳(referrer)은 처음 한 번만 — 그 뒤는 앱 안에서 옮긴 것이라 비운다 (안 비우면 카톡에서 온 사람이 넘긴 글마다 카톡이 찍힌다)

interface Hit {
  path: string // 사이트 주소 기준 ('.' = 첫 화면)
  title: string
}
type Payload = Record<string, unknown> & { url?: string; title?: string; referrer?: string }
declare global {
  interface Window {
    umami?: { track: (f: (p: Payload) => Payload) => void }
  }
}

let landed = false
const queue: Hit[] = []

function send(hit: Hit) {
  const tag = document.querySelector<HTMLScriptElement>('script[data-website-id]')
  if (!tag) return // 집계 안 하는 빌드(개발 서버·ID 없음)
  if (!window.umami) {
    // script.js(defer)가 아직 — 받으면 한꺼번에
    if (!queue.length) tag.addEventListener('load', flush, { once: true })
    queue.push(hit)
    return
  }
  // 공유 페이지(p/<id>/)도 <base>가 사이트 주소라 baseURI 기준이면 같은 주소가 된다
  const url = new URL(hit.path, document.baseURI).href
  const first = !landed
  window.umami.track((p) => ({ ...p, url, title: hit.title, referrer: first ? p.referrer : '' }))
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
      if (!id) send({ path: '.', title: home })
      else {
        const title = titleOf(id)
        if (title) send({ path: `d/${encodeURIComponent(id)}`, title }) // 없는 글(옛 주소)은 안 센다
      }
    }
    before.current = shown
    // titleOf는 매번 새 함수 — 보이는 글이 바뀔 때만 센다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, home])
}
