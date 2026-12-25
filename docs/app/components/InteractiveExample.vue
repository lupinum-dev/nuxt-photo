<script setup lang="ts">
import { ref, useId } from 'vue'

defineProps<{
  title: string
  description?: string
}>()

const emit = defineEmits<{ reset: [] }>()
const showCode = ref(false)
const codeId = useId()
</script>

<template>
  <section class="docs-lab" :aria-label="title">
    <header class="docs-lab__header">
      <div>
        <h3>{{ title }}</h3>
        <p v-if="description">{{ description }}</p>
      </div>
      <button type="button" class="docs-lab__reset" @click="emit('reset')">
        <Icon name="lucide:rotate-ccw" />
        Reset
      </button>
    </header>

    <div class="docs-lab__preview">
      <slot />
    </div>

    <div v-if="$slots.controls || $slots.code" class="docs-lab__footer">
      <div v-if="$slots.controls" class="docs-lab__controls" aria-label="Example controls">
        <slot name="controls" />
      </div>
      <button
        v-if="$slots.code"
        type="button"
        class="docs-lab__toggle"
        :aria-expanded="showCode"
        :aria-controls="codeId"
        @click="showCode = !showCode"
      >
        <Icon v-if="showCode" name="lucide:chevron-up" />
        <Icon v-else name="lucide:code" />
        {{ showCode ? 'Hide code' : 'Show code' }}
      </button>
    </div>

    <div v-if="$slots.code" v-show="showCode" :id="codeId" class="docs-lab__code">
      <slot name="code" />
    </div>
  </section>
</template>
