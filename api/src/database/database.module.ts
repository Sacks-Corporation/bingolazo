import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import type { AppConfig } from '../config/configuration';
import { buildMongooseOptions } from './mongoose-options';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) =>
        buildMongooseOptions(config.get('mongodb', { infer: true })),
    }),
  ],
})
export class DatabaseModule {}
