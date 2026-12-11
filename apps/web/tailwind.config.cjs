/** @type {import('tailwindcss').Config} */
// 색·글꼴은 블록 패키지 프리셋 하나에서 — 플레이그라운드와 같다.
// 탐색기 화면 값(사이드바 바탕·선·호버·떠 있는 그림자)은 src/index.css 변수
module.exports = {
  presets: [require('@dumpster/blocks/tailwind.preset')],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    // 블록 스타일은 블록 패키지의 styles.json에 클래스 글자로 있다 (json 빠지면 본문 스타일이 안 생김)
    '../../packages/blocks/src/**/*.{ts,tsx,json}',
  ],
  theme: {
    extend: {
      colors: {
        side: 'var(--side)',
        'side-hover': 'var(--side-hover)',
        hover: 'var(--hover)',
        line: 'var(--line)',
      },
      boxShadow: {
        pop: 'var(--shadow-pop)',
      },
      // 들어오기 (12-11 모션) — 곡선·길이는 src/ui/motion QUICK. 끝 값은 안 붙잡는다(backwards) — 끝나면 transform이 안 남는다
      //   enter-up/down = 본문이 아래·위 12px에서 (사이드바·첫 화면에서 고른 글, pane/Pane) · enter-l/r = 목록이 옆 6px에서 (사이드바 탭)
      keyframes: {
        'enter-up': { from: { transform: 'translateY(12px)' } },
        'enter-down': { from: { transform: 'translateY(-12px)' } },
        'enter-l': { from: { opacity: '0', transform: 'translateX(-6px)' } },
        'enter-r': { from: { opacity: '0', transform: 'translateX(6px)' } },
      },
      animation: {
        'enter-up': 'enter-up 0.2s cubic-bezier(0.2, 0, 0, 1) backwards',
        'enter-down': 'enter-down 0.2s cubic-bezier(0.2, 0, 0, 1) backwards',
        'enter-l': 'enter-l 0.2s cubic-bezier(0.2, 0, 0, 1) backwards',
        'enter-r': 'enter-r 0.2s cubic-bezier(0.2, 0, 0, 1) backwards',
      },
    },
  },
  // 칸 폭에 따라 본문 여백·이전/다음 카드 배치를 바꾼다 (@container / @[560px]:)
  plugins: [require('@tailwindcss/container-queries')],
  // hover:·group-hover:는 마우스 기기에서만 (@media (hover: hover) and (pointer: fine)). 폰은 탭하면 hover가 걸리는데,
  // 그 hover로 보이는 게 바뀌면(컬렉션 줄의 개수 숨김·'이 컬렉션만 보기' 나타남) iOS는 첫 탭을 hover로만 쓰고 클릭을 안 보낸다
  // → 두 번 눌러야 펼쳐졌다 (11-27). 눌린 뒤 hover 바탕이 남는 것도 같이 없어진다. 폰에선 '이 컬렉션만 보기'가 안 보임
  // 색·바탕이 바뀌는 hover는 hover: 대신 press: (블록 프리셋 — 마우스 hover + 폰 손가락 누름, 12-12). hover:는 나타나는 것만
  future: { hoverOnlyWhenSupported: true },
}
