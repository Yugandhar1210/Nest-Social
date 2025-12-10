import { Module } from '@nestjs/common';
import { CommentService } from './comment.service';
import { CommentController } from './comment.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommentEntity } from './entities/comment.entity';
import { PostModule } from 'src/post/post.module';
import { UserModule } from 'src/user/user.module';
import { CommentGateway } from './comment.gateway';

@Module({
  imports: [TypeOrmModule.forFeature([CommentEntity]), PostModule, UserModule],
  controllers: [CommentController],
  providers: [CommentService, CommentGateway],
})
export class CommentModule {}
