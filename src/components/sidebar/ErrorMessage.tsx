import { ShieldX } from 'lucide-react'

export function ErrorMessage({
  message,
  onOpenApiKeys,
}: {
  message: string
  onOpenApiKeys?: () => void
}) {
  const advice = adviceFor(message)

  return (
    <div className="z-[100] flex min-w-[330px] max-w-[420px] flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.06] p-6 text-center shadow-[0_20px_60px_-15px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-2xl">
      <span className="grid size-14 place-items-center rounded-full bg-red-500/10 ring-1 ring-red-500/30 shadow-[0_0_28px_-6px_rgba(239,68,68,0.5)]">
        <ShieldX size={26} className="text-red-400" aria-hidden />
      </span>

      <p className="mt-3 text-[16px] font-semibold tracking-[0.2px] text-fg">
        {advice.title}
      </p>

      <p className="text-[13px] leading-relaxed text-fg-subtle">{advice.text}</p>

      {advice.showKeyLink && onOpenApiKeys && (
        <button
          type="button"
          onClick={onOpenApiKeys}
          className="mt-4 cursor-pointer rounded-full bg-[image:var(--pg-gradient)] px-4 py-2 text-[13px] font-medium text-white shadow-[0_0_16px_-4px_rgba(120,86,217,0.7)] transition-transform outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
        >
          Open API keys
        </button>
      )}
    </div>
  )
}

function adviceFor(message: string): {
  title: string
  text: string
  showKeyLink: boolean
} {
  const m = message.toLowerCase()

  if (m.includes('current quota') || m.includes('rate limit') || m.includes('429')) {
    return {
      title: 'Quota Exceeded',
      text: 'Your provider account is out of quota or is being rate limited. Check your billing, then try again.',
      showKeyLink: true,
    }
  }
  if (m.includes('400 invalid image') || m.includes('could not load that image')) {
    return {
      title: 'Image Error',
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
      title: 'Invalid API Key',
      text: 'That API key was rejected. Check it, or paste a new one.',
      showKeyLink: true,
    }
  }
  if (m.includes('setupkey') || m.includes('add an api key')) {
    return {
      title: 'Configuration Error',
      text: 'No API key is set up yet. Add one to generate prompts for this image.',
      showKeyLink: true,
    }
  }
  if (m.includes('too large')) {
    return { title: 'File Too Large', text: message, showKeyLink: false }
  }
  return { title: 'Something Went Wrong', text: message, showKeyLink: false }
}