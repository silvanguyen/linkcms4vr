import type { Id } from '@cms4vr/contracts'

export type IssueCode =
  | 'XML_SYNTAX' | 'FORBIDDEN_ELEMENT' | 'UNKNOWN_ELEMENT' | 'UNKNOWN_ATTRIBUTE' | 'RESERVED_NAME' | 'OVERRIDES_GENERATED'
  | 'PROTECTED_BRANDING' | 'MISSING_SCENE' | 'MISSING_STYLE' | 'MISSING_START_SCENE' | 'NO_SCENE' | 'MISSING_API_KEY'
  | 'UNNAMED_EVENTS'

export interface Issue {
  severity: 'error' | 'warning'
  code: IssueCode
  message: string
  /** Tính từ 1, theo đúng chuỗi XML đưa vào */
  line?: number
  column?: number
}

export interface BuildIssue extends Issue {
  sceneId?: Id
  hotspotId?: Id
}

/** Dữ liệu không sinh được tour, khác với `issues` là phần có thể bỏ qua mà tour vẫn chạy */
export class TourBuildError extends Error {
  override name = 'TourBuildError'
}
