import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from 'src/user/entities/user.entity';

@Entity('friend_requests')
export class FriendRequestEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UserEntity, (user) => user.sentRequests, {
    onDelete: 'CASCADE',
  })
  sender: UserEntity;

  @ManyToOne(() => UserEntity, (user) => user.receivedRequests, {
    onDelete: 'CASCADE',
  })
  receiver: UserEntity;

  @Column({ type: 'varchar', default: 'pending' })
  status: IFriendRequestStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  get _id(): string {
    return this.id;
  }
}
