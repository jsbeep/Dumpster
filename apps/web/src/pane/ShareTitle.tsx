import { copyText } from '@dumpster/blocks'
import { Check, Link } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { sharePath } from '../core/route'

// 글 제목 = 공유 버튼 (12-12). 누르면 이 글 공유 주소(p/<id>/ — 미리보기 봇용 바로가기, share.ts)를
// 손가락 화면은 공유 시트(카톡 등)로, 마우스 화면은 클립보드로. 마우스를 올리면 바탕 + 🔗, 복사하면 ✓ 복사됨

const styles = {
  btn: 'group -mx-1.5 rounded-lg px-1.5 text-left transition-colors press:bg-hover',
  icon: 'ml-2 inline-flex translate-y-[-0.08em] align-middle text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
  done: 'ml-2 inline-flex translate-y-[-0.08em] items-center gap-1 align-middle text-[13px] font-medium tracking-normal text-slate-500',
} as const

export function ShareTitle({ id, title }: { id: string; title: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])

  const share = async () => {
    const url = new URL(sharePath(id), location.href).href
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return // 시트를 닫음
      }
    }
    if (!(await copyText(url))) return
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1400)
  }

  return (
    <button type="button" className={styles.btn} onClick={share} data-tt="이 글 링크 복사" data-share>
      {title}
      {copied ? (
        <span className={styles.done} data-share-done>
          <Check size={15} aria-hidden />
          복사됨
        </span>
      ) : (
        <span className={styles.icon} aria-hidden>
          <Link size={18} />
        </span>
      )}
    </button>
  )
}
