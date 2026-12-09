import { test, expect } from '@playwright/test'

async function scrollToPageTwo(page, path) {
  await page.goto(path)
  await expect(page.getByTestId('item-1')).toBeVisible()

  // Reach the end sentinel so <InfiniteScroll> loads page 2.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.getByTestId('item-40')).toBeAttached()

  // Make page-2 items the most visible ones. This starts the 250ms-debounced
  // `?page=2` URL sync (router.replace) in useInfiniteScrollQueryString.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
}

for (const [label, path] of [
  ['without preserve-url', '/'],
  ['control: with preserve-url', '/preserve-url'],
]) {
  test(`partial reload right after scrolling is applied (${label})`, async ({ page }) => {
    await scrollToPageTwo(page, path)
    await page.getByTestId('item-35').click()

    await expect(page.getByTestId('thread-panel')).toHaveText('Thread 35 body', { timeout: 3000 })
    await expect(page).toHaveURL(/thread=35/)
  })

  test(`link to another page right after scrolling is followed (${label})`, async ({ page }) => {
    await scrollToPageTwo(page, path)
    await page.getByTestId('other-link').click()

    await expect(page.getByTestId('other-page')).toBeVisible({ timeout: 3000 })
    await expect(page).toHaveURL(/\/other$/)
  })
}
