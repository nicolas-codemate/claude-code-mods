import type { Finding, FindingKind, Review, ReviewLanguage, ReviewStatus } from '../types'
import { labelsOf } from './labels'

type GitHubReviewEvent = 'APPROVE' | 'COMMENT' | 'REQUEST_CHANGES'

const GITHUB_EVENT_BY_STATUS: Record<ReviewStatus, GitHubReviewEvent> = {
  APPROVED: 'APPROVE',
  COMMENT: 'COMMENT',
  REQUEST_CHANGES: 'REQUEST_CHANGES',
}
export const REVIEW_STATUSES = Object.keys(GITHUB_EVENT_BY_STATUS) as ReviewStatus[]

const SEVERITY_RANK_BY_KIND: Record<FindingKind, number> = { critical: 0, requirement: 1, important: 2, question: 3, minor: 4 }
export const FINDING_KINDS = Object.keys(SEVERITY_RANK_BY_KIND) as FindingKind[]

const LANGUAGE_NAMES: Record<ReviewLanguage, string> = { fr: 'French', en: 'English' }
export const REVIEW_LANGUAGES = Object.keys(LANGUAGE_NAMES) as ReviewLanguage[]

export const PRESENT_TOOL_INPUT_SCHEMA = {
  type: 'object',
  required: ['pullRequestNumber', 'pullRequestTitle', 'status', 'findings'],
  properties: {
    pullRequestNumber: { type: 'integer' },
    pullRequestTitle: { type: 'string' },
    pullRequestUrl: { type: 'string' },
    language: { type: 'string', enum: REVIEW_LANGUAGES, description: 'The language of the published texts, used by the pane too. Default: fr.' },
    status: { type: 'string', enum: REVIEW_STATUSES },
    findings: {
      type: 'array',
      description: 'Every finding of the review, proposed or set aside. Empty when there is none.',
      items: {
        type: 'object',
        required: ['id', 'kind', 'title', 'body'],
        properties: {
          id: { type: 'string', description: 'Short and unique, kept the same when the review is presented again: "1", "2".' },
          kind: {
            type: 'string',
            enum: FINDING_KINDS,
            description: 'requirement: a need of the ticket the change does not address. question: a point someone has to settle.',
          },
          title: { type: 'string', description: 'The problem in a few words, in the language of the review, without markdown.' },
          path: { type: 'string', description: 'File of the diff, relative to the repository root.' },
          line: {
            type: 'integer',
            description: 'Line in the new version of the file, only when the diff shows that line. Without it the finding goes to the global comment.',
          },
          body: {
            type: 'string',
            description: 'The exact markdown GitHub receives if it is published. For a requirement: one line, without a bullet.',
          },
          setAsideReason: {
            type: 'string',
            description: 'Only for a finding you do not propose to publish: why, in a few words, in the language of the review.',
          },
        },
      },
    },
  },
} as const

export type ParsedReview = { review: Review; problem: null } | { review: null; problem: string }

export function parsePresentedReview(input: Record<string, unknown>): ParsedReview {
  const refuse = (problem: string): ParsedReview => ({ review: null, problem })
  const pullRequestNumber = input.pullRequestNumber
  if (typeof pullRequestNumber !== 'number' || !Number.isInteger(pullRequestNumber) || pullRequestNumber < 1) {
    return refuse('pullRequestNumber must be the number of the pull request.')
  }
  const status = REVIEW_STATUSES.find(knownStatus => knownStatus === input.status)
  if (status === undefined) {
    return refuse(`status must be one of ${REVIEW_STATUSES.join(', ')}.`)
  }
  const language = input.language === undefined ? 'fr' : REVIEW_LANGUAGES.find(knownLanguage => knownLanguage === input.language)
  if (language === undefined) {
    return refuse(`language must be one of ${REVIEW_LANGUAGES.join(', ')}.`)
  }
  if (!Array.isArray(input.findings)) {
    return refuse('findings must be an array, empty when the review found nothing.')
  }
  const findings: Finding[] = []
  for (const [index, givenFinding] of input.findings.entries()) {
    const finding = parseFinding(givenFinding)
    if (typeof finding === 'string') {
      return refuse(`findings[${index}]: ${finding}`)
    }
    if (findings.some(({ id }) => id === finding.id)) {
      return refuse(`findings[${index}]: the id "${finding.id}" is already used.`)
    }
    findings.push(finding)
  }

  return {
    review: {
      pullRequestNumber,
      pullRequestTitle: textOf(input.pullRequestTitle) ?? '',
      pullRequestUrl: textOf(input.pullRequestUrl),
      language,
      proposedStatus: status,
      status,
      findings: findings.sort((left, right) => SEVERITY_RANK_BY_KIND[left.kind] - SEVERITY_RANK_BY_KIND[right.kind]),
      publicationRequest: { state: 'none' },
      publishedReviewUrl: null,
    },
    problem: null,
  }
}

