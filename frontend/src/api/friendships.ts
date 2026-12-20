import { ApiError, apiRequest } from './http'
import type {
  Friendship,
  FriendshipAction,
  FriendshipProfile,
  FriendshipRelationship,
  FriendshipUser,
} from '@/types/friendships'

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

function id(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0 && (value as number) <= 2_147_483_647
}

function user(value: unknown): value is FriendshipUser {
  return (
    record(value) &&
    id(value.id) &&
    typeof value.full_name === 'string' &&
    typeof value.email === 'string'
  )
}

function relationship(value: unknown): value is FriendshipRelationship {
  if (!record(value)) return false
  if (value.status === 'none' || value.status === 'self') {
    return value.id === null && value.direction === null
  }
  if (!id(value.id)) return false
  return value.status === 'pending'
    ? value.direction === 'incoming' || value.direction === 'outgoing'
    : (value.status === 'accepted' || value.status === 'rejected') && value.direction === null
}

function unexpected(): never {
  throw new ApiError('Сервер вернул неожиданные данные дружбы.', 502)
}

function publicUser(value: FriendshipUser): FriendshipUser {
  return { id: value.id, full_name: value.full_name, email: value.email }
}

export async function searchFriendshipUser(
  email: string,
  token: string,
  signal?: AbortSignal,
): Promise<FriendshipUser> {
  const query = new URLSearchParams({ email })
  const data = await apiRequest<unknown>(`/friendships/search?${query}`, { token, signal })
  if (!user(data)) unexpected()
  return publicUser(data)
}

export async function getFriendshipProfile(
  userId: number,
  token: string,
  signal?: AbortSignal,
): Promise<FriendshipProfile> {
  const data = await apiRequest<unknown>(`/friendships/users/${userId}`, { token, signal })
  if (
    !record(data) ||
    !record(data.user) ||
    data.user.id !== userId ||
    typeof data.user.full_name !== 'string' ||
    !relationship(data.relationship) ||
    typeof data.can_view_shelf !== 'boolean'
  ) {
    unexpected()
  }
  return {
    user: { id: userId, full_name: data.user.full_name },
    relationship: {
      id: data.relationship.id,
      status: data.relationship.status,
      direction: data.relationship.direction,
    },
    can_view_shelf: data.can_view_shelf,
  }
}

export async function getOwnFriendships(
  viewerId: number,
  token: string,
  signal?: AbortSignal,
): Promise<Friendship[]> {
  const data = await apiRequest<unknown>('/friendships', { token, signal })
  if (!Array.isArray(data)) unexpected()
  return data.map((entry: unknown) => {
    if (
      !record(entry) ||
      !id(entry.id) ||
      !id(entry.sender_id) ||
      !id(entry.receiver_id) ||
      entry.sender_id === entry.receiver_id ||
      (entry.sender_id !== viewerId && entry.receiver_id !== viewerId) ||
      (entry.status !== 'pending' && entry.status !== 'accepted' && entry.status !== 'rejected') ||
      !user(entry.sender) ||
      !user(entry.receiver) ||
      entry.sender.id !== entry.sender_id ||
      entry.receiver.id !== entry.receiver_id
    ) {
      unexpected()
    }
    return {
      id: entry.id,
      sender_id: entry.sender_id,
      receiver_id: entry.receiver_id,
      status: entry.status,
      sender: publicUser(entry.sender),
      receiver: publicUser(entry.receiver),
    }
  })
}

export async function changeFriendship(
  action: FriendshipAction,
  userId: number,
  friendshipId: number | null,
  token: string,
): Promise<void> {
  if (action === 'send') {
    await apiRequest('/friendships', {
      method: 'POST',
      body: { receiver_id: userId },
      token,
    })
    return
  }
  if (!id(friendshipId)) throw new ApiError('Сначала обновите данные дружбы.', 409)
  const removing = action === 'cancel' || action === 'remove'
  await apiRequest(`/friendships/${friendshipId}${removing ? '' : `/${action}`}`, {
    method: removing ? 'DELETE' : 'PATCH',
    token,
  })
}
