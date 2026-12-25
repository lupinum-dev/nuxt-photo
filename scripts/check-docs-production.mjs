import { spawn } from 'node:child_process'
import { readdir } from 'node:fs/promises'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'

const onVercel = process.env.VERCEL === '1' || process.env.NITRO_PRESET === 'vercel'
const docs = new URL('../docs/', import.meta.url)

const publicOutput = new URL(onVercel ? '.vercel/output/static/' : '.output/public/', docs)
const assets = await readdir(new URL('_nuxt', publicOutput), { recursive: true })
for (const extension of ['.css', '.js']) {
  if (!assets.some((file) => file.endsWith(extension))) {
    throw new Error(`Docs production build is missing ${extension} assets.`)
  }
}
console.log('✓ Docs production build contains CSS and JavaScript assets')

// The pages are rendered on request. Vercel's build output has no server to start here; CI checks the same commit.
if (!onVercel) await checkServer()

async function checkServer() {
  const port = await new Promise((resolve, reject) => {
    const probe = createServer()
      .once('error', reject)
      .listen(0, '127.0.0.1', () => {
        const { port } = probe.address()
        probe.close(() => resolve(port))
      })
  })
  const origin = `http://127.0.0.1:${port}`
  // Nitro can listen on a socket or TLS when NITRO_* says so; force plain HTTP on our port.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('NITRO_')),
  )
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL('.output/server/index.mjs', docs))],
    {
      env: { ...env, NITRO_PORT: String(port), NITRO_HOST: '127.0.0.1' },
      stdio: 'inherit',
    },
  )
  const request = (path, init) => fetch(origin + path, { redirect: 'manual', ...init })
  const text = async (path) => {
    const response = await request(path)
    if (response.status !== 200) throw new Error(`Docs route ${path} answered ${response.status}.`)
    return response.text()
  }

  try {
    await waitFor(origin)

    const html = await text('/docs/introduction')
    for (const content of ['Introduction', 'Nuxt Photo</title>', '<h1', 'Pick a component']) {
      if (!html.includes(content)) {
        throw new Error(`Docs production route is missing expected content: ${content}`)
      }
    }
    console.log('✓ Docs production route rendered /docs/introduction')

    // Agents read the Markdown versions. Every page must reach them as complete
    // text: no component placeholders and no examples without their code.
    const index = await text('/llms.txt')
    const pages = [...index.matchAll(/\]\(https?:\/\/[^/)\s]+(\/[^)\s]+\.md)\)/g)].map(
      (match) => match[1],
    )
    if (pages.length === 0) throw new Error('llms.txt lists no Markdown pages.')
    for (const path of [...pages, '/llms-full.txt']) {
      const markdown = await text(path)
      const placeholder = ['::photo-example', '::album-layout-lab'].find((tag) =>
        markdown.includes(tag),
      )
      if (placeholder)
        throw new Error(`Agent Markdown ${path} contains a placeholder: ${placeholder}`)
    }
    console.log(`✓ ${pages.length} agent Markdown pages contain complete content`)

    // One address of each kind from before the docs were flat. Published packages link them.
    for (const { from, to, method } of [
      { from: '/docs/', to: '/docs/introduction' },
      { from: '/docs/reference/photo-group', to: '/docs/photo-group' },
      { from: '/raw/docs/start/introduction.md', to: '/docs/introduction.md' },
      { from: '/raw/docs/reference.md', to: '/docs/reference.md' },
      { from: '/sitemap_index.xml', to: '/sitemap.xml' },
      { from: '/mcp', to: '/__ginko/docs-mcp', method: 'POST' },
    ]) {
      const response = await request(from, { method })
      if (![301, 308].includes(response.status) || response.headers.get('location') !== to) {
        throw new Error(
          `Old address ${from} answered ${response.status} ${response.headers.get('location')}.`,
        )
      }
    }
    console.log('✓ Old addresses lead to their new pages')
  } finally {
    child.kill()
  }
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      await fetch(url)
      return
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`The docs server did not answer at ${url}.`)
}
