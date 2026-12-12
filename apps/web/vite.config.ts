import react from '@vitejs/plugin-react'
import type { Graph } from '@dumpster/schema'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { GOOGLE_SITE_VERIFICATION, META_END, UMAMI_WEBSITE_ID, counterTags, META_START, OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, feed, metaTags, notFound, sharePage, sitemap, siteUrlOf } from './share'

// 탐색기 — 빌더 결과물(out/graph.json + out/assets)을 정적 폴더로 그대로 내놓는다.
// dev는 /graph.json, build는 dist/ 안에 복사돼서 페이지 옆에 같이 간다.
// base './': gh-pages처럼 /저장소이름/ 아래에 올려도 graph.json·assets·JS를 상대경로로 찾게 (라우팅은 해시라 상관없음)
// 사이트 주소(og:url·og:image·피드)는 DUMPSTER_SITE_URL (없으면 share.ts SITE_URL)
// 포트·host는 레포 루트 .env의 DUMPSTER_WEB_PORT·DUMPSTER_WEB_HOST (없으면 5320 · 127.0.0.1).
//   이미 셸에 있는 환경변수가 .env보다 먼저, CLI --port·--host는 그보다 먼저 (vite 규칙)
//   DUMPSTER_ 변수는 여기(설정)에서만 읽는다 — 화면 코드로는 안 나간다 (envPrefix는 기본 VITE_ 그대로)
const repoRoot = fileURLToPath(new URL('../..', import.meta.url))

// 홈 화면 아이콘(iOS는 SVG를 안 받아 PNG) — dist 맨 위에 그대로 둔다. Vite에 맡기면 assets/<해시>로 들어가
// 유출 검사 '그림'(assets/엔 graph가 쓰는 그림만)에 걸린다. dev는 같은 주소로 내준다
const ICONS = ['apple-touch-icon.png', OG_IMAGE.file]
function rootIcons(): Plugin {
  const read = (name: string) => readFileSync(fileURLToPath(new URL(`icons/${name}`, import.meta.url)))
  return {
    name: 'dumpster-root-icons',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = ICONS.find((n) => req.url === `/${n}`)
        if (!name) return next()
        res.setHeader('Content-Type', 'image/png')
        res.end(read(name))
      })
    },
    generateBundle() {
      for (const name of ICONS) this.emitFile({ type: 'asset', fileName: name, source: read(name) })
    },
  }
}

// 공유·검색용 파일 (share.ts) — index.html 머리 태그, 그리고 빌드 때 p/<id>/index.html · feed.xml · sitemap.xml · 404.html.
// graph.json은 publicDir(out/)에서 읽는다 — 빌드 결과에 같이 복사되는 그 파일
function sitePages(site: string, graphFile: string): Plugin {
  return {
    name: 'dumpster-site-pages',
    transformIndexHtml(html, ctx) {
      const tags = metaTags({ url: site, title: SITE_NAME, description: SITE_DESCRIPTION, image: site + OG_IMAGE.file, type: 'website' })
      const verify = GOOGLE_SITE_VERIFICATION ? `\n    <meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />` : ''
      // 방문 집계는 빌드에만 (개발 서버 방문은 안 셈). 공유 페이지는 이 사본이라 같이 들어간다
      const counter = UMAMI_WEBSITE_ID && !ctx.server ? `  ${counterTags(UMAMI_WEBSITE_ID, site)}\n  ` : ''
      return html.replace('<!-- share-meta -->', `${META_START}\n    ${tags}\n    ${META_END}${verify}`).replace('</head>', `${counter}</head>`)
    },
    // 공유 페이지는 빌드된 index.html(번들 주소가 들어간 것)에서 만든다 → Vite의 html 처리가 끝난 뒤(enforce post)
    enforce: 'post',
    generateBundle(_, bundle) {
      if (!existsSync(graphFile)) {
        this.warn(`graph.json이 없어 공유 페이지를 못 만듦 (${graphFile}) — pnpm graph 먼저`)
        return
      }
      const graph = JSON.parse(readFileSync(graphFile, 'utf8')) as Graph
      const index = bundle['index.html']
      if (index?.type !== 'asset') return this.error('index.html이 번들에 없음')
      for (const doc of graph.docs) this.emitFile({ type: 'asset', fileName: `p/${doc.id}/index.html`, source: sharePage(String(index.source), doc, site) })
      this.emitFile({ type: 'asset', fileName: 'feed.xml', source: feed(graph, site) })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(graph, site) })
      this.emitFile({ type: 'asset', fileName: '404.html', source: notFound(site) })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, ['DUMPSTER_WEB_', 'DUMPSTER_SITE_URL'])
  const site = siteUrlOf(env.DUMPSTER_SITE_URL)
  const outDir = fileURLToPath(new URL('../../out', import.meta.url))
  const host = env.DUMPSTER_WEB_HOST || '127.0.0.1'
  const port = Number(env.DUMPSTER_WEB_PORT) || 5320
  return {
    plugins: [react(), rootIcons(), sitePages(site, `${outDir}/graph.json`)],
    base: './',
    publicDir: outDir,
    server: { host, port, strictPort: true },
    preview: { host },
  }
})
