// The Nuxt Photo docs: Markdown in content/ (home.md and docs/), the frame from @lupinum/ginko-docs.
// The site reads only files; it needs no Ginko platform.
import { defineComponents, defineSite, f } from '@lupinum/ginko'
import { components, docsCollection, docsHome } from '@lupinum/ginko-docs/config'
import site from './site.json' with { type: 'json' }

// The live demos in app/components/global/.
const demos = defineComponents({
  'photo-example': {
    kind: 'block',
    label: 'Live example',
    describe: 'A component from app/examples, running on the page with its source under it.',
    props: {
      name: f.text('Example file in kebab case'),
      also: f.text('More files to show, comma-separated', { optional: true }),
      code: f.text('`open` shows the code at once', { optional: true }),
      photos: f.text('Demo photos, as indexes and ranges', { optional: true }),
    },
  },
  'album-layout-lab': {
    kind: 'block',
    label: 'Album layout lab',
    describe: 'An album with controls for its layout, spacing and width.',
    props: {},
  },
})

export default defineSite({
  name: site.name,
  url: site.url,
  timeZone: 'Europe/Vienna',
  week: { firstDay: 'mo', workdays: ['mo', 'tu', 'we', 'th', 'fr'] },
  locales: ['en'],
  currency: 'EUR',
  seo: { description: site.description, image: '/social-card.png', color: '#00dc82' },
  agents: {
    description:
      'Use this site to build photo galleries, lightboxes, and carousels with Nuxt Photo.',
  },
  linkCheck: { anchors: 'error', redirected: 'error' },
  pages: { home: '/' },
  entries: { docs: '/docs/[slug]' },
  // `/docs`, and addresses from before Ginko 0.19 that are not a page. A page names its own in `$redirectFrom`.
  redirects: [
    { from: '/docs', to: '/docs/introduction' },
    { from: '/raw/docs/reference.md', to: '/docs/reference.md' },
    { from: '/raw/docs/:section/:page', to: '/docs/:page' },
    { from: '/sitemap_index.xml', to: '/sitemap.xml' },
    { from: '/index.html', to: '/' },
  ],
  components: { ...components, ...demos },
  studio: { id: 'nuxt-photo-docs', bricks: [] },
  bricks: { home: docsHome(), docs: docsCollection() },
})
