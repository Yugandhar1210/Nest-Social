import { IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CreateCommentDto {
  @IsNotEmpty()
  @IsUUID()
  postId: string;
  @IsOptional()
  @IsUUID()
  parentCommentId: string | null;
  @IsOptional()
  @IsUUID()
  replyToUserId: string | null;
  @IsNotEmpty()
  content: string;
}
