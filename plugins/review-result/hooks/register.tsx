import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Finding, Review } from '../types'
import {
  COMMAND_NAME,
  NOTHING_PRESENTED,
  PANE_ID,
  PRESENT_TOOL_DESCRIPTION,
  PRESENT_TOOL_FULL_NAME,
  PRESENT_TOOL_NAME,
  PUBLISHED_TOOL_DESCRIPTION,
  PUBLISHED_TOOL_FULL_NAME,
  PUBLISHED_TOOL_NAME,
  SELECTION_TOOL_DESCRIPTION,
  SELECTION_TOOL_FULL_NAME,
  SELECTION_TOOL_NAME,
} from './constants'
import { labelsOf } from './labels'
import {
  canPublish,
  gitHubPayloadOf,
  keepPersonChoices,
  leftOutFindingsOf,
  parsePresentedReview,
  PRESENT_TOOL_INPUT_SCHEMA,
  selectedFindingsOf,
  withPublication,
} from './review'
import { renderBand } from './view/band'
import { renderPane, type PaneActions } from './view/pane'

const reviewAtom = atom({ plugin: 'review-result', key: 'review' } as const, null, { shape: 'review-1' })
const expandedFindingIdsAtom = atom({ plugin: 'review-result', key: 'expandedFindingIds' } as const, [])
const isBandHiddenAtom = atom({ plugin: 'review-result', key: 'isBandHidden' } as const, false)

async function changeReview($: EngineInterface, change: (review: Review) => Review): Promise<void> {
  await update($, reviewAtom, review => (review === null ? null : change(review)))
}

async function openPane($: EngineInterface): Promise<boolean> {
  const review = await read($, reviewAtom)
  const title = review === null ? 'Review' : `Review #${review.pullRequestNumber}`

  return (await $.ui.open({ id: PANE_ID, title, focus: true, closeOnEscape: true })).isPlaced
}

async function requestPublication($: EngineInterface): Promise<void> {
  const review = await read($, reviewAtom)
  if (review === null || review.publicationRequest.state === 'requested' || !canPublish(review)) {
    return
  }
  await changeReview($, current => ({ ...current, publicationRequest: { state: 'requested', turnId: null } }))
  const labels = labelsOf(review.language)
  const submitted = await $.prompt
    .submit({
      text: labels.publishRequest(review.pullRequestNumber, review.status, selectedFindingsOf(review).length),
      asUser: true,
      consent: 'Pressed the publish button of the review pane',
    })
    .catch(() => null)
  if (submitted === null || 'drop' in submitted) {
    await changeReview($, current => ({ ...current, publicationRequest: { state: 'none' } }))
  }
}

async function askForRewrite($: EngineInterface, finding: Finding): Promise<void> {
  const review = await read($, reviewAtom)
  if (review !== null) {
    await $.prompt.fill({ text: labelsOf(review.language).rewriteRequest(review.pullRequestNumber, finding.title) })
  }
}

function paneActionsOf($: EngineInterface): PaneActions {
  return {
    toggleSelected: findingId =>
      changeReview($, review =>
        review.publicationRequest.state === 'requested'
          ? review
          : {
              ...review,
              findings: review.findings.map(finding =>
                finding.id === findingId && !finding.isPublished ? { ...finding, isSelected: !finding.isSelected } : finding,
              ),
            },
      ),
    toggleExpanded: async findingId => {
      await update($, expandedFindingIdsAtom, ids => (ids.includes(findingId) ? ids.filter(id => id !== findingId) : [...ids, findingId]))
    },
    chooseStatus: status =>
      changeReview($, review => (review.publicationRequest.state === 'requested' ? review : { ...review, status })),
    askForRewrite: finding => askForRewrite($, finding),
    publish: () => requestPublication($),
  }
}

