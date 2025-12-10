import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MediaType } from 'src/_cores/globals/class';
import { UserEntity } from '../../user/entities/user.entity';
import { MessageEntity } from '../../message/entities/message.entity';

@Entity('conversations')
export class ConversationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToMany(() => UserEntity, (user) => user.conversations)
  @JoinTable({
    name: 'conversation_participants',
    joinColumn: { name: 'conversation_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'user_id', referencedColumnName: 'id' },
  })
  participants: UserEntity[];

  @Column({ default: false })
  isGroup: boolean;

  @ManyToOne(() => UserEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  groupOwner?: UserEntity | null;

  @Column({ type: 'jsonb', nullable: true })
  groupAvatar?: MediaType | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  groupName?: string | null;

  @ManyToOne(() => MessageEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  lastMessage?: MessageEntity | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastMessageAt?: Date | null;

  @OneToMany(
    () => MessageEntity,
    (message: MessageEntity) => message.conversation,
  )
  messages: MessageEntity[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  get _id(): string {
    return this.id;
  }
}
