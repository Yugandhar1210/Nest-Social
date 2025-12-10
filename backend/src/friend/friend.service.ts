import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserService } from 'src/user/user.service';
import { FriendGateway } from './friend.gateway';
import { transformDto } from 'src/_cores/utils/transform-dto.utils';
import { ResponseFriendRequestDto } from './dto/response-request-friend.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { FriendRequestEntity } from './entities/friend-request.entity';
import { UserEntity } from 'src/user/entities/user.entity';

@Injectable()
export class FriendService {
  constructor(
    @InjectRepository(FriendRequestEntity)
    private readonly friendRequestRepository: Repository<FriendRequestEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private userService: UserService,
    private friendGateway: FriendGateway,
  ) {}

  async create(currentUser: IUserPayload, receiverId: string) {
    const currentUserId: string = currentUser._id;
    // receiver user exist
    const receiver = await this.userService.findOne(receiverId);
    const receiverIdValue: string = receiver.id;
    // Prevent send a request to yourself
    if (currentUserId === receiverIdValue)
      throw new BadRequestException('Cannot send a friend request to yourself');

    const existingFriendRequest = await this.friendRequestRepository.findOne({
      where: [
        {
          sender: { id: currentUserId },
          receiver: { id: receiverIdValue },
          status: In(['pending', 'accept']),
        },
        {
          sender: { id: receiverIdValue },
          receiver: { id: currentUserId },
          status: In(['pending', 'accept']),
        },
      ],
      relations: ['sender', 'receiver'],
    });

    if (existingFriendRequest)
      throw new BadRequestException(
        'This user already sent request to you, please accept that',
      );

    const sender = await this.userRepository.findOne({
      where: { id: currentUserId },
    });

    if (!sender) {
      throw new NotFoundException('Sender not found');
    }

    const friendRequest = this.friendRequestRepository.create({
      sender,
      receiver,
      status: 'pending',
    });

    const savedFriendRequest =
      await this.friendRequestRepository.save(friendRequest);

    const savedFriendRequestId: string = savedFriendRequest.id;
    const populatedFriendRequest = await this.findOne(savedFriendRequestId);

    const responseFriendRequestDto = transformDto(
      ResponseFriendRequestDto,
      populatedFriendRequest,
    );

    this.friendGateway.handleSendFriendRequest(
      receiverIdValue,
      responseFriendRequestDto,
    );
  }

  async unFriend(currentUser: IUserPayload, friendId: string) {
    const currentUserId: string = currentUser._id;
    const friend = await this.userService.findOne(friendId);
    if (!friend) {
      throw new NotFoundException('User not found');
    }
    const friendIdValue: string = friend.id;

    if (currentUserId === friendIdValue) {
      throw new BadRequestException('You cannot unfriend yourself');
    }

    const isFriend = await this.userService.checkIsFriend(
      currentUserId,
      friendIdValue,
    );

    if (!isFriend) {
      throw new BadRequestException('You are not friends');
    }

    // Remove Friend both side
    await this.userService.removeFriend(currentUserId, friendIdValue);
    await this.userService.removeFriend(friendIdValue, currentUserId);

    await this.friendRequestRepository
      .createQueryBuilder()
      .delete()
      .where(
        'status = :status AND (("senderId" = :sender1 AND "receiverId" = :receiver1) OR ("senderId" = :sender2 AND "receiverId" = :receiver2))',
        {
          status: 'accept',
          sender1: currentUserId,
          receiver1: friendIdValue,
          sender2: friendIdValue,
          receiver2: currentUserId,
        },
      )
      .execute();

    this.friendGateway.handleUnfriend(friendIdValue, currentUserId);
  }

