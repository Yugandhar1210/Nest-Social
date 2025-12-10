import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { UploadMediaDto } from 'src/_cores/globals/dtos';
import { ReactionService } from 'src/reaction/reaction.service';
import { UserService } from 'src/user/user.service';
import { AddReactionDto } from './dto/add-reaction.dto';
import { CreatePostDto } from './dto/create-post.dto';
import { DeleteMediaDto } from './dto/delete-media.dto';
import { RemoveReactionDto } from './dto/remove-reaction.dto';
import { ResponsePostReactionDto } from './dto/response-post-reaction.dto';
import { ResponsePostDto } from './dto/response-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostGateway } from './post.gateway';
import { PostEntity } from './entities/post.entity';

@Injectable()
export class PostService {
  constructor(
    @InjectRepository(PostEntity)
    private readonly postRepository: Repository<PostEntity>,
    private reactionService: ReactionService,
    private userService: UserService,
    private postGateway: PostGateway,
  ) {}

  async create(createPostDto: CreatePostDto, currentUser: IUserPayload) {
    const currentUserId = currentUser._id;
    const author = await this.userService.findOne(currentUserId);
    if (!author) {
      throw new NotFoundException('Author not found');
    }

    const newPost = this.postRepository.create({
      ...createPostDto,
      author,
    });

    const savedPost = await this.postRepository.save(newPost);
    const savedPostId: string = savedPost.id;

    const post = await this.findOne(savedPostId);

    const responsePost = plainToInstance(ResponsePostDto, post, {
      excludeExtraneousValues: true,
    });

    this.postGateway.handlePostCreate(responsePost);

    return post;
  }

  async uploadMedia(id: string, uploadMediaDtos: UploadMediaDto[]) {
    const post = await this.postRepository.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');

    const mediaFiles = post.mediaFiles ?? [];
    uploadMediaDtos.forEach((mediaDto) => {
      mediaFiles.push(mediaDto);
    });

    post.mediaFiles = mediaFiles;

    await this.postRepository.save(post);

    const updatedPost = await this.findOne(id);

    const responsePost = plainToInstance(ResponsePostDto, updatedPost, {
      excludeExtraneousValues: true,
    });

    this.postGateway.handleUploadMedia(id, responsePost.mediaFiles);
    return updatedPost;
  }

  async replaceMedia(id: string, uploadMediaDtos: UploadMediaDto[]) {
    const post = await this.postRepository.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');

    post.mediaFiles = [...uploadMediaDtos];

    await this.postRepository.save(post);

    const savedPost = await this.findOne(id);

    const responsePost = plainToInstance(ResponsePostDto, savedPost, {
      excludeExtraneousValues: true,
    });

    this.postGateway.handleReplaceMedia(id, responsePost.mediaFiles);
    return savedPost;
  }

  async removeMedia(id: string, deleteMediaDto: DeleteMediaDto) {
    const post = await this.postRepository.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');

    const mediaFiles = post.mediaFiles ?? [];
    post.mediaFiles = mediaFiles.filter(
      (mediaFile) => mediaFile.public_id !== deleteMediaDto.mediaId,
    );

    await this.postRepository.save(post);

    this.postGateway.handleRemoveMedia(id, deleteMediaDto.mediaId);
    return this.findOne(id);
  }

  async findAll(currentUser: IUserPayload, limit: number, cursor: string) {
    const currentUserId = currentUser._id;
    const user = await this.userService.findOne(currentUserId);
    const friendIds = (user.friends ?? [])
      .map((fr) => fr?.id)
      .filter((id): id is string => typeof id === 'string');

    const qb = this.postRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author')
      .where('post.privacy = :publicPrivacy', { publicPrivacy: 'public' });

    if (friendIds.length > 0) {
      qb.orWhere(
        new Brackets((qbInner) => {
          qbInner
            .where('post.privacy = :friendsPrivacy', {
              friendsPrivacy: 'friends',
            })
            .andWhere('author.id IN (:...friendIds)', { friendIds });
        }),
      );
    }

    qb.orWhere(
      new Brackets((qbInner) => {
        qbInner
          .where('post.privacy = :privatePrivacy', {
            privatePrivacy: 'private',
          })
          .andWhere('author.id = :currentUserId', {
            currentUserId,
          });
      }),
    );

    if (cursor) {
      qb.andWhere('post.createdAt < :cursor', {
        cursor: new Date(cursor),
      });
    }

    const posts = await qb
      .orderBy('post.createdAt', 'DESC')
      .take(limit + 1)
      .getMany();

    const hasNextPage = posts.length > limit;
    const items = hasNextPage ? posts.slice(0, limit) : posts;

    const postsWithReaction = await Promise.all(
      items.map(async (post) => {
        const postIdValue: string = post.id;
        const myReaction = await this.reactionService.findExisting(
          postIdValue,
          currentUserId,
        );

        return { ...post, myReaction: myReaction?.type };
      }),
    );

    return {
      items: postsWithReaction,
      hasNextPage,
      cursor: hasNextPage ? items[items.length - 1].createdAt : null,
    };
  }

  async findOne(id: string) {
    const post = await this.postRepository.findOne({
      where: { id },
      relations: ['author'],
    });
    if (!post) throw new NotFoundException('Post not found');

    return post;
  }

