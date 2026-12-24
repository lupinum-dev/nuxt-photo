---
'@lupinum/nuxt-photo': patch
---

Fix the Nuxt module blocking patched Nuxt packages: it now accepts newer compatible releases of `@nuxt/kit`, `@nuxt/schema` and `h3`. Its minimum `@nuxt/schema` is 4.6.4, which fixes [GHSA-mjrq-cffv-q4qc](https://github.com/advisories/GHSA-mjrq-cffv-q4qc).
