// 사이트 이름 — 사이드바 머리·첫 화면·브라우저 탭. links = 사이드바 맨 아래 아이콘 (sidebar/shared SiteLinks)
export const SITE = {
  title: '헌옷수거함',
  author: 'jsbeep',
  mark: '헌', // 로고 버튼 글자 (mongolive 'ML' 자리)
  // 첫 화면 숫자 띠 '○○부터' — 이 레포 첫 커밋 날(955155f). 배포 CI는 레포를 얕게 받아 git에서 못 읽으니 고정값 (12-11)
  since: '2026.11.24',
  links: {
    github: 'https://github.com/jsbeep',
    linkedin: 'https://www.linkedin.com/in/%EC%8A%B9%EB%B9%88-%EC%9E%A5-685620419/',
  },
} as const
