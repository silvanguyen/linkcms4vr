import { AsyncLocalStorage } from 'node:async_hooks'
import type { Role } from '@cms4vr/contracts'
import type { PrismaClient } from './generated/prisma/client'
import { RELATIONS, type ModelName } from './models'
import { POLICIES, type ModelPolicy, type Where } from './policies'

export interface RequestScope {
  userId: string
  role: Role
  organizationId?: string
}

/** Lỗi phạm vi. NOT_FOUND cho bản ghi ngoài phạm vi để không tiết lộ tồn tại. */
export class ScopeError extends Error {
  constructor(readonly code: 'FORBIDDEN' | 'NOT_FOUND', message: string) {
    super(message)
    this.name = 'ScopeError'
  }
}

export type ScopedDb = Omit<
  PrismaClient,
  '$queryRaw' | '$queryRawUnsafe' | '$executeRaw' | '$executeRawUnsafe' | '$extends' | '$on' | '$connect' | '$disconnect'
>

type Args = Record<string, unknown>

const READ = new Set([
  'findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow', 'findMany', 'count', 'aggregate', 'groupBy',
])
const CREATE = new Set(['create', 'createMany', 'createManyAndReturn'])
const CHANGE = new Set(['update', 'updateMany', 'updateManyAndReturn', 'delete', 'deleteMany'])

/** Cột ghi nhận ai làm: quyền xóa dựa vào createdById nên không được mạo hay sửa */
const AUTHOR_FIELDS = ['createdById', 'publishedById', 'authorId'] as const

const forbidden = (message: string) => new ScopeError('FORBIDDEN', message)
const isObject = (v: unknown): v is Args => typeof v === 'object' && v !== null && !Array.isArray(v)

function andWhere(args: Args, filter: Where): Args {
  const where = (args.where ?? {}) as Args
  const and = where.AND === undefined ? [] : Array.isArray(where.AND) ? where.AND : [where.AND]
  return { ...args, where: { ...where, AND: [...and, filter] } }
}

/** Không cho include/select đi ra ngoài phạm vi (ví dụ skin dùng chung → project của tổ chức khác) */
function checkSelection(model: ModelName, args: Args): void {
  const relations: Record<string, ModelName> = RELATIONS[model]
  const allowed = POLICIES[model]?.includes ?? []
  for (const key of ['include', 'select'] as const) {
    const selection = args[key]
    if (!isObject(selection)) continue
    for (const [field, value] of Object.entries(selection)) {
      if (!value) continue
      if (field === '_count') {
        const counted = isObject(value) && isObject(value.select) ? Object.keys(value.select) : Object.keys(relations)
        const bad = counted.find((f) => !allowed.includes(f))
        if (bad) throw forbidden(`Không được đếm quan hệ ${model}.${bad}`)
        continue
      }
      const target = relations[field]
      if (!target) continue
      if (!allowed.includes(field)) throw forbidden(`Không được truy vấn quan hệ ${model}.${field}`)
      if (isObject(value)) checkSelection(target, value)
    }
  }
}

/** Ghi lồng nhau không đi qua lớp lọc nên bị cấm */
function checkData(model: ModelName, data: Args, scope: RequestScope): void {
  for (const [field, value] of Object.entries(data)) {
    if (field in RELATIONS[model] && value !== undefined) {
      throw forbidden(`Ghi qua quan hệ ${model}.${field} không được phép; dùng khóa ngoại`)
    }
  }
  if (data.advancedXml !== undefined && data.advancedXml !== null) {
    throw forbidden('XML nâng cao chỉ dành cho Admin')
  }
  if ('organizationId' in data && data.organizationId !== undefined) {
    if (scope.role === 'CLIENT' ? data.organizationId !== scope.organizationId : data.organizationId === null) {
      throw forbidden('Không được đổi tổ chức')
    }
  }
}

/** allowed = null: không được đặt lại; ngược lại chỉ được ghi chính mình */
function checkAuthor(data: Args, allowed: string | null): void {
  const bad = AUTHOR_FIELDS.find((f) => data[f] !== undefined && data[f] !== allowed)
  if (bad) throw forbidden(`Không được đặt ${bad}`)
}

