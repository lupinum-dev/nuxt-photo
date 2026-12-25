<p align="center">
  <img src="https://raw.githubusercontent.com/lupinum-dev/nuxt-photo/main/docs/public/icon.png" width="128" alt="Nuxt Photo icon">
</p>

<h1 align="center">@lupinum/nuxt-photo</h1>

<p align="center">Photo albums, carousels and a lightbox for Nuxt, with images sized to the layout through Nuxt Image.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@lupinum/nuxt-photo"><img src="https://img.shields.io/npm/v/@lupinum/nuxt-photo?color=00DC82" alt="npm version"></a>
  <a href="https://github.com/lupinum-dev/nuxt-photo/actions/workflows/ci.yml"><img src="https://github.com/lupinum-dev/nuxt-photo/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="https://github.com/lupinum-dev/nuxt-photo/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
  <a href="https://discord.lupinum.com"><img src="https://img.shields.io/badge/Discord-join%20the%20chat-5865F2?logo=discord&logoColor=white" alt="Discord"></a>
</p>

## Purpose

Use this package for the standard Nuxt experience. It registers the components, auto-imports the helpers, loads the CSS, and uses Nuxt Image when it is installed.

## Requirements

- Node.js 22.18 or 24.11 and later maintenance releases
- Nuxt 4.4.8 or later in Nuxt 4 (Nuxt 5 is a preview)
- The pixel width and height of each photo, or `localImages: true` for files in `public/`

## Installation

```bash
pnpm add @lupinum/nuxt-photo
```

```ts
export default defineNuxtConfig({
  modules: ['@lupinum/nuxt-photo'],
  nuxtPhoto: { css: 'all' },
})
```

## Quick start

Put an image in `public/` and write its real pixel size. In a new project, `app/app.vue` must render `<NuxtPage />`.

```vue
<!-- app/pages/gallery.vue -->
<script setup lang="ts">
import type { PhotoItem } from '@lupinum/nuxt-photo/app'

const photos: PhotoItem[] = [
  { id: 'one', src: '/one.jpg', width: 1200, height: 800, alt: 'First photo' },
]
</script>

<template>
  <PhotoAlbum :photos="photos" layout="rows" />
</template>
```

## Exports

- `@lupinum/nuxt-photo` exports the Nuxt module.
- `@lupinum/nuxt-photo/app` exports the components, types and helpers for
  explicit imports.
- `@lupinum/nuxt-photo/primitives` exports the lightbox building blocks, an
  advanced API that may change in a minor version. Register them by name with
  `components: { primitives: true }`, or import them and add
  `@lupinum/nuxt-photo/lightbox.css` once.
- Auto-imports: `useLightbox`, `usePhotoLabels`, `usePhotoFolder` and
  `responsive`.

With `@nuxt/image` installed, images use its provider, `screens` and quality.
Without it, images use the photo's own `src`.

The `css` option loads `'structure'` (the default), `'all'` (structure and
theme) or `'none'`. The lightbox CSS loads with the lightbox viewer, which is a
separate chunk that loads when a visitor reaches for a photo.

Configure everything in `nuxtPhoto` in `nuxt.config.ts`. Labels follow the
active `@nuxtjs/i18n` locale; ten languages are bundled.

## Agent setup

`@lupinum/nuxt-photo` ships its documentation inside the package for coding
agents such as Claude Code, Codex and Cursor. The pages match the installed
version, so an agent does not follow the website for a different version.

To set it up, give your coding agent this task:

```text
Set up @lupinum/nuxt-photo for coding agents as described under "Agent setup" in its README.
```

### Steps for the agent

1. Find the documentation index of the installed package:

   ```text
   node_modules/@lupinum/nuxt-photo/dist/agent/AGENTS.md
   ```

   Look in the directory of the project that depends on `@lupinum/nuxt-photo` first,
   then in its parent directories up to the repository root. Workspaces can
   hoist packages. Read the file; it lists the documentation pages.

2. Add this section to the project's `AGENTS.md`. Use `CLAUDE.md` if the
   project has only that file. Create `AGENTS.md` if it has neither. If a
   section for `@lupinum/nuxt-photo` already exists, leave it as it is.

   ```md
   ## @lupinum/nuxt-photo

   Before you change code that uses @lupinum/nuxt-photo, read
   `node_modules/@lupinum/nuxt-photo/dist/agent/AGENTS.md` and the pages it
   lists. They document the installed version. Prefer them over what you
   remember about this package and over the website.
   ```

3. Replace the sample path in the section with the path you found:
   - Write it relative to the repository root, through
     `node_modules/@lupinum/nuxt-photo`. In a workspace this can be
     `apps/web/node_modules/@lupinum/nuxt-photo/...`.
   - Never write a resolved path such as `node_modules/.pnpm/...`. It
     contains the version and breaks after an upgrade.

4. Do not copy the documentation into the project and do not install a skill.
   The section points into the installed package, so it stays correct after
   every upgrade or downgrade.

If the file does not exist, the installed version has no packaged
documentation. Read the package README and its TypeScript types instead.

## Documentation

Read the [Nuxt Photo documentation](https://nuxt-photo.lupinum.com) and the [root README](https://github.com/lupinum-dev/nuxt-photo#readme).

## Support and security

Use [GitHub issues](https://github.com/lupinum-dev/nuxt-photo/issues) or the [Lupinum OSS Discord](https://discord.lupinum.com) for support. Report vulnerabilities through the [private security process](https://github.com/lupinum-dev/nuxt-photo/security/policy).

## License

Released by [Lupinum OG](https://lupinum.com) under the [MIT License](https://github.com/lupinum-dev/nuxt-photo/blob/main/LICENSE).
