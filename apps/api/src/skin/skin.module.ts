import { Module } from '@nestjs/common'
import { SkinController } from './skin.controller'

@Module({ controllers: [SkinController] })
export class SkinModule {}
