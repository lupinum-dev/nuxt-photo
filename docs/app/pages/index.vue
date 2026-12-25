<script setup lang="ts">
import type { LightboxNavigationMode } from '@lupinum/nuxt-photo/app'
import { demoPhotos } from 'nuxt-photo-demo'

// The start page with live photos. The layer's own start page has no place for a demo; the hero and the three levels
// still come from content/home.md.
const home = await useGinko('home')
const data = computed(() => home.value.data)
const { t } = useI18n()
useGinkoSeo(() => ({ title: data.value.title, description: data.value.description }))

const { state, copy } = useDocsCopy()
// A route link (`$docs.<page>`) goes through the docs router; a URL stays as written.
const { href } = await useDocsSite()
const to = (raw: string) => (raw.startsWith('$') ? href(raw) : raw)

const modes: { value: LightboxNavigationMode; label: string }[] = [
  { value: 'slide', label: 'Slide' },
  { value: 'fade', label: 'Fade' },
  { value: 'crossfade', label: 'Crossfade' },
]
const navigation = ref<LightboxNavigationMode>('slide')

const layouts = [
  { value: 'rows', label: 'Rows' },
  { value: 'columns', label: 'Columns' },
  { value: 'masonry', label: 'Masonry' },
] as const
const layout = ref<(typeof layouts)[number]['value']>('rows')
const albumLayout = computed(() =>
  layout.value === 'rows'
    ? { type: 'rows' as const, targetRowHeight: 120 }
    : { type: layout.value, columns: 3 },
)

const heroPhotos = demoPhotos.slice(0, 8)
const layoutPhotos = demoPhotos.slice(2, 11)
const carouselPhotos = demoPhotos.slice(4, 10)
</script>

<template>
  <div class="docs-landing">
    <div class="docs-landing-inner">
      <section class="photo-hero">
        <div>
          <p class="photo-eyebrow">Open source by Lupinum</p>
          <h1>{{ data.title }}</h1>
          <p class="photo-hero-lead">{{ data.description }}</p>
          <div class="photo-hero-links">
            <NuxtLink
              v-for="(link, index) in data.links"
              :key="link.href"
              :to="to(link.href)"
              class="docs-button is-large"
              :class="index === 0 ? 'photo-hero-start' : 'is-soft'"
            >
              {{ link.label }}<Icon v-if="index === 0" name="lucide:arrow-right" />
            </NuxtLink>
          </div>
          <div v-if="data.install" class="docs-install">
            <code tabindex="0" role="region" :aria-label="t('docs.installCommand')">{{
              data.install
            }}</code>
            <button
              type="button"
              class="docs-icon-button"
              :aria-label="
                state === 'copied'
                  ? t('docs.copied')
                  : state === 'failed'
                    ? t('docs.copyFailed')
                    : t('docs.copyCommand')
              "
              @click="copy(data.install ?? '')"
            >
              <Icon v-if="state === 'copied'" name="lucide:check" />
              <Icon v-else name="lucide:copy" />
            </button>
          </div>
        </div>
        <figure class="photo-stage">
          <div class="photo-stage-frame">
            <PhotoAlbum
              :photos="heroPhotos"
              :lightbox="{ navigation }"
              :layout="{ type: 'rows', targetRowHeight: 150 }"
              :spacing="6"
              sizes="(min-width: 1024px) 560px, 100vw"
            />
          </div>
          <figcaption>
            <span>Open a photo, then change photos.</span>
            <fieldset class="photo-choice">
              <legend>How the lightbox changes photos</legend>
              <label v-for="mode in modes" :key="mode.value">
                <input
                  v-model="navigation"
                  type="radio"
                  name="landing-navigation"
                  :value="mode.value"
                />
                <span>{{ mode.label }}</span>
              </label>
            </fieldset>
          </figcaption>
        </figure>
      </section>

      <section class="photo-row">
        <div>
          <h2>The layout is ready before the images are</h2>
          <p>
            Each photo brings its width and height, so rows, columns, and masonry are computed on
            the server. The page keeps its shape while images load, and the album follows its own
            container width, not the window.
          </p>
          <fieldset class="photo-choice">
            <legend>Album layout</legend>
            <label v-for="option in layouts" :key="option.value">
              <input v-model="layout" type="radio" name="landing-layout" :value="option.value" />
              <span>{{ option.label }}</span>
            </label>
          </fieldset>
          <div>
            <NuxtLink :to="href('$docs.responsive-layouts')"
              >Layouts and responsive values</NuxtLink
            >
          </div>
        </div>
        <div class="photo-stage photo-stage-frame">
          <PhotoAlbum :photos="layoutPhotos" :layout="albumLayout" :spacing="6" :lightbox="false" />
        </div>
      </section>

      <section class="photo-row">
        <div class="photo-stage photo-stage-frame">
          <PhotoCarousel :photos="carouselPhotos" loop />
        </div>
        <div>
          <h2>A lightbox that behaves the way people expect</h2>
          <ul>
            <li>Swipe, pinch, and double-tap on touch screens.</li>
            <li>Arrow keys, Home, End, and Escape on a keyboard.</li>
            <li>Click the photo to see its real pixels; click beside it to close.</li>
            <li>Focus returns to the photo you were looking at.</li>
          </ul>
          <NuxtLink :to="href('$docs.lightbox')">Gestures and accessibility</NuxtLink>
        </div>
      </section>

      <section class="photo-levels" aria-labelledby="photo-levels-title">
        <h2 id="photo-levels-title">Start ready-made. Change only what your design needs.</h2>
        <ul class="docs-features">
          <li v-for="feature in data.features" :key="feature.title" class="docs-feature">
            <div v-if="feature.icon" class="docs-feature-icon">
              <Icon :name="feature.icon" />
            </div>
            <h3>
              <NuxtLink v-if="feature.href" :to="to(feature.href)">{{ feature.title }}</NuxtLink>
              <template v-else>{{ feature.title }}</template>
            </h3>
            <p>{{ feature.description }}</p>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
