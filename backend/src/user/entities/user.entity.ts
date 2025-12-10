import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinTable,
  ManyToMany,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MediaType } from 'src/_cores/globals/class';
import { FriendRequestEntity } from '../../friend/entities/friend-request.entity';
import { PostEntity } from '../../post/entities/post.entity';
import { CommentEntity } from '../../comment/entities/comment.entity';
import { ReactionEntity } from '../../reaction/entities/reaction.entity';
import { ConversationEntity } from '../../conversation/entities/conversation.entity';
import { MessageEntity } from '../../message/entities/message.entity';
import { NotificationEntity } from '../../notification/entities/notification.entity';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('users_email_unique_idx', { unique: true })
  @Column({ length: 255, unique: true })
  email: string;

  @Column({ length: 120 })
  name: string;

  @Column({ select: false })
  password: string;

  @Column({ type: 'enum', enum: ['user', 'admin'], default: 'user' })
  role: IRole;

  @Column({ type: 'text', nullable: true })
  bio?: string;

  @Column({ type: 'jsonb', nullable: true })
  avatar?: MediaType | null;

  @Column({ type: 'jsonb', nullable: true })
  coverPhoto?: MediaType | null;

  @Column({ type: 'date', nullable: true })
  birthdate?: Date | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  phoneNumber?: string | null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @ManyToMany(() => UserEntity, (user) => user.friends, { cascade: false })
  @JoinTable({
    name: 'user_friends',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'friend_id', referencedColumnName: 'id' },
  })
  friends: UserEntity[];

  @OneToMany(
    () => FriendRequestEntity,
    (request: FriendRequestEntity) => request.sender,
  )
  sentRequests: FriendRequestEntity[];

  @OneToMany(
    () => FriendRequestEntity,
    (request: FriendRequestEntity) => request.receiver,
  )
  receivedRequests: FriendRequestEntity[];

  @OneToMany(() => PostEntity, (post: PostEntity) => post.author)
  posts: PostEntity[];

  @OneToMany(
    () => CommentEntity,
    (comment: CommentEntity) => comment.userComment,
  )
  comments: CommentEntity[];

  @OneToMany(
    () => ReactionEntity,
    (reaction: ReactionEntity) => reaction.user,
  )
  reactions: ReactionEntity[];

  @ManyToMany(
    () => ConversationEntity,
    (conversation) => conversation.participants,
  )
  conversations: ConversationEntity[];

  @OneToMany(() => MessageEntity, (message: MessageEntity) => message.sender)
  sentMessages: MessageEntity[];

  @ManyToMany(() => MessageEntity, (message) => message.seenBy)
  seenMessages: MessageEntity[];

  @OneToMany(
    () => NotificationEntity,
    (notification: NotificationEntity) => notification.sender,
  )
  sentNotifications: NotificationEntity[];

  @OneToMany(
    () => NotificationEntity,
    (notification: NotificationEntity) => notification.receiver,
  )
  receivedNotifications: NotificationEntity[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  get _id(): string {
    return this.id;
  }
}
