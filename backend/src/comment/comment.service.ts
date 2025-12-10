import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { PostService } from 'src/post/post.service';
import { UserService } from 'src/user/user.service';
import { CommentGateway } from './comment.gateway';
import { transformDto } from 'src/_cores/utils/transform-dto.utils';
import { ResponseCommentDto } from './dto/response-comment.dto';
import { CommentEntity } from './entities/comment.entity';
import { UserEntity } from 'src/user/entities/user.entity';

@Injectable()
export class CommentService {
  constructor(
    @InjectRepository(CommentEntity)
    private readonly commentRepository: Repository<CommentEntity>,
    private postService: PostService,
    private userService: UserService,
    private commentGateway: CommentGateway,
  ) {}

  async create(createCommentDto: CreateCommentDto, currentUser: IUserPayload) {
    const { postId, content, parentCommentId, replyToUserId } =
      createCommentDto;
    const post = await this.postService.findOne(postId);
    const author = await this.userService.findOne(currentUser._id);

    let parentComment: CommentEntity | null = null;
    if (parentCommentId) {
      parentComment = await this.commentRepository.findOne({
        where: { id: parentCommentId },
        relations: ['parent'],
      });

      if (!parentComment) {
        throw new NotFoundException('Parent comment does not exist');
      }

      parentComment = parentComment.parent ?? parentComment;
    }

    let replyToUser: UserEntity | null = null;
    if (replyToUserId) {
      replyToUser = await this.userService.findOne(replyToUserId);
    }

    const comment = this.commentRepository.create({
      content,
      post,
      userComment: author,
      parent: parentComment,
      replyToUser,
    });

    const savedComment = await this.commentRepository.save(comment);

    const populatedComment = await this.getCommentWithRelations(
      savedComment.id,
    );
    if (!populatedComment) {
      throw new NotFoundException('Comment not found');
    }
    const viewModel = this.withReplies(populatedComment);
    const responseCommentDto = transformDto(ResponseCommentDto, viewModel);

    this.commentGateway.handleCommentCreate(responseCommentDto);
    return viewModel;
  }

  async getComments(postId: string) {
    const rootComments = await this.commentRepository.find({
      where: {
        post: { id: postId },
        parent: IsNull(),
      },
      relations: [
        'userComment',
        'replyToUser',
        'children',
        'children.userComment',
        'children.replyToUser',
      ],
      order: { createdAt: 'ASC' },
    });

    return rootComments.map((comment) => this.withReplies(comment));
  }

  async findOne(id: string) {
    const comment = await this.getCommentWithRelations(id);

    if (!comment) throw new NotFoundException('Comment not found');

    return this.withReplies(comment);
  }

  async update(id: string, updateCommentDto: UpdateCommentDto) {
    const comment = await this.commentRepository.findOne({ where: { id } });

    if (!comment) throw new NotFoundException('Comment not found');

    comment.content = updateCommentDto.content;
    const updatedComment = await this.commentRepository.save(comment);

    this.commentGateway.handleCommentUpdate(
      id,
      updatedComment.content,
      updatedComment.updatedAt,
    );

    const commentWithRelations = await this.getCommentWithRelations(id);
    if (!commentWithRelations) {
      throw new NotFoundException('Comment not found');
    }

    return this.withReplies(commentWithRelations);
  }

  async remove(id: string) {
    const comment = await this.getCommentWithRelations(id);

    if (!comment) throw new NotFoundException('Comment not found');

    await this.commentRepository.remove(comment);

    this.commentGateway.handleCommentRemove(
      id,
      comment.parent ? comment.parent.id : null,
    );

    return this.withReplies(comment);
  }

  private withReplies(comment: CommentEntity) {
    const replies = [...(comment.children ?? [])]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((child) => this.withReplies(child));

    return {
      ...comment,
      replies,
    };
  }

  private async getCommentWithRelations(id: string) {
    return this.commentRepository.findOne({
      where: { id },
      relations: [
        'userComment',
        'replyToUser',
        'parent',
        'parent.userComment',
        'parent.replyToUser',
        'children',
        'children.userComment',
        'children.replyToUser',
      ],
    });
  }
}