function parseFinding(givenFinding: unknown): Finding | string {
  if (typeof givenFinding !== 'object' || givenFinding === null) {
    return 'must be an object.'
  }
  const fields = givenFinding as Record<string, unknown>
  const id = textOf(fields.id)
  const title = textOf(fields.title)
  const body = textOf(fields.body)
  const kind = FINDING_KINDS.find(knownKind => knownKind === fields.kind)
  if (id === null || title === null || body === null) {
    return 'id, title and body are required.'
  }
  if (kind === undefined) {
    return `kind must be one of ${FINDING_KINDS.join(', ')}.`
  }
  const setAsideReason = textOf(fields.setAsideReason)

  return {
    id,
    kind,
    title: title.replace(/\s+/g, ' '),
    path: textOf(fields.path),
    line: typeof fields.line === 'number' && Number.isInteger(fields.line) && fields.line > 0 ? fields.line : null,
    body,
    setAsideReason,
    isSelected: setAsideReason === null,
    isPublished: false,
  }
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

// The same pull request presented again, after a comment was rewritten: what the person chose stays, unless Claude
// itself moved the finding between proposed and set aside, or changed the status, since the last time.
export function keepPersonChoices(previous: Review | null, presented: Review): Review {
  if (previous === null || previous.pullRequestNumber !== presented.pullRequestNumber) {
    return presented
  }

  return {
    ...presented,
    status: previous.proposedStatus === presented.proposedStatus ? previous.status : presented.status,
    publishedReviewUrl: previous.publishedReviewUrl,
    findings: presented.findings.map(finding => {
      const previousFinding = previous.findings.find(({ id }) => id === finding.id)
      if (previousFinding === undefined) {
        return finding
      }
      const isStillOnTheSameSide = isSetAside(previousFinding) === isSetAside(finding)

      return {
        ...finding,
        isPublished: previousFinding.isPublished,
        isSelected: !previousFinding.isPublished && (isStillOnTheSameSide ? previousFinding.isSelected : finding.isSelected),
      }
    }),
  }
}

export function isSetAside(finding: Finding): boolean {
  return finding.setAsideReason !== null
}

export function isInline(finding: Finding): finding is Finding & { path: string; line: number } {
  return finding.kind !== 'requirement' && finding.path !== null && finding.line !== null
}

export function selectedFindingsOf(review: Review): Finding[] {
  return review.findings.filter(finding => finding.isSelected && !finding.isPublished)
}

// Findings neither ticked nor published, whichever side the review had put them on.
export function leftOutFindingsOf(review: Review): Finding[] {
  return review.findings.filter(finding => !finding.isSelected && !finding.isPublished)
}

// GitHub takes an approval with no comment at all, and refuses the two other statuses when they say nothing.
export function canPublish(review: Review): boolean {
  if (selectedFindingsOf(review).length > 0) {
    return true
  }

  return review.status === 'APPROVED' && review.publishedReviewUrl === null
}

export type GitHubReviewPayload = {
  event: GitHubReviewEvent
  body: string
  comments: { path: string; line: number; side: 'RIGHT'; body: string }[]
}

export function gitHubPayloadOf(review: Review): GitHubReviewPayload {
  const selectedFindings = selectedFindingsOf(review)
  const comments = selectedFindings.filter(isInline).map(({ path, line, body }) => ({ path, line, side: 'RIGHT' as const, body }))

  return { event: GITHUB_EVENT_BY_STATUS[review.status], body: globalCommentOf(review, selectedFindings), comments }
}

function globalCommentOf(review: Review, selectedFindings: readonly Finding[]): string {
  const labels = labelsOf(review.language)
  const requirements = selectedFindings.filter(({ kind }) => kind === 'requirement')
  const otherFindings = selectedFindings.filter(finding => finding.kind !== 'requirement' && !isInline(finding))
  const parts = [
    ...(requirements.length > 0
      ? [`${labels.unaddressedRequirementsHeading}\n\n${requirements.map(({ body }) => `- ${body.replace(/^[-*]\s+/, '')}`).join('\n')}`]
      : []),
    ...otherFindings.map(({ path, body }) => (path === null ? body : `\`${path}\`\n\n${body}`)),
  ]
  if (parts.length > 0) {
    return parts.join('\n\n')
  }

  return selectedFindings.length > 0 ? labels.seeInlineComments : ''
}

export function withPublication(review: Review, reviewUrl: string): Review {
  return {
    ...review,
    publicationRequest: { state: 'none' },
    publishedReviewUrl: reviewUrl,
    findings: review.findings.map(finding => (finding.isSelected ? { ...finding, isSelected: false, isPublished: true } : finding)),
  }
}
