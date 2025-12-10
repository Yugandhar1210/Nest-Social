import { IsArray, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';
import { MediaType } from 'src/_cores/globals/class';

export class CreateGroupConversationDto {
  @IsArray()
  @IsUUID('4', { each: true })
  participantIds: string[];
  @IsOptional()
  groupAvatar: MediaType;
  @IsNotEmpty()
  groupName: string;
}
