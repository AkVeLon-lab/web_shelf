<script setup lang="ts">
import BrandLogo from '@/components/BrandLogo.vue'
</script>

<template>
  <a class="skip-link" href="#main-content">Перейти к форме</a>
  <div class="auth-layout">
    <aside class="auth-aside" aria-label="О приложении">
      <BrandLogo />
      <div class="auth-intro">
        <p class="auth-headline">
          Книги и фильмы,<br />
          которыми делятся<br />
          <span>с друзьями.</span>
        </p>
        
      </div>
      <p class="auth-privacy"></p>
      <p class="auth-privacy"></p>
    </aside>
    <main id="main-content" class="auth-panel" tabindex="-1">
      <div class="auth-content">
        <slot />
      </div>
    </main>
  </div>
</template>
