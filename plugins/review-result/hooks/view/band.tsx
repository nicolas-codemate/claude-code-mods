import type { ElementTable } from 'claude-code'

import type { Review } from '../../types'
import { labelsOf } from '../labels'
import { leftOutFindingsOf, selectedFindingsOf } from '../review'
import { COLOR_BY_STATUS } from './colors'

export type BandActions = { openPane: () => Promise<void>; hideBand: () => Promise<void> }

export function renderBand({ Box, Text, Button }: Pick<ElementTable, 'Box' | 'Text' | 'Button'>, review: Review, actions: BandActions) {
  const labels = labelsOf(review.language)
  const leftOutCount = leftOutFindingsOf(review).length
  const selectedCount = selectedFindingsOf(review).length
  const publishedCount = review.findings.filter(({ isPublished }) => isPublished).length

  return (
    <Box gap={2} flexWrap="wrap">
      <Text bold>PR #{review.pullRequestNumber}</Text>
      <Text bold color={COLOR_BY_STATUS[review.status]}>
        ● {review.status}
      </Text>
      <Text>{labels.comments(selectedCount + publishedCount)}</Text>
      {leftOutCount > 0 && <Text dimColor>{labels.setAside(leftOutCount)}</Text>}
      <Text dimColor>{publicationLabelOf(review)}</Text>
      <Button key="open-review" label={labels.open} onPress={actions.openPane} />
      <Button key="hide-review" role="dismiss" plain label="✕" onPress={actions.hideBand} />
    </Box>
  )
}

export function publicationLabelOf(review: Review): string {
  const labels = labelsOf(review.language)
  if (review.publicationRequest.state === 'requested') {
    return labels.publishing
  }

  return review.publishedReviewUrl === null ? labels.notPublished : labels.published
}
