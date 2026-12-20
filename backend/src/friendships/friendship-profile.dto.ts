import { ApiProperty } from '@nestjs/swagger';
import { FriendshipStatus } from './friendship.model';

class PublicProfileDto {
  @ApiProperty({ example: 2 })
  id: number;

  @ApiProperty({ example: 'Тестовый пользователь' })
  full_name: string;
}

class ProfileRelationshipDto {
  @ApiProperty({
    description:
      'ID записи для принятия, отклонения или удаления заявки/дружбы',
    type: 'integer',
    nullable: true,
    example: 1,
  })
  id: number | null;

  @ApiProperty({
    description: 'self — свой профиль; none — отношений нет',
    enum: ['self', 'none', ...Object.values(FriendshipStatus)],
    example: FriendshipStatus.PENDING,
  })
  status: FriendshipStatus | 'self' | 'none';

  @ApiProperty({
    description:
      'Направление ожидающей заявки относительно текущего пользователя',
    type: 'string',
    enum: ['incoming', 'outgoing'],
    nullable: true,
    example: 'incoming',
  })
  direction: 'incoming' | 'outgoing' | null;
}

export class FriendshipProfileDto {
  @ApiProperty({ type: PublicProfileDto })
  user: PublicProfileDto;

  @ApiProperty({ type: ProfileRelationshipDto })
  relationship: ProfileRelationshipDto;

  @ApiProperty({
    description: 'Полка доступна владельцу или принятому другу',
    example: false,
  })
  can_view_shelf: boolean;
}
