import type {
  Friendship,
  FriendshipAction,
  FriendshipPerson,
  FriendshipRelationship,
  FriendsSection,
} from '@/types/friendships'

export function friendshipPerson(entry: Friendship, viewerId: number): FriendshipPerson {
  return {
    user: entry.sender_id === viewerId ? entry.receiver : entry.sender,
    relationship: {
      id: entry.id,
      status: entry.status,
      direction:
        entry.status === 'pending'
          ? entry.sender_id === viewerId
            ? 'outgoing'
            : 'incoming'
          : null,
    },
  }
}

export function friendshipSection(person: FriendshipPerson): FriendsSection {
  return person.relationship.status === 'pending'
    ? person.relationship.direction === 'incoming'
      ? 'incoming'
      : 'outgoing'
    : person.relationship.status === 'accepted'
      ? 'accepted'
      : 'rejected'
}

export function friendshipActions(relation: FriendshipRelationship): FriendshipAction[] {
  switch (relation.status) {
    case 'none':
    case 'rejected':
      return ['send']
    case 'accepted':
      return ['remove']
    case 'pending':
      return relation.direction === 'incoming' ? ['accept', 'reject'] : ['cancel']
    default:
      return []
  }
}

export function friendshipStatus(relation: FriendshipRelationship): string {
  switch (relation.status) {
    case 'self':
      return 'Это вы'
    case 'none':
      return 'Вы ещё не друзья'
    case 'accepted':
      return 'Вы друзья'
    case 'rejected':
      return 'Заявка отклонена. Можно отправить новую.'
    case 'pending':
      return relation.direction === 'incoming'
        ? 'Хочет добавить вас в друзья'
        : 'Ваша заявка ожидает ответа'
  }
}

export const friendshipActionLabels: Record<FriendshipAction, string> = {
  send: 'Добавить в друзья',
  accept: 'Принять',
  reject: 'Отклонить',
  cancel: 'Отменить заявку',
  remove: 'Удалить из друзей',
}

export const friendshipSuccessMessages: Record<FriendshipAction, string> = {
  send: 'Заявка в друзья отправлена.',
  accept: 'Заявка принята. Вы теперь друзья.',
  reject: 'Заявка отклонена.',
  cancel: 'Заявка отменена.',
  remove: 'Дружба удалена. Существующие договорённости сохранены.',
}
