import 'reflect-metadata'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { setupApp } from './app.setup'
import { loadConfig } from './config/config'

async function main(): Promise<void> {
  const config = loadConfig()
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(config))
  setupApp(app, config)
  app.enableShutdownHooks()
  await app.listen(config.apiPort)
  new Logger('API').log(`http://localhost:${config.apiPort}/api/v1`)
}

void main()
