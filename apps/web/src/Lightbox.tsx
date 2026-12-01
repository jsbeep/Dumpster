import { cx } from '@dumpster/blocks'
import { AnimatePresence, m } from 'framer-motion'
import { X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { useMedia } from './hooks/useMedia'
import { FAST } from './ui/motion'

// 그림 크게 — 본문 그림을 누르면 Article이 Zoom을 넘긴다. 나타나기는 페이드만
//   처음: 화면에 맞춰 키움 (작은 그림도 본문보다 크게)
//   그림 누르기: 원본이 화면에 맞춘 것보다 뚜렷이 크면(GAIN배) 누른 자리를 그대로 두고 원본 크기로 ↔ 다시 화면에 맞춤.
//     할 수 있는 쪽을 위에 작게 적는다(탭으로 확대/축소 — 마우스면 클릭). 더 키울 게 없는 그림이면 안내 없이 닫힘. 폰은 화면 폭에 맞추면 본문과 크기가 비슷해서 큰 스크린샷 글자가 안 읽혔다 (12-01)
//   원본 크기: 스크롤 상자 — 폰은 손가락(관성 그대로)·휠은 브라우저가, 마우스 끌기만 직접. 핀치는 브라우저 것 그대로
//   닫기: 그림 밖·X 누르기, Esc(Explorer가)
// 폰은 상자를 화면 위·아래 끝에서 12px 띄우고 그림자로 채운다 — iOS 26 사파리 상태바·주소창 색 (pane/styles frame.drawer와 같은 까닭)

export interface Zoom {
  src: string
  alt: string
}

const GAIN = 1.2
const DRAG = 4 // 이만큼(px) 움직이면 누르기가 아니라 끌기

const styles = {
  box: 'fixed inset-x-0 inset-y-0 z-[200] bg-black/85 max-[720px]:inset-y-3 max-[720px]:shadow-[0_0_0_200px_rgb(0_0_0/0.85)]',
  close:
    'absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-md bg-black/70 text-neutral-200 transition-colors hover:bg-black/90 hover:text-white',
  // X와 같은 줄 가운데 — 화면에 맞춤일 땐 그림 위 빈 줄(pt-14)이라 안 겹친다. 누르기는 밑으로 지나간다
  hint: 'pointer-events-none absolute inset-x-0 top-3 flex h-10 items-center justify-center',
  hintText: 'rounded bg-black/70 px-2 py-1 text-[11.5px] leading-none text-neutral-200',
  // 화면에 맞춤 — 그림 상자가 곧 보이는 그림이게 (object-contain은 빈틈까지 그림으로 눌린다): 폭 = 자리의 폭과 (자리의 높이 × 비율) 중 작은 쪽
  // 그림 위에서 끌어도 뒤 문서가 안 굴러가게 손가락은 핀치만
  fit: 'flex h-full touch-pinch-zoom flex-col gap-2.5 px-6 pb-6 pt-14 max-[720px]:px-2',
  fitArea: 'flex min-h-0 flex-1 [container-type:size]',
  full: 'h-full',
  fullArea: 'flex h-full overflow-auto overscroll-contain',
  img: 'm-auto h-auto max-w-none shrink-0 select-none',
} as const

// 누른 자리 — 그림 안 비율(fx, fy)과 화면 좌표(x, y). 원본 크기에서도 그 점이 손가락·마우스 밑에 오게
interface Spot {
  fx: number
  fy: number
  x: number
  y: number
}

function Viewer({ zoom, onClose }: { zoom: Zoom; onClose: () => void }) {
  const [spot, setSpot] = useState<Spot | null>(null) // 있으면 원본 크기
  const [size, setSize] = useState<{ w: number; h: number } | null>(null) // 원본 크기 (불러온 뒤)
  const [more, setMore] = useState(false) // 더 키울 게 있음 — 커서 모양·안내만 (누를 때는 다시 잰다)
  const press = useMedia('(hover: hover) and (pointer: fine)') ? '클릭' : '탭'
  const area = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const drag = useRef({ on: false, moved: false, x: 0, y: 0, left: 0, top: 0 })
  const canGrow = (el: HTMLImageElement) => el.naturalWidth > el.clientWidth * GAIN

  useLayoutEffect(() => {
    const el = img.current
    const box = area.current
    if (!el || !box || !size) return
    if (!spot) return setMore(canGrow(el))
    const r = el.getBoundingClientRect()
    box.scrollLeft += r.left + spot.fx * r.width - spot.x
    box.scrollTop += r.top + spot.fy * r.height - spot.y
  }, [spot, size])

  const onClick = (e: MouseEvent) => {
    const el = img.current
    if (drag.current.moved) return // 끌고 놓은 것
    if (!el || e.target !== el) return onClose()
    if (spot) return setSpot(null)
    if (!canGrow(el)) return onClose()
    const r = el.getBoundingClientRect()
    setSpot({ fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height, x: e.clientX, y: e.clientY })
  }

  // 마우스 끌기 (손가락은 스크롤 상자가 알아서)
  const onDown = (e: PointerEvent) => {
    const box = area.current
    const on = !!spot && !!box && e.pointerType === 'mouse' && e.button === 0 && e.target === img.current
    drag.current = { on, moved: false, x: e.clientX, y: e.clientY, left: box?.scrollLeft ?? 0, top: box?.scrollTop ?? 0 }
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    const box = area.current
    if (!d.on || !box) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG) return
      d.moved = true
      box.setPointerCapture(e.pointerId) // 창 밖에서 놓아도 끝난 걸 안다
    }
    box.scrollLeft = d.left - dx
    box.scrollTop = d.top - dy
  }
  const onUp = () => {
    drag.current.on = false
  }

  return (
    <m.div
      className={styles.box}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={FAST}
      onClick={onClick}
      role="dialog"
      aria-modal="true"
      aria-label="그림 크게 보기"
      data-zoom={spot ? 'full' : 'fit'}
    >
      <div className={spot ? styles.full : styles.fit}>
        <div ref={area} className={spot ? styles.fullArea : styles.fitArea} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <img
            ref={img}
            src={zoom.src}
            alt={zoom.alt}
            draggable={false}
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            className={cx(styles.img, spot ? 'cursor-grab active:cursor-grabbing' : more ? 'cursor-zoom-in' : 'cursor-zoom-out')}
            style={!size ? { visibility: 'hidden' } : spot ? { width: size.w } : { width: `min(100cqw, calc(100cqh * ${size.w && size.h ? size.w / size.h : 1}))` }}
          />
        </div>
        {!spot && zoom.alt && !zoom.alt.startsWith('Pasted image') && <p className="text-center text-[13px] text-neutral-200">{zoom.alt}</p>}
      </div>
      {(spot || more) && (
        <p className={styles.hint} data-zoom-hint>
          <span className={styles.hintText}>
            {press}으로 {spot ? '축소' : '확대'}
          </span>
        </p>
      )}
      {/* 따로 닫는다 — 상자의 onClick은 방금 끌었으면(moved) 무시하는데, X 누르기는 그 표시를 안 지운다 */}
      <button
        type="button"
        className={styles.close}
        aria-label="닫기"
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
      >
        <X size={20} aria-hidden />
      </button>
    </m.div>
  )
}

export function Lightbox({ zoom, onClose }: { zoom: Zoom | null; onClose: () => void }) {
  return <AnimatePresence>{zoom && <Viewer key={zoom.src} zoom={zoom} onClose={onClose} />}</AnimatePresence>
}
