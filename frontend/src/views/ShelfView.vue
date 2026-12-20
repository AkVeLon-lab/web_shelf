<script setup lang="ts">
import ItemCard from '@/components/ItemCard.vue'
import ArchiveItemDialog from '@/components/ArchiveItemDialog.vue'
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useShelf } from '@/composables/useShelf'
import { writeShelfQuery } from '@/lib/shelf-query'
import type { ShelfItem } from '@/types/items'

const {
  auth,
  isFriendShelf,
  friendProfile,
  filters,
  searchInput,
  genreInput,
  data,
  loading,
  error,
  categories,
  categoriesLoading,
  categoriesError,
  categoryNames,
  unknownGenre,
  hasFilters,
  applyFilters,
  clearFilters,
  selectType,
  selectPage,
  loadItems,
  loadCategories,
  expireSession,
} = useShelf()
const route = useRoute()
const router = useRouter()
const archiveTarget = ref<ShelfItem | null>(null)
const successMessage = ref(
  route.query.notice === 'created'
    ? 'Вещь добавлена на полку.'
    : route.query.notice === 'updated'
      ? 'Изменения сохранены.'
      : '',
)

async function archived() {
  successMessage.value = 'Вещь снята с полки.'
  await loadItems()
}

onMounted(() => {
  if (route.query.notice) {
    void router.replace({ query: { ...route.query, notice: undefined } })
  }
})
</script>

<template>
  <header class="page-heading shelf-heading">
    <div>
      <RouterLink v-if="isFriendShelf" class="breadcrumb breadcrumb-link" :to="{ name: 'friends' }">
        Друзья
      </RouterLink>
      <p v-else class="breadcrumb">Личная коллекция</p>
      <h1>{{ isFriendShelf ? 'Полка друга' : 'Моя полка' }}</h1>
      <p class="page-description">
        {{ isFriendShelf ? friendProfile?.user.full_name : 'Ваши книги и фильмы.' }}
      </p>
    </div>
    <RouterLink
      v-if="!isFriendShelf"
      class="button button-primary"
      :to="{ name: 'item-create', query: writeShelfQuery(filters) }"
      >Добавить вещь</RouterLink
    >
    <button
      v-else
      class="button button-secondary"
      type="button"
      :disabled="loading"
      @click="loadItems"
    >
      Обновить полку
    </button>
  </header>

  <div v-if="successMessage" class="notice shelf-feedback" role="status">
    <p>{{ successMessage }}</p>
    <button class="text-button" type="button" @click="successMessage = ''">Закрыть</button>
  </div>
  <div class="shelf-types" role="group" aria-label="Тип коллекции">
    <button type="button" :aria-pressed="filters.item_type === 'book'" @click="selectType('book')">
      Книги
    </button>
    <button
      type="button"
      :aria-pressed="filters.item_type === 'movie'"
      @click="selectType('movie')"
    >
      Фильмы
    </button>
  </div>

  <form
    class="shelf-filters"
    role="search"
    :aria-label="isFriendShelf ? 'Поиск по полке друга' : 'Поиск по своей полке'"
    @submit.prevent="applyFilters"
  >
    <div class="shelf-search">
      <label for="shelf-search">Название</label>
      <div class="search-control">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" stroke-width="1.5" />
          <path d="m16 16 5 5" stroke="currentColor" stroke-width="1.5" />
        </svg>
        <input
          id="shelf-search"
          v-model="searchInput"
          type="search"
          name="search"
          maxlength="200"
          placeholder="Поиск по названию"
        />
      </div>
    </div>
    <div class="shelf-genre">
      <label for="shelf-genre">Жанр</label>
      <select
        id="shelf-genre"
        v-model="genreInput"
        name="category_id"
        :disabled="categoriesLoading || Boolean(categoriesError)"
        @change="applyFilters"
      >
        <option value="">{{ categoriesLoading ? 'Загрузка жанров…' : 'Все жанры' }}</option>
        <option v-if="unknownGenre" :value="filters.category_id?.toString()">
          {{ categoriesLoading ? 'Загрузка жанра…' : 'Выбранный жанр недоступен' }}
        </option>
        <option v-for="genre in categories" :key="genre.id" :value="genre.id.toString()">
          {{ genre.name }}
        </option>
      </select>
    </div>
    <button class="button button-primary" type="submit">Найти</button>
  </form>

  <div v-if="categoriesError" class="notice notice-error shelf-category-error" role="alert">
    <p>Не удалось загрузить жанры. {{ categoriesError }}</p>
    <button class="text-button" type="button" @click="loadCategories">
      Повторить загрузку жанров
    </button>
  </div>

  <section class="shelf-results" aria-labelledby="shelf-results-title" :aria-busy="loading">
    <h2 id="shelf-results-title" class="visually-hidden">
      {{ filters.item_type === 'book' ? 'Книги на полке' : 'Фильмы на полке' }}
    </h2>
    <div class="shelf-result-heading">
      <p role="status" aria-live="polite">
        {{
          loading
            ? 'Загрузка коллекции…'
            : error
              ? 'Коллекция недоступна'
              : `Карточек: ${data?.total ?? 0}`
        }}
      </p>
      <button v-if="hasFilters" class="text-button" type="button" @click="clearFilters">
        Сбросить фильтры
      </button>
      <span v-else-if="data?.total" class="shelf-order">Сначала новые</span>
    </div>

    <div v-if="loading" class="shelf-grid" aria-hidden="true">
      <div v-for="placeholder in 3" :key="placeholder" class="item-skeleton">
        <div class="skeleton-cover"></div>
        <div class="skeleton-line"></div>
        <div class="skeleton-line skeleton-line-short"></div>
      </div>
    </div>
    <div v-else-if="error" class="shelf-state" role="alert">
      <h3>Не удалось загрузить полку</h3>
      <p>{{ error }}</p>
      <button class="button button-secondary" type="button" @click="loadItems">Повторить</button>
    </div>
    <template v-else-if="data">
      <div v-if="data.items.length" class="shelf-grid">
        <ItemCard
          v-for="item in data.items"
          :key="item.id"
          :item="item"
          :category-name="categoryNames.get(item.category_id)"
          :token="auth.token ?? ''"
          :friend-shelf="isFriendShelf"
          @unauthorized="expireSession"
          @archive="archiveTarget = $event"
        />
      </div>
      <div v-else class="shelf-state">
        <h3>
          {{
            hasFilters
              ? 'Ничего не найдено'
              : filters.item_type === 'book'
                ? 'На полке пока нет книг'
                : 'На полке пока нет фильмов'
          }}
        </h3>
        <p v-if="hasFilters">Попробуйте другое название или выберите другой жанр.</p>
      </div>
      <nav v-if="data.pages > 1" class="shelf-pagination" aria-label="Страницы коллекции">
        <button
          class="button button-secondary"
          type="button"
          :disabled="data.page <= 1"
          @click="selectPage(data.page - 1)"
        >
          Назад
        </button>
        <p aria-live="polite">
          Страница <strong>{{ data.page }}</strong> из {{ data.pages }}
        </p>
        <button
          class="button button-secondary"
          type="button"
          :disabled="data.page >= data.pages"
          @click="selectPage(data.page + 1)"
        >
          Далее
        </button>
      </nav>
    </template>
  </section>
  <ArchiveItemDialog
    v-if="!isFriendShelf"
    :item="archiveTarget"
    @close="archiveTarget = null"
    @archived="archived"
  />
</template>
