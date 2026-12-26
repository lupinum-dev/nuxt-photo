import { readFileSync } from 'node:fs'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import manifest from '../package.json'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { NuxtPhotoOptions } from '../src/options'

const useNitro = vi.fn()
const addServerTemplate = vi.fn()
const addServerHandler = vi.fn()
const addTemplate = vi.fn()
const updateTemplates = vi.fn()
const addComponent = vi.fn()
const addImports = vi.fn()
const addPlugin = vi.fn()
const addTypeTemplate = vi.fn()
const loggerWarn = vi.fn()
const resolvePath = vi.fn(async (path: string) => `/resolved/${path}`)
const resolveAppPath = vi.fn<(path: string) => Promise<string>>()
const createResolver = vi.fn(() => ({
  resolve: (path: string) => `/resolved/${path}`,
  resolvePath,
}))
const hasNuxtModule = vi.fn()

function expectNoImagePlugin() {
  expect(addPlugin).not.toHaveBeenCalledWith(
    { src: '/resolved/./runtime/plugin' },
    { append: true },
  )
}

vi.mock('@nuxt/kit', () => ({
  addComponent,
  addTemplate,
  addServerTemplate,
  addServerHandler,
  useNitro,
  updateTemplates,
  addImports,
  addPlugin,
  addTypeTemplate,
  createResolver,
  resolvePath: resolveAppPath,
  defineNuxtModule: (definition: unknown) => definition,
  hasNuxtModule,
  isIgnored: () => false,
  useLogger: () => ({ warn: loggerWarn }),
}))

function createNuxt() {
  type HookCallback = (...args: unknown[]) => void | Promise<void>
  const hooks = new Map<string, HookCallback[]>()

  return {
    hook(name: string, callback: HookCallback) {
      const callbacks = hooks.get(name) ?? []
      callbacks.push(callback)
      hooks.set(name, callbacks)
    },
    callHook(name: string, ...args: unknown[]) {
      for (const callback of hooks.get(name) ?? []) {
        void callback(...args)
      }
    },
    async callHookAsync(name: string, ...args: unknown[]) {
      for (const callback of hooks.get(name) ?? []) await callback(...args)
    },
    options: {
      app: { baseURL: '/' },
      rootDir: '/fixture',
      srcDir: '/fixture/app',
      dir: { public: '/fixture/public' },
      dev: false,
      watch: [] as string[],
      appConfig: {} as Record<string, unknown> & { nuxtPhoto: Record<string, unknown> },
      css: [] as string[],
      build: { transpile: [] as string[] },
      alias: {} as Record<string, string>,
      i18n: { locales: [] as unknown[] },
      vite: {
        optimizeDeps: {
          include: ['existing-dependency'],
        },
        server: {
          fs: {
            allow: ['/existing-root'],
          },
        },
      },
    },
  }
}

type TestModuleDefinition = {
  meta: { compatibility: { nuxt: string } }
  defaults: NuxtPhotoOptions
  setup: (options: NuxtPhotoOptions, nuxt: ReturnType<typeof createNuxt>) => Promise<void>
}

