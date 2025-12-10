import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CommentEntity } from 'src/comment/entities/comment.entity';
import { PostEntity } from 'src/post/entities/post.entity';
import { UserEntity } from 'src/user/entities/user.entity';

@Injectable()
export class ResourceService {
  // Inject all model of this application
  constructor(
    @InjectRepository(PostEntity)
    private readonly postRepository: Repository<PostEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(CommentEntity)
    private readonly commentRepository: Repository<CommentEntity>,
  ) {}

  async getResource(resourceType: string, resourceId: string) {
    switch (resourceType) {
      case 'users': {
        const user = await this.userRepository.findOne({
          where: { id: resourceId },
        });
        if (!user) throw new NotFoundException('User not found');
        return user.id;
      }
      case 'posts': {
        const post = await this.postRepository.findOne({
          where: { id: resourceId },
          relations: ['author'],
        });
        if (!post) throw new NotFoundException('Post not found');
        return post.author.id;
      }
      case 'comments': {
        const comment = await this.commentRepository.findOne({
          where: { id: resourceId },
          relations: ['userComment'],
        });
        if (!comment) throw new NotFoundException('Comment not found');
        return comment.userComment.id;
      }

      default:
        throw new Error('Resource not found');
    }
  }
}
