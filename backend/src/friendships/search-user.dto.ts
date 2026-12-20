import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, MaxLength } from 'class-validator';

export class SearchUserDto {
  @ApiProperty({
    description: 'Полный email пользователя; поиск по точному совпадению',
    example: 'friend@example.com',
    format: 'email',
    maxLength: 150,
  })
  @IsEmail()
  @MaxLength(150)
  email: string;
}
