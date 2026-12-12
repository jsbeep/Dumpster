import type { Doc, Graph } from '@dumpster/schema'
import { hashOf as routeHash, sharePath } from './src/core/route'

// 배포 디테일 — 빌드 때 graph.json에서 정적 파일을 만든다 (vite.config sitePages가 dist에 넣음)
//   p/<글 id>/index.html  글마다 공유 페이지. 미리보기 봇(카톡·디스코드·슬랙…)·검색 엔진은 주소의 # 뒤를 못 읽어서
//                         해시 주소로는 글마다 미리보기·색인이 안 된다 → index.html 사본에 그 글의 제목·og 태그를 넣는다.
//                         <base href="../../">로 앱이 그대로 뜨고, 맨 먼저 주소만 #/d/<id>로 바꾼다(replaceState — 다시 불러오지 않음).
//                         JS로 다른 주소에 보내면(location.replace) 구글이 '첫 화면으로 가는 리다이렉트'로 보고 글을 색인 안 함 (12-12).
//                         탐색기 주소(#/d/…)는 그대로. 글 제목 버튼이 이 주소를 복사·공유한다
//   feed.xml · sitemap.xml · 404.html (robots.txt는 도메인 맨 위에서만 읽혀서 /Dumpster/ 아래엔 안 둔다 — 서치 콘솔엔 sitemap.xml을 직접 낸다)
// og:url·og:image는 전체 주소여야 해서 사이트 주소를 안다: DUMPSTER_SITE_URL (없으면 SITE_URL)

export const SITE_URL = 'https://jsbeep.github.io/Dumpster/'
export const SITE_NAME = '헌옷수거함'
export const SITE_DESCRIPTION = '블로그 만들려고 온몸비틀기'
export const OG_IMAGE = { file: 'og.png', width: 1200, height: 630 }
// 구글 서치 콘솔 소유 확인 (URL 접두어 속성 https://jsbeep.github.io/Dumpster/ — HTML 태그 방식의 content 값). 비우면 태그 없음
export const GOOGLE_SITE_VERIFICATION = 'RV-tA6wdf4ixiaE7f_VvtqkoCqwwB9eDR8lZ4IgEYwU'
// 방문 집계 Umami Cloud 사이트 ID (cloud.umami.is → 사이트 설정의 data-website-id). 비우면 집계 없음
export const UMAMI_WEBSITE_ID = 'aa202da2-ff68-4353-9074-638268ea578a'
const FEED_SIZE = 30
const SNIPPET = 120

export const siteUrlOf = (env?: string) => {
  const u = env?.trim() || SITE_URL
  return u.endsWith('/') ? u : `${u}/`
}

export { sharePath } // 폴더 이름은 id 그대로, 주소에선 인코딩

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// 미리보기 설명 — frontmatter description, 없으면 본문 앞부분
export function snippetOf(doc: Doc, max = SNIPPET): string {
  const raw = doc.description?.trim() || doc.sections.map((s) => [s.heading, s.text].filter(Boolean).join(' ')).join(' ')
  const flat = raw.replace(/\s+/g, ' ').trim()
  if (!flat) return SITE_DESCRIPTION
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat
}

const hashOf = (id: string) => routeHash({ main: id, rel: null })

// <head>에 들어가는 공유 태그 (index.html·공유 페이지가 같이 씀)
export function metaTags(o: { url: string; title: string; description: string; image: string; type: 'website' | 'article' }): string {
  return [
    `<link rel="canonical" href="${esc(o.url)}" />`,
    `<meta name="description" content="${esc(o.description)}" />`,
    `<meta property="og:type" content="${o.type}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta property="og:url" content="${esc(o.url)}" />`,
    `<meta property="og:title" content="${esc(o.title)}" />`,
    `<meta property="og:description" content="${esc(o.description)}" />`,
    `<meta property="og:image" content="${esc(o.image)}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ')
}

// index.html에서 글마다 바뀌는 자리 (vite.config sitePages가 metaTags를 이 표시로 감싼다)
export const META_START = '<!-- share-meta:start -->'
export const META_END = '<!-- share-meta:end -->'

export function docMeta(doc: Doc, site: string): string {
  const tags = metaTags({ url: site + sharePath(doc.id), title: doc.title, description: snippetOf(doc), image: site + OG_IMAGE.file, type: 'article' })
  return [
    tags,
    `<meta property="article:published_time" content="${esc(doc.createdAt)}" />`,
    `<meta property="article:modified_time" content="${esc(doc.updatedAt)}" />`,
  ].join('\n    ')
}

// 빌드된 index.html → 이 글의 공유 페이지
export function sharePage(indexHtml: string, doc: Doc, site: string): string {
  const head = '<meta charset="UTF-8" />'
  const a = indexHtml.indexOf(META_START)
  const b = indexHtml.indexOf(META_END)
  if (!indexHtml.includes(head) || a < 0 || b < a || !/<title>[^<]*<\/title>/.test(indexHtml)) throw new Error('index.html 꼴이 달라 공유 페이지를 못 만듦')
  // base는 다른 상대 주소보다 먼저 와야 한다. 주소 바꾸기도 앱 스크립트보다 먼저 (useView가 location.hash를 읽음)
  const boot = `<base href="../../" />\n    <script>history.replaceState(null, '', document.baseURI + ${JSON.stringify(hashOf(doc.id))})</script>`
  return (indexHtml.slice(0, a) + docMeta(doc, site) + indexHtml.slice(b + META_END.length))
    .replace(head, `${head}\n    ${boot}`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(doc.title)} · ${SITE_NAME}</title>`)
}

