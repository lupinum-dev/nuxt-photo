import { camelize, useAttrs } from 'vue'
import { devWarn } from '../core/env'

// Props that existed before 1.0. Vue passes an unknown prop on as an HTML attribute without a word,
// so a page that still sets one loses its styles or layout unnoticed. Delete this file in 2.0.
const REMOVED = {
  Photo: {
    imgClass: `:ui="{ img: '...' }"`,
    captionClass: `:ui="{ caption: '...' }"`,
  },
  PhotoAlbum: {
    itemClass: `:ui="{ item: '...' }"`,
    imgClass: `:ui="{ img: '...' }"`,
    defaultContainerWidth: null,
    targetRowHeight: `:layout="{ type: 'rows', targetRowHeight: 300 }"`,
  },
  PhotoCarousel: {
    slideClass: `:ui="{ slide: '...' }"`,
    imgClass: `:ui="{ img: '...' }"`,
    thumbClass: `:ui="{ thumb: '...' }"`,
    captionClass: `:ui="{ caption: '...' }"`,
    controlsClass: `:ui="{ controls: '...' }"`,
  },
}

const warned = new Set<string>()

/** Name the replacement of each removed prop a page still sets, once per component and prop. */
export function warnOnRemovedProps(owner: keyof typeof REMOVED) {
  // The condition is spelled out here, not read from isDev(): bundlers then drop the texts above.
  if (
    (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env?.NODE_ENV !==
    'production'
  ) {
    const removed: Record<string, string | null> = REMOVED[owner]
    for (const attr of Object.keys(useAttrs())) {
      const name = camelize(attr)
      if (!Object.hasOwn(removed, name) || warned.has(`${owner}.${name}`)) continue
      warned.add(`${owner}.${name}`)
      const replacement = removed[name]
      devWarn(
        `${owner}: "${attr}" was removed and has no effect; ` +
          (replacement ? `use ${replacement} instead.` : 'delete it, CSS lays out the album.') +
          ' See https://nuxt-photo.lupinum.com/docs/help/upgrade-from-beta-8',
      )
    }
  }
}
