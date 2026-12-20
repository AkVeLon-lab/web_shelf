import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class CreateFriendshipDto {
  @ApiProperty({
    description: 'ID пользователя, которому направляется заявка',
    example: 2,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  receiver_id: number;
}
