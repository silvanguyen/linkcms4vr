import {
  CreateSkinRequest,
  Id,
  ImportSkinRequest,
  ReleaseSkinRequest,
  RestoreSkinRequest,
  SkinListQuery,
  SkinVersionNumber,
  SkinVersionQuery,
  UpdateSkinRequest,
} from '@cms4vr/contracts'
import type { RequestScope } from '@cms4vr/db'
import { SKIN_LIMITS } from '@cms4vr/skin-engine'
import {
  Body, Controller, Delete, Get, Header, HttpCode, Param, Patch, Post, Put, Query, Req, StreamableFile, UploadedFile, UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import type { Request } from 'express'
import type { z } from 'zod'
import { CurrentScope, RequirePermission } from '../auth/decorators'
import { ApiError } from '../common/api-error'
import { ZodPipe } from '../common/zod.pipe'
import { SkinService } from './skin.service'

const SkinId = () => Param('id', new ZodPipe(Id))
/** Express 5 trả wildcard dưới dạng mảng các đoạn đã giải mã; service kiểm lại đường dẫn */
const FilePath = () => Param('path', { transform: (v: string | string[]) => (Array.isArray(v) ? v.join('/') : v) })

async function readBody(request: Request, limit: number): Promise<Buffer> {
  if (!request.is('application/octet-stream')) {
    throw new ApiError('VALIDATION_FAILED', 'Gửi nội dung file với Content-Type: application/octet-stream')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > limit) throw new ApiError('VALIDATION_FAILED', `File lớn hơn ${limit / 1024 / 1024} MB`)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

/**
 * Mặc định mọi route cần quyền `skins.code` (Admin trở lên). Bốn route mở cho mọi role ghi đè bằng `skins.select` và chỉ trả
 * tên, thumbnail, schema tham số.
 */
@Controller('skins')
@RequirePermission('skins.code')
export class SkinController {
  constructor(private readonly skins: SkinService) {}

  @Get()
  @RequirePermission('skins.select')
  list(@CurrentScope() scope: RequestScope, @Query(new ZodPipe(SkinListQuery)) query: z.output<typeof SkinListQuery>) {
    return this.skins.list(scope, query)
  }

  @Get(':id')
  @RequirePermission('skins.select')
  get(@CurrentScope() scope: RequestScope, @SkinId() id: string) {
    return this.skins.get(scope, id)
  }

  @Get(':id/params')
  @RequirePermission('skins.select')
  params(@CurrentScope() scope: RequestScope, @SkinId() id: string) {
    return this.skins.params(scope, id)
  }

  @Get(':id/thumbnail')
  @RequirePermission('skins.select')
  @Header('Cache-Control', 'private, max-age=300')
  async thumbnail(@CurrentScope() scope: RequestScope, @SkinId() id: string) {
    const { type, bytes } = await this.skins.thumbnail(scope, id)
    return new StreamableFile(bytes, { type })
  }

  @Post()
  create(@CurrentScope() scope: RequestScope, @Body(new ZodPipe(CreateSkinRequest)) body: CreateSkinRequest) {
    return this.skins.create(scope, body)
  }

  @Post('import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: SKIN_LIMITS.totalBytes, files: 1, fields: 5 } }))
  import(
    @CurrentScope() scope: RequestScope,
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Body(new ZodPipe(ImportSkinRequest)) body: ImportSkinRequest,
  ) {
    if (!file) throw new ApiError('VALIDATION_FAILED', 'Thiếu file ZIP', [{ path: 'file', message: 'Bắt buộc' }])
    return this.skins.import(scope, file.buffer, body)
  }

  @Patch(':id')
  update(@CurrentScope() scope: RequestScope, @SkinId() id: string, @Body(new ZodPipe(UpdateSkinRequest)) body: UpdateSkinRequest) {
    return this.skins.update(scope, id, body)
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentScope() scope: RequestScope, @SkinId() id: string) {
    return this.skins.remove(scope, id)
  }

  @Post(':id/clone')
  clone(@CurrentScope() scope: RequestScope, @SkinId() id: string, @Body(new ZodPipe(CreateSkinRequest)) body: CreateSkinRequest) {
    return this.skins.clone(scope, id, body)
  }

  @Get(':id/export')
  async export(@CurrentScope() scope: RequestScope, @SkinId() id: string) {
    const { slug, zip } = await this.skins.export(scope, id)
    return new StreamableFile(zip, { type: 'application/zip', disposition: `attachment; filename="${slug}.zip"` })
  }

  @Get(':id/files')
  listFiles(@CurrentScope() scope: RequestScope, @SkinId() id: string, @Query(new ZodPipe(SkinVersionQuery)) query: z.output<typeof SkinVersionQuery>) {
    return this.skins.listFiles(scope, id, query.version)
  }

  /** Luôn tải về dạng nhị phân để mã skin không chạy được trên origin của API */
  @Get(':id/files/*path')
  async readFile(
    @CurrentScope() scope: RequestScope,
    @SkinId() id: string,
    @FilePath() path: string,
    @Query(new ZodPipe(SkinVersionQuery)) query: z.output<typeof SkinVersionQuery>,
  ) {
    return new StreamableFile(await this.skins.readFile(scope, id, path, query.version), { type: 'application/octet-stream', disposition: 'attachment' })
  }

  /** Body là nội dung file, Content-Type: application/octet-stream. Đọc sau guard nên người không có quyền không gửi được dữ liệu. */
  @Put(':id/files/*path')
  async writeFile(@CurrentScope() scope: RequestScope, @SkinId() id: string, @FilePath() path: string, @Req() request: Request) {
    return this.skins.writeFile(scope, id, path, await readBody(request, SKIN_LIMITS.fileBytes))
  }

  @Delete(':id/files/*path')
  deleteFile(@CurrentScope() scope: RequestScope, @SkinId() id: string, @FilePath() path: string) {
    return this.skins.deleteFile(scope, id, path)
  }

  @Get(':id/versions')
  listVersions(@CurrentScope() scope: RequestScope, @SkinId() id: string) {
    return this.skins.listVersions(scope, id)
  }

  @Post(':id/versions')
  release(@CurrentScope() scope: RequestScope, @SkinId() id: string, @Body(new ZodPipe(ReleaseSkinRequest)) body: ReleaseSkinRequest) {
    return this.skins.release(scope, id, body)
  }

  @Post(':id/versions/:number/restore')
  @HttpCode(200)
  restore(
    @CurrentScope() scope: RequestScope,
    @SkinId() id: string,
    @Param('number', new ZodPipe(SkinVersionNumber)) number: number,
    @Body(new ZodPipe(RestoreSkinRequest)) body: RestoreSkinRequest,
  ) {
    return this.skins.restore(scope, id, number, body)
  }
}
