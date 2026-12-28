import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createViewerServer } from '../src/server'

const server = createViewerServer()
let base: string

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, done))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => new Promise<void>((done) => server.close(() => done())))

describe('viewer', () => {
  it('có health check, đường khác trả 404', async () => {
    expect((await fetch(`${base}/health`)).status).toBe(200)
    expect((await fetch(`${base}/t/khong-co`)).status).toBe(404)
  })
})
