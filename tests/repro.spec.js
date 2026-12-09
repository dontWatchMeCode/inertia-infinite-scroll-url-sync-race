import { test, expect } from '@playwright/test'

async function scrollToPageTwoThenOpenThread(page, path) {
  await page.goto(path)
  await expect(page.getByTestId('item-1')).toBeVisible()

  // Reach the end sentinel so <InfiniteScroll> loads page 2.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.getByTestId('item-40')).toBeAttached()

  // Make page-2 items the most visible ones. This starts the 250ms-debounced
  // `?page=2` URL sync (router.replace) in useInfiniteScrollQueryString.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))

  // Within that window, open a thread via a partial reload.
  await page.getByTestId('item-35').click()
}

test('partial reload right after infinite scroll URL sync is applied (no preserve-url)', async ({ page }) => {
  await scrollToPageTwoThenOpenThread(page, '/')

  await expect(page.getByTestId('thread-panel')).toHaveText('Thread 35 body', { timeout: 3000 })
  await expect(page).toHaveURL(/thread=35/)
})

test('control: same flow with preserve-url', async ({ page }) => {
  await scrollToPageTwoThenOpenThread(page, '/preserve-url')

  await expect(page.getByTestId('thread-panel')).toHaveText('Thread 35 body', { timeout: 3000 })
  await expect(page).toHaveURL(/thread=35/)
})
