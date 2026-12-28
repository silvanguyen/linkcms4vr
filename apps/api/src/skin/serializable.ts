import { Prisma, type ScopedDb } from '@cms4vr/db'
import { ApiError } from '../common/api-error'

type Tx = Parameters<Parameters<ScopedDb['$transaction']>[0]>[0]

const ATTEMPTS = 4

/** File skin nằm chung một cột JSON, nên hai lần ghi cùng lúc phải nối tiếp nhau thay vì đè mất của nhau */
export async function serializable<T>(db: ScopedDb, run: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.$transaction(run, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')) throw error
      if (attempt === ATTEMPTS) throw new ApiError('VERSION_CONFLICT', 'Skin đang được người khác sửa, hãy thử lại')
      await new Promise((ok) => setTimeout(ok, 20 * attempt + Math.random() * 30))
    }
  }
}
