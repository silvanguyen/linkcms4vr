import { prepareTestDatabase } from '@cms4vr/db/dist/testing'

export default function setup(): void {
  prepareTestDatabase('api')
}
