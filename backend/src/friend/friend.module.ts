import { Module } from '@nestjs/common';
import { FriendService } from './friend.service';
import { FriendController } from './friend.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FriendRequestEntity } from './entities/friend-request.entity';
import { UserModule } from 'src/user/user.module';
import { FriendGateway } from './friend.gateway';
import { UserEntity } from 'src/user/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([FriendRequestEntity, UserEntity]),
    UserModule,
  ],
  controllers: [FriendController],
  providers: [FriendService, FriendGateway],
})
export class FriendModule {}
