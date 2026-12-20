<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ItemCover from '@/components/ItemCover.vue'
import { useItemEditor } from '@/composables/useItemEditor'

const {
  auth,
  isEdit,
  original,
  categories,
  loading,
  loadError,
  saving,
  serverError,
  cover,
  previewUrl,
  fileInput,
  form,
  errors,
  backLocation,
  chooseCover,
  removeCover,
  previewFailed,
  submit,
  load,
  coverUnauthorized,
} = useItemEditor()
</script>

<template>
  <header class="page-heading editor-heading">
    <RouterLink class="breadcrumb breadcrumb-link" :to="backLocation">Моя полка</RouterLink>
    <h1>{{ isEdit ? 'Редактировать вещь' : 'Добавить на полку' }}</h1>
    <p class="page-description">
      {{ isEdit ? 'Измените данные карточки.' : 'Книга или фильм из вашей коллекции.' }}
    </p>
  </header>

  <p v-if="loading" class="notice editor-notice" role="status">Загрузка формы…</p>
  <div v-else-if="loadError" class="shelf-state editor-notice" role="alert">
    <h2>Не удалось открыть форму</h2>
    <p>{{ loadError }}</p>
    <button class="button button-secondary" type="button" @click="load">Повторить</button>
  </div>
  <form v-else class="item-editor" novalidate :aria-busy="saving" @submit.prevent="submit">
    <p v-if="serverError" class="notice notice-error" role="alert">{{ serverError }}</p>
    <p v-if="categories.length === 0" class="notice notice-error" role="alert">
      Справочник жанров пуст. Сохранение пока недоступно.
    </p>
    <fieldset class="item-editor-fields" :disabled="saving">
      <div class="editor-cover-column">
        <h2>Обложка</h2>
        <template v-if="isEdit && original">
          <ItemCover
            :item-id="original.id"
            :title="original.title"
            :token="auth.token ?? ''"
            @unauthorized="coverUnauthorized"
          />
          <p class="field-hint">Обложка загружается при создании вещи и здесь не меняется.</p>
        </template>
        <template v-else>
          <div class="editor-cover-preview">
            <img
              v-if="previewUrl"
              :src="previewUrl"
              alt="Предпросмотр выбранной обложки"
              @error="previewFailed"
            />
            <p v-else>Выберите обложку книги или фильма</p>
          </div>
          <label for="item-cover" class="file-label">Файл обложки</label>
          <input
            id="item-cover"
            ref="fileInput"
            class="file-input"
            name="cover"
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            :aria-invalid="Boolean(errors.cover) || undefined"
            :aria-describedby="errors.cover ? 'item-cover-error' : 'item-cover-hint'"
            required
            @change="chooseCover"
          />
          <p v-if="errors.cover" id="item-cover-error" class="field-error">{{ errors.cover }}</p>
          <p v-else id="item-cover-hint" class="field-hint">JPEG, PNG или WebP, до 2 МиБ.</p>
          <button v-if="cover" class="text-button" type="button" @click="removeCover">
            Убрать выбранный файл
          </button>
        </template>
      </div>

      <div class="editor-details">
        <div class="form-field">
          <label for="item-title">Название</label>
          <input
            id="item-title"
            v-model="form.title"
            class="text-input"
            name="title"
            type="text"
            maxlength="200"
            :aria-invalid="Boolean(errors.title) || undefined"
            :aria-describedby="errors.title ? 'item-title-error' : undefined"
            required
          />
          <p v-if="errors.title" id="item-title-error" class="field-error">{{ errors.title }}</p>
        </div>
        <div class="editor-field-row">
          <div class="form-field">
            <label for="item-item_type">Тип вещи</label>
            <select
              id="item-item_type"
              v-model="form.item_type"
              class="text-input"
              name="item_type"
              :aria-invalid="Boolean(errors.item_type) || undefined"
              :aria-describedby="errors.item_type ? 'item-type-error' : undefined"
            >
              <option value="book">Книга</option>
              <option value="movie">Фильм</option>
            </select>
            <p v-if="errors.item_type" id="item-type-error" class="field-error">
              {{ errors.item_type }}
            </p>
          </div>
          <div class="form-field">
            <label for="item-category_id">Жанр</label>
            <select
              id="item-category_id"
              v-model="form.category_id"
              class="text-input"
              name="category_id"
              :aria-invalid="Boolean(errors.category_id) || undefined"
              :aria-describedby="errors.category_id ? 'item-category-error' : undefined"
              required
            >
              <option value="" disabled>Выберите жанр</option>
              <option v-for="genre in categories" :key="genre.id" :value="genre.id.toString()">
                {{ genre.name }}
              </option>
            </select>
            <p v-if="errors.category_id" id="item-category-error" class="field-error">
              {{ errors.category_id }}
            </p>
          </div>
        </div>
        <div class="editor-field-row">
          <div class="form-field">
            <label for="item-total_quantity">Количество экземпляров</label>
            <input
              id="item-total_quantity"
              v-model="form.total_quantity"
              class="text-input"
              name="total_quantity"
              type="text"
              inputmode="numeric"
              maxlength="10"
              :aria-invalid="Boolean(errors.total_quantity) || undefined"
              :aria-describedby="
                errors.total_quantity
                  ? 'item-quantity-error'
                  : isEdit
                    ? 'item-quantity-hint'
                    : undefined
              "
              required
            />
            <p v-if="errors.total_quantity" id="item-quantity-error" class="field-error">
              {{ errors.total_quantity }}
            </p>
            <p v-else-if="isEdit" id="item-quantity-hint" class="field-hint">
              Уменьшение допустимо, только если экземпляров хватает для всех текущих выдач и
              подтверждённых броней.
            </p>
          </div>
          <div class="form-field">
            <label for="item-year">Год <span class="optional-label">необязательно</span></label>
            <input
              id="item-year"
              v-model="form.year"
              class="text-input"
              name="year"
              type="text"
              inputmode="numeric"
              maxlength="6"
              :aria-invalid="Boolean(errors.year) || undefined"
              :aria-describedby="errors.year ? 'item-year-error' : undefined"
            />
            <p v-if="errors.year" id="item-year-error" class="field-error">{{ errors.year }}</p>
          </div>
        </div>
        <div class="editor-actions">
          <button
            class="button button-primary"
            type="submit"
            :disabled="saving || categories.length === 0"
          >
            {{ saving ? 'Сохраняем…' : isEdit ? 'Сохранить изменения' : 'Добавить на полку' }}
          </button>
          <RouterLink v-if="!saving" class="button button-secondary" :to="backLocation"
            >Отмена</RouterLink
          >
        </div>
      </div>
    </fieldset>
  </form>
</template>
