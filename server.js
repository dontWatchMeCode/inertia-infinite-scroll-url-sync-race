// Minimal Inertia v3 protocol server (plain node:http, no framework).
// Mirrors what inertia-laravel sends for `Inertia::scroll($paginator)`:
//   props.items = { data: [...] }, scrollProps.items = { pageName, previousPage, nextPage, currentPage, reset },
//   mergeProps / prependProps = ['items.data'] depending on X-Inertia-Infinite-Scroll-Merge-Intent.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const PORT = Number(process.env.PORT ?? 4517)
const PER_PAGE = 20
const LAST_PAGE = 2
const VERSION = '1'

const itemsFor = (page) =>
  Array.from({ length: PER_PAGE }, (_, i) => {
    const id = (page - 1) * PER_PAGE + i + 1
    return { id, title: `Item ${id}` }
  })

function buildPage(req, url) {
  if (url.pathname === '/other') {
    return { component: 'Other', url: '/other', version: VERSION, props: { errors: {} }, clearHistory: false, encryptHistory: false }
  }

  const partialComponent = req.headers['x-inertia-partial-component']
  const partialData = req.headers['x-inertia-partial-data']
  const isPartial = partialComponent === 'Inbox' && partialData !== undefined
  const only = isPartial ? partialData.split(',').filter(Boolean) : null
  const wants = (key) => only === null || only.includes(key)

  const currentPage = Math.min(Math.max(Number(url.searchParams.get('page') ?? 1), 1), LAST_PAGE)
  const threadId = url.searchParams.get('thread')

  const props = { errors: {}, preserveUrl: url.pathname === '/preserve-url' }
  const page = {
    component: 'Inbox',
    url: url.pathname + url.search,
    version: VERSION,
    props,
    clearHistory: false,
    encryptHistory: false,
  }

  if (wants('items')) {
    props.items = { data: itemsFor(currentPage) }
    page.scrollProps = {
      items: {
        pageName: 'page',
        previousPage: currentPage > 1 ? currentPage - 1 : null,
        nextPage: currentPage < LAST_PAGE ? currentPage + 1 : null,
        currentPage,
        reset: false,
      },
    }
    if (req.headers['x-inertia-infinite-scroll-merge-intent'] === 'prepend') {
      page.prependProps = ['items.data']
    } else {
      page.mergeProps = ['items.data']
    }
  }

  if (wants('thread')) {
    props.thread = threadId ? { id: Number(threadId), body: `Thread ${threadId} body` } : null
  }

  return page
}

const html = (page) => `<!doctype html>
<html>
<head><meta charset="utf-8"><title>infinite-scroll repro</title>
<style>
  body { margin: 0; font-family: sans-serif; }
  .item { height: 60px; border-bottom: 1px solid #ccc; padding: 8px; box-sizing: border-box; cursor: pointer; }
  .link { position: fixed; bottom: 0; left: 0; padding: 8px; background: #eef; }
  .panel { position: fixed; top: 0; right: 0; width: 300px; padding: 16px; background: #ffe; border: 2px solid #cc0; }
</style>
</head>
<body>
<script data-page="app" type="application/json">${JSON.stringify(page).replace(/</g, '\\u003c')}</script>
<div id="app"></div>
<script type="module" src="/app.js"></script>
</body>
</html>`

createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`)

  if (/^\/[\w-]+\.js$/.test(url.pathname)) {
    res.writeHead(200, { 'Content-Type': 'text/javascript' })
    return res.end(readFileSync(new URL(`./dist${url.pathname}`, import.meta.url)))
  }
  if (!['/', '/preserve-url', '/other'].includes(url.pathname)) {
    res.writeHead(404)
    return res.end()
  }

  const page = buildPage(req, url)

  if (req.headers['x-inertia']) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'X-Inertia': 'true', Vary: 'X-Inertia' })
    return res.end(JSON.stringify(page))
  }

  res.writeHead(200, { 'Content-Type': 'text/html' })
  res.end(html(page))
}).listen(PORT, () => console.log(`http://localhost:${PORT}`))
