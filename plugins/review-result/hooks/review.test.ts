import { describe, expect, test } from 'claude-code/testing'

import type { Review } from '../types'
import { canPublish, gitHubPayloadOf, keepPersonChoices, parsePresentedReview, withPublication } from './review'
import { MISSING_EXPORT, NAMING, reviewInput, ROUNDING, TAX_DATE } from './test-support'

function parsed(changes: Record<string, unknown> = {}): Review {
  const { review, problem } = parsePresentedReview(reviewInput(changes))
  if (review === null) {
    throw new Error(problem)
  }

  return review
}

function withSelection(review: Review, ids: string[]): Review {
  return { ...review, findings: review.findings.map(finding => ({ ...finding, isSelected: ids.includes(finding.id) })) }
}

describe('reading the review Claude presents', () => {
  test('the most serious findings come first, and only those not set aside are ticked', () => {
    expect(parsed().findings.map(({ id, isSelected }) => [id, isSelected])).toEqual([['1', true], ['3', false], ['4', false]])
  })

  test('a wrong field is refused with what is expected', () => {
    const problemOf = (changes: Record<string, unknown>) => parsePresentedReview(reviewInput(changes)).problem
    expect(problemOf({ status: 'NEEDS_CHANGES' })).toContain('APPROVED, COMMENT, REQUEST_CHANGES')
    expect(problemOf({ findings: undefined })).toContain('findings must be an array')
    expect(problemOf({ findings: [ROUNDING, { ...NAMING, id: '1' }] })).toBe('findings[1]: the id "1" is already used.')
    expect(problemOf({ findings: [{ ...ROUNDING, kind: 'blocker' }] })).toContain('findings[0]: kind must be one of')
  })
})

describe('the payload for GitHub', () => {
  test('a finding on a line is an inline comment, and the global comment only points to it', () => {
    expect(gitHubPayloadOf(parsed())).toEqual({
      event: 'COMMENT',
      body: 'Review : voir les commentaires inline.',
      comments: [{ path: 'src/Total.php', line: 12, side: 'RIGHT', body: ROUNDING.body }],
    })
  })

  test('requirements and findings without a line make the global comment', () => {
    const review = withSelection(parsed({ findings: [MISSING_EXPORT, TAX_DATE, { ...NAMING, line: undefined }] }), ['2', '3', '4'])
    expect(gitHubPayloadOf(review)).toEqual({
      event: 'COMMENT',
      body: `### Besoins du ticket non traités\n\n- Export CSV : aucun bouton.\n\n${TAX_DATE.body}\n\n\`src/Tax.php\`\n\n${NAMING.body}`,
      comments: [],
    })
  })

  test('an approval may say nothing, the other statuses may not', () => {
    const approval = parsed({ status: 'APPROVED', findings: [] })
    expect(canPublish(approval)).toBe(true)
    expect(gitHubPayloadOf(approval)).toEqual({ event: 'APPROVE', body: '', comments: [] })
    expect(canPublish(parsed({ status: 'COMMENT', findings: [] }))).toBe(false)
    expect(canPublish(parsed({ status: 'REQUEST_CHANGES', findings: [NAMING] }))).toBe(false)
    expect(canPublish(withPublication(approval, 'https://github.com/acme/shop/pull/42#1'))).toBe(false)
  })
})

describe('the same pull request presented again', () => {
  test('what the person ticked and the status they chose stay', () => {
    const previous: Review = { ...withSelection(parsed(), ['4']), status: 'APPROVED' }
    const review = keepPersonChoices(previous, parsed({ findings: [{ ...ROUNDING, body: 'réécrit' }, TAX_DATE, NAMING] }))
    expect(review.status).toBe('APPROVED')
    expect(review.findings.map(({ id, isSelected }) => [id, isSelected])).toEqual([['1', false], ['3', false], ['4', true]])
    expect(review.findings[0]?.body).toBe('réécrit')
  })

  test('a finding Claude moves to the proposed ones is ticked', () => {
    const review = keepPersonChoices(parsed(), parsed({ findings: [ROUNDING, { ...TAX_DATE, setAsideReason: undefined }] }))
    expect(review.findings.map(({ isSelected }) => isSelected)).toEqual([true, true])
  })

  test('another pull request starts afresh', () => {
    const review = keepPersonChoices(withSelection(parsed(), []), parsed({ pullRequestNumber: 43 }))
    expect(review.findings[0]?.isSelected).toBe(true)
  })
})
