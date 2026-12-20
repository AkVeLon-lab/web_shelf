<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <RouterLink class="brand" to="/" aria-label="Полка — на главную">
    <svg class="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path fill="currentColor" d="M0 0h40v40H0z" />
      <g stroke="white" stroke-width="1.8">
        <path d="M9 29h23M12 27V14h5v13M21 27V10h5v17M28 14l4 13" />
      </g>
    </svg>
    <span>Полка</span>
  </RouterLink>
</template>
