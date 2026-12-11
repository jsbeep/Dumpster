// 폰 누름 표시 (12-12) — 손가락이 닿은 동안 press: 클래스가 있는 가장 안쪽 요소에 data-press를 붙인다.
// 모양은 Tailwind press: 변형(블록 프리셋) = PC hover와 같다.
// :active를 안 쓰는 까닭: iOS Safari는 터치 리스너만 있으면 닿자마자 :active를 켜고, 목록을 훑는 동안에도 쥐고 있다
// — 손가락 아래 줄이 번쩍인다. 여기선 WAIT 안에 브라우저가 스크롤로 가져가면(pointercancel) 안 켠다.
// 켜질 땐 바로(index.css [data-press]), 뗄 땐 각 요소의 transition으로 사라진다.
const TARGET = '[class^="press:"],[class*=" press:"]' // group-press:는 무리 안 아이 쪽이라 빼고
const WAIT = 60
const HOLD = 120 // 빨리 뗀 탭도 이만큼은 보이게

export function installPress() {
  let el: Element | null = null
  let timer = 0
  let since = 0
  const show = () => {
    timer = 0
    since = performance.now()
    el?.setAttribute('data-press', '')
  }
  const drop = () => {
    clearTimeout(timer)
    timer = 0
    el?.removeAttribute('data-press')
    el = null
  }
  const opt = { passive: true, capture: true }
  document.addEventListener(
    'pointerdown',
    (e) => {
      drop()
      if (e.pointerType === 'mouse' || !e.isPrimary || !(e.target instanceof Element)) return
      el = e.target.closest(TARGET)
      if (el) timer = window.setTimeout(show, WAIT)
    },
    opt,
  )
  document.addEventListener(
    'pointerup',
    (e) => {
      if (!el || !e.isPrimary) return
      if (timer) {
        clearTimeout(timer)
        show()
      }
      const t = el
      el = null
      // 그 사이 같은 요소를 다시 눌렀으면 새 누름 몫
      setTimeout(() => t !== el && t.removeAttribute('data-press'), Math.max(0, HOLD - (performance.now() - since)))
    },
    opt,
  )
  document.addEventListener('pointercancel', drop, opt)
}
