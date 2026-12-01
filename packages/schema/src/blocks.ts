// 본문 블록 계약 — 마크다운 파서(P2)가 만들고 렌더러(P3)가 그린다.
// 매핑 근거는 docs/design.md §4. 플래그는 true일 때만 넣어서 JSON을 작게 유지한다(레거시는 매 글자 조각마다 false 4개).

export type InlineLink =
  | { kind: 'url'; href: string }
  | { kind: 'doc'; docId: string | null; heading?: string } // docId null = 없는/비공개 문서 → 회색 글자

export interface Inline {
  text: string
  bold?: true
  italic?: true
  code?: true
  strike?: true
  highlight?: true
  color?: string // <font color> — '#c00000' 또는 색 이름(영문 글자만). 파서가 이 모양만 넘긴다
  link?: InlineLink
}

export interface ListItem {
  inlines: Inline[]
  checked?: boolean // - [ ] / - [x]
  children: Block[] // 들여쓰기로 딸린 하위 블록
}

export type TableAlign = 'left' | 'center' | 'right' | null

export type CalloutFold = 'none' | 'open' | 'closed' // [!x] / [!x]+ / [!x]-

// heading.anchor: 문서 안에서 유일하다(파서가 겹치면 -1, -2를 붙임). InlineLink.heading도 같은 slug라 그대로 비교하면 된다
export type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; anchor: string; inlines: Inline[] }
  | { type: 'paragraph'; inlines: Inline[] }
  | { type: 'list'; ordered: boolean; start?: number; items: ListItem[] }
  | { type: 'blockquote'; children: Block[] }
  | { type: 'callout'; kind: string; title: Inline[]; fold: CalloutFold; children: Block[] }
  | { type: 'code'; language: string | null; text: string }
  | { type: 'table'; align: TableAlign[]; header: Inline[][]; rows: Inline[][][] }
  | { type: 'hr' }
  | { type: 'image'; src: string; alt: string; width: number | null; height: number | null }
  | { type: 'bookmark'; href: string; title: string; description: string; icon: string | null; image: string | null }
  | { type: 'embed'; docId: string | null; label: string } // ![[문서]] 트랜스클루전
  | { type: 'unsupported'; raw: string; reason: string } // 수식·각주 등 아직 못 그리는 것 — 원문 그대로 보여준다

export function inlinesToText(inlines: Inline[]): string {
  return inlines.map((i) => i.text).join('')
}

export function blockToText(block: Block): string {
  switch (block.type) {
    case 'heading':
    case 'paragraph':
      return inlinesToText(block.inlines)
    case 'list':
      return block.items
        .map((item) => [inlinesToText(item.inlines), ...item.children.map(blockToText)].filter(Boolean).join('\n'))
        .join('\n')
    case 'blockquote':
      return blocksToText(block.children)
    case 'callout':
      return [inlinesToText(block.title), blocksToText(block.children)].filter(Boolean).join('\n')
    case 'code':
      return block.text
    case 'table':
      return [block.header, ...block.rows].map((row) => row.map(inlinesToText).join(' | ')).join('\n')
    case 'image':
      return block.alt
    case 'bookmark':
      return block.title
    case 'embed':
      return block.label
    case 'unsupported':
      return block.raw
    case 'hr':
      return ''
  }
}

export function blocksToText(blocks: Block[]): string {
  return blocks
    .map(blockToText)
    .filter((t) => t.trim() !== '')
    .join('\n')
    .trim()
}

// 본문 찾기용 평문 — 맨 위 헤딩마다 한 조각 (P4.6b). 찾은 자리의 헤딩으로 스크롤하려고 나눈다
//   첫 조각(첫 헤딩 앞)은 anchor·heading이 null이고 글자가 없으면 뺀다. 헤딩 조각은 본문이 비어도 남긴다(헤딩 글자로도 찾음)
//   콜아웃·인용 안 헤딩은 나누지 않고 그 조각 글자에 섞인다
export interface TextSection {
  anchor: string | null
  heading: string | null
  text: string
}

export function blocksToSections(blocks: Block[]): TextSection[] {
  const out: TextSection[] = []
  let anchor: string | null = null
  let heading: string | null = null
  let body: Block[] = []
  const flush = () => {
    const text = blocksToText(body)
    if (text || heading !== null) out.push({ anchor, heading, text })
  }
  for (const b of blocks) {
    if (b.type !== 'heading') {
      body.push(b)
      continue
    }
    flush()
    anchor = b.anchor
    heading = inlinesToText(b.inlines).trim()
    body = []
  }
  flush()
  return out
}
