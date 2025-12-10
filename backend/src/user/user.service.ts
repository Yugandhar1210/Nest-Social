import { Injectable, NotFoundException } from '@nestjs/common';
import { UpdateUserDto } from './dto/update-user.dto';
import { UploadMediaDto } from 'src/_cores/globals/dtos';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity';
import { FriendRequestEntity } from 'src/friend/entities/friend-request.entity';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(FriendRequestEntity)
    private readonly friendRequestRepository: Repository<FriendRequestEntity>,
  ) {}

  async findAll(
    currentUser: IUserPayload,
    q: string,
    limit: number,
    cursor: string,
  ) {
    const currentUserId = currentUser._id;
    const currentUserEntity = await this.userRepository.findOne({
      where: { id: currentUserId, isActive: true },
      relations: ['friends'],
    });

    if (!currentUserEntity) {
      throw new NotFoundException('User not found');
    }

    const friendIdValues: string[] = (currentUserEntity.friends ?? [])
      .map((friend) => friend?.id)
      .filter((id): id is string => typeof id === 'string');

    const friendIds = new Set<string>(friendIdValues);

    const sentRequests = await this.friendRequestRepository.find({
      where: {
        sender: { id: currentUserId },
        status: 'pending',
      },
      relations: ['receiver'],
    });

    const sentRequestReceiverIdValues: string[] = sentRequests
      .map((req) => req.receiver?.id)
      .filter((id): id is string => typeof id === 'string');

    const sentRequestReceiverIds = new Set<string>(sentRequestReceiverIdValues);

    const qb = this.userRepository
      .createQueryBuilder('user')
      .where('user.isActive = :isActive', { isActive: true });

    if (q) {
      qb.andWhere(
        '(LOWER(user.name) LIKE LOWER(:search) OR LOWER(user.email) LIKE LOWER(:search))',
        { search: `%${q}%` },
      );
    }

    if (cursor) {
      qb.andWhere('user.email > :cursor', { cursor });
    }

    qb.orderBy('user.email', 'ASC').take(limit + 1);

    const users = await qb.getMany();
    const hasNextPage = users.length > limit;
    const slicedUsers = hasNextPage ? users.slice(0, limit) : users;

    const items = slicedUsers.map((user) => {
      const userId: string = user?.id ?? '';
      return {
        ...user,
        isFriend: friendIds.has(userId),
        isSentFriendRequest: sentRequestReceiverIds.has(userId),
      };
    });

    return {
      items,
      hasNextPage,
      cursor: hasNextPage ? slicedUsers[slicedUsers.length - 1].email : null,
    };
  }

  async getCurrentUser(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId, isActive: true },
      relations: ['friends'],
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findOne(id: string) {
    const user = await this.userRepository.findOne({
      where: { id, isActive: true },
      relations: ['friends'],
    });
    if (!user) {
      throw new NotFoundException('User does not exist');
    }
    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const user = await this.userRepository.preload({
      id,
      ...updateUserDto,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.userRepository.save(user);
    return this.findOne(id);
  }

  async remove(id: string) {
    const result = await this.userRepository.update(
      { id },
      { isActive: false },
    );
    if (!result.affected) {
      throw new NotFoundException('User not found');
    }
  }

  async uploadAvatar(
    uploadMediaDto: UploadMediaDto,
    currentUser: IUserPayload,
  ) {
    const currentUserId = currentUser._id;
    const user = await this.userRepository.findOne({
      where: { id: currentUserId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.avatar = uploadMediaDto;
    await this.userRepository.save(user);
    const userId: string = user.id;
    return this.findOne(userId);
  }

  async uploadCoverPhoto(
    uploadMediaDto: UploadMediaDto,
    currentUser: IUserPayload,
  ) {
    const currentUserId = currentUser._id;
    const user = await this.userRepository.findOne({
      where: { id: currentUserId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.coverPhoto = uploadMediaDto;
    await this.userRepository.save(user);
    const userId: string = user.id;
    return this.findOne(userId);
  }

  async addFriend(userId: string, friendId: string) {
    await this.userRepository
      .createQueryBuilder()
      .relation(UserEntity, 'friends')
      .of(userId)
      .add(friendId);
  }

  async getFriends(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['friends'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user.friends ?? [];
  }

  async checkIsFriend(userId: string, friendId: string): Promise<boolean> {
    const exists = await this.userRepository
      .createQueryBuilder('user')
      .leftJoin('user.friends', 'friend')
      .where('user.id = :userId', { userId })
      .andWhere('friend.id = :friendId', { friendId })
      .getOne();

    return Boolean(exists);
  }

  async removeFriend(userId: string, friendId: string): Promise<void> {
    await this.userRepository
      .createQueryBuilder()
      .relation(UserEntity, 'friends')
      .of(userId)
      .remove(friendId);
  }
}
