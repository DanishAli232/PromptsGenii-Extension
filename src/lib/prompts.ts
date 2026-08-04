export interface Prompt {
  id: string
  title: string
  tag: string
  body: string
}

/** Seed content so the panel has something real to render on first install. */
export const SEED_PROMPTS: Prompt[] = [
  {
    id: 'summarize',
    title: 'Summarize this page',
    tag: 'Reading',
    body: 'Summarize the page I am on in five bullet points. Lead with the conclusion, then the supporting facts. Flag anything that reads like marketing rather than evidence.',
  },
  {
    id: 'rewrite',
    title: 'Rewrite, plainer',
    tag: 'Writing',
    body: 'Rewrite the following so a smart person outside the field understands it on one read. Keep every fact. Cut hedging, jargon, and filler.\n\n---\n',
  },
  {
    id: 'reply',
    title: 'Draft a reply',
    tag: 'Email',
    body: 'Draft a reply to the message below. Match its register, answer every question it asks, and end with one clear next step.\n\n---\n',
  },
  {
    id: 'review',
    title: 'Review this diff',
    tag: 'Code',
    body: 'Review this change for correctness first, then for readability. Point at concrete failure cases with inputs, not general advice. Say plainly if it looks fine.\n\n---\n',
  },
  {
    id: 'counter',
    title: 'Argue the other side',
    tag: 'Thinking',
    body: 'Take the strongest possible position against the argument below. No strawmen — steelman it, then state what evidence would settle the disagreement.\n\n---\n',
  },
]
