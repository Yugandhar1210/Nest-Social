import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { transformDto } from 'src/_cores/utils/transform-dto.utils';
import { ResponseNotificationDto } from './dto/response-notification.dto';
import { NotificationGateway } from './notification.gateway';
import { NotificationEntity } from './entities/notification.entity';
import { UserService } from 'src/user/user.service';

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notificationRepository: Repository<NotificationEntity>,
    private readonly userService: UserService,
    private notificationGateway: NotificationGateway,
  ) {}

  async create(
    senderId: string,
    receiverId: string,
    type: INotificationType,
    content: string,
    linkToId?: string,
  ) {
    const sender = await this.userService.findOne(senderId);
    const receiver = await this.userService.findOne(receiverId);

    const notification = this.notificationRepository.create({
      sender,
      receiver,
      type,
      content,
      linkToId: linkToId ?? null,
    });

    const savedNotification =
      await this.notificationRepository.save(notification);

    const populatedNotification = await this.getNotificationWithRelations(
      savedNotification.id,
    );

    if (!populatedNotification) {
      throw new NotFoundException('Notification not found');
    }

    const responseNotificationDto = transformDto(
      ResponseNotificationDto,
      populatedNotification,
    );

    this.notificationGateway.handleNotificationCreate(
      receiver.id,
      responseNotificationDto,
    );
  }

  async findAll(currentUser: IUserPayload, limit: number, cursor: string) {
    const qb = this.notificationRepository
      .createQueryBuilder('notification')
      .leftJoinAndSelect('notification.sender', 'sender')
      .leftJoinAndSelect('notification.receiver', 'receiver')
      .where('receiver.id = :receiverId', { receiverId: currentUser._id });

    if (cursor) {
      qb.andWhere('notification.createdAt < :cursor', {
        cursor: new Date(cursor),
      });
    }

    const notifications = await qb
      .orderBy('notification.createdAt', 'DESC')
      .take(limit + 1)
      .getMany();

    const hasNextPage = notifications.length > limit;
    const items = hasNextPage ? notifications.slice(0, limit) : notifications;

    return {
      items,
      hasNextPage,
      cursor: hasNextPage ? items[items.length - 1].createdAt : null,
    };
  }

  async findOne(id: string) {
    const notification = await this.getNotificationWithRelations(id);

    if (!notification) throw new NotFoundException('Notification not found');

    return notification;
  }

  async markAsRead(id: string) {
    const notification = await this.getNotificationWithRelations(id);

    if (!notification) throw new NotFoundException('Notification not found');

    if (!notification.isRead) {
      notification.isRead = true;
      await this.notificationRepository.save(notification);
    }

    return notification;
  }

  async markAllRead(currentUser: IUserPayload) {
    await this.notificationRepository
      .createQueryBuilder()
      .update(NotificationEntity)
      .set({ isRead: true })
      .where('"receiverId" = :receiverId', { receiverId: currentUser._id })
      .andWhere('isRead = :isRead', { isRead: false })
      .execute();
  }

  private getNotificationWithRelations(id: string) {
    return this.notificationRepository.findOne({
      where: { id },
      relations: ['sender', 'receiver'],
    });
  }
}
