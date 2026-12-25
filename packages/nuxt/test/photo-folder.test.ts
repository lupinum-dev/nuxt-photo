import { expect, it, vi } from 'vite-plus/test'

vi.mock('#nuxt-photo-folders', () => ({
  baseURL: '/base',
  manifest: {
    '/trips/lake.jpg': { width: 3, height: 2 },
    '/trips/lake.webp': { width: 3, height: 2 },
    '/trips/photo #1 (50%?).jpg': { width: 3, height: 2 },
    '/trips/2024/ridge.jpg': { width: 3, height: 2 },
  },
}))

it('gives every file of a folder its own id and a src that loads', async () => {
  const { default: handler } = await import('../src/runtime/server/photo-folder')
  const event = { path: '/__nuxt_photo/folder?folder=trips' } as Parameters<typeof handler>[0]
  expect(await handler(event)).toEqual([
    { id: 'trips/lake', src: '/base/trips/lake.jpg', width: 3, height: 2 },
    { id: 'trips/lake.webp', src: '/base/trips/lake.webp', width: 3, height: 2 },
    {
      id: 'trips/photo #1 (50%?)',
      src: '/base/trips/photo %231 (50%25%3F).jpg',
      width: 3,
      height: 2,
    },
  ])
})
