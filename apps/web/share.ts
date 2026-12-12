import type { Doc, Graph } from '@dumpster/schema'
import { hashOf as routeHash, sharePath } from './src/core/route'

// 배포 디테일 — 빌드 때 graph.json에서 정적 파일을 만든다 (vite.config sitePages가 dist에 넣음)
//   p/<글 id>/index.html  글마다 공유 페이지. 미리보기 봇(카톡·디스코드·슬랙…)은 주소의 # 뒤를 못 읽어서
//                         해시 주소로는 글마다 미리보기가 안 된다 → og 태그만 담은 페이지를 두고, 사람은 바로 #/d/<id>로 보낸다.
//                         탐색기 주소(#/d/…)는 그대로 — 이건 바로가기일 뿐. 글 제목 버튼이 이 주소를 복사·공유한다
//   feed.xml · sitemap.xml · 404.html (robots.txt는 도메인 맨 위에서만 읽혀서 /Dumpster/ 아래엔 안 둔다 — 서치 콘솔엔 sitemap.xml을 직접 낸다)
// og:url·og:image는 전체 주소여야 해서 사이트 주소를 안다: DUMPSTER_SITE_URL (없으면 SITE_URL)

export const SITE_URL = 'https://jsbeep.github.io/Dumpster/'
export const SITE_NAME = '헌옷수거함'
export const SITE_DESCRIPTION = '블로그 만들려고 온몸비틀기'
export const OG_IMAGE = { file: 'og.png', width: 1200, height: 630 }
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

export function sharePage(doc: Doc, site: string): string {
  const url = site + sharePath(doc.id)
  const target = `../../${hashOf(doc.id)}`
  const description = snippetOf(doc)
  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(doc.title)} · ${SITE_NAME}</title>
    ${metaTags({ url, title: doc.title, description, image: site + OG_IMAGE.file, type: 'article' })}
    <meta property="article:published_time" content="${esc(doc.createdAt)}" />
    <meta property="article:modified_time" content="${esc(doc.updatedAt)}" />
    <script>location.replace(${JSON.stringify(target)})</script>
  </head>
  <body>
    <h1>${esc(doc.title)}</h1>
    <p>${esc(description)}</p>
    <p><a href="${esc(target)}">읽으러 가기</a></p>
  </body>
</html>
`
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
