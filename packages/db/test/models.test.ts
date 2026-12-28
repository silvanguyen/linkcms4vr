import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RELATIONS } from '../src/models'
import { ORG_MODELS } from '../src/scope'

const schema = readFileSync(join(__dirname, '../prisma/schema.prisma'), 'utf8')
const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map((m) => ({ name: m[1]!, body: m[2]! }))
const names = new Set(models.map((m) => m.name))

describe('bảng quan hệ khớp schema.prisma', () => {
  it('liệt kê đủ mọi model và quan hệ', () => {
    const actual = Object.fromEntries(
      models.map((m) => [
        m.name,
        Object.fromEntries(
          [...m.body.matchAll(/^\s+(\w+)\s+(\w+)(\[\]|\?)?/gm)]
            .filter((f) => names.has(f[2]!))
            .map((f) => [f[1]!, f[2]!]),
        ),
      ]),
    )
    expect(RELATIONS).toEqual(actual)
  })

  it('ORG_MODELS gồm đúng các model có organizationId (trừ User, AuditLog)', () => {
    const withOrg = models
      .filter((m) => /^\s+organizationId\s/m.test(m.body) && !['User', 'AuditLog'].includes(m.name))
      .map((m) => m.name)
    expect(Object.keys(ORG_MODELS).sort()).toEqual(withOrg.sort())
  })
})
