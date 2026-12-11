import { Clock, FolderTree, Github, Hash, Linkedin, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { IconButton, IconLink } from '../ui/IconButton'
import { SITE } from '../ui/site'
import { isDark, onSystemTheme, toggleTheme } from '../ui/theme'
import type { SideTab } from './useSidebarList'

// 사이드바 조각 여럿이 같이 쓰는 것 — 목록 탭, 로고, 테마 버튼, 사이트 링크, 글 줄 모양

export const TABS: { tab: SideTab; icon: LucideIcon; label: string }[] = [
  { tab: 'collections', icon: FolderTree, label: '컬렉션' },
  { tab: 'recent', icon: Clock, label: '최근' },
  { tab: 'tags', icon: Hash, label: '태그' },
]

// 지금 글 줄의 바탕 — 줄 바탕색 대신 줄 밑에 깐 층 하나라 다른 줄로 미끄러질 수 있다 (useSelGlide, 12-11).
// -z-10은 목록 상자(SidebarList styles.fill, isolate) 기준 — 모든 줄 글자 밑·사이드바 바탕 위. 줄은 relative만(isolate 금지:
// 줄마다 쌓임 맥락이면 아래로 미끄러지는 바탕이 지나가는 위 줄 글자를 덮는다)
export const SelBg = () => <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-md bg-selected" data-sel-bg />

// 글 한 줄 (찾은 글·최근·태그) — 제목 + 흐린 한 줄. 지금 글이면 idle 대신 SelBg를 안에
export const item = {
  row: 'relative flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 max-[720px]:py-2.5 transition-colors',
  idle: 'hover:bg-side-hover',
  title: 'truncate text-[13px] font-medium text-slate-700',
  meta: 'flex gap-1.5 text-[11px] tabular-nums text-slate-400',
} as const

// 로고 = 글자색·바탕색을 뒤집은 네모 (라이트 = 검정 바탕, 다크 = 흰 바탕).
// 평소엔 '헌', 올리면 무엇이 될지(전체 → 접기 아이콘, 레일 → 펼치기 아이콘)
const LOGO =
  'group relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-[13px] font-bold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

export function Logo({ hoverIcon: HoverIcon, label, onClick }: { hoverIcon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button type="button" className={LOGO} onClick={onClick} aria-label={label} data-tt={label}>
      <span className="group-hover:hidden group-focus-visible:hidden" aria-hidden>
        {SITE.mark}
      </span>
      <HoverIcon size={16} className="hidden group-hover:block group-focus-visible:block" aria-hidden />
    </button>
  )
}

// 테마 — 아이콘 하나 (전체: 머리 오른쪽 lg, 레일: 맨 아래 xl)
export function ThemeToggle({ size }: { size: 'lg' | 'xl' }) {
  const [dark, setDark] = useState(isDark)
  useEffect(() => onSystemTheme(() => setDark(isDark())), [])
  const Icon = dark ? Sun : Moon
  return (
    <IconButton label={dark ? '라이트 모드' : '다크 모드'} size={size} tone="side" onClick={() => toggleTheme((d) => flushSync(() => setDark(d)))}>
      <Icon size={16} />
    </IconButton>
  )
}

// 사이트 주인 링크 — 전체 단계 맨 아래 (ui/site links)
// 폰 서랍은 상자가 화면 끝에서 12px 떠 있어(frame.drawer) 그 12px이 곧 아래 여백 → 위만 12px. 버튼(40px)은 위아래 8px씩 겹쳐 줄을 낮춘다
// PC도 폰과 같은 40px 네모 (32px·아이콘 16px은 작았다, 12-11) — 아이콘은 PC 20px · 폰은 그대로 19px (IconButton xxl)
export function SiteLinks() {
  return (
    <div className="mx-3 flex shrink-0 items-center gap-1 border-t border-line py-1 max-[720px]:pb-0 max-[720px]:pt-3 max-[720px]:[&>a]:-my-2" data-site-links>
      <IconLink href={SITE.links.github} label="GitHub" size="xxl" tone="side">
        <Github size={20} aria-hidden />
      </IconLink>
      <IconLink href={SITE.links.linkedin} label="LinkedIn" size="xxl" tone="side">
        <Linkedin size={20} aria-hidden />
      </IconLink>
    </div>
  )
}
