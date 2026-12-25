declare module '#app' {
  export { defineNuxtPlugin, useAppConfig, useAsyncData, useRequestFetch } from 'nuxt/app'
  // Nuxt normally generates the built-in app runtime config fields.
  export function useRuntimeConfig(): import('@nuxt/schema').RuntimeConfig & {
    app: { baseURL: string; buildAssetsDir: string; cdnURL: string }
  }
  export type { NuxtApp, Plugin } from 'nuxt/app'
}

declare module '#imports' {
  export { useHead } from 'nuxt/app'
  export { defineNuxtPlugin } from 'nuxt/app'
  export function useImage(): import('../src/runtime/provider').NuxtImageFunction & {
    options: import('../src/runtime/provider').NuxtImageOptions
  }
}

declare module '#build/nuxt-photo-local-images.mjs' {
  const dimensions: Readonly<Record<string, import('../src/local-images').LocalImage>>
  export default dimensions
}

// Nuxt 4.7 generates this per app. An app on Nuxt 4 types `$fetch` with the internal API.
declare module '#build/server-routes' {
  export type RouteTypesEngine = 'internal-api'
  export type StrictFetchPaths = false
  export type ParamsAlias = true
  export type Path = string
  export type Methods<_Route> = string
  export type ValidInput<_Route, _Method> = unknown
  export type Response<_Route, _Method> = unknown
  export type ErrorBody<_Route, _Method> = unknown
  export type RequestBody<_Route, _Method, Fallback> = Fallback
  export type RequestQuery<_Route, _Method, Fallback> = Fallback
  export type RequestHeaders<_Route, _Method, Fallback> = Fallback
  export type Requires<_Route, _Method, _Key> = false
}