  findOneWithReaction(id: string) {
    return this.reactionService.findPostReaction(id);
  }

  async findOneWithMyReaction(id: string, currentUser: IUserPayload) {
    const currentUserId = currentUser._id;
    const post = await this.postRepository.findOne({
      where: { id },
      relations: ['author'],
    });
    if (!post) throw new NotFoundException('Post not found');

    const postIdValue: string = post.id;
    const myReaction = await this.reactionService.findExisting(
      postIdValue,
      currentUserId,
    );

    // return post;
    return { ...post, myReaction: myReaction?.type };
  }

  async update(id: string, updatePostDto: UpdatePostDto) {
    const post = await this.postRepository.preload({
      id,
      ...updatePostDto,
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    await this.postRepository.save(post);

    const savedPost = await this.findOne(id);

    this.postGateway.handlePostUpdate({
      postId: id,
      backgroundColor: savedPost.backgroundColor,
      content: savedPost.content,
      privacy: savedPost.privacy,
    });

    return savedPost;
  }

  async remove(id: string) {
    const post = await this.findOne(id);

    await this.postRepository.remove(post);

    this.postGateway.handleRemovePost(id);

    return post;
  }

  async addReaction(addReactionDto: AddReactionDto, currentUser: IUserPayload) {
    const { postId, type } = addReactionDto;
    const currentUserId = currentUser._id;

    const normalizedPostId: string = postId;
    const post = await this.postRepository.findOne({
      where: { id: normalizedPostId },
      relations: ['author'],
    });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const postIdValue: string = post.id;

    // Check if the user has already reacted to the post
    const existingReaction = await this.reactionService.findExisting(
      postIdValue,
      currentUserId,
    );

    // If the reaction already exists and is the same type, do nothing
    if (existingReaction && existingReaction.type === type) {
      return;
    }

    // Prepare the increment/decrement operations for reactionsCount
    const reactionsCount: Record<string, number> = {
      ...(post.reactionsCount ?? {}),
    };

    if (existingReaction) {
      const existingReactionId = this.ensureString(
        existingReaction.id,
        'Reaction identifier is invalid',
      );
      // If a different reaction already exists, update it to the new one
      await this.reactionService.update(existingReactionId, type);

      // Decrease the count of the old reaction type
      const previousCount = reactionsCount[existingReaction.type] ?? 0;
      reactionsCount[existingReaction.type] = Math.max(previousCount - 1, 0);
    } else {
      // If no existing reaction, create a new one
      await this.reactionService.create(addReactionDto, currentUser);
    }

    reactionsCount[type] = (reactionsCount[type] ?? 0) + 1;
    post.reactionsCount = reactionsCount;

    await this.postRepository.save(post);

    // Fetch the updated post (in case you want to emit real-time updates)
    const updatedPost = await this.findOne(postIdValue);

    const reactions = await this.findOneWithReaction(postIdValue);

    // Transform the updated post to a response DTO
    const responsePost = plainToInstance(ResponsePostDto, updatedPost, {
      excludeExtraneousValues: true,
    });

    const responseReactions = plainToInstance(
      ResponsePostReactionDto,
      reactions,
      {
        excludeExtraneousValues: true,
      },
    ) as ResponsePostReactionDto[];

    // Emit a real-time socket event to notify clients about the reaction change
    this.postGateway.handleAddReaction(
      {
        ...responsePost,
        myReaction: addReactionDto.type,
      },
      responseReactions,
    );
  }

  async removeReaction(
    removeReactionDto: RemoveReactionDto,
    currentUser: IUserPayload,
  ) {
    const { postId } = removeReactionDto;
    const currentUserId = currentUser._id;

    const normalizedPostId: string = postId;
    const post = await this.postRepository.findOne({
      where: { id: normalizedPostId },
      relations: ['author'],
    });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const postIdValue: string = post.id;

    // Atomically find and delete the reaction (returns null if not found)
    const deletedReaction = await this.reactionService.delete(
      postIdValue,
      currentUserId,
    );

    // If no reaction was found/deleted, exit early
    if (!deletedReaction) return;

    const reactionsCount: Record<string, number> = {
      ...(post.reactionsCount ?? {}),
    };
    const previousCount = reactionsCount[deletedReaction.type] ?? 0;
    reactionsCount[deletedReaction.type] = Math.max(previousCount - 1, 0);
    post.reactionsCount = reactionsCount;

    await this.postRepository.save(post);

    const reloadedPost = await this.findOne(postIdValue);

    const reactions = await this.findOneWithReaction(postIdValue);

    const responsePostDto = plainToInstance(ResponsePostDto, reloadedPost, {
      excludeExtraneousValues: true,
    });

    const responseReactions = plainToInstance(
      ResponsePostReactionDto,
      reactions,
      {
        excludeExtraneousValues: true,
      },
    ) as ResponsePostReactionDto[];

    this.postGateway.handleRemoveReaction(responsePostDto, responseReactions);
  }

  private ensureString(value: unknown, errorMessage: string): string {
    if (typeof value === 'string') {
      return value;
    }

    throw new BadRequestException(errorMessage);
  }
}
