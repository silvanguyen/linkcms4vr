import { Module } from '@nestjs/common'
import { BuiltinSkinsService } from './builtin-skins.service'
import { SkinController } from './skin.controller'
import { SkinService } from './skin.service'

@Module({ controllers: [SkinController], providers: [SkinService, BuiltinSkinsService], exports: [SkinService] })
export class SkinModule {}
