import { IsIn, IsNotEmpty, IsUUID } from 'class-validator';
import { REACTION_TYPES } from 'src/_cores/globals/constants';

export class AddReactionDto {
  @IsNotEmpty()
  @IsUUID()
  postId: string;
  @IsIn(REACTION_TYPES)
  type: IReactionType;
}
