// No artificial resolve delay: on a throttled connection, click a link to a page whose
// component hasn't been downloaded yet, and keep scrolling while it loads.
// Usage: npm run slow-network
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'

const PORT = process.env.PORT ?? '4519'
const RUNS = 10

const server = spawn('node', ['server.js'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((resolve) => server.stdout.once('data', resolve))
const browser = await chromium.launch()

for (const path of ['/', '/preserve-url']) {
  const results = {}

  for (let i = 0; i < RUNS; i++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable')

    // Load page 2, go back to the top, then let everything settle.
    await page.goto(`http://localhost:${PORT}${path}`)
    await page.getByTestId('item-1').waitFor()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.getByTestId('item-40').waitFor({ state: 'attached' })
    await page.waitForTimeout(800)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(800)

    // Chrome DevTools' "Slow 4G" preset.
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 562.5,
      downloadThroughput: 180000,
      uploadThroughput: 84375,
    })

    // Click the link, then scroll to page 2 half a second later.
    await page.evaluate(() => {
      document.querySelector('[data-testid="other-link"]').click()
      setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 500)
    })
    await page.waitForTimeout(3500)

    const key = await page.evaluate(() => {
      const followed = document.querySelector('[data-testid="other-page"]') !== null
      return `${followed ? 'link followed' : 'stayed on the list'}, URL ${location.pathname}${location.search}`
    })
    results[key] = (results[key] ?? 0) + 1
    await context.close()
  }

  console.log(path === '/' ? 'without preserve-url' : 'control: with preserve-url')
  for (const [key, count] of Object.entries(results)) {
    console.log(`  ${count}  ${key}`)
  }
}

await browser.close()
server.kill()
