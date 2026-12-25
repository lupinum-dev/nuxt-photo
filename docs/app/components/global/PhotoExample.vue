<script setup lang="ts">
import { defineAsyncComponent, ref, useId } from 'vue'
import { CodeBlock } from '@lupinum/ginko-components/components'
import { demoPhotos } from 'nuxt-photo-demo'

const props = defineProps<{
  /** The example file in `app/examples`, in kebab case: `tailwind-gallery`. */
  name: string
  /** More example files to show as code tabs, comma-separated: `tailwind-lightbox`. */
  also?: string
  /** `open` shows the code without a click, for guides where the code is the point. */
  code?: string
  /**
   * Which demo photos to pass, as indexes and ranges: `8,9-10,5`. The default is
   * the first six. Choosing them here keeps demo-only code out of the example.
   */
  photos?: string
}>()

function pickPhotos(selection = '0-5') {
  return selection.split(',').flatMap((part) => {
    const [start, end = start] = part.split('-').map((value) => Number(value.trim()))
    return demoPhotos.slice(start, end! + 1)
  })
}
const examplePhotos = pickPhotos(props.photos)

// The page renders the example and shows its source from the same file.
const components = import.meta.glob('~/examples/*.vue')
const sources = import.meta.glob<string>('~/examples/*.vue', {
  query: '?example-source',
  import: 'default',
})

function fileOf(name: string) {
  const file =
    name
      .trim()
      .split('-')
      .map((part) => part[0]!.toUpperCase() + part.slice(1))
      .join('') + '.vue'
  const key = Object.keys(components).find((path) => path.endsWith(`/${file}`))
  if (!key) throw new Error(`[docs] No example named "${name}" in app/examples.`)
  return { file, key }
}

const main = fileOf(props.name)
const files = [main, ...(props.also?.split(',').map(fileOf) ?? [])]
const loaded = await Promise.all(
  files.map(async (entry) => ({ ...entry, html: await sources[entry.key]!() })),
)

const Example = defineAsyncComponent(components[main.key] as () => Promise<object>)
const showCode = ref(props.code === 'open')
const activeFile = ref(0)
const codeId = useId()
</script>

<template>
  <figure class="photo-example">
    <div class="photo-example__stage">
      <Example :photos="examplePhotos" />
    </div>
    <div class="photo-example__bar">
      <div v-if="showCode && loaded.length > 1" class="photo-example__tabs" role="tablist">
        <button
          v-for="(entry, index) in loaded"
          :key="entry.file"
          type="button"
          role="tab"
          class="photo-example__tab"
          :aria-selected="activeFile === index"
          @click="activeFile = index"
        >
          {{ entry.file }}
        </button>
      </div>
      <button
        type="button"
        class="photo-example__toggle"
        :aria-expanded="showCode"
        :aria-controls="codeId"
        @click="showCode = !showCode"
      >
        <Icon v-if="showCode" name="lucide:chevron-up" />
        <Icon v-else name="lucide:code" />
        {{ showCode ? 'Hide code' : 'Show code' }}
      </button>
    </div>
    <div v-show="showCode" :id="codeId" class="photo-example__code">
      <template v-for="(entry, index) in loaded" :key="entry.file">
        <CodeBlock
          v-show="activeFile === index"
          class="shiki"
          language="vue"
          :filename="`app/components/${entry.file}`"
        >
          <!-- eslint-disable-next-line vue/no-v-html -- Shiki output for this repo's own example files, built at build time. -->
          <code v-html="entry.html" />
        </CodeBlock>
      </template>
    </div>
  </figure>
</template>

<style scoped>
.photo-example {
  margin: 1.75rem 0;
  border: 1px solid var(--border);
  border-radius: var(--docs-r-panel);
  overflow: hidden;
  background: var(--sidebar);
}

.photo-example__stage {
  padding: clamp(16px, 3vw, 28px);
  background: var(--background);
}

.photo-example__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-top: 1px solid var(--border);
}

.photo-example__tabs {
  display: flex;
  gap: 2px;
  min-width: 0;
  overflow-x: auto;
}

.photo-example__tab,
.photo-example__toggle {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--muted-foreground);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.photo-example__tab {
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
}

.photo-example__tab[aria-selected='true'] {
  background: var(--muted);
  color: var(--foreground);
}

.photo-example__toggle {
  margin-left: auto;
}

.photo-example__tab:hover,
.photo-example__toggle:hover {
  background: var(--muted);
  color: var(--foreground);
}

.photo-example__tab:focus-visible,
.photo-example__toggle:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}

.photo-example__toggle :deep(svg) {
  width: 15px;
  height: 15px;
}

.photo-example__code :deep(.ginko-code) {
  margin: 0;
  border: 0;
  border-top: 1px solid var(--border);
  border-radius: 0;
}
</style>
