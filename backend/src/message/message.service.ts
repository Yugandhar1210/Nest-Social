import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UpdateMessageDto } from './dto/update-message.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { MessageEntity } from './entities/message.entity';
import { ConversationEntity } from 'src/conversation/entities/conversation.entity';
import { UserService } from 'src/user/user.service';
import { MessageGateway } from './message.gateway';
import { plainToInstance } from 'class-transformer';
import { ResponseMessageDto } from './dto/response-message.dto';
import { ResponseUserDto } from 'src/user/dto/response-user.dto';

@Injectable()
export class MessageService {
  constructor(
    @InjectRepository(MessageEntity)
    private readonly messageRepository: Repository<MessageEntity>,
    @InjectRepository(ConversationEntity)
    private readonly conversationRepository: Repository<ConversationEntity>,
    private readonly userService: UserService,
    private readonly messageGateway: MessageGateway,
  ) {}

  async getAllMessages(conversationId: string, limit: number, cursor: string) {
    const where: Record<string, any> = {
      conversation: { id: conversationId },
      isDelete: false,
    };

    if (cursor) {
      where.createdAt = LessThan(new Date(cursor));
    }

    const messages = await this.messageRepository.find({
      where,
      relations: ['sender', 'seenBy', 'conversation'],
      order: { createdAt: 'DESC' },
      take: limit + 1,
    });

    const hasNextPage = messages.length > limit;
    const items = hasNextPage ? messages.slice(0, limit) : messages;

    return {
      items,
      hasNextPage,
      cursor: hasNextPage ? items[items.length - 1].createdAt : null,
    };
  }

  getAllMessagesV2(conversationId: string, limit: number, cursor: string) {
    return this.getAllMessages(conversationId, limit, cursor);
  }

  async findOne(id: string) {
    const message = await this.getMessageWithRelationsOrFail(id);

    if (message.isDelete) {
      throw new NotFoundException('Message not found');
    }

    return message;
  }

  async sendMessage(
    conversationId: string,
    sendMessageDto: SendMessageDto,
    currentUser: IUserPayload,
  ) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: ['participants'],
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const isParticipant = conversation.participants.some(
      (participant) => participant.id === currentUser._id,
    );

    if (!isParticipant) {
      throw new ForbiddenException('You are not part of this conversation');
    }

    const sender = await this.userService.findOne(currentUser._id);

    const message = this.messageRepository.create({
      conversation,
      sender,
      text: sendMessageDto.text ?? null,
      mediaFiles: sendMessageDto.mediaFiles ?? null,
      seenBy: [sender],
    });

    const savedMessage = await this.messageRepository.save(message);

    await this.conversationRepository.save({
      id: conversation.id,
      lastMessage: savedMessage,
      lastMessageAt: savedMessage.createdAt,
    });

    const newMessage = await this.getMessageWithRelationsOrFail(
      savedMessage.id,
    );

    const responseMessage = plainToInstance(ResponseMessageDto, newMessage, {
      excludeExtraneousValues: true,
    });

    this.messageGateway.handleNewMessage(conversationId, responseMessage);

    return newMessage;
  }

  async update(
    id: string,
    updateMessageDto: UpdateMessageDto,
    currentUser: IUserPayload,
  ) {
    const message = await this.findOne(id);

    if (message.sender.id !== currentUser._id) {
      throw new ForbiddenException();
    }

    if (typeof updateMessageDto.text !== 'undefined') {
      message.text = updateMessageDto.text;
    }

    if (typeof updateMessageDto.mediaFiles !== 'undefined') {
      message.mediaFiles = updateMessageDto.mediaFiles;
    }

    await this.messageRepository.save(message);

    const updatedMessage = await this.getMessageWithRelationsOrFail(id);

    const responseMessage = plainToInstance(
      ResponseMessageDto,
      updatedMessage,
      {
        excludeExtraneousValues: true,
      },
    );

    this.messageGateway.handleUpdateMessage(
      updatedMessage.conversation.id,
      responseMessage,
    );

    return updatedMessage;
  }

  async remove(id: string, currentUser: IUserPayload) {
    const message = await this.findOne(id);

    if (message.sender.id !== currentUser._id) {
      throw new ForbiddenException();
    }

    message.isDelete = true;
    await this.messageRepository.save(message);

    this.messageGateway.handleRemoveMessage(
      message.conversation.id,
      message.id,
    );

    return message;
  }

  async markSeenMessage(id: string, currentUser: IUserPayload) {
    const message = await this.messageRepository.findOne({
      where: { id },
      relations: ['seenBy', 'conversation'],
    });

    if (!message || message.isDelete) {
      throw new NotFoundException('Message not found');
    }

    const alreadySeen = message.seenBy.some(
      (user) => user.id === currentUser._id,
    );

    if (alreadySeen) {
      return message;
    }

    const user = await this.userService.findOne(currentUser._id);
    message.seenBy = [...message.seenBy, user];

    await this.messageRepository.save(message);

    const responseUserDto = plainToInstance(ResponseUserDto, user, {
      excludeExtraneousValues: true,
    });

    this.messageGateway.handleSeenMessage(message.conversation.id, message.id, {
      seenById: responseUserDto._id,
      seenByName: responseUserDto.name,
      seenByAvatarUrl: responseUserDto.avatarUrl,
    });

    return message;
  }

  private async getMessageWithRelationsOrFail(id: string) {
    const message = await this.messageRepository.findOne({
      where: { id },
      relations: ['sender', 'seenBy', 'conversation'],
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    return message;
  }
}
