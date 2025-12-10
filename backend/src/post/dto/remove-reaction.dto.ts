import { IsNotEmpty, IsUUID } from 'class-validator';

export class RemoveReactionDto {
  @IsNotEmpty()
  @IsUUID()
  postId: string;
}
