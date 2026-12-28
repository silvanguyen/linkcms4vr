import {
  CreateOrganizationRequest,
  Id,
  OrganizationListQuery,
  UpdateOrganizationRequest,
} from '@cms4vr/contracts'
import type { RequestScope } from '@cms4vr/db'
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common'
import type { z } from 'zod'
import { CurrentScope, RequirePermission } from '../auth/decorators'
import { ZodPipe } from '../common/zod.pipe'
import { OrganizationService } from './organization.service'

@Controller('organizations')
@RequirePermission('organizations.manage')
export class OrganizationController {
  constructor(private readonly organizations: OrganizationService) {}

  @Get()
  list(
    @CurrentScope() scope: RequestScope,
    @Query(new ZodPipe(OrganizationListQuery)) query: z.output<typeof OrganizationListQuery>,
  ) {
    return this.organizations.list(scope, query)
  }

  @Get(':id')
  get(@CurrentScope() scope: RequestScope, @Param('id', new ZodPipe(Id)) id: string) {
    return this.organizations.get(scope, id)
  }

  @Post()
  create(
    @CurrentScope() scope: RequestScope,
    @Body(new ZodPipe(CreateOrganizationRequest)) body: CreateOrganizationRequest,
  ) {
    return this.organizations.create(scope, body)
  }

  @Patch(':id')
  update(
    @CurrentScope() scope: RequestScope,
    @Param('id', new ZodPipe(Id)) id: string,
    @Body(new ZodPipe(UpdateOrganizationRequest)) body: UpdateOrganizationRequest,
  ) {
    return this.organizations.update(scope, id, body)
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentScope() scope: RequestScope, @Param('id', new ZodPipe(Id)) id: string) {
    return this.organizations.remove(scope, id)
  }
}
