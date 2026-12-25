// Starts the built Nuxt app in the current directory and opens its first photo in Chromium, as a
// first visitor does. The build and the server HTML cannot show a lightbox that opens invisible.
//
// Usage: node open-first-photo.mjs <selector of the app's own lightbox>
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { chromium, expect } from '@playwright/test'

const [lightboxSelector] = process.argv.slice(2)
if (!lightboxSelector) throw new Error('Usage: open-first-photo.mjs <lightbox selector>')

const probe = createServer().listen(0, '127.0.0.1')
await once(probe, 'listening')
const { port } = probe.address()
probe.close()
await once(probe, 'close')

const server = spawn('node', ['.output/server/index.mjs'], {
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
})
const exited = once(server, 'exit')
let browser

try {
  const url = `http://127.0.0.1:${port}/`
  await expect
    .poll(
      () =>
        fetch(url).then(
          (response) => response.status,
          () => 0,
        ),
      { timeout: 30_000 },
    )
    .toBe(200)

  browser = await chromium.launch()
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/*.jpg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1067"/>',
    }),
  )
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.locator('[data-np-photo-id]').first().click()

  const lightbox = page.locator(lightboxSelector)
  await expect(lightbox).toBeVisible()
  // Playwright counts an element with opacity 0 as visible.
  await expect(lightbox.locator('.np-lightbox__backdrop')).toHaveCSS('opacity', '1')
  await expect(lightbox.locator('[data-np-active] img').first()).toBeVisible()
  if (errors.length > 0) throw new Error(`The page reported errors:\n${errors.join('\n')}`)
  process.stdout.write('The first photo opened in the app lightbox\n')
} finally {
  await browser?.close()
  server.kill()
  await exited
}
