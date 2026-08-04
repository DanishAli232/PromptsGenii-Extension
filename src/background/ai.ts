import { getDefaultProvider, getProviderKey } from '@/lib/providers'
import type { ProviderId } from '@/lib/types'

/**
 * Text and vision calls for the three providers v1 supported.
 *
 * v1 pulled in the `openai` npm package and `@google/generative-ai` just to
 * make one POST each, which is why its service worker bundle carried a
 * browser HTTP stack it never needed. These are plain fetch calls to the same
 * REST endpoints — no SDKs.
 */

const TIMEOUT_MS = 60_000

const ENHANCE_SYSTEM =
  'You rewrite image-generation prompts. Return only the improved prompt: ' +
  'concrete subject, composition, lighting, medium and style. Keep any ' +
  '--flags exactly as given. No preamble, no quotes, no explanation.'

const ANSWER_SYSTEM =
  'Answer the question about the supplied image directly and concretely. ' +
  'No preamble.'

const DESCRIBE_SYSTEM =
  'Write a single image-generation prompt that would recreate the supplied ' +
  'image. Describe subject, composition, lighting, colour and medium. ' +
  'Return only the prompt.'

export class AiError extends Error {}

interface Message {
  role: 'system' | 'user'
  content: unknown
}

async function post(url: string, key: string, body: unknown, extra?: HeadersInit) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      ...extra,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    // Surface the two failures users actually hit, rather than a bare status.
    if (res.status === 401) throw new AiError('That API key was rejected.')
    if (res.status === 429)
      throw new AiError('Rate limit or quota exceeded for this API key.')
    throw new AiError(`Provider error ${res.status}. ${detail.slice(0, 160)}`)
  }
  return res.json()
}

async function chatCompletions(
  endpoint: string,
  key: string,
  model: string,
  messages: Message[],
  extraHeaders?: HeadersInit,
): Promise<string> {
  const data = (await post(endpoint, key, { model, messages }, extraHeaders)) as {
    choices?: { message?: { content?: string } }[]
  }
  const text = data.choices?.[0]?.message?.content?.trim()
  if (!text) throw new AiError('The provider returned an empty response.')
  return text
}

/** Gemini's REST shape differs enough to warrant its own path. */
async function gemini(
  key: string,
  model: string,
  parts: unknown[],
  system: string,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  if (!res.ok) {
    if (res.status === 400 || res.status === 403)
      throw new AiError('That Gemini API key was rejected.')
    throw new AiError(`Gemini error ${res.status}.`)
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  if (!text) throw new AiError('Gemini returned an empty response.')
  return text
}

async function resolveProvider(): Promise<{
  id: ProviderId
  key: string
  model: string
}> {
  const id = await getDefaultProvider()
  const stored = await getProviderKey(id)
  if (!stored) {
    throw new AiError('Add an API key in Settings → API Key first.')
  }
  return { id, key: stored.aikey, model: stored.model }
}

/** Fetch an image and inline it, so providers never see the page's cookies. */
async function fetchImageAsBase64(
  url: string,
): Promise<{ mimeType: string; data: string }> {
  // An uploaded file arrives as a data: URL and needs no network round-trip.
  const inline = /^data:([^;,]+)[^,]*,(.*)$/s.exec(url)
  if (inline) return { mimeType: inline[1], data: inline[2] }

  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new AiError(`Could not load that image (${res.status}).`)

  const blob = await res.blob()
  if (blob.size > 8 * 1024 * 1024) {
    throw new AiError('That image is too large (limit 8MB).')
  }

  const buffer = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  // Chunked to avoid blowing the argument limit on large buffers.
  for (let i = 0; i < buffer.length; i += 0x8000) {
    binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000))
  }
  return { mimeType: blob.type || 'image/jpeg', data: btoa(binary) }
}

export async function enhancePrompt(prompt: string): Promise<string> {
  const { id, key, model } = await resolveProvider()
  const messages: Message[] = [
    { role: 'system', content: ENHANCE_SYSTEM },
    { role: 'user', content: prompt },
  ]

  switch (id) {
    case 'OpenAI':
      return chatCompletions(
        'https://api.openai.com/v1/chat/completions',
        key,
        model,
        messages,
      )
    case 'openRouter':
      return chatCompletions(
        'https://openrouter.ai/api/v1/chat/completions',
        key,
        model,
        messages,
        { 'HTTP-Referer': 'https://promptsgenii.com', 'X-Title': 'PromptsGenii' },
      )
    case 'GeminiAI':
      return gemini(key, model, [{ text: prompt }], ENHANCE_SYSTEM)
  }
}

export async function imageToPrompt(
  imageUrl: string,
  question?: string,
): Promise<string> {
  const { id, key, model } = await resolveProvider()
  // A custom question turns this into a general "ask about this image" call,
  // which is what v1's CustomAIBox did.
  const system = question?.trim() ? ANSWER_SYSTEM : DESCRIBE_SYSTEM
  const ask = question?.trim() || 'Write a prompt that would generate this image.'

  if (id === 'GeminiAI') {
    const { mimeType, data } = await fetchImageAsBase64(imageUrl)
    return gemini(
      key,
      model,
      [{ text: ask }, { inlineData: { mimeType, data } }],
      system,
    )
  }

  // OpenAI and OpenRouter both take the chat-completions vision shape. Remote
  // URLs are inlined first — v1 passed the page URL straight through, which
  // failed with "400 Invalid image" whenever the host required a referer or
  // sat behind auth, and it then retried through a second code path.
  const { mimeType, data } = await fetchImageAsBase64(imageUrl)
  const dataUrl = `data:${mimeType};base64,${data}`

  const messages: Message[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: [
        { type: 'text', text: ask },
        { type: 'image_url', image_url: { url: dataUrl } },
      ],
    },
  ]

  return chatCompletions(
    id === 'OpenAI'
      ? 'https://api.openai.com/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions',
    key,
    model,
    messages,
    id === 'openRouter'
      ? { 'HTTP-Referer': 'https://promptsgenii.com', 'X-Title': 'PromptsGenii' }
      : undefined,
  )
}
