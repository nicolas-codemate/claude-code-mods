import type { FindingKind, ReviewStatus } from '../../types'

export type StatusColor = 'success' | 'warning' | 'error'

export const COLOR_BY_STATUS: Record<ReviewStatus, StatusColor> = {
  APPROVED: 'success',
  COMMENT: 'warning',
  REQUEST_CHANGES: 'error',
}

export const COLOR_BY_KIND: Record<FindingKind, 'error' | 'warning' | 'suggestion' | 'inactive'> = {
  critical: 'error',
  requirement: 'error',
  important: 'warning',
  question: 'suggestion',
  minor: 'inactive',
}
