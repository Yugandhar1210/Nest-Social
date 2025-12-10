import { IsNotEmpty, IsUUID } from 'class-validator';

export class CreatePrivateConversationDto {
  @IsNotEmpty()
  @IsUUID()
  participantId: string;
}
