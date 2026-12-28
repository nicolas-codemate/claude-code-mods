# review-result

The outcome of a pull request review done by Claude, without looking for it in the report.

A line above the prompt gives the verdict and the counts:

```
PR #42  ● COMMENT  2 commentaires  3 laissés de côté  non publiée  [ ouvrir ]  ✕
```

`ouvrir`, or `/review-result`, opens a pane beside the conversation:

- each comment the review proposes, and each finding it set aside with the reason why;
- a press on a title unfolds the exact text GitHub would receive;
- a tick decides what is published: bring back a finding set aside, or drop a comment;
- the status can be changed (`APPROVED`, `COMMENT`, `REQUEST_CHANGES`);
- `faire modifier` starts a message to Claude about that comment in the prompt;
- `publier` asks Claude to publish what is ticked.

A finding on a line of the diff becomes an inline comment. One without a line, or a ticket requirement not addressed,
goes to the global comment of the review. After a publication, what was left out can still be ticked and published in
a second review.

The pane speaks the language of the review, French or English.

## Install

```
/plugin marketplace add nicolas-codemate/claude-code-mods
/plugin install review-result@codemate-mods
```

## Feeding it from your review skill

The mod does not review anything and does not post anything itself. It gives Claude three tools, which a review skill
names at the right moments:

| Tool | When |
| --- | --- |
| `present_review` | the review is ready: status, and every finding, those set aside included |
| `read_review_selection` | right before publishing: returns the payload of the GitHub reviews API for what is ticked |
| `mark_review_published` | GitHub accepted the review |

Presenting the same pull request again, after a comment was rewritten, keeps what you ticked. A session shows one
review at a time, the last one presented.

## Requirements

Claude Code with mods support (tested with 2.1.355), and the [GitHub CLI](https://cli.github.com) for Claude to publish.

## Development

```
claude plugin validate .
claude plugin test .
```

## License

MIT
