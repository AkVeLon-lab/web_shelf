<script setup lang="ts">
import FriendshipPerson from '@/components/FriendshipPerson.vue'
import RemoveFriendDialog from '@/components/RemoveFriendDialog.vue'
import { useFriendships } from '@/composables/useFriendships'
import type { FriendsSection } from '@/types/friendships'

const {
  section,
  groups,
  listLoading,
  listError,
  searchInput,
  searchLoading,
  searchError,
  emailError,
  searchMessage,
  foundPerson,
  pendingAction,
  busy,
  refreshing,
  needsRefresh,
  actionsDisabled,
  actionError,
  successMessage,
  removeTarget,
  search,
  refresh,
  act,
  closeRemove,
  confirmRemove,
} = useFriendships()

const sections: { key: FriendsSection; label: string; empty: string; hint: string }[] = [
  {
    key: 'accepted',
    label: 'Друзья',
    empty: 'Пока нет друзей',
    hint: 'Найдите человека по полному email и отправьте заявку.',
  },
  {
    key: 'incoming',
    label: 'Входящие',
    empty: 'Нет входящих заявок',
    hint: 'Здесь появятся заявки, на которые вы ещё не ответили.',
  },
  {
    key: 'outgoing',
    label: 'Исходящие',
    empty: 'Нет исходящих заявок',
    hint: 'Здесь появятся ваши заявки, ожидающие ответа.',
  },
  {
    key: 'rejected',
    label: 'Отклонённые',
    empty: 'Нет отклонённых заявок',
    hint: 'После отклонения любой из участников может отправить новую заявку.',
  },
]
</script>

<template>
  <header class="page-heading friends-heading">
    <div>
      <h1>Друзья</h1>
      <p class="page-description">После принятия заявки вы сможете видеть полки друг друга.</p>
    </div>
    <button
      class="button button-secondary"
      type="button"
      :disabled="busy || refreshing || listLoading"
      @click="refresh"
    >
      {{ refreshing ? 'Обновляем…' : 'Обновить данные' }}
    </button>
  </header>

  <div v-if="successMessage" class="notice friends-feedback" role="status">
    <p>{{ successMessage }}</p>
    <button class="text-button" type="button" @click="successMessage = ''">Закрыть</button>
  </div>
  <div v-if="actionError" class="notice notice-error friends-feedback" role="alert">
    <p>{{ actionError }}</p>
  </div>
  <p
    v-else-if="needsRefresh && !refreshing"
    class="notice notice-error friends-feedback"
    role="alert"
  >
    Не все данные удалось обновить. Нажмите «Обновить данные», прежде чем выполнять следующее
    действие.
  </p>

  <section class="friends-search" aria-labelledby="friends-search-title">
    <h2 id="friends-search-title">Найти человека</h2>
    <form
      class="friends-search-form"
      role="search"
      aria-label="Поиск пользователя по точному email"
      novalidate
      @submit.prevent="search"
    >
      <div class="form-field">
        <label for="friend-email">Полный email</label>
        <input
          id="friend-email"
          v-model="searchInput"
          class="text-input"
          name="email"
          type="email"
          inputmode="email"
          autocomplete="off"
          autocapitalize="off"
          :spellcheck="false"
          maxlength="150"
          required
          :disabled="busy || refreshing"
          :aria-invalid="Boolean(emailError) || undefined"
          :aria-describedby="emailError ? 'friend-email-error' : 'friend-email-hint'"
        />
      </div>
      <button class="button button-primary" type="submit" :disabled="busy || refreshing">
        {{ searchLoading ? 'Ищем…' : 'Найти' }}
      </button>
      <p v-if="emailError" id="friend-email-error" class="field-error" role="alert">
        {{ emailError }}
      </p>
      <p v-else id="friend-email-hint" class="field-hint">
        Поиск только по точному адресу, не по имени или части email.
      </p>
    </form>
    <div class="friends-search-result" :aria-busy="searchLoading">
      <p v-if="searchLoading" class="friends-message" role="status">Загружаем пользователя…</p>
      <p v-else-if="searchError" class="notice notice-error" role="alert">{{ searchError }}</p>
      <p v-else-if="searchMessage" class="friends-message" role="status">{{ searchMessage }}</p>
      <div v-else-if="foundPerson" aria-label="Найденный пользователь" aria-live="polite">
        <FriendshipPerson
          :person="foundPerson"
          :disabled="actionsDisabled"
          :pending="pendingAction"
          @action="act(foundPerson, $event)"
        />
      </div>
    </div>
  </section>

  <div class="friends-sections" role="group" aria-label="Друзья и заявки">
    <button
      v-for="tab in sections"
      :key="tab.key"
      type="button"
      :aria-pressed="section === tab.key"
      aria-controls="friends-list"
      @click="section = tab.key"
    >
      {{ tab.label }}
      <span v-if="!listLoading && !listError" class="friends-count">{{
        groups[tab.key].length
      }}</span>
    </button>
  </div>
  <section
    id="friends-list"
    class="friends-list"
    :aria-busy="listLoading"
    aria-labelledby="friends-list-title"
  >
    <h2 id="friends-list-title" class="visually-hidden">
      {{ sections.find((tab) => tab.key === section)?.label }}
    </h2>
    <p v-if="listLoading" class="friends-message" role="status">Загружаем друзей и заявки…</p>
    <div v-else-if="listError" class="shelf-state" role="alert">
      <h3>Не удалось загрузить друзей и заявки</h3>
      <p>{{ listError }}</p>
      <button
        class="button button-secondary"
        type="button"
        :disabled="busy || refreshing"
        @click="refresh"
      >
        Повторить загрузку
      </button>
    </div>
    <ul v-else-if="groups[section].length" class="friends-people">
      <li v-for="person in groups[section]" :key="person.user.id">
        <FriendshipPerson
          :person="person"
          :disabled="actionsDisabled"
          :pending="pendingAction"
          @action="act(person, $event)"
        />
      </li>
    </ul>
    <div v-else class="shelf-state">
      <h3>{{ sections.find((tab) => tab.key === section)?.empty }}</h3>
      <p>{{ sections.find((tab) => tab.key === section)?.hint }}</p>
    </div>
  </section>

  <RemoveFriendDialog
    :person="removeTarget"
    :busy="busy"
    :disabled="actionsDisabled"
    :error="actionError"
    @close="closeRemove"
    @confirm="confirmRemove"
  />
</template>
