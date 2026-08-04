/**
 * v1's customBox/ErrorMessages: a translucent card with an x-circle, the
 * heading "Error Message", and guidance tailored to the failure.
 *
 * v1 matched on raw provider strings ("current quota", "401 Incorrect API key
 * provided", "Please pass a valid API key", "400 Invalid image"). Those still
 * arrive, so they are still recognised — but each now renders an explanation
 * of what to do rather than the provider's raw text.
 */
export function ErrorMessage({
  message,
  onOpenApiKeys,
}: {
  message: string
  onOpenApiKeys?: () => void
}) {
  const advice = adviceFor(message)

  return (
    <div className="z-[100] m-[19px] flex min-w-[330px] max-w-[420px] flex-col items-center justify-center rounded-lg border border-white/5 bg-[#433e3e4a] p-3 text-center text-[15px] leading-[22px] tracking-[1px] text-white/70 backdrop-blur-[1px]">
      <span className="text-[rgb(56,58,102)]">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="34"
          height="34"
          fill="currentColor"
          viewBox="0 0 16 16"
          aria-hidden
        >
          <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293z" />
        </svg>
      </span>

      <p className="p-3 text-[21px]">Error Message</p>

      <p className="m-0">{advice.text}</p>

      {advice.showKeyLink && onOpenApiKeys && (
        <button
          type="button"
          onClick={onOpenApiKeys}
          className="mt-3 cursor-pointer rounded-md bg-magic px-3 py-1.5 text-[13px] font-medium tracking-normal text-white transition-colors hover:bg-magic/85 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open API keys
        </button>
      )}
    </div>
  )
}

function adviceFor(message: string): { text: string; showKeyLink: boolean } {
  const m = message.toLowerCase()

  if (m.includes('current quota') || m.includes('rate limit') || m.includes('429')) {
    return {
      text: 'Your provider account is out of quota or is being rate limited. Check your billing, then try again.',
      showKeyLink: true,
    }
  }
  if (m.includes('400 invalid image') || m.includes('could not load that image')) {
    return {
      text: 'That image could not be read. Try uploading it directly instead of using its address.',
      showKeyLink: false,
    }
  }
  if (
    m.includes('invalid api key') ||
    m.includes('incorrect api key') ||
    m.includes('pass a valid api key') ||
    m.includes('rejected') ||
    m.includes('401')
  ) {
    return {
      text: 'That API key was rejected. Check it, or paste a new one.',
      showKeyLink: true,
    }
  }
  if (m.includes('setupkey') || m.includes('add an api key')) {
    return {
      text: 'No API key is set up yet. Add one to start generating prompts.',
      showKeyLink: true,
    }
  }
  if (m.includes('too large')) {
    return { text: message, showKeyLink: false }
  }
  return { text: message, showKeyLink: false }
}
