<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { friendshipActionLabels, friendshipActions, friendshipStatus } from '@/lib/friendships'
import type {
  FriendshipAction,
  FriendshipPerson,
  PendingFriendshipAction,
} from '@/types/friendships'

defineProps<{
  person: FriendshipPerson
  disabled: boolean
  pending: PendingFriendshipAction | null
}>()
defineEmits<{ action: [action: FriendshipAction] }>()
</script>

<template>
  <article class="friend-person">
    <div class="friend-person-details">
      <h3>{{ person.user.full_name }}</h3>
      <p class="friend-email">{{ person.user.email }}</p>
      <p class="friend-status">{{ friendshipStatus(person.relationship) }}</p>
    </div>
    <div
      v-if="friendshipActions(person.relationship).length"
      class="friend-actions"
      role="group"
      :aria-label="`Действия: ${person.user.full_name}`"
    >
      <RouterLink
        v-if="person.relationship.status === 'accepted' && !disabled"
        class="button button-primary"
        :to="{ name: 'friend-shelf', params: { id: person.user.id } }"
        >Открыть полку</RouterLink
      >
      <button
        v-for="action in friendshipActions(person.relationship)"
        :key="action"
        class="button"
        :class="action === 'send' || action === 'accept' ? 'button-primary' : 'button-secondary'"
        type="button"
        :disabled="disabled"
        :aria-busy="pending?.userId === person.user.id && pending.action === action"
        @click="$emit('action', action)"
      >
        {{
          pending?.userId === person.user.id && pending.action === action
            ? 'Сохраняем…'
            : friendshipActionLabels[action]
        }}
      </button>
    </div>
  </article>
</template>
