import type { ElementTable } from 'claude-code'

import type { Finding, Review, ReviewStatus } from '../../types'
import { labelsOf, type Labels } from '../labels'
import { canPublish, isInline, isSetAside, REVIEW_STATUSES, selectedFindingsOf } from '../review'
import { publicationLabelOf } from './band'
import { COLOR_BY_KIND, COLOR_BY_STATUS } from './colors'

export type PaneElements = Pick<ElementTable, 'Box' | 'Text' | 'Button' | 'Markdown' | 'Link'>

export type PaneActions = {
  toggleSelected: (findingId: string) => Promise<void>
  toggleExpanded: (findingId: string) => Promise<void>
  chooseStatus: (status: ReviewStatus) => Promise<void>
  askForRewrite: (finding: Finding) => Promise<void>
  publish: () => Promise<void>
}

export function renderPane(ui: PaneElements, review: Review, expandedFindingIds: readonly string[], actions: PaneActions) {
  const { Box, Text, Button, Link } = ui
  const labels = labelsOf(review.language)
  const isPublishing = review.publicationRequest.state === 'requested'
  const proposedFindings = review.findings.filter(finding => !isSetAside(finding))
  const setAsideFindings = review.findings.filter(isSetAside)
  const selectedCount = selectedFindingsOf(review).length
  const drawFinding = (finding: Finding) =>
    renderFinding(ui, labels, finding, expandedFindingIds.includes(finding.id), isPublishing, actions)

  return (
    <Box flexDirection="column" paddingX={1} gap={1}>
      <Box flexDirection="column">
        <Text bold>
          PR #{review.pullRequestNumber} · {review.pullRequestTitle}
        </Text>
        <Box gap={2} flexWrap="wrap">
          <Text bold color={COLOR_BY_STATUS[review.status]}>
            ● {review.status}
          </Text>
          <Text>{labels.comments(selectedCount)}</Text>
          <Text dimColor>{publicationLabelOf(review)}</Text>
          {(review.publishedReviewUrl ?? review.pullRequestUrl) !== null && (
            <Link href={review.publishedReviewUrl ?? review.pullRequestUrl ?? ''} label="GitHub ↗" />
          )}
        </Box>
      </Box>
      <Box flexDirection="column">
        <Text bold dimColor>
          {labels.proposedSection} ({proposedFindings.length})
        </Text>
        {proposedFindings.length === 0 && <Text dimColor>{labels.noFinding}</Text>}
        {proposedFindings.map(drawFinding)}
      </Box>
      {setAsideFindings.length > 0 && (
        <Box flexDirection="column">
          <Text bold dimColor>
            {labels.setAsideSection} ({setAsideFindings.length})
          </Text>
          {setAsideFindings.map(drawFinding)}
        </Box>
      )}
      <Box flexDirection="column">
        <Text bold dimColor>
          {labels.status}
        </Text>
        {REVIEW_STATUSES.map(status => (
          <Box key={`status-row-${status}`} gap={2}>
            {isPublishing ? (
              <Text dimColor>{statusLabelOf(status, review)}</Text>
            ) : (
              <Button key={`status-${status}`} plain label={statusLabelOf(status, review)} onPress={() => actions.chooseStatus(status)} />
            )}
            {status === review.proposedStatus && <Text dimColor>{labels.proposedStatus}</Text>}
          </Box>
        ))}
      </Box>
      {renderPublication(ui, labels, review, selectedCount, isPublishing, actions)}
    </Box>
  )
}

function statusLabelOf(status: ReviewStatus, review: Review): string {
  return `${status === review.status ? '(•)' : '( )'} ${status}`
}

function renderPublication({ Text, Button }: PaneElements, labels: Labels, review: Review, selectedCount: number, isPublishing: boolean, actions: PaneActions) {
  if (isPublishing) {
    return <Text color="warning">{labels.publishing}</Text>
  }
  if (!canPublish(review)) {
    return <Text dimColor>{labels.nothingToPublish}</Text>
  }

  return (
    <Button
      key="publish"
      variant="primary"
      label={selectedCount === 0 ? labels.publishStatusOnly : labels.publish(selectedCount)}
      onPress={actions.publish}
    />
  )
}

function renderFinding(ui: PaneElements, labels: Labels, finding: Finding, isExpanded: boolean, isPublishing: boolean, actions: PaneActions) {
  const { Box, Text, Button, Markdown } = ui
  const place = isInline(finding) ? `${finding.path}:${finding.line}` : [finding.path, labels.globalComment].filter(part => part !== null).join(' · ')
  const mark = finding.isPublished ? ' ✓ ' : finding.isSelected ? '[x]' : '[ ]'

  return (
    <Box key={`finding-${finding.id}`} flexDirection="column">
      <Box gap={1}>
        <Box flexShrink={0}>
          {finding.isPublished || isPublishing ? (
            <Text color={finding.isPublished ? 'success' : undefined}>{mark}</Text>
          ) : (
            <Button key={`select-${finding.id}`} plain label={mark} onPress={() => actions.toggleSelected(finding.id)} />
          )}
        </Box>
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Button key={`expand-${finding.id}`} plain label={finding.title} onPress={() => actions.toggleExpanded(finding.id)}>
            <Text color={COLOR_BY_KIND[finding.kind]}>{labels.kinds[finding.kind]}</Text>
            <Text>
              {' '}
              {finding.title} {isExpanded ? '▾' : '▸'}
            </Text>
          </Button>
          <Text dimColor>{finding.setAsideReason === null ? place : `${place} · ${finding.setAsideReason}`}</Text>
          {isExpanded && (
            <Box flexDirection="column" marginY={1} gap={1}>
              <Markdown key={`body-${finding.id}`} text={finding.body} />
              {!finding.isPublished && !isPublishing && (
                <Button key={`rewrite-${finding.id}`} dimColor label={labels.rewrite} onPress={() => actions.askForRewrite(finding)} />
              )}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  )
}
