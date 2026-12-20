export type FriendshipStatus = 'pending' | 'accepted' | 'rejected'
export type FriendshipAction = 'send' | 'accept' | 'reject' | 'cancel' | 'remove'
export type FriendsSection = 'accepted' | 'incoming' | 'outgoing' | 'rejected'

export interface FriendshipUser {
  id: number
  full_name: string
  email: string
}

export interface Friendship {
  id: number
  sender_id: number
  receiver_id: number
  status: FriendshipStatus
  sender: FriendshipUser
  receiver: FriendshipUser
}

export interface FriendshipRelationship {
  id: number | null
  status: FriendshipStatus | 'none' | 'self'
  direction: 'incoming' | 'outgoing' | null
}

export interface FriendshipProfile {
  user: Pick<FriendshipUser, 'id' | 'full_name'>
  relationship: FriendshipRelationship
  can_view_shelf: boolean
}

export interface FriendshipPerson {
  user: FriendshipUser
  relationship: FriendshipRelationship
}

export interface PendingFriendshipAction {
  userId: number
  action: FriendshipAction
}
