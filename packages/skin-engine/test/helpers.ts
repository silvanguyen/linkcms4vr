import type { SkinFiles } from '@cms4vr/contracts'
import { join } from 'node:path'
import { readSkinDir } from '../src/disk'
import { SkinError } from '../src/issues'

export const minimal = (): SkinFiles => readSkinDir(join(__dirname, '../../../skins/minimal-clean'))
export const IMAGE = '00000000-0000-4000-8000-000000000001'

/** Các lỗi mà SkinError mang theo, dạng "đường dẫn: thông báo" */
export function issuesOf(run: () => unknown): string[] {
  try {
    run()
  } catch (error) {
    if (error instanceof SkinError) return error.issues.map((i) => `${i.path}: ${i.message}`)
    throw error
  }
  return []
}