export function createScopedDb(base: PrismaClient, scope: RequestScope): ScopedDb {
  const unrestricted = scope.role === 'SUPER_ADMIN' || scope.role === 'ADMIN'
  // Trong transaction, việc kiểm khóa ngoại phải chạy trên chính transaction đó
  const txStore = new AsyncLocalStorage<unknown>()

  const extended: PrismaClient = base.$extends({
    query: {
      $queryRaw: denyRaw,
      $executeRaw: denyRaw,
      $queryRawUnsafe: denyRaw,
      $executeRawUnsafe: denyRaw,
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (unrestricted) return query(args)
          return guard(model as ModelName, operation, args as Args).then((next) => query(next as typeof args))
        },
      },
    },
  }) as unknown as PrismaClient

  function denyRaw(): never {
    throw forbidden('Không được chạy SQL thô qua ScopedDb')
  }

  async function assertVisible(model: ModelName, id: unknown, edit: boolean): Promise<void> {
    const policy = POLICIES[model]
    const filter = edit ? policy?.write?.(scope) : policy?.read?.(scope)
    if (!filter || typeof id !== 'string') throw new ScopeError('NOT_FOUND', `Không tìm thấy ${model}`)
    const client = (txStore.getStore() ?? extended) as Record<string, { count(a: unknown): Promise<number> }>
    const delegate = client[model[0]!.toLowerCase() + model.slice(1)]!
    if ((await delegate.count({ where: { AND: [{ id }, filter] } })) === 0) {
      throw new ScopeError('NOT_FOUND', `Không tìm thấy ${model}`)
    }
  }

  /** Bản ghi đích của khóa ngoại phải nhìn thấy được; ghi vào project thì project phải có quyền sửa */
  async function checkParents(policy: ModelPolicy, data: Args): Promise<void> {
    for (const [field, target] of Object.entries(policy.parents ?? {})) {
      const id = data[field]
      if (id === undefined || id === null) continue
      const owner = field === 'projectId' || field === 'sceneId' || field === 'menuId' || field === 'roomId'
      await assertVisible(target, id, owner && POLICIES[target]?.write != null)
    }
  }

  async function prepareCreate(model: ModelName, policy: ModelPolicy, row: Args): Promise<Args> {
    checkData(model, row, scope)
    const data: Args = { ...row }
    if (model !== 'Project') checkAuthor(data, scope.userId)
    if (model === 'Project') {
      if (scope.role !== 'CLIENT') throw forbidden('Không được tạo project')
      // Project do Client tạo: luôn tự phục vụ và người tạo nhận quyền sửa
      data.organizationId = scope.organizationId
      data.createdById = scope.userId
      data.selfService = true
      await checkParents(policy, data)
      return { ...data, members: { create: { userId: scope.userId, access: 'EDIT' } } }
    }
    if (model === 'Menu' || model === 'HotspotStyle') {
      if (scope.role === 'EDITOR' && !data.projectId) throw forbidden('Chỉ được tạo trong project được gán')
    }
    const hasOrg = model in ORG_MODELS
    if (hasOrg && scope.role === 'CLIENT') data.organizationId = scope.organizationId
    if (hasOrg && scope.role === 'EDITOR') await assertVisible('Organization', data.organizationId, false)
    await checkParents(policy, data)
    return data
  }

  async function guard(model: ModelName, operation: string, args: Args): Promise<Args> {
    const policy = POLICIES[model]
    if (!policy?.read || (scope.role === 'CLIENT' && !scope.organizationId)) {
      throw forbidden(`Không có quyền truy cập ${model}`)
    }
    checkSelection(model, args)

    if (READ.has(operation)) return andWhere(args, policy.read(scope))

    const writeFilter = policy.write?.(scope)
    if (!writeFilter) throw forbidden(`Không có quyền ghi ${model}`)

    if (CREATE.has(operation)) {
      const rows = args.data
      if (Array.isArray(rows)) {
        if (model === 'Project') throw forbidden('Tạo từng project một')
        const prepared: Args[] = []
        for (const row of rows) prepared.push(await prepareCreate(model, policy, row as Args))
        return { ...args, data: prepared }
      }
      return { ...args, data: await prepareCreate(model, policy, rows as Args) }
    }

    if (CHANGE.has(operation)) {
      if (model === 'Project' && operation.startsWith('delete')) {
        // Client chỉ xóa project mình tạo, Editor không xóa được
        if (scope.role !== 'CLIENT') throw forbidden('Không được xóa project')
        return andWhere(args, { ...writeFilter, createdById: scope.userId })
      }
      if (isObject(args.data)) {
        checkData(model, args.data, scope)
        checkAuthor(args.data, null)
        if (scope.role === 'EDITOR' && args.data.projectId === null) {
          throw forbidden('Không được chuyển ra ngoài project')
        }
        await checkParents(policy, args.data)
      }
      return andWhere(args, writeFilter)
    }

    if (operation === 'upsert') {
      const update = args.update as Args
      checkData(model, update, scope)
      checkAuthor(update, null)
      await checkParents(policy, update)
      const create = await prepareCreate(model, policy, args.create as Args)
      return { ...andWhere(args, writeFilter), create }
    }

    throw forbidden(`Thao tác ${operation} không được hỗ trợ`)
  }

  const transaction = (input: unknown, options?: unknown): Promise<unknown> => {
    const run = extended.$transaction.bind(extended) as (i: unknown, o?: unknown) => Promise<unknown>
    if (typeof input !== 'function') return run(input, options)
    return run((tx: unknown) => txStore.run(tx, async () => await input(tx)), options)
  }

  return new Proxy(extended, {
    get(target, property) {
      return property === '$transaction' ? transaction : Reflect.get(target, property)
    },
  })
}

/** Model có cột organizationId */
export const ORG_MODELS: Partial<Record<ModelName, true>> = {
  Category: true, Menu: true, MediaFolder: true, Media: true, UploadSession: true, MediaUsage: true, Skin: true,
  Project: true, Scene: true, HotspotStyle: true, Hotspot: true, ProjectVersion: true, Room: true, RoomMedia: true,
  LeadForm: true, Lead: true, LeadNote: true, LeadDelivery: true, AnalyticsEvent: true, AnalyticsDaily: true,
}
