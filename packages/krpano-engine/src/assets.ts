import { TourBuildError } from './issues'

/**
 * Đường dẫn asset do hệ thống tạo nên chỉ nhận tập ký tự hẹp. `|` ngăn nhiều file trong videourl, nháy và ngoặc có nghĩa trong
 * action, `%` và `$` là placeholder.
 */
const SAFE_PATH = /^[\p{L}\p{M}\p{N}_\-./~ ]+$/u
const TILE_PLACEHOLDER = /%[slvh]/g
const BASE = /^\/?([\w.~-]+\/)*$/

export type AssetResolver = (url: string) => string

export function assetResolver(base: string): AssetResolver {
  if (!BASE.test(base) || base.split('/').includes('..')) {
    throw new TourBuildError('assetBase phải là đường dẫn cùng host, kết thúc bằng "/"')
  }
  return (url) => {
    if (!SAFE_PATH.test(url.replace(TILE_PLACEHOLDER, '')) || url !== url.trim()) {
      throw new TourBuildError(`Đường dẫn asset chứa ký tự không được phép: ${JSON.stringify(url)}`)
    }
    return base + url
  }
}
