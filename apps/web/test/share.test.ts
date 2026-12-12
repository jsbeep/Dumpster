import type { Doc, Graph } from '@dumpster/schema'
import { describe, expect, it } from 'vitest'
import { feed, metaTags, notFound, sharePage, sitemap, siteUrlOf, snippetOf } from '../share'
import { parseHash } from '../src/core/route'

// 공유 페이지·피드 (share.ts) — 미리보기 태그, 탐색기로 보내는 주소, 글자 이스케이프

const doc = (over: Partial<Doc> = {}): Doc => ({
  id: '도커-설치-2611041940',
  title: '도커 <설치> & "실험"',
  aliases: [],
  collectionId: 'c',
  kind: 'doc',
  order: null,
  tags: [],
  description: null,
  createdAt: '2026-11-04T19:40:00+09:00',
  updatedAt: '2026-11-05T10:00:00+09:00',
  blocks: [],
  sections: [{ anchor: null, heading: null, text: '첫 줄\n\n  둘째   줄' }],
  ...over,
})
const site = 'https://example.com/Dumpster/'

describe('공유 페이지', () => {
  it('사이트 주소는 끝에 / 하나', () => {
    expect(siteUrlOf('https://a.b/x')).toBe('https://a.b/x/')
    expect(siteUrlOf('')).toBe('https://jsbeep.github.io/Dumpster/')
  })

  it('설명 = description, 없으면 본문 앞부분(공백 접고 길면 …)', () => {
    expect(snippetOf(doc())).toBe('첫 줄 둘째 줄')
    expect(snippetOf(doc({ description: '설명' }))).toBe('설명')
    expect(snippetOf(doc({ sections: [{ anchor: null, heading: null, text: '가'.repeat(200) }] }), 10)).toBe(`${'가'.repeat(9)}…`)
    expect(snippetOf(doc({ sections: [] }))).toBe('블로그 만들려고 온몸비틀기')
  })

  it('og 태그는 전체 주소, 사람은 ../../#/d/<id>로 (탐색기 해시와 같은 꼴)', () => {
    const html = sharePage(doc(), site)
    const url = `${site}p/${encodeURIComponent(doc().id)}/`
    expect(html).toContain(`<meta property="og:url" content="${url}" />`)
    expect(html).toContain(`<meta property="og:image" content="${site}og.png" />`)
    expect(html).toContain('<meta property="og:title" content="도커 &lt;설치&gt; &amp; &quot;실험&quot;" />')
    const target = JSON.parse(/location\.replace\((".*?")\)/.exec(html)![1]) as string
    expect(target.startsWith('../../#')).toBe(true)
    expect(parseHash(target.slice('../../'.length))).toEqual({ main: doc().id, rel: null })
  })

  it('index.html 태그 · 404 · 피드 · 사이트맵', () => {
    expect(metaTags({ url: site, title: 't', description: 'd', image: `${site}og.png`, type: 'website' })).toContain('summary_large_image')
    expect(notFound(site)).toContain(`location.replace("${site}")`)
    const graph = { generatedAt: '2026-12-12T00:00:00Z', docs: [doc(), doc({ id: 'b', title: '나중 글', createdAt: '2026-12-01T00:00:00+09:00' })] } as Graph
    const rss = feed(graph, site)
    expect(rss.indexOf('나중 글')).toBeLessThan(rss.indexOf('도커')) // 최근 쓴 순
    expect(rss).toContain(`<link>${site}p/b/</link>`)
    expect(sitemap(graph, site)).toContain(`<loc>${site}p/b/</loc><lastmod>2026-11-05</lastmod>`)
  })
})
