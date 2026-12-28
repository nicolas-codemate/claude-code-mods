import { expect, test } from 'claude-code/testing'

import { drawnText, markPublished, mountBand, mountPane, presentReview, readSelection, reviewInput, stubWorld, TAX_DATE } from './test-support'

const PUBLISHED_URL = 'https://github.com/acme/shop/pull/42#pullrequestreview-1'

test('the band gives the verdict and the counts, opens the pane and can be put away', async ($, on) => {
  const world = stubWorld(on)
  const band = await mountBand($)
  expect(await drawnText(band)).toBe('engine band')

  await presentReview($)
  const text = await drawnText(band)
  for (const part of ['PR #42', '● COMMENT', '1 commentaire', '2 laissés de côté', 'non publiée']) {
    expect(text).toContain(part)
  }
  await band.press({ key: 'open-review' })
  expect(world.openedPaneIds).toEqual(['review-result'])
  await band.press({ key: 'hide-review' })
  expect(await drawnText(band)).toBe('engine band')

  await presentReview($)
  expect(await drawnText(band)).toContain('PR #42')
  await band.unmount()
})

test('a finding unfolds on the text GitHub would receive', async ($, on) => {
  const world = stubWorld(on)
  await presentReview($)
  const pane = await mountPane($)
  expect(await drawnText(pane)).toContain('déjà posée sur le ticket')
  expect(await pane.find({ key: 'body-3' })).toBeUndefined()

  await pane.press({ key: 'expand-3' })
  expect((await pane.find({ key: 'body-3' }))?.props.text).toBe(TAX_DATE.body)
  await pane.press({ key: 'rewrite-3' })
  expect(world.filledTexts).toEqual(['Dans la review de la PR #42, modifie le commentaire « Quelle date fixe la taxe ? » : '])
  await pane.press({ key: 'expand-3' })
  expect(await pane.find({ key: 'body-3' })).toBeUndefined()
  await pane.unmount()
})

test('what is ticked in the pane is what Claude gets to publish, then shows as published', async ($, on) => {
  const world = stubWorld(on)
  await presentReview($)
  const pane = await mountPane($)
  await pane.press({ key: 'select-1' })
  expect(await pane.find({ key: 'publish' })).toBeUndefined()
  await pane.press({ key: 'select-3' })
  await pane.press({ key: 'select-4' })
  await pane.press({ key: 'status-REQUEST_CHANGES' })
  await pane.press({ key: 'publish' })
  expect(world.submittedTexts).toEqual([
    "Publie sur GitHub la review de la PR #42 telle que je l'ai cochée dans le panneau : REQUEST_CHANGES, 2 commentaires.",
  ])
  expect(await pane.find({ key: 'select-1' })).toBeUndefined()
  expect(await pane.find({ key: 'publish' })).toBeUndefined()

  const selection = JSON.parse((await readSelection($)).result ?? '{}')
  expect(selection.pullRequestNumber).toBe(42)
  expect(selection.payload.event).toBe('REQUEST_CHANGES')
  expect(selection.payload.body).toBe(TAX_DATE.body)
  expect(selection.payload.comments.map((comment: { path: string }) => comment.path)).toEqual(['src/Tax.php'])

  await markPublished($, PUBLISHED_URL)
  expect(await drawnText(pane)).toContain('publiée')
  expect(await pane.find({ key: 'select-3' })).toBeUndefined()

  await pane.press({ key: 'select-1' })
  expect((await pane.find({ key: 'publish' }))?.text).toContain('publier 1 commentaire')
  await pane.unmount()
})

test('a publication that did not go through can be asked for again', async ($, on) => {
  const world = stubWorld(on)
  await presentReview($)
  const pane = await mountPane($)
  await $.turn.start({ text: 'autre chose', turnId: 'turn-1' } as never)
  await pane.press({ key: 'publish' })
  await $.turn.complete({ turnId: 'turn-1', answer: '', durationMs: 1, isAborted: false, reason: 'answer' } as never)
  expect(await pane.find({ key: 'publish' })).toBeUndefined()

  await $.turn.start({ text: world.submittedTexts[0], turnId: 'turn-2' } as never)
  await $.turn.complete({ turnId: 'turn-2', answer: '', durationMs: 1, isAborted: false, reason: 'answer' } as never)
  expect(await pane.find({ key: 'publish' })).toBeDefined()
  expect(await drawnText(pane)).toContain('non publiée')
  await pane.unmount()
})

test('the tools refuse what they cannot serve', async ($, on) => {
  stubWorld(on)
  expect((await readSelection($)).deny).toContain('No review was presented')
  expect((await presentReview($, reviewInput({ status: 'BLOCKED' }))).deny).toContain('status must be one of')
  await presentReview($, reviewInput({ findings: [TAX_DATE] }))
  expect((await readSelection($)).deny).toContain('nothing to publish')
  expect((await markPublished($, 'done')).deny).toContain('https')
})
