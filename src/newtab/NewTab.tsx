/**
 * Prompt library — the new tab takeover.
 *
 * Shell only for now: the grid, magazines, templates, tag cloud, saved items
 * and prompt detail views are ported from v1's newtab-script in a later pass.
 * It exists already so the manifest's chrome_url_overrides target is real and
 * the page can be opened and styled end to end.
 */
export function NewTab() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-8 py-10">
      <header className="flex items-center justify-between gap-6">
        <img
          src="/brand/wordmark.png"
          alt="PromptsGenii"
          className="h-10 w-auto object-contain object-left"
        />
      </header>

      <div className="flex flex-1 items-center justify-center">
        <p className="text-sm text-fg-muted">Prompt library — coming in this port.</p>
      </div>
    </main>
  )
}