  async acceptFriendRequest(
    currentUser: IUserPayload,
    friendRequestId: string,
  ) {
    const currentUserId: string = currentUser._id;
    const friendRequest = await this.friendRequestRepository.findOne({
      where: { id: friendRequestId },
      relations: ['sender', 'receiver'],
    });

    if (!friendRequest) {
      throw new NotFoundException('Friend request not found');
    }

    if (friendRequest.status !== 'pending') {
      throw new BadRequestException('Request already handled');
    }

    const receiverId = friendRequest.receiver?.id;
    if (typeof receiverId !== 'string') {
      throw new BadRequestException(
        'Friend request receiver identifier is invalid',
      );
    }
    const receiverIdValue: string = receiverId;
    if (currentUserId !== receiverIdValue) {
      throw new ForbiddenException();
    }

    friendRequest.status = 'accept';
    await this.friendRequestRepository.save(friendRequest);

    const senderId = friendRequest.sender?.id;
    if (typeof senderId !== 'string') {
      throw new BadRequestException(
        'Friend request sender identifier is invalid',
      );
    }
    const senderIdValue: string = senderId;

    await this.userService.addFriend(senderIdValue, receiverIdValue);

    await this.userService.addFriend(receiverIdValue, senderIdValue);

    // FE: filter out the _id => friendsPending
    // FE: push { } to => myFriends

    // Sender: John -> send request Receiver: Thomas
    // Logged: Thomas -> accept

    const responseFriendRequestDto = transformDto(
      ResponseFriendRequestDto,
      friendRequest,
    );

    // this.friendGateway.handleAcceptRequest({
    //   friendRequestId,
    //   _id: friendRequest.sender._id.toString(),
    //   name: friendRequest.sender.name,
    //   avatarUrl: responseFriendRequestDto.senderAvatarUrl,
    // });

    this.friendGateway.handleAcceptRequest(
      senderIdValue,
      responseFriendRequestDto,
      currentUserId,
    );
  }

  async rejectFriendRequest(
    currentUser: IUserPayload,
    friendRequestId: string,
  ) {
    const currentUserId: string = currentUser._id;
    const friendRequest = await this.friendRequestRepository.findOne({
      where: { id: friendRequestId },
      relations: ['sender', 'receiver'],
    });

    if (!friendRequest) {
      throw new NotFoundException('Friend request not found');
    }

    if (friendRequest.status !== 'pending') {
      throw new BadRequestException('Request already handled');
    }

    const receiverId = friendRequest.receiver?.id;
    if (typeof receiverId !== 'string') {
      throw new BadRequestException(
        'Friend request receiver identifier is invalid',
      );
    }
    const receiverIdValue = receiverId;
    if (currentUserId !== receiverIdValue) {
      throw new ForbiddenException();
    }

    friendRequest.status = 'reject';
    await this.friendRequestRepository.save(friendRequest);

    const senderId = friendRequest.sender?.id;
    if (typeof senderId !== 'string') {
      throw new BadRequestException(
        'Friend request sender identifier is invalid',
      );
    }
    const senderIdValue = senderId;

    const friendRequestIdValue = friendRequest.id;
    if (typeof friendRequestIdValue !== 'string') {
      throw new BadRequestException('Friend request identifier is invalid');
    }

    this.friendGateway.handleRejectRequest(
      senderIdValue,
      friendRequestIdValue,
      currentUserId,
    );
  }

  async findOne(id: string) {
    const friend = await this.friendRequestRepository.findOne({
      where: { id },
      relations: ['sender', 'receiver'],
    });

    if (!friend) throw new NotFoundException('Friend request not found');

    return friend;
  }

  getCurrentRequestPending(currentUser: IUserPayload) {
    const currentUserId: string = currentUser._id;
    return this.friendRequestRepository.find({
      where: {
        receiver: { id: currentUserId },
        status: 'pending',
      },
      relations: ['sender', 'receiver'],
    });
  }

  getCurrentFriends(currentUser: IUserPayload) {
    const currentUserId: string = currentUser._id;
    return this.userService.getFriends(currentUserId);
  }

  async remove(currentUser: IUserPayload, receiverId: string) {
    const currentUserId: string = currentUser._id;
    const receiver = await this.userService.findOne(receiverId);
    const receiverIdValue: string = receiver.id;

    const friendRequest = await this.friendRequestRepository.findOne({
      where: {
        sender: { id: currentUserId },
        receiver: { id: receiverIdValue },
        status: 'pending',
      },
      relations: ['sender', 'receiver'],
    });

    if (!friendRequest)
      throw new NotFoundException('Friend request does not exist');

    await this.friendRequestRepository.delete(friendRequest.id);

    const senderIdValue: string = friendRequest.sender.id;
    const friendRequestIdValue: string = friendRequest.id;

    this.friendGateway.handleCancelRequest(
      receiverIdValue,
      senderIdValue,
      friendRequestIdValue,
    );
  }
}
