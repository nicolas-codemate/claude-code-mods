export const PANE_ID = 'review-result'
export const COMMAND_NAME = 'review-result'

export const PRESENT_TOOL_NAME = 'present_review'
export const SELECTION_TOOL_NAME = 'read_review_selection'
export const PUBLISHED_TOOL_NAME = 'mark_review_published'
export const PRESENT_TOOL_FULL_NAME = 'mcp__review-result__present_review'
export const SELECTION_TOOL_FULL_NAME = 'mcp__review-result__read_review_selection'
export const PUBLISHED_TOOL_FULL_NAME = 'mcp__review-result__mark_review_published'

export const PRESENT_TOOL_DESCRIPTION =
  'Shows the user the outcome of a pull request review: the verdict and the counts above the prompt, and a pane where ' +
  'they read each comment, bring back a finding that was set aside, drop one, and choose the status. Call it once the ' +
  'review is ready and before asking whether to publish it. Pass every finding, those set aside included. Call it ' +
  'again with the whole list after rewriting a comment, keeping the same ids: what the user ticked is kept.'
export const SELECTION_TOOL_DESCRIPTION =
  'Returns what the user chose to publish in the review pane, as the payload of the GitHub reviews API: event, body ' +
  'and inline comments. Call it right before publishing, however the user asked for it, and publish exactly that.'
export const PUBLISHED_TOOL_DESCRIPTION =
  'Tells the review pane that GitHub accepted the review. Call it after the publication succeeded, never before.'

export const NOTHING_PRESENTED = 'No review was presented in this session.'
