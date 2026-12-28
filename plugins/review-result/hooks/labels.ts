import type { FindingKind, ReviewLanguage } from '../types'

export type Labels = {
  kinds: Record<FindingKind, string>
  comments: (count: number) => string
  setAside: (count: number) => string
  proposedSection: string
  setAsideSection: string
  noFinding: string
  notPublished: string
  publishing: string
  published: string
  open: string
  status: string
  proposedStatus: string
  publish: (commentCount: number) => string
  publishStatusOnly: string
  nothingToPublish: string
  rewrite: string
  globalComment: string
  publishRequest: (pullRequestNumber: number, status: string, commentCount: number) => string
  rewriteRequest: (pullRequestNumber: number, title: string) => string
  unaddressedRequirementsHeading: string
  seeInlineComments: string
}

const FRENCH: Labels = {
  kinds: { critical: 'Critique', important: 'Important', requirement: 'Besoin non traité', question: 'Question', minor: 'Mineur' },
  comments: count => `${count} ${count > 1 ? 'commentaires' : 'commentaire'}`,
  setAside: count => `${count} ${count > 1 ? 'laissés' : 'laissé'} de côté`,
  proposedSection: 'PROPOSÉS',
  setAsideSection: 'LAISSÉS DE CÔTÉ',
  noFinding: 'Aucun commentaire.',
  notPublished: 'non publiée',
  publishing: 'publication en cours…',
  published: 'publiée',
  open: 'ouvrir',
  status: 'Statut',
  proposedStatus: 'proposé par la review',
  publish: count => `publier ${count} ${count > 1 ? 'commentaires' : 'commentaire'}`,
  publishStatusOnly: 'publier sans commentaire',
  nothingToPublish: 'Rien à publier : cochez un commentaire.',
  rewrite: 'faire modifier',
  globalComment: 'commentaire global',
  publishRequest: (number, status, count) =>
    `Publie sur GitHub la review de la PR #${number} telle que je l'ai cochée dans le panneau : ${status}, ${FRENCH.comments(count)}.`,
  rewriteRequest: (number, title) => `Dans la review de la PR #${number}, modifie le commentaire « ${title} » : `,
  unaddressedRequirementsHeading: '### Besoins du ticket non traités',
  seeInlineComments: 'Review : voir les commentaires inline.',
}

const ENGLISH: Labels = {
  kinds: { critical: 'Critical', important: 'Important', requirement: 'Not addressed', question: 'Question', minor: 'Minor' },
  comments: count => `${count} ${count === 1 ? 'comment' : 'comments'}`,
  setAside: count => `${count} set aside`,
  proposedSection: 'PROPOSED',
  setAsideSection: 'SET ASIDE',
  noFinding: 'No comment.',
  notPublished: 'not published',
  publishing: 'publishing…',
  published: 'published',
  open: 'open',
  status: 'Status',
  proposedStatus: 'proposed by the review',
  publish: count => `publish ${ENGLISH.comments(count)}`,
  publishStatusOnly: 'publish without comment',
  nothingToPublish: 'Nothing to publish: tick a comment.',
  rewrite: 'have it changed',
  globalComment: 'global comment',
  publishRequest: (number, status, count) =>
    `Publish the review of PR #${number} on GitHub as I ticked it in the pane: ${status}, ${ENGLISH.comments(count)}.`,
  rewriteRequest: (number, title) => `In the review of PR #${number}, change the comment "${title}": `,
  unaddressedRequirementsHeading: '### Unaddressed ticket requirements',
  seeInlineComments: 'Review: see the inline comments.',
}

const LABELS_BY_LANGUAGE: Record<ReviewLanguage, Labels> = { fr: FRENCH, en: ENGLISH }

export function labelsOf(language: ReviewLanguage): Labels {
  return LABELS_BY_LANGUAGE[language]
}
