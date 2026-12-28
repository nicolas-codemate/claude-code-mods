export type ReviewStatus = 'APPROVED' | 'COMMENT' | 'REQUEST_CHANGES'

export type ReviewLanguage = 'fr' | 'en'

// requirement: something the ticket asks for that the change does not do. question: a point someone has to settle.
export type FindingKind = 'critical' | 'important' | 'requirement' | 'question' | 'minor'

export type Finding = {
  id: string
  kind: FindingKind
  title: string
  // Both are set for a comment on a line of the diff; any other finding goes to the global comment of the review.
  path: string | null
  line: number | null
  // The text GitHub would receive.
  body: string
  // Why the review left it aside; null for a finding it proposes to publish.
  setAsideReason: string | null
  isSelected: boolean
  isPublished: boolean
}

export type PublicationRequest =
  | { state: 'none' }
  // turnId is null until the turn that answers the request starts.
  | { state: 'requested'; turnId: string | null }

export type Review = {
  pullRequestNumber: number
  pullRequestTitle: string
  pullRequestUrl: string | null
  language: ReviewLanguage
  // What the review concluded, kept apart from the status the person may choose instead.
  proposedStatus: ReviewStatus
  status: ReviewStatus
  findings: Finding[]
  publicationRequest: PublicationRequest
  // Null until a first publication; the address of the last one after that.
  publishedReviewUrl: string | null
}

declare module 'claude-code' {
  interface PluginState {
    'review-result': {
      review: Shaped<Review | null>
      expandedFindingIds: string[]
      isBandHidden: boolean
    }
  }
}
