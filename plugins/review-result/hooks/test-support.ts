import type { On } from 'claude-code'
import type { Engine, Mounted } from 'claude-code/testing'

import { PANE_ID, PRESENT_TOOL_FULL_NAME, PUBLISHED_TOOL_FULL_NAME, SELECTION_TOOL_FULL_NAME } from './constants'

export const ROUNDING = {
  id: '1',
  kind: 'important',
  title: 'Le total est arrondi deux fois',
  path: 'src/Total.php',
  line: 12,
  body: '**Important** : le total est arrondi deux fois.',
}
export const MISSING_EXPORT = { id: '2', kind: 'requirement', title: 'Export CSV absent', body: 'Export CSV : aucun bouton.' }
export const TAX_DATE = {
  id: '3',
  kind: 'question',
  title: 'Quelle date fixe la taxe ?',
  body: 'La date de commande ou de facture ?',
  setAsideReason: 'déjà posée sur le ticket',
}
export const NAMING = {
  id: '4',
  kind: 'minor',
  title: 'Nom peu clair',
  path: 'src/Tax.php',
  line: 3,
  body: '`$t` est peu clair.',
  setAsideReason: 'mineur',
}

export function reviewInput(changes: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    pullRequestNumber: 42,
    pullRequestTitle: 'Ajouter la taxe',
    pullRequestUrl: 'https://github.com/acme/shop/pull/42',
    status: 'COMMENT',
    findings: [NAMING, ROUNDING, TAX_DATE],
    ...changes,
  }
}

export type World = { submittedTexts: string[]; filledTexts: string[]; openedPaneIds: string[] }

export function stubWorld(on: On): World {
  const world: World = { submittedTexts: [], filledTexts: [], openedPaneIds: [] }
  on('command.register', async (_, e) => ({ value: { command: e.name } }) as never)
  on('tool.register', async (_, e) => ({ value: { tool: e.name } }) as never)
  on('session.start', async () => ({ cwd: '/work/shop' }) as never)
  on('ui.open', async (_, e) => {
    world.openedPaneIds.push(e.id)
    return { value: { isPlaced: true } } as never
  })
  on('prompt.submit', async (_, e) => {
    world.submittedTexts.push(e.text)
    return { text: e.text } as never
  })
  on('prompt.fill', async (_, e) => {
    world.filledTexts.push(e.text)
    return { isFilled: true } as never
  })
  on('turn.start', async (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', async () => ({ text: '' }) as never)
  on('ui.render', { component: 'AbovePrompt' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return h(Text, {}, 'engine band') as never
  })

  return world
}

async function callTool($: Engine, tool: string, input: Record<string, unknown> = {}): Promise<{ result?: string; deny?: string }> {
  return (await $.tool.call({ tool, tool_use_id: 'call-1', ...input } as never)) as { result?: string; deny?: string }
}

export const presentReview = ($: Engine, input: Record<string, unknown> = reviewInput()) => callTool($, PRESENT_TOOL_FULL_NAME, input)
export const readSelection = ($: Engine) => callTool($, SELECTION_TOOL_FULL_NAME)
export const markPublished = ($: Engine, reviewUrl: string) => callTool($, PUBLISHED_TOOL_FULL_NAME, { reviewUrl })

export async function mountPane($: Engine): Promise<Mounted<'terminal', 'Pane'>> {
  return $.ui.mount({
    plugin: 'review-result',
    surface: 'terminal',
    component: 'Pane',
    requestId: PANE_ID,
    props: { title: 'Review', isFocused: true, bodyColumns: 80, placement: 'dock' } as never,
  })
}

export async function mountBand($: Engine): Promise<Mounted<'terminal', 'AbovePrompt'>> {
  return $.ui.mount({
    plugin: 'review-result',
    surface: 'terminal',
    component: 'AbovePrompt',
    props: { hasSurvey: false, isCollapsed: false } as never,
  } as never) as never
}

export async function drawnText(mounted: { findAll: (query: { type: 'Text' }) => Promise<{ text: string }[]> }): Promise<string> {
  return (await mounted.findAll({ type: 'Text' })).map(({ text }) => text).join('\n')
}
