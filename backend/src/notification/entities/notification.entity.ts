import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from 'src/user/entities/user.entity';

@Entity('notifications')
export class NotificationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UserEntity, (user) => user.sentNotifications, {
    onDelete: 'CASCADE',
  })
  sender: UserEntity;

  @ManyToOne(() => UserEntity, (user) => user.receivedNotifications, {
    onDelete: 'CASCADE',
  })
  receiver: UserEntity;

  @Column({ type: 'varchar' })
  type: INotificationType;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'boolean', default: false })
  isRead: boolean;

  @Column({ type: 'uuid', nullable: true })
  linkToId: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  get _id(): string {
    return this.id;
  }
}