export const register: Register = on => {
  let mainTurnId: string | null = null

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: COMMAND_NAME, description: 'Open the outcome of the last pull request review' })
    await $.tool.register({
      name: PRESENT_TOOL_NAME,
      description: PRESENT_TOOL_DESCRIPTION,
      searchHint: 'pull request review result verdict comments pane',
      inputSchema: PRESENT_TOOL_INPUT_SCHEMA,
    })
    await $.tool.register({
      name: SELECTION_TOOL_NAME,
      description: SELECTION_TOOL_DESCRIPTION,
      searchHint: 'pull request review payload to publish on GitHub',
    })
    await $.tool.register({
      name: PUBLISHED_TOOL_NAME,
      description: PUBLISHED_TOOL_DESCRIPTION,
      searchHint: 'pull request review published on GitHub',
      inputSchema: {
        type: 'object',
        required: ['reviewUrl'],
        properties: { reviewUrl: { type: 'string', description: 'The html_url GitHub returned for the review.' } },
      },
    })

    return next(e)
  })

  on('command.run', { command: COMMAND_NAME }, async $ => {
    const review = await read($, reviewAtom)
    if (review === null) {
      return { text: NOTHING_PRESENTED }
    }
    await update($, isBandHiddenAtom, () => false)
    const isPlaced = await openPane($)

    return { text: isPlaced ? 'Review pane opened.' : 'Review pane waiting for a wider terminal.' }
  })

  on('tool.call', { tool: PRESENT_TOOL_FULL_NAME }, async ($, e) => {
    const parsed = parsePresentedReview(e as unknown as Record<string, unknown>)
    if (parsed.review === null) {
      return { deny: parsed.problem }
    }
    const presented = parsed.review
    const previous = await read($, reviewAtom)
    const review = keepPersonChoices(previous, presented)
    await update($, reviewAtom, () => review)
    if (previous?.pullRequestNumber !== review.pullRequestNumber) {
      await update($, expandedFindingIdsAtom, () => [])
    }
    await update($, isBandHiddenAtom, () => false)

    return {
      result:
        `Shown to the user: ${review.status}, ${selectedFindingsOf(review).length} to publish, ${leftOutFindingsOf(review).length} left out. ` +
        `They may change this selection in the pane: before publishing, call ${SELECTION_TOOL_NAME}, publish exactly what it returns, then call ${PUBLISHED_TOOL_NAME}.`,
    }
  })

  on('tool.call', { tool: SELECTION_TOOL_FULL_NAME }, async $ => {
    const review = await read($, reviewAtom)
    if (review === null) {
      return { deny: NOTHING_PRESENTED }
    }
    if (!canPublish(review)) {
      return { deny: `Nothing is selected in the pane for a ${review.status} review: there is nothing to publish.` }
    }
    // What is being published no longer changes under it, until this turn ends.
    await changeReview($, current => ({ ...current, publicationRequest: { state: 'requested', turnId: mainTurnId } }))

    return { result: JSON.stringify({ pullRequestNumber: review.pullRequestNumber, payload: gitHubPayloadOf(review) }, null, 2) }
  })

  on('tool.call', { tool: PUBLISHED_TOOL_FULL_NAME }, async ($, e) => {
    const reviewUrl = (e as { reviewUrl?: unknown }).reviewUrl
    if (typeof reviewUrl !== 'string' || !reviewUrl.startsWith('https://')) {
      return { deny: 'reviewUrl must be the https address GitHub returned.' }
    }
    if ((await read($, reviewAtom)) === null) {
      return { deny: NOTHING_PRESENTED }
    }
    await changeReview($, review => withPublication(review, reviewUrl))

    return { result: 'Shown as published.' }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      mainTurnId = e.turnId
      const review = await read($, reviewAtom)
      if (
        review?.publicationRequest.state === 'requested' &&
        review.publicationRequest.turnId === null &&
        e.text.includes(labelsOf(review.language).publishRequest(review.pullRequestNumber, review.status, selectedFindingsOf(review).length))
      ) {
        await changeReview($, current => ({ ...current, publicationRequest: { state: 'requested', turnId: e.turnId } }))
      }
    }

    return next(e)
  })

  // A publication that failed or was declined leaves the review as it was, ready to be published again.
  on('turn.complete', async ($, e, next) => {
    const request = (await read($, reviewAtom))?.publicationRequest
    if (e.agentId === undefined && request?.state === 'requested' && request.turnId === e.turnId) {
      await changeReview($, review => ({ ...review, publicationRequest: { state: 'none' } }))
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const review = await read($, reviewAtom)
    if (review === null || e.props.hasSurvey || (await read($, isBandHiddenAtom))) {
      return next(e)
    }

    return renderBand($.ui.resolve(e), review, {
      openPane: async () => {
        await openPane($)
      },
      hideBand: async () => {
        await update($, isBandHiddenAtom, () => true)
      },
    })
  })

  on('ui.render', { component: 'Pane', requestId: PANE_ID }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const review = await read($, reviewAtom)
    if (review === null) {
      const { Text } = elements

      return <Text dimColor>{NOTHING_PRESENTED}</Text>
    }

    return renderPane(elements, review, await read($, expandedFindingIdsAtom), paneActionsOf($))
  })
}