const byCreated = (a: Doc, b: Doc) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)

export function feed(graph: Graph, site: string): string {
  const docs = [...graph.docs].sort(byCreated).slice(0, FEED_SIZE)
  const items = docs.map((d) => {
    const link = site + sharePath(d.id)
    return `    <item>
      <title>${esc(d.title)}</title>
      <link>${esc(link)}</link>
      <guid isPermaLink="false">${esc(d.id)}</guid>
      <pubDate>${new Date(d.createdAt).toUTCString()}</pubDate>
      <description>${esc(snippetOf(d, 300))}</description>
    </item>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${SITE_NAME}</title>
    <link>${esc(site)}</link>
    <description>${SITE_DESCRIPTION}</description>
    <language>ko</language>
    <lastBuildDate>${new Date(graph.generatedAt).toUTCString()}</lastBuildDate>
    <atom:link href="${esc(site)}feed.xml" rel="self" type="application/rss+xml" />
${items.join('\n')}
  </channel>
</rss>
`
}

export function sitemap(graph: Graph, site: string): string {
  const urls = [
    `  <url><loc>${esc(site)}</loc></url>`,
    ...graph.docs.map((d) => `  <url><loc>${esc(site + sharePath(d.id))}</loc><lastmod>${d.updatedAt.slice(0, 10)}</lastmod></url>`),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
}

// 없는 주소 → 첫 화면 (GitHub Pages는 404.html을 그 주소 그대로 내주므로 상대 경로 말고 사이트 주소로)
export const notFound = (site: string) => `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <title>${SITE_NAME}</title>
    <script>location.replace(${JSON.stringify(site)})</script>
  </head>
  <body><p><a href="${esc(site)}">${SITE_NAME}로 가기</a></p></body>
</html>
`

// Umami — 자동 집계는 끄고(data-auto-track false) 앱이 글마다 센다 (src/hooks/usePageCount.ts).
// data-domains: 그 주소에서 연 것만 셈 (개발 서버·미리 보기는 안 셈).
// 내 방문 빼기: 사이트 주소 뒤에 #toggle-umami를 붙여 열면 이 브라우저는 안 셈/다시 셈 (Umami가 보는 localStorage umami.disabled).
// 앱보다 먼저 돌아서(모듈 스크립트는 나중) #를 지운다 — 앱이 이상한 주소로 보고 첫 화면으로 고쳐 쓰기 전에
export function counterTags(websiteId: string, site: string): string {
  if (!/^[0-9a-f-]{36}$/.test(websiteId)) throw new Error(`Umami 사이트 ID가 이상함: ${websiteId}`)
  const toggle = [
    "if (location.hash === '#toggle-umami') {",
    "        var off = !!localStorage.getItem('umami.disabled')",
    "        if (off) localStorage.removeItem('umami.disabled'); else localStorage.setItem('umami.disabled', '1')",
    "        alert(off ? '이 브라우저 방문을 다시 셉니다' : '이 브라우저 방문은 이제 안 셉니다')",
    "        history.replaceState(null, '', location.pathname + location.search)",
    '      }',
  ].join('\n')
  return [
    `<script>\n      ${toggle}\n    </script>`,
    `<script defer src="https://cloud.umami.is/script.js" data-website-id="${websiteId}" data-auto-track="false" data-domains="${new URL(site).hostname}"></script>`,
  ].join('\n    ')
}