let nuxtPhotoModule: TestModuleDefinition
describe('nuxt-photo module', () => {
  beforeAll(async () => {
    nuxtPhotoModule = (await import('../src/module')).default as unknown as TestModuleDefinition
  })

  beforeEach(() => {
    addTemplate.mockReset().mockImplementation((template) => ({
      ...template,
      dst: `/fixture/.nuxt/${template.filename}`,
    }))
    useNitro.mockReset()
    addServerTemplate.mockReset()
    addServerHandler.mockReset()
    updateTemplates.mockReset()
    addComponent.mockReset()
    addImports.mockReset()
    addPlugin.mockReset()
    addTypeTemplate.mockReset()
    loggerWarn.mockReset()
    createResolver.mockClear()
    resolvePath.mockClear()
    resolveAppPath.mockReset()
    hasNuxtModule.mockReset()
  })

  // Catches importing the component into the options every page loads, or deferring bad paths to build.
  it('imports the app lightbox component in the lazy viewer host and rejects unresolved paths during setup', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'nuxt-photo-lightbox-'))
    const componentPath = join(directory, 'CaptionLightbox.vue')
    await writeFile(componentPath, '<template><p>Custom lightbox</p></template>')
    const lightbox = { component: '~/components/CaptionLightbox.vue', minZoom: 2 }
    try {
      resolveAppPath.mockResolvedValue(componentPath)
      await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, lightbox }, createNuxt())
      expect(resolveAppPath).toHaveBeenCalledWith(lightbox.component)
      const template = addTemplate.mock.calls.find(
        ([t]) => t.filename === 'nuxt-photo-options.mjs',
      )![0]
      expect(template.getContents()).toBe('export default {"lightbox":{"minZoom":2}}')
      const viewerHost = addTemplate.mock.calls.find(
        ([t]) => t.filename === 'nuxt-photo/viewer-host.vue',
      )![0]
      expect(viewerHost.getContents()).toContain(
        `import AppLightbox from ${JSON.stringify(componentPath)}`,
      )
      // The library's CSS loads first, so the component's own styles win.
      expect(viewerHost.getContents()).toMatch(/\.css"\nimport AppLightbox/)
      expect(viewerHost.getContents()).toContain('<ViewerHost :app-component="AppLightbox" />')
      expect(lightbox.component).toBe('~/components/CaptionLightbox.vue')

      addTemplate.mockClear()
      resolveAppPath.mockResolvedValue(join(directory, 'Missing.vue'))
      const setup = nuxtPhotoModule.setup(
        { ...nuxtPhotoModule.defaults, lightbox: { component: '~/components/Missing.vue' } },
        createNuxt(),
      )
      await expect(setup).rejects.toThrow(TypeError)
      await expect(setup).rejects.toThrow(
        '`nuxtPhoto.lightbox.component` could not resolve "~/components/Missing.vue"',
      )
      expect(addTemplate).not.toHaveBeenCalled()

      await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, createNuxt())
      expect(
        addTemplate.mock.calls
          .find(([t]) => t.filename === 'nuxt-photo-options.mjs')![0]
          .getContents(),
      ).toBe('export default {}')
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  // Catches an English-only i18n catalog or shipping unused translations to every app.
  it.each([
    { i18n: false, locales: [], labels: undefined, expected: ['en'] },
    { i18n: true, locales: ['de', 'fr'], labels: undefined, expected: ['en', 'de', 'fr'] },
    { i18n: true, locales: ['de', 'pt-PT'], labels: undefined, expected: ['en', 'de', 'pt-PT'] },
    { i18n: true, locales: ['pt-pt'], labels: undefined, expected: ['en', 'pt-PT'] },
    { i18n: true, locales: ['pt', 'pt-BR', 'pt-AO'], labels: undefined, expected: ['en', 'pt'] },
    { i18n: false, locales: [], labels: 'pt-pt', expected: ['en', 'pt-PT'] },
    { i18n: false, locales: [], labels: 'pt-BR', expected: ['en', 'pt'] },
    {
      i18n: true,
      locales: [{ code: 'de-AT' }, { code: 'fr' }, 'unknown', 'de'],
      labels: { close: 'Custom' },
      expected: ['en', 'de', 'fr'],
    },
    { i18n: true, locales: ['de', 'fr'], labels: 'he', expected: ['en', 'he'] },
  ] as const)('bundles exactly $expected locales', async ({ i18n, locales, labels, expected }) => {
    const nuxt = createNuxt()
    nuxt.options.i18n.locales = [...locales]
    hasNuxtModule.mockImplementation((name) => name === '@nuxtjs/i18n' && i18n)
    await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, labels }, nuxt)
    nuxt.callHook('modules:done')
    const catalog = (filename: string) =>
      JSON.parse(
        addTemplate.mock.calls
          .find(([t]) => t.filename === filename)![0]
          .getContents()
          .slice('export default '.length),
      ) as Record<string, string[]>
    for (const [filename, length, first] of [
      ['nuxt-photo-locales.mjs', 7, 'Previous slide'],
      ['nuxt-photo-viewer-locales.mjs', 11, 'Photo viewer'],
    ] as const) {
      const values = catalog(filename)
      expect(Object.keys(values)).toEqual(expected)
      for (const tuple of Object.values(values)) expect(tuple).toHaveLength(length)
      expect(values.en![0]).toBe(first)
    }
    expect(nuxt.options.alias).toMatchObject({
      '@lupinum/vue-photo/locales/photo': '/fixture/.nuxt/nuxt-photo-locales.mjs',
      '@lupinum/vue-photo/locales/viewer': '/fixture/.nuxt/nuxt-photo-viewer-locales.mjs',
    })
  })

  it('refreshes the server and client lookups on public asset changes', async () => {
    const publicDir = await mkdtemp(join(tmpdir(), 'nuxt-photo-watch-'))
    const nuxt = createNuxt()
    nuxt.options.dir.public = publicDir
    nuxt.options.rootDir = publicDir
    nuxt.options.dev = true
    addTemplate.mockImplementation((template) => template)
    try {
      await writeFile(join(publicDir, 'photo.svg'), '<svg width="8" height="4"/>')
      await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, localImages: true }, nuxt)
      const reload = vi.fn()
      useNitro.mockReturnValue({ hooks: { callHook: reload } })
      nuxt.callHook('ready')
      const server = addServerTemplate.mock.calls[0]![0]
      const template = addTemplate.mock.calls.find(
        ([t]) => t.filename === 'nuxt-photo-local-images.mjs',
      )![0]
      expect(JSON.parse(template.getContents().slice(29, -1))).toMatchObject({
        '/photo.svg': { width: 8, height: 4 },
      })
      expect(nuxt.options.watch).toEqual([publicDir])
      nuxt.callHook('modules:done')
      expect(
        addTemplate.mock.calls
          .find(([t]) => t.filename === 'nuxt-photo-config.mjs')![0]
          .getContents(),
      ).toContain('createLocalImageDimensionsResolver(manifest')
      await nuxt.callHookAsync('builder:watch', 'change', '/fixture/app/page.vue')
      expect(updateTemplates).not.toHaveBeenCalled()
      expect(reload).not.toHaveBeenCalled()
      await writeFile(join(publicDir, '..photo.svg'), '<svg width="2" height="1"/>')
      await nuxt.callHookAsync('builder:watch', 'add', join(publicDir, '..photo.svg'))
      expect(template.getContents()).toContain('"/..photo.svg":{"width":2,"height":1')
      await rm(join(publicDir, '..photo.svg'))
      await nuxt.callHookAsync('builder:watch', 'unlink', join(publicDir, '..photo.svg'))
      await writeFile(join(publicDir, 'photo.svg'), '<svg width="12" height="6"/>')
      await nuxt.callHookAsync('builder:watch', 'change', join(publicDir, 'photo.svg'))
      expect(JSON.parse(template.getContents().slice(29, -1))).toMatchObject({
        '/photo.svg': { width: 12, height: 6 },
      })
      await writeFile(join(publicDir, 'new.svg'), '<svg width="3" height="2"/>')
      await nuxt.callHookAsync('builder:watch', 'add', join(publicDir, 'new.svg'))
      expect(template.getContents()).toContain('"/new.svg":{"width":3,"height":2')
      await rm(join(publicDir, 'photo.svg'))
      await nuxt.callHookAsync('builder:watch', 'unlink', join(publicDir, 'photo.svg'))
      expect(JSON.parse(template.getContents().slice(29, -1))).toMatchObject({
        '/new.svg': { width: 3, height: 2 },
      })
      expect(updateTemplates).toHaveBeenCalledTimes(5)
      expect(reload.mock.calls).toEqual(Array.from({ length: 5 }, () => ['rollup:reload']))
      expect(server.getContents()).toContain('"/new.svg":{"width":3,"height":2')
      expect(server.getContents()).not.toContain('"/photo.svg"')
      const { filter } = updateTemplates.mock.calls[0]![0]
      expect(filter({ filename: template.filename })).toBe(true)
      expect(filter({ filename: 'unrelated.mjs' })).toBe(false)
    } finally {
      await rm(publicDir, { recursive: true, force: true })
    }
  })

  it('refreshes folder data in dev even without a client manifest', async () => {
    const publicDir = await mkdtemp(join(tmpdir(), 'nuxt-photo-folder-watch-'))
    const nuxt = createNuxt()
    nuxt.options.dir.public = publicDir
    nuxt.options.rootDir = publicDir
    nuxt.options.dev = true
    try {
      await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, localImages: false }, nuxt)
      const reload = vi.fn()
      useNitro.mockReturnValue({ hooks: { callHook: reload } })
      nuxt.callHook('ready')
      const server = addServerTemplate.mock.calls[0]![0]
      await writeFile(join(publicDir, 'new.svg'), '<svg width="3" height="2"/>')
      await nuxt.callHookAsync('builder:watch', 'add', join(publicDir, 'new.svg'))
      expect(reload).toHaveBeenCalledExactlyOnceWith('rollup:reload')
      expect(server.getContents()).toContain('"/new.svg":{"width":3,"height":2')
      expect(updateTemplates).not.toHaveBeenCalled()
    } finally {
      await rm(publicDir, { recursive: true, force: true })
    }
  })

  it('declares Nuxt compatibility through module metadata', () => {
    expect(nuxtPhotoModule.meta.compatibility).toEqual({
      nuxt: manifest.peerDependencies.nuxt,
    })
  })

  it('uses generated options and ignores runtime app config', async () => {
    const nuxt = createNuxt()
    const old = { labels: { close: 'Old app config' } }
    nuxt.options.appConfig.nuxtPhoto = old
    await nuxtPhotoModule.setup(
      { ...nuxtPhotoModule.defaults, labels: { close: 'Module label' } },
      nuxt,
    )
    nuxt.callHook('modules:done')
    expect(addTypeTemplate).not.toHaveBeenCalled()
    expect(nuxt.options.appConfig.nuxtPhoto).toBe(old)
    const template = addTemplate.mock.calls.find(
      ([t]) => t.filename === 'nuxt-photo-options.mjs',
    )![0]
    expect(template.getContents()).toContain('"close":"Module label"')
    expect(template.getContents()).not.toContain('Old app config')
    expect(addPlugin).toHaveBeenCalledWith(
      { src: '/resolved/./runtime/defaults-plugin' },
      { append: true },
    )
  })

  it('selects a named provider when Nuxt Image is installed', async () => {
    const nuxt = createNuxt()
    hasNuxtModule.mockReturnValue(true)
    await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, provider: 'vercel' }, nuxt)
    nuxt.callHook('modules:done')
    expect(addPlugin).toHaveBeenCalledWith({ src: '/resolved/./runtime/plugin' }, { append: true })
    const template = addTemplate.mock.calls.find(
      ([t]) => t.filename === 'nuxt-photo-options.mjs',
    )![0]
    expect(template.getContents()).toContain('"provider":"vercel"')
    expect(template.getContents()).not.toContain('"image":')
  })

  it('rejects a named provider without Nuxt Image', async () => {
    const nuxt = createNuxt()
    hasNuxtModule.mockReturnValue(false)
    await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, provider: 'vercel' }, nuxt)
    expect(() => nuxt.callHook('modules:done')).toThrow(/requires @nuxt\/image/)
  })

  it.each([
    ['local images', { localImages: 'true' }, /`nuxtPhoto\.localImages` must be a boolean/],
    ['css', { css: 'everything' }, /`nuxtPhoto\.css` must be "none", "structure", or "all"/],
    [
      'lightbox minZoom',
      { lightbox: { minZoom: -1 } },
      /`nuxtPhoto\.lightbox\.minZoom` must be greater than 0/,
    ],
    [
      'component prefix',
      { components: { prefix: 1 } },
      /`nuxtPhoto\.components\.prefix` must be a string/,
    ],
    [
      'auto import prefix',
      { autoImports: { prefix: 1 } },
      /`nuxtPhoto\.autoImports\.prefix` must be a string/,
    ],
    [
      'null auto imports',
      { autoImports: null },
      /`nuxtPhoto\.autoImports` must be a boolean or object/,
    ],
    [
      'null components',
      { components: null },
      /`nuxtPhoto\.components` must be a boolean or object/,
    ],
    [
      'array auto imports',
      { autoImports: [] },
      /`nuxtPhoto\.autoImports` must be a boolean or object/,
    ],
    ['array components', { components: [] }, /`nuxtPhoto\.components` must be a boolean or object/],
    ['array lightbox', { lightbox: [] }, /`nuxtPhoto\.lightbox` must be an object/],
    ['array labels', { labels: [] }, /`nuxtPhoto\.labels` must be an object/],
    ['invalid label', { labels: { close: 1 } }, /`nuxtPhoto\.labels\.close` must be a string/],
    ['unknown label', { labels: { dismiss: 'Close' } }, /Unknown `nuxtPhoto\.labels\.dismiss`/],
    ['unknown root option', { csss: 'all' }, /Unknown `nuxtPhoto\.csss`/],
    [
      'unknown component option',
      { components: { primitive: true } },
      /Unknown `nuxtPhoto\.components\.primitive`/,
    ],
    ['removed image', { image: {} }, /Unknown `nuxtPhoto\.image`/],
  ])('validates invalid %s config before setup side effects', async (_name, config, message) => {
    const nuxt = createNuxt()

    await expect(
      nuxtPhotoModule.setup(
        {
          ...nuxtPhotoModule.defaults,
          ...(config as unknown as Partial<NuxtPhotoOptions>),
        },
        nuxt,
      ),
    ).rejects.toThrow(message)

    expect(addComponent).not.toHaveBeenCalled()
    expect(addImports).not.toHaveBeenCalled()
    expect(addPlugin).not.toHaveBeenCalled()
  })

  it('injects structure-only CSS by default (no theme)', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)
    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)

    expect(nuxt.options.css).toEqual([
      '/resolved/@lupinum/vue-photo/styles/album.css',
      '/resolved/@lupinum/vue-photo/styles/photo-structure.css',
      '/resolved/@lupinum/vue-photo/styles/carousel-structure.css',
    ])
  })

  it('injects all CSS (structure + theme) with css: "all"', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, css: 'all' }, nuxt)

    expect(nuxt.options.css).toEqual([
      '/resolved/@lupinum/vue-photo/styles/album.css',
      '/resolved/@lupinum/vue-photo/styles/photo-structure.css',
      '/resolved/@lupinum/vue-photo/styles/carousel-structure.css',
      '/resolved/@lupinum/vue-photo/styles/photo.css',
      '/resolved/@lupinum/vue-photo/styles/carousel-theme.css',
    ])
  })

  // A wrong host loads the theme in 'structure' mode, or no lightbox CSS at all. The host must be
  // an app component: Nuxt inlines server styles only for components it compiles.
  it.each([
    ['none', []],
    ['structure', ['lightbox-structure']],
    ['all', ['lightbox-structure', 'lightbox-theme']],
  ] as const)('loads the viewer through the %s CSS host', async (css, styles) => {
    const nuxt = createNuxt()
    await nuxtPhotoModule.setup({ ...nuxtPhotoModule.defaults, css }, nuxt)
    const template = addTemplate.mock.calls.find(
      ([t]) => t.filename === 'nuxt-photo/viewer-host.vue',
    )
    expect(nuxt.options.alias['@lupinum/vue-photo/viewer']).toBe(
      '/fixture/.nuxt/nuxt-photo/viewer-host.vue',
    )
    expect(template![0].getContents()).toBe(
      [
        '<script setup>',
        'import ViewerHost from "/resolved/@lupinum/vue-photo/viewer"',
        ...styles.map((name) => `import "/resolved/@lupinum/vue-photo/styles/${name}.css"`),
        '</script>',
        '<template><ViewerHost /></template>',
        '',
      ].join('\n'),
    )
  })

  it('keeps the lightbox CSS global when primitives are registered', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(
      { ...nuxtPhotoModule.defaults, css: 'all', components: { primitives: true } },
      nuxt,
    )

    expect(nuxt.options.css).toEqual([
      '/resolved/@lupinum/vue-photo/styles/lightbox-structure.css',
      '/resolved/@lupinum/vue-photo/styles/album.css',
      '/resolved/@lupinum/vue-photo/styles/photo-structure.css',
      '/resolved/@lupinum/vue-photo/styles/carousel-structure.css',
      '/resolved/@lupinum/vue-photo/styles/lightbox-theme.css',
      '/resolved/@lupinum/vue-photo/styles/photo.css',
      '/resolved/@lupinum/vue-photo/styles/carousel-theme.css',
    ])
  })

  it('does not mutate application-owned Vite config', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)
    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)

    expect(nuxt.options.vite.server.fs.allow).toEqual(['/existing-root'])
    expect(nuxt.options.vite.optimizeDeps.include).toEqual(['existing-dependency'])
  })

  it('skips component registration when disabled', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(
      {
        ...nuxtPhotoModule.defaults,
        components: false,
      },
      nuxt,
    )

    expect(addComponent).not.toHaveBeenCalled()
  })

  it('registers unprefixed components by default', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)

    expect(resolvePath).toHaveBeenCalledWith('@lupinum/vue-photo')
    expect(addComponent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Photo',
        export: 'Photo',
        filePath: '/resolved/@lupinum/vue-photo',
      }),
    )
    expect(addComponent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'PhotoAlbum',
        export: 'PhotoAlbum',
        filePath: '/resolved/@lupinum/vue-photo',
      }),
    )
    expect(addComponent).not.toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'LightboxRoot',
      }),
    )
    expect(addComponent).not.toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'LightboxProvider',
      }),
    )
    expect(addComponent).not.toHaveBeenCalledWith(expect.objectContaining({ name: 'Lightbox' }))
  })

  it('registers primitives only when explicitly enabled', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(
      {
        ...nuxtPhotoModule.defaults,
        components: { primitives: true },
      },
      nuxt,
    )

    expect(addComponent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'LightboxRoot',
        export: 'LightboxRoot',
        filePath: '/resolved/@lupinum/vue-photo/primitives',
      }),
    )
    expect(addComponent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'PhotoImage',
        export: 'PhotoImage',
        filePath: '/resolved/@lupinum/vue-photo',
      }),
    )
  })

  // Catches a component registered from an entry that does not export it: the app then
  // renders nothing for that tag and warns that the component could not be resolved.
  it('registers every component from a Vue entry that exports it', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(
      { ...nuxtPhotoModule.defaults, components: { primitives: true } },
      nuxt,
    )

    const entrySource = (filePath: string) =>
      readFileSync(
        new URL(
          filePath === '/resolved/@lupinum/vue-photo/primitives'
            ? '../../vue/src/primitives/index.ts'
            : '../../vue/src/index.ts',
          import.meta.url,
        ),
        'utf8',
      )
    const missing = addComponent.mock.calls
      .map(([component]) => component as { export: string; filePath: string })
      .filter(
        ({ export: name, filePath }) =>
          !new RegExp(`^export .*\\b${name}\\b`, 'm').test(entrySource(filePath)),
      )
      .map(({ export: name, filePath }) => `${name} from ${filePath}`)
    expect(missing).toEqual([])
  })

  it('registers components with custom prefix', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(
      {
        ...nuxtPhotoModule.defaults,
        components: { prefix: 'Np' },
      },
      nuxt,
    )

    expect(addComponent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'NpPhoto',
        export: 'Photo',
        filePath: '/resolved/@lupinum/vue-photo',
      }),
    )
    expect(addComponent).not.toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'NpLightboxRoot',
      }),
    )
    expect(addComponent).not.toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'NpLightboxProvider',
      }),
    )
  })

  it('auto-detects @nuxt/image when provider is auto (default)', async () => {
    const nuxt = createNuxt()
    hasNuxtModule.mockReturnValue(true)

    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)
    nuxt.callHook('modules:done')

    expect(addPlugin).toHaveBeenCalledWith(
      {
        src: '/resolved/./runtime/plugin',
      },
      {
        append: true,
      },
    )
  })

  it('detects Nuxt Image installed later in module order', async () => {
    const nuxt = createNuxt()
    hasNuxtModule.mockReturnValue(false)
    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)
    expectNoImagePlugin()
    hasNuxtModule.mockReturnValue(true)
    nuxt.callHook('modules:done')
    expect(addPlugin.mock.calls).toEqual([
      [{ src: '/resolved/./runtime/preload-plugin', mode: 'server' }, { append: true }],
      [{ src: '/resolved/./runtime/plugin' }, { append: true }],
    ])
  })

  it('falls back to native when @nuxt/image is not installed (auto mode)', async () => {
    const nuxt = createNuxt()
    hasNuxtModule.mockReturnValue(false)

    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)
    nuxt.callHook('modules:done')

    expectNoImagePlugin()
  })

  it('only auto-imports vue composables', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(nuxtPhotoModule.defaults, nuxt)

    expect(addImports).toHaveBeenCalledWith([
      {
        name: 'useLightbox',
        as: 'useLightbox',
        from: '@lupinum/nuxt-photo/app',
      },
      {
        name: 'usePhotoLabels',
        as: 'usePhotoLabels',
        from: '@lupinum/nuxt-photo/app',
      },
      {
        name: 'usePhotoFolder',
        as: 'usePhotoFolder',
        from: '@lupinum/nuxt-photo/app',
      },
      {
        name: 'responsive',
        as: 'responsive',
        from: '@lupinum/nuxt-photo/app',
      },
    ])
  })

  it('registers auto-imports with an opt-in prefix', async () => {
    const nuxt = createNuxt()

    await nuxtPhotoModule.setup(
      {
        ...nuxtPhotoModule.defaults,
        autoImports: { prefix: 'Np' },
      },
      nuxt,
    )

    expect(addImports).toHaveBeenCalledWith([
      {
        name: 'useLightbox',
        as: 'useNpLightbox',
        from: '@lupinum/nuxt-photo/app',
      },
      {
        name: 'usePhotoLabels',
        as: 'useNpPhotoLabels',
        from: '@lupinum/nuxt-photo/app',
      },
      {
        name: 'usePhotoFolder',
        as: 'useNpPhotoFolder',
        from: '@lupinum/nuxt-photo/app',
      },
      {
        name: 'responsive',
        as: 'npResponsive',
        from: '@lupinum/nuxt-photo/app',
      },
    ])
  })
})
