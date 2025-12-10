import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MediaType } from 'src/_cores/globals/class';
import { UserEntity } from 'src/user/entities/user.entity';
import { CommentEntity } from '../../comment/entities/comment.entity';
import { ReactionEntity } from '../../reaction/entities/reaction.entity';

@Entity('posts')
export class PostEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UserEntity, (user) => user.posts, {
    onDelete: 'CASCADE',
  })
  author: UserEntity;

  @Column({ default: '#fff' })
  backgroundColor: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  mediaFiles: MediaType[];

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  reactionsCount: Record<IReactionType, number>;

  @Column({ type: 'varchar', default: 'public' })
  privacy: IPrivacy;

  @OneToMany(
    () => CommentEntity,
    (comment: CommentEntity) => comment.post,
  )
  comments: CommentEntity[];

  @OneToMany(
    () => ReactionEntity,
    (reaction: ReactionEntity) => reaction.post,
  )
  reactions: ReactionEntity[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  get _id(): string {
    return this.id;
  }
}
