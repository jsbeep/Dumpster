import { cx } from '@dumpster/blocks'
import type { Collection, GraphIndex } from '@dumpster/schema'
import { AnimatePresence, m } from 'framer-motion'
import { ChevronDown, ChevronLeft, House, Maximize2, Minimize2, PanelLeftClose, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { collectionTree, withinCollection } from '../core/collections'
import type { Store } from '../core/data'
import { linkMarks } from '../core/links'
import type { View } from '../core/view'
import type { Land } from '../hooks/useView'
import { DocLink } from '../ui/DocLink'
import { IconButton } from '../ui/IconButton'
import { collapseNow, collapseY } from '../ui/motion'
import { SITE } from '../ui/site'
import { Recent } from './Recent'
import { item, Logo, SelBg, SiteLinks, TABS, ThemeToggle } from './shared'
import { Tags } from './Tags'
import { Tree } from './Tree'
import { useSearch } from './useSearch'
import { useSelGlide } from './useSelGlide'
import type { ListState } from './useSidebarList'

// 사이드바 전체 단계의 내용 (붙어 있을 때·떠 있을 때·폰 서랍 모두 이것)
//   [로고(=접기) 헌옷수거함(=첫 화면)/jsbeep ☾] · 찾기칸 · [컬렉션|최근|태그] · ── · 목록 · [깃허브 링크드인]
//   검색어가 있으면 목록 대신 찾은 글: 제목·별칭으로 찾은 글 → "본문에서"(두 글자부터, 걸린 줄 + 헤딩 · 누르면 그 헤딩까지)
//   / · Ctrl/⌘+K = 찾기칸으로 (Sidebar)

const styles = {
  brand: 'mx-3 mt-2 max-[720px]:mt-0 flex h-12 shrink-0 items-center gap-2.5', // 폰 서랍은 상자가 이미 화면 끝에서 12px 내려와 있다 (pane/styles frame.drawer)
  // 제목 = 첫 화면 버튼
  brandName: 'group/title min-w-0 flex-1 rounded-md text-left outline-none',
  brandTitle: 'truncate text-sm font-semibold tracking-tight text-slate-900 transition-colors group-hover/title:text-slate-500',
  brandSub: 'truncate text-[11px] text-slate-500',
  // 폰: 16px 밑이면 iOS 사파리가 입력칸을 누를 때 화면을 확대해 버린다
  search: 'h-8 max-[720px]:h-10 w-full rounded-md border border-line bg-page pl-8 pr-8 text-[13px] max-[720px]:text-base text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-slate-400',
  searchIcon: 'pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400',
  // 탭 바탕은 버튼마다 칠하지 않고 한 장(segThumb)이 옆 칸으로 미끄러진다 (12-11). 검색 중엔 고른 탭이 없어 흐려져 사라짐
  seg: 'relative mx-3 mt-2 flex shrink-0 gap-0.5 rounded-md bg-side-hover p-[3px]',
  segThumb:
    'pointer-events-none absolute inset-y-[3px] left-[3px] rounded-[5px] bg-page shadow-sm transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
  segBtn: 'relative flex h-7 max-[720px]:h-9 flex-1 items-center justify-center rounded-[5px] text-[12.5px] font-medium transition-colors', // relative — 바탕 장 위에
  segIdle: 'text-slate-500 press:text-slate-900',
  segOn: 'text-slate-900',
  divider: 'mx-3 my-2.5 h-px shrink-0 bg-line',
  body: 'min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-2 pb-3', // 끝까지 굴려도 뒤(폰은 문서)가 안 따라 굴러감
  // 폰: 목록이 짧아도 늘 1px은 굴러가게 — 굴릴 게 없는 상자엔 overscroll-contain이 안 먹는 브라우저가 있어서, 긴 목록과 같은 조건으로 (12-01)
  fill: 'relative isolate max-[720px]:min-h-[calc(100%+1px)]',
  // isolate — 줄 밑 선택 바탕(shared SelBg, -z-10)이 이 상자 기준으로 깔린다: 모든 줄 글자 밑, 사이드바 바탕 위
  // relative — 미끄러지는 동안의 바탕 사본(useSelGlide)이 이 상자에 붙는다 (접기 상자 밖이라 안 잘림)
  // 컬렉션 줄 (mongolive ConnectionsTree 행)
  collRow: 'group flex h-8 max-[720px]:h-9 w-full shrink-0 items-center gap-1.5 rounded-md pr-1 text-left text-[13px] transition-colors press:bg-side-hover',
  collBtn: 'flex min-w-0 flex-1 items-center gap-1.5 self-stretch pl-0.5 text-left',
  collLabel: 'min-w-0 truncate font-semibold', // 글자 폭만 — 바로 뒤에 이어읽기 점 (누르는 영역은 collBtn 전체)
  // 이어읽는 글(흐름 칸)이 있는 컬렉션 — 은은한 회색 점 (건너읽기 탭은 안 찍음, 11-27 사용자)
  flowDot: 'h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400',
  count: 'shrink-0 pr-1 font-mono text-[11px] tabular-nums text-slate-400',
  mark: 'rounded-sm bg-amber-100 text-inherit',
  kbd: 'pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[10px] leading-4 text-slate-400 peer-focus:hidden',
  group: 'px-2 pb-1 text-[11px] font-medium text-slate-400',
  snippet: 'truncate text-[12px] text-slate-500',
  empty: 'px-2 py-1.5 text-[12px] text-slate-400',
} as const

// 찾은 제목에서 검색어 자리 칠하기 (띄어쓰기 없이 맞은 건 칠하지 않음)
function Marked({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase()
  const i = q ? text.toLowerCase().indexOf(q) : -1
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark className={styles.mark}>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

interface Props {
  ix: GraphIndex
  store: Store // 본문 찾기용 평문 (getSearchText)
  view: View
  focusDoc: string | null // 트리 ↙↗ 표시의 기준
  hl: (string | null)[] // 트리에서 테두리로 짚을 글
  list: ListState
  bodyRef: RefObject<HTMLDivElement>
  phone: boolean
  focusSearch: number // 늘어나면 검색칸에 글자 커서 (레일의 검색 아이콘 · / · Ctrl/⌘+K)
  onSearchFocused: () => void
  onClose: () => void // 로고: 폰이면 서랍 닫기, 아니면 레일로
  onPick: (id: string, land?: Land) => void // 찾기 결과면 land = 검색어(칸 안 찾기를 켬) + 본문에서 걸린 헤딩
  onHome: () => void
}

export function SidebarList(p: Props) {
  const { ix, view, list } = p
  const searchRef = useRef<HTMLInputElement>(null)
  // 레일의 검색 아이콘·단축키로 왔으면 검색칸에 바로. 이미 적힌 검색어는 골라 둔다(바로 치면 새 검색어)
  // preventScroll: 폰 서랍·떠 있는 목록은 밀려 들어오는 중이라, 그냥 focus하면 브라우저가 바깥 상자를 스크롤해 버린다
  useEffect(() => {
    if (!p.focusSearch) return
    list.setSearchOn(true) // 탭으로 나가 있었으면 남겨 둔 검색으로
    searchRef.current?.focus({ preventScroll: true })
    searchRef.current?.select()
    p.onSearchFocused() // 한 번만 — 다음에 펼칠 땐 검색칸에 안 감
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.focusSearch])
  useSelGlide(p.bodyRef, view.main, p.phone)
  const { titleHits, bodyHits, wantBody, bodyWaiting } = useSearch(ix, p.store, list.query)
  const searching = list.searchOn && list.query.trim() !== ''
  // 탭을 바꾸면 목록이 그 탭 쪽에서 6px 흐려졌다 들어온다 (오른쪽 탭이면 오른쪽에서). 찾기 결과로 들고 날 땐 그냥 바뀜
  //   바뀐 그 그림에서 방향을 정한다(렌더 중 setState — 이전 값에서 파생). 목록 상자는 key로 새로 그려져 CSS 애니메이션이 한 번 돈다
  const listKey = searching ? 'search' : list.tab
  const [enter, setEnter] = useState({ key: listKey, anim: '' })
  if (enter.key !== listKey) {
    const a = TABS.findIndex((t) => t.tab === enter.key)
    const b = TABS.findIndex((t) => t.tab === listKey)
    setEnter({ key: listKey, anim: a < 0 || b < 0 ? '' : b > a ? 'animate-enter-r' : 'animate-enter-l' })
  }
  const tabAt = TABS.findIndex((t) => t.tab === list.tab)
  const marks = useMemo(() => linkMarks(ix, p.focusDoc), [ix, p.focusDoc])
  const colls = collectionTree(ix)
  const count = (cid: string) => colls.total.get(cid) ?? 0
  // 트리는 10px 들여 — 컬렉션 화살표와 트리 점이 같은 x면 글이 컬렉션 옆 형제처럼 보였다 (11-28)
  const tree = (cid: string) => (
    <div className="pl-2.5">
      <Tree
        ix={ix}
        collectionId={cid}
        view={view}
        marks={marks}
        hl={p.hl}
        folds={list.folds[cid] ?? []}
        onFold={(id) => list.toggleFold(cid, id)}
        onOpen={p.onPick}
        still={p.phone}
      />
    </div>
  )

  let body: ReactNode
  if (searching) {
    const rowClass = (id: string) => cx(item.row, view.main !== id && item.idle)
    const sel = (id: string) => view.main === id && <SelBg />
    body = (
      <>
        {titleHits.map(({ doc, alias }) => (
          <DocLink key={doc.id} id={doc.id} onGo={() => p.onPick(doc.id, { find: list.query.trim() })} className={rowClass(doc.id)} data-hit>
            {sel(doc.id)}
            <span className={item.title}>
              <Marked text={doc.title} query={list.query} />
            </span>
            <span className={item.meta}>
              <span className="truncate">{ix.collectionsById.get(doc.collectionId)?.title}</span>
              {alias && (
                <span className="truncate">
                  별칭 <Marked text={alias} query={list.query} />
                </span>
              )}
            </span>
          </DocLink>
        ))}
        {bodyHits.length > 0 && (
          <p className={cx(styles.group, titleHits.length ? 'pt-3' : 'pt-1')} data-body-group>
            본문에서
          </p>
        )}
        {bodyHits.map(({ doc, anchor, heading, snippet, count }) => (
          <DocLink key={doc.id} id={doc.id} onGo={() => p.onPick(doc.id, { anchor: anchor ?? undefined, find: list.query.trim() })} className={rowClass(doc.id)} data-body-hit={anchor ?? ''}>
            {sel(doc.id)}
            <span className={item.title}>{doc.title}</span>
            <span className={styles.snippet}>
              {snippet.before}
              <mark className={styles.mark}>{snippet.match}</mark>
              {snippet.after}
            </span>
            <span className={item.meta}>
              <span className="truncate">{heading !== null ? `› ${heading}` : ix.collectionsById.get(doc.collectionId)?.title}</span>
              {count > 1 && <span className="ml-auto shrink-0">{count}곳</span>}
            </span>
          </DocLink>
        ))}
        {!titleHits.length && !bodyHits.length && !bodyWaiting && (
          <p className={styles.empty} data-no-hit>
            {wantBody ? '맞는 글이 없어요' : '맞는 제목이 없어요 · 본문은 두 글자부터'}
          </p>
        )}
      </>
    )
  } else if (list.tab === 'collections') {
    const k = list.only ? ix.collectionsById.get(list.only) : undefined
    const mainCid = view.main ? ix.docsById.get(view.main)?.collectionId : null
    // 컬렉션 한 줄 + 펼치면 하위 컬렉션(폴더처럼 먼저) → 자기 트리. 부모를 접으면 하위도 같이 숨는다
    // 접힌 줄엔 이어읽는 글이 그 아래(하위 컬렉션 포함)에 있으면 점
    const kidsOf = (cid: string) => {
      const kids = colls.kids.get(cid)
      return kids?.length ? <div className="pl-2.5">{kids.map(collection)}</div> : null
    }
    function collection(c: Collection): ReactNode {
      const isOpen = list.open.has(c.id)
      const here = mainCid === c.id || (!isOpen && !!mainCid && withinCollection(ix, c.id, mainCid))
      // 폰은 마우스 올리기가 없어 '이 컬렉션만 보기'가 안 보였다 → 열린 컬렉션 줄엔 개수 옆에 늘 (11-27, 크기는 PC와 같게)
      const pin = p.phone && isOpen
      return (
        <div key={c.id} data-coll={c.id} data-open={isOpen || undefined}>
          <div className={styles.collRow}>
            <button type="button" className={styles.collBtn} onClick={() => list.toggleOpen(c.id)} aria-expanded={isOpen}>
              <ChevronDown size={14} className={cx('ml-1 shrink-0 text-slate-400 transition-transform', !isOpen && '-rotate-90')} aria-hidden />
              <span className={cx(styles.collLabel, here ? 'text-slate-900' : 'text-slate-600')} data-coll-title>
                {c.title}
              </span>
              {here && <span className={styles.flowDot} data-tt="이어읽는 글이 이 컬렉션에" data-flow-dot />}
            </button>
            <span className={cx(styles.count, !pin && 'group-hover:hidden group-has-[:focus-visible]:hidden')}>{count(c.id)}</span>
            <IconButton
              label={`${c.title}만 보기`}
              tip="이 컬렉션만 보기"
              size="sm"
              tone="row"
              reveal={!pin}
              onClick={() => {
                list.setOnly(c.id)
                if (p.bodyRef.current) p.bodyRef.current.scrollTop = 0
              }}
            >
              <Maximize2 size={13} />
            </IconButton>
          </div>
          <AnimatePresence initial={false}>
            {isOpen && (
              <m.div key="tree" {...(p.phone ? collapseNow : collapseY)} className="overflow-hidden pb-1">
                {kidsOf(c.id)}
                {tree(c.id)}
              </m.div>
            )}
          </AnimatePresence>
        </div>
      )
    }
    if (k) {
      body = (
        <div data-coll={k.id} data-open>
          <div className={styles.collRow}>
            <button type="button" className={styles.collBtn} onClick={() => list.setOnly(null)} data-tt="모든 컬렉션 보기">
              <ChevronLeft size={14} className="ml-1 shrink-0 text-slate-400" aria-hidden />
              <span className={cx(styles.collLabel, 'text-slate-900')} data-coll-title>
                {k.title}
              </span>
              {mainCid === k.id && <span className={styles.flowDot} data-tt="이어읽는 글이 이 컬렉션에" data-flow-dot />}
            </button>
            <span className={styles.count}>{count(k.id)}</span>
            <IconButton label="모든 컬렉션 보기" size="sm" tone="row" onClick={() => list.setOnly(null)}>
              <Minimize2 size={13} />
            </IconButton>
          </div>
          {k.path.length > 1 && <p className="px-2 text-[11px] text-slate-400">{k.path.slice(0, -1).join(' / ')}</p>}
          {k.description && <p className="mb-2 mt-1 px-2 text-[12px] leading-relaxed text-slate-500">{k.description}</p>}
          {kidsOf(k.id)}
          {tree(k.id)}
        </div>
      )
    } else {
      body = colls.top.map(collection)
    }
  } else if (list.tab === 'recent') {
    body = <Recent ix={ix} main={view.main} onOpen={p.onPick} />
  } else {
    body = <Tags ix={ix} main={view.main} tag={list.tag} setTag={list.setTag} onOpen={p.onPick} />
  }

  return (
    <>
      <div className={styles.brand}>
        <Logo hoverIcon={PanelLeftClose} label={p.phone ? '목록 닫기' : '아이콘만 보기'} onClick={p.onClose} />
        <button type="button" className={styles.brandName} onClick={p.onHome} data-tt="첫 화면" data-home>
          <p className={styles.brandTitle}>{SITE.title}</p>
          <p className={styles.brandSub}>{SITE.author}</p>
        </button>
        {/* 첫 화면 — 이름 칸도 첫 화면으로 가지만 누를 수 있는 티가 안 나서 다크 모드 옆에 버튼으로 (12-11 사용자) */}
        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton label="첫 화면" size="lg" tone="side" onClick={p.onHome} data-home-btn>
            <House size={16} />
          </IconButton>
          <ThemeToggle size="lg" />
        </div>
      </div>
      <div className="relative mx-3 mt-1 shrink-0">
        <Search size={14} className={styles.searchIcon} aria-hidden />
        <input
          ref={searchRef}
          type="search"
          className={cx(styles.search, 'peer [&::-webkit-search-cancel-button]:hidden')}
          placeholder="제목·본문 찾기"
          aria-label="제목·본문 찾기"
          aria-keyshortcuts="/ Control+K Meta+K"
          value={list.query}
          onChange={(e) => {
            list.setQuery(e.target.value)
            list.setSearchOn(true)
          }}
          // 탭으로 나갔다가 검색칸을 누르면(·/·Ctrl+K) 남겨 둔 검색어 그대로 검색 결과로
          onFocus={() => list.setSearchOn(true)}
          onClick={() => list.setSearchOn(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const find = list.query.trim()
              if (titleHits[0]) p.onPick(titleHits[0].doc.id, { find })
              else if (bodyHits[0]) p.onPick(bodyHits[0].doc.id, { anchor: bodyHits[0].anchor ?? undefined, find })
            }
            if (e.key === 'Escape' && list.query) {
              e.stopPropagation() // 떠 있는 사이드바의 Esc(닫기)보다 먼저 — 검색어부터 지운다
              list.setQuery('')
            }
          }}
          data-search
        />
        {!list.query && !p.phone && (
          <kbd className={styles.kbd} aria-hidden>
            /
          </kbd>
        )}
        {list.query && (
          <IconButton
            label="검색어 지우기"
            size="xs"
            className="absolute right-1.5 top-1/2 -translate-y-1/2"
            onClick={() => {
              list.setQuery('')
              searchRef.current?.focus()
            }}
          >
            <X size={13} />
          </IconButton>
        )}
      </div>
      <div className={styles.seg} role="group" aria-label="목록 보기">
        {/* 폭 = (안쪽 폭 − 버튼 사이 2px들) ÷ 탭 수, 옮기기 = 제 폭 + 2px씩 */}
        <span
          aria-hidden
          className={cx(styles.segThumb, searching && 'opacity-0')}
          style={{ width: `calc((100% - ${6 + (TABS.length - 1) * 2}px) / ${TABS.length})`, transform: `translateX(calc(${Math.max(tabAt, 0)} * (100% + 2px)))` }}
          data-seg-thumb
        />
        {TABS.map(({ tab, label }) => (
          <button
            key={tab}
            type="button"
            aria-pressed={!searching && list.tab === tab}
            className={cx(styles.segBtn, !searching && list.tab === tab ? styles.segOn : styles.segIdle)}
            onClick={() => {
              list.setSearchOn(false) // 검색어는 남긴다 — 검색칸을 누르면 돌아온다
              searchRef.current?.blur() // 포커스가 남으면(iOS는 버튼을 눌러도 안 옮겨 감) 다시 들어올 때 focus가 안 생긴다
              list.setTab(tab)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={styles.divider} />
      <div className={styles.body} ref={p.bodyRef}>
        <div key={listKey} className={cx(styles.fill, enter.key === listKey && enter.anim, 'motion-reduce:animate-none')}>
          {body}
        </div>
      </div>
      <SiteLinks />
    </>
  )
}
