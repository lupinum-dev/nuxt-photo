// The module generates '#nuxt-photo-folders' at build time. App typechecks include this file
// without the package tsconfig, so only this reference brings in its declaration.
// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./folder-data.d.ts" />
import { defineEventHandler, getQuery } from 'h3'
import { manifest, baseURL } from '#nuxt-photo-folders'
import { trimFolderSlashes } from '../trimFolderSlashes'

export default defineEventHandler((event) => {
  const folder = getQuery(event).folder
  if (typeof folder !== 'string') return []
  const prefix = '/' + trimFolderSlashes(folder) + '/'
  const ids = new Set<string>()
  return Object.entries(manifest)
    .filter(([src]) => src.startsWith(prefix) && !src.slice(prefix.length).includes('/'))
    .map(([src, image]) => {
      const path = src.slice(1)
      const name = path.replace(/\.[^/.]+$/, '')
      // The second of `lake.jpg` and `lake.webp` keeps its extension: photo ids are unique.
      const id = ids.has(name) ? path : name
      ids.add(id)
      // A file name can hold characters that end the path of a URL.
      return { ...image, src: baseURL + src.replace(/[%?#]/g, encodeURIComponent), id }
    })
})
