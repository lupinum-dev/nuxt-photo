# Temporary compatibility

## Nuxt Module Builder transformer

- Introduced: 2026-10-05.
- Reason: Module Builder 1.0.3 selects transformer 0.2, but its `mkdist` dependency requires transformer 0.1. Strict peer checks reject that combination.
- Dependent: `@nuxt/module-builder` in the Nuxt package build toolchain; a parent-scoped override retains transformer 0.1.17.
- Remove when Module Builder resolves a transformer version accepted by its `mkdist` peer range and the full verification gate passes without the override.
- Tracking issue: none.

## Nuxt Image internal fetch adapter

- Introduced: 2026-10-05.
- Reason: Image 2.1.0 uses IPX's Node adapter. Internal image fetches during prerendering did not complete in the docs of that time; Nuxt exited successfully with HTML but no final assets or server output.
- Dependents: the docs app and the playground. An exact Image 2.0.0 override retains IPX's H3 adapter. The docs prerender nothing since Ginko 0.19.
- Remove when a newer Image adapter completes internal image fetches and the full gate plus docs screenshots with optimized photos pass without the override.
- Tracking issue: none.
