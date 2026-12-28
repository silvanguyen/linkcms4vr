import { createPrismaClient, type PrismaClient } from '@cms4vr/db'
import { seed } from '@cms4vr/db/dist/seed'
import { resetDatabase, testDatabaseUrl } from '@cms4vr/db/dist/testing'
import { Controller, Get, Post, UseGuards } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { setupApp } from '../src/app.setup'
import { RequireProjectAccess } from '../src/auth/decorators'
import { ProjectAccessGuard } from '../src/auth/project-access.guard'
import { loadConfig } from '../src/config/config'

export const PASSWORD = 'password-for-tests'
export const ADMIN_ORIGIN = 'http://localhost:3000'

/** Route giả để thử guard theo project; route thật do M05 thêm */
@Controller('test-projects/:projectId')
@UseGuards(ProjectAccessGuard)
class ProbeController {
  @Get()
  @RequireProjectAccess('view')
  view() {
    return { ok: true }
  }

  @Post()
  @RequireProjectAccess('edit')
  edit() {
    return { ok: true }
  }
}

export interface TestContext {
  app: NestExpressApplication
  db: PrismaClient
  http: () => ReturnType<typeof request>
  token: (email: string) => Promise<string>
}

export async function createTestContext(): Promise<TestContext> {
  const databaseUrl = testDatabaseUrl('api')
  const config = loadConfig({
    DATABASE_URL: databaseUrl,
    JWT_SECRET: 'test-secret-test-secret-test-secret-00',
  })
  const db = createPrismaClient(databaseUrl)
  await resetDatabase(db)
  await seed(db, PASSWORD)

  const module = await Test.createTestingModule({
    imports: [AppModule.forRoot(config)],
    controllers: [ProbeController],
  }).compile()
  const app = module.createNestApplication<NestExpressApplication>({ logger: false })
  setupApp(app, config)
  await app.init()

  const http = () => request(app.getHttpServer())
  const tokens = new Map<string, string>()
  return {
    app,
    db,
    http,
    async token(email) {
      let token = tokens.get(email)
      if (!token) {
        const response = await http().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200)
        token = response.body.accessToken as string
        tokens.set(email, token)
      }
      return token
    },
  }
}

export const closeTestContext = async (context: TestContext) => {
  await context.app.close()
  await context.db.$disconnect()
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })
