import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateGroupConversationDto } from './dto/create-conversation.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { CreatePrivateConversationDto } from './dto/create-private-conversation.dto';
import { ConversationEntity } from './entities/conversation.entity';
import { AddParticipantsDto } from './dto/add-participants.dto';
import { UserService } from 'src/user/user.service';
import { MessageEntity } from 'src/message/entities/message.entity';
import { UserEntity } from 'src/user/entities/user.entity';

@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversationRepository: Repository<ConversationEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepository: Repository<MessageEntity>,
    private readonly userService: UserService,
  ) {}

  async createPrivate(
    createPrivateConversationDto: CreatePrivateConversationDto,
    currentUser: IUserPayload,
  ) {
    const { participantId } = createPrivateConversationDto;
    const currentUserId = currentUser._id;

    const existingConversation = await this.conversationRepository
      .createQueryBuilder('conversation')
      .innerJoin(
        'conversation.participants',
        'currentParticipant',
        'currentParticipant.id = :currentUserId',
        { currentUserId },
      )
      .innerJoin(
        'conversation.participants',
        'targetParticipant',
        'targetParticipant.id = :participantId',
        { participantId },
      )
      .leftJoinAndSelect('conversation.participants', 'participants')
      .leftJoinAndSelect('conversation.groupOwner', 'groupOwner')
      .leftJoinAndSelect('conversation.lastMessage', 'lastMessage')
      .leftJoinAndSelect('lastMessage.sender', 'lastMessageSender')
      .leftJoinAndSelect('lastMessage.seenBy', 'lastMessageSeenBy')
      .where('conversation.isGroup = :isGroup', { isGroup: false })
      .getOne();

    if (existingConversation) {
      return this.toView(existingConversation, currentUserId);
    }

    const [currentUserEntity, participant] = await Promise.all([
      this.userService.findOne(currentUserId),
      this.userService.findOne(participantId),
    ]);

    const conversation = this.conversationRepository.create({
      isGroup: false,
      participants: [currentUserEntity, participant],
    });

    const savedConversation =
      await this.conversationRepository.save(conversation);
    const reloadedConversation = await this.getConversationWithRelations(
      savedConversation.id,
    );

    if (!reloadedConversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.toView(reloadedConversation, currentUserId);
  }

  async createGroup(
    createGroupConversationDto: CreateGroupConversationDto,
    currentUser: IUserPayload,
  ) {
    const { groupAvatar, groupName, participantIds } =
      createGroupConversationDto;
    const currentUserId = currentUser._id;

    const uniqueParticipantIds = Array.from(
      new Set<string>([currentUserId, ...participantIds]),
    );

    const participants = await Promise.all(
      uniqueParticipantIds.map((participantId) =>
        this.userService.findOne(participantId),
      ),
    );

    const conversation = this.conversationRepository.create({
      isGroup: true,
      participants,
      groupName: groupName ?? null,
      groupAvatar: groupAvatar ?? null,
      groupOwner:
        participants.find((user) => user.id === currentUserId) ?? null,
    });

    const savedConversation =
      await this.conversationRepository.save(conversation);
    const reloadedConversation = await this.getConversationWithRelations(
      savedConversation.id,
    );

    if (!reloadedConversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.toView(reloadedConversation, currentUserId);
  }

  async findAll(currentUser: IUserPayload, limit: number, cursor: string) {
    const currentUserId = currentUser._id;

    const qb = this.conversationRepository
      .createQueryBuilder('conversation')
      .innerJoin(
        'conversation.participants',
        'currentParticipant',
        'currentParticipant.id = :currentUserId',
        { currentUserId },
      )
      .leftJoinAndSelect('conversation.participants', 'participants')
      .leftJoinAndSelect('conversation.groupOwner', 'groupOwner')
      .leftJoinAndSelect('conversation.lastMessage', 'lastMessage')
      .leftJoinAndSelect('lastMessage.sender', 'lastMessageSender')
      .leftJoinAndSelect('lastMessage.seenBy', 'lastMessageSeenBy')
      .orderBy('conversation.lastMessageAt', 'DESC', 'NULLS LAST')
      .addOrderBy('conversation.updatedAt', 'DESC');

    if (cursor) {
      qb.andWhere('conversation.lastMessageAt < :cursor', {
        cursor: new Date(cursor),
      });
    }

    const conversations = await qb.take(limit + 1).getMany();
    const hasNextPage = conversations.length > limit;
    const sliced = hasNextPage ? conversations.slice(0, limit) : conversations;

    const items = sliced.map((conversation) =>
      this.toView(conversation, currentUserId),
    );

    const cursorValue = hasNextPage
      ? (sliced[sliced.length - 1].updatedAt ?? null)
      : null;

    return {
      items,
      hasNextPage,
      cursor: cursorValue,
    };
  }

  async findOne(id: string, currentUser?: IUserPayload) {
    const conversation = await this.getConversationWithRelations(id);

    if (!conversation) throw new NotFoundException('Conversation not found');

    return this.toView(conversation, currentUser?._id);
  }

  async update(
    id: string,
    updateConversationDto: UpdateConversationDto,
    currentUser: IUserPayload,
  ) {
    const conversation = await this.getConversationWithRelations(id);
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (
      conversation.groupOwner &&
      conversation.groupOwner.id !== currentUser._id
    ) {
      throw new ForbiddenException();
    }

    const { groupName, groupAvatar } = updateConversationDto;

    if (typeof groupName !== 'undefined') {
      conversation.groupName = groupName;
    }

    if (typeof groupAvatar !== 'undefined') {
      conversation.groupAvatar = groupAvatar;
    }

    await this.conversationRepository.save(conversation);

    const reloadedConversation = await this.getConversationWithRelations(id);
    if (!reloadedConversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.toView(reloadedConversation, currentUser._id);
  }

  async addParticipants(
    id: string,
    addParticipantsDto: AddParticipantsDto,
    currentUser: IUserPayload,
  ) {
    const conversation = await this.getConversationWithRelations(id);
    if (!conversation || !conversation.isGroup) {
      throw new NotFoundException('Conversation not found');
    }

    if (
      !conversation.groupOwner ||
      conversation.groupOwner.id !== currentUser._id
    ) {
      throw new ForbiddenException();
    }

    const existingIds = new Set(conversation.participants.map((p) => p.id));
    const newParticipants: UserEntity[] = [];

    for (const participantId of addParticipantsDto.participantIds) {
      if (!existingIds.has(participantId)) {
        const user = await this.userService.findOne(participantId);
        newParticipants.push(user);
        existingIds.add(user.id);
      }
    }

    conversation.participants = [
      ...conversation.participants,
      ...newParticipants,
    ];
    await this.conversationRepository.save(conversation);

    const reloadedConversation = await this.getConversationWithRelations(id);
    if (!reloadedConversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.toView(reloadedConversation, currentUser._id);
  }

  async removeParticipants(
    id: string,
    removeParticipantsDto: AddParticipantsDto,
    currentUser: IUserPayload,
  ) {
    const conversation = await this.getConversationWithRelations(id);
    if (!conversation || !conversation.isGroup) {
      throw new NotFoundException('Conversation not found');
    }

    if (
      !conversation.groupOwner ||
      conversation.groupOwner.id !== currentUser._id
    ) {
      throw new ForbiddenException();
    }

    if (removeParticipantsDto.participantIds.includes(currentUser._id)) {
      throw new BadRequestException('Cannot remove owner');
    }

    const removalSet = new Set(removeParticipantsDto.participantIds);
    conversation.participants = conversation.participants.filter(
      (participant) => !removalSet.has(participant.id),
    );

    await this.conversationRepository.save(conversation);

    const reloadedConversation = await this.getConversationWithRelations(id);
    if (!reloadedConversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.toView(reloadedConversation, currentUser._id);
  }

  async remove(id: string, currentUser: IUserPayload) {
    const conversation = await this.conversationRepository.findOne({
      where: { id },
      relations: ['participants', 'groupOwner'],
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const isParticipant = conversation.participants.some(
      (participant) => participant.id === currentUser._id,
    );

    if (!isParticipant) {
      throw new ForbiddenException();
    }

    if (
      conversation.isGroup &&
      conversation.groupOwner &&
      conversation.groupOwner.id !== currentUser._id
    ) {
      throw new ForbiddenException();
    }

    await this.conversationRepository.remove(conversation);
  }

  async updateLastMessage(id: string, messageId: string) {
    const conversation = await this.conversationRepository.findOne({
      where: { id },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const message = await this.messageRepository.findOne({
      where: { id: messageId },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    conversation.lastMessage = message;
    conversation.lastMessageAt = message.createdAt;

    await this.conversationRepository.save(conversation);
  }

  private async getConversationWithRelations(id: string) {
    return this.conversationRepository.findOne({
      where: { id },
      relations: [
        'participants',
        'groupOwner',
        'lastMessage',
        'lastMessage.sender',
        'lastMessage.seenBy',
      ],
    });
  }

  private toView(
    conversation: ConversationEntity,
    currentUserId?: string,
  ): ConversationEntity & { isLastMessageSeen: boolean } {
    const seenByIds =
      conversation.lastMessage?.seenBy?.map((user) => user.id) ?? [];

    const isLastMessageSeen = currentUserId
      ? !conversation.lastMessage || seenByIds.includes(currentUserId)
      : false;

    return Object.assign({}, conversation, { isLastMessageSeen });
  }
}
