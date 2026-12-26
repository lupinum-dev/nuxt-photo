import { expect, test, type Page } from '@playwright/test'

// Checksums must be right: Firefox refuses a PNG with a wrong one, and the viewer then shows an error.
const transparentPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=',
  'base64',
)

export async function stubImageRequests(page: Page) {
  await page.route(/\/(?:_ipx|photos)\//, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: transparentPng,
    })
  })
}

export async function gotoPlayground(page: Page, path = '/') {
  await page.goto(path, { waitUntil: 'load' })
  // The server HTML is visible before Vue attaches its handlers, also after `load`.
  await page.waitForFunction(
    () =>
      (window as { useNuxtApp?: () => { isHydrating?: boolean } }).useNuxtApp?.().isHydrating ===
      false,
  )
}

export { expect, test }
