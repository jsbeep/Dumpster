// 라이트·다크 — 우선순위: 주소 ?theme=dark|light(스크린샷용, 이번 페이지만) → 사이드바 버튼으로 고른 것 → 시스템 설정
const KEY = 'dumpster-theme'
type Theme = 'light' | 'dark'

const isTheme = (t: unknown): t is Theme => t === 'light' || t === 'dark'
let forced: Theme | null = (() => {
  const t = new URLSearchParams(location.search).get('theme')
  return isTheme(t) ? t : null
})()
const media = matchMedia('(prefers-color-scheme: dark)')

function stored(): Theme | null {
  try {
    const t = localStorage.getItem(KEY)
    return isTheme(t) ? t : null
  } catch {
    return null
  }
}

export const isDark = () => (forced ?? stored() ?? (media.matches ? 'dark' : 'light')) === 'dark'

// 폰 브라우저 위 띠(theme-color)도 칸 바탕색으로 — 시스템 설정이 아니라 고른 테마를 따라가게 여기서 칠한다
export function paintTheme() {
  document.documentElement.classList.toggle('dark', isDark())
  const bg = getComputedStyle(document.body).backgroundColor
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
}

// 사이드바 버튼으로 바꾸기. after = 새 테마로 같이 그릴 것(버튼 아이콘) — 바뀐 화면과 한 번에 찍히게 칠한 직후에 부른다
// 화면 통째로 크로스페이드 (12-11) — 그냥 바꾸면 바탕은 바로, transition-colors가 붙은 글자·아이콘·테두리는 0.15초 늦게 따라와
// 화면이 얼룩지며 바뀌었다. 바꾸는 동안은 모든 transition을 끄고(html[data-theme-swap], index.css) View Transitions가 옛·새 화면을 겹쳐 흐린다.
// 지원 안 하는 브라우저·움직임 줄이기면 그냥 바뀐다 (얼룩만 없이)
export function toggleTheme(after?: (dark: boolean) => void) {
  const next: Theme = isDark() ? 'light' : 'dark'
  forced = null
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // 저장이 막힌 창(사생활 보호 등) — 이번 페이지에서만 바뀐다
    forced = next
  }
  const root = document.documentElement
  const paint = () => {
    paintTheme()
    after?.(next === 'dark')
  }
  root.dataset.themeSwap = ''
  const done = () => delete root.dataset.themeSwap
  if (typeof document.startViewTransition !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    paint()
    requestAnimationFrame(() => requestAnimationFrame(done)) // 새 색으로 한 번 그린 뒤에 transition을 되살린다
    return
  }
  const t = document.startViewTransition(paint)
  t.ready.catch(done)
  t.finished.then(done, done)
}

// 시스템 설정이 바뀌면 (고른 게 없을 때만 의미 있음) 다시 칠하고 알린다
export function onSystemTheme(cb: () => void): () => void {
  const h = () => {
    paintTheme()
    cb()
  }
  media.addEventListener('change', h)
  return () => media.removeEventListener('change', h)
}
