// Runs the same flow with no artificial resolve delay, clicking the item at
// different offsets around the 250 ms debounce of the `?page=` URL sync.
// Usage: npm run sweep            (CPU=6 npm run sweep  -> 6x CPU throttling)
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'

const CPU = Number(process.env.CPU ?? 1)
const REPEAT = Number(process.env.REPEAT ?? 5)
const [FROM, TO] = [Number(process.env.FROM ?? 235), Number(process.env.TO ?? 254)]
const PORT = process.env.PORT ?? '4518'

const server = spawn('node', ['server.js'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((resolve) => server.stdout.once('data', resolve))
const browser = await chromium.launch()
const results = {}

for (let offset = FROM; offset <= TO; offset++) {
  for (let i = 0; i < REPEAT; i++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })

    // Load page 2, go back to the top so `?page=2` is cleared, then let everything settle.
    await page.goto(`http://localhost:${PORT}/`)
    await page.getByTestId('item-1').waitFor()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.getByTestId('item-40').waitFor({ state: 'attached' })
    await page.waitForTimeout(800)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(800)

    // Scroll to page 2 and click an item `offset` ms later.
    await page.evaluate((offset) => {
      window.scrollTo(0, document.body.scrollHeight)
      setTimeout(() => document.querySelector('[data-testid="item-35"]').click(), offset)
    }, offset)
    await page.waitForTimeout(offset + 800)

    const { panel, search, success } = await page.evaluate(() => ({
      panel: document.querySelector('.panel') !== null,
      search: window.location.search,
      success: window.lastSuccess === undefined ? 'not called' : window.lastSuccess ? 'new thread' : 'stale page',
    }))
    const threadInUrl = new URLSearchParams(search).has('thread')
    const outcome = panel && threadInUrl ? 'ok' : panel ? 'thread shown, URL lost ?thread' : 'response dropped'
    const key = `${outcome} (onSuccess: ${success})`
    ;(results[key] ??= []).push(offset)
    await context.close()
  }
}

await browser.close()
server.kill()
console.log(`CPU ${CPU}x, offsets ${FROM}-${TO} ms, ${REPEAT} runs each`)
for (const [key, offsets] of Object.entries(results)) {
  console.log(`  ${String(offsets.length).padStart(3)}  ${key}  at ${[...new Set(offsets)].join(', ')} ms`)
}
