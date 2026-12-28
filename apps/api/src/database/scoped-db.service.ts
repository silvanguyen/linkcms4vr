import { createScopedDb, type RequestScope, type ScopedDb } from '@cms4vr/db'
import { Injectable } from '@nestjs/common'
import { SystemDb } from './system-db'

/** Cửa duy nhất để module nghiệp vụ đọc ghi dữ liệu: kết quả luôn được lọc theo người gọi */
@Injectable()
export class ScopedDbService {
  constructor(private readonly system: SystemDb) {}

  for(scope: RequestScope): ScopedDb {
    return createScopedDb(this.system.client, scope)
  }
}
