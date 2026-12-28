import { Module } from '@nestjs/common'
import { HotspotController } from './hotspot.controller'

@Module({ controllers: [HotspotController] })
export class HotspotModule {}
