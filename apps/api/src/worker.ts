import 'reflect-metadata'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { loadConfig } from './config/config'
import { WorkerModule } from './worker.module'

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule.forRoot(loadConfig()))
  app.enableShutdownHooks()
  new Logger('Worker').log('Đã khởi động')
}

void main()
