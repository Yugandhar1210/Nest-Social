import { Injectable, NotFoundException } from '@nestjs/common';
import { AddReactionDto } from 'src/post/dto/add-reaction.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReactionEntity } from './entities/reaction.entity';
import { PostEntity } from 'src/post/entities/post.entity';
import { UserEntity } from 'src/user/entities/user.entity';

@Injectable()
export class ReactionService {
  constructor(
    @InjectRepository(ReactionEntity)
    private readonly reactionRepository: Repository<ReactionEntity>,
    @InjectRepository(PostEntity)
    private readonly postRepository: Repository<PostEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async create(createReactionDto: AddReactionDto, currentUser: IUserPayload) {
    const post = await this.postRepository.findOne({
      where: { id: createReactionDto.postId },
    });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const currentUserId = String(currentUser._id);
    const user = await this.userRepository.findOne({
      where: { id: currentUserId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const reaction = this.reactionRepository.create({
      post,
      type: createReactionDto.type,
      user,
    });

    return this.reactionRepository.save(reaction);
  }

  findAll() {
    return `This action returns all reaction`;
  }

  findExisting(postId: string, userId: string) {
    const postIdValue = String(postId);
    const userIdValue = String(userId);
    return this.reactionRepository.findOne({
      where: {
        post: { id: postIdValue },
        user: { id: userIdValue },
      },
      relations: ['post', 'user'],
    });
  }

  findOne(id: number) {
    return `This action returns a #${id} reaction`;
  }

  async update(id: string, type: IReactionType) {
    const reaction = await this.reactionRepository.findOne({ where: { id } });
    if (!reaction) {
      throw new NotFoundException('Reaction not found');
    }

    reaction.type = type;
    return this.reactionRepository.save(reaction);
  }

  async remove(id: string) {
    const result = await this.reactionRepository.delete(id);
    if (!result.affected) throw new NotFoundException('Reaction not found');
  }

  async delete(postId: string, userId: string) {
    const postIdValue = String(postId);
    const userIdValue = String(userId);
    const existing = await this.findExisting(postIdValue, userIdValue);
    if (!existing) {
      return null;
    }

    await this.reactionRepository.remove(existing);
    return existing;
  }

  findPostReaction(postId: string) {
    const postIdValue = String(postId);
    return this.reactionRepository.find({
      where: { post: { id: postIdValue } },
      relations: ['user', 'post'],
      order: { createdAt: 'DESC' },
    });
  }
}
