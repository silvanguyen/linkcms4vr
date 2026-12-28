import { CreateUserRequest, Id, InviteUserRequest, UpdateUserRequest, UserListQuery } from '@cms4vr/contracts'
import type { RequestScope } from '@cms4vr/db'
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common'
import type { z } from 'zod'
import { CurrentScope, RequirePermission } from '../auth/decorators'
import { ZodPipe } from '../common/zod.pipe'
import { UserService } from './user.service'

@Controller('users')
@RequirePermission('users.manage')
export class UserController {
  constructor(private readonly users: UserService) {}

  @Get()
  list(@CurrentScope() scope: RequestScope, @Query(new ZodPipe(UserListQuery)) query: z.output<typeof UserListQuery>) {
    return this.users.list(scope, query)
  }

  @Get(':id')
  get(@CurrentScope() scope: RequestScope, @Param('id', new ZodPipe(Id)) id: string) {
    return this.users.get(scope, id)
  }

  @Post()
  create(
    @CurrentScope() scope: RequestScope,
    @Body(new ZodPipe(CreateUserRequest)) body: z.output<typeof CreateUserRequest>,
  ) {
    return this.users.create(scope, body)
  }

  @Post('invite')
  invite(
    @CurrentScope() scope: RequestScope,
    @Body(new ZodPipe(InviteUserRequest)) body: z.output<typeof InviteUserRequest>,
  ) {
    return this.users.invite(scope, body)
  }

  @Patch(':id')
  update(
    @CurrentScope() scope: RequestScope,
    @Param('id', new ZodPipe(Id)) id: string,
    @Body(new ZodPipe(UpdateUserRequest)) body: UpdateUserRequest,
  ) {
    return this.users.update(scope, id, body)
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentScope() scope: RequestScope, @Param('id', new ZodPipe(Id)) id: string) {
    return this.users.remove(scope, id)
  }
}
