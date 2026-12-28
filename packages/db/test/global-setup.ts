import { prepareTestDatabase } from '../src/testing'

export default function setup(): void {
  prepareTestDatabase('db')
}
