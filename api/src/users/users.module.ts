import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './schemas/user.schema';
import { TokenCipherService } from './token-cipher.service';
import { UsersService } from './users.service';

// Sin controller: no hay endpoints de usuarios.
@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
  ],
  providers: [UsersService, TokenCipherService],
  exports: [UsersService],
})
export class UsersModule {}
