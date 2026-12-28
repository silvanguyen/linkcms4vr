import { Global, Module } from '@nestjs/common'
import { ScopedDbService } from './scoped-db.service'
import { SystemDb } from './system-db'

@Global()
@Module({ providers: [SystemDb, ScopedDbService], exports: [SystemDb, ScopedDbService] })
export class DatabaseModule {}
