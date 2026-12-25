<script setup lang="ts">
import { Lightbox } from '@lupinum/vue-photo'
</script>
<template>
  <Lightbox>
    <template #actions="{ close }"
      ><button type="button" @click="close">Close app lightbox</button></template
    >
  </Lightbox>
</template>
