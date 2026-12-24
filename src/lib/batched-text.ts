import { startTransition } from 'react'

// Streaming token bursts coalesce to one scheduled update per animation frame.
// finish() deliberately flushes remaining text before closing the sink.
// Does not contact a model or infer that a lower INP has been measured.
export function createBatchedText(
  onText: (text: string) => void,
  options: {
    schedule?: (callback: FrameRequestCallback) => number
    cancel?: (id: number) => void
    maxCharacters?: number
  } = {},
) {
  const schedule = options.schedule ?? requestAnimationFrame,
    cancel = options.cancel ?? cancelAnimationFrame
  const max = options.maxCharacters ?? 32_000
  let frame: number | null = null,
    pending = '',
    text = '',
    stopped = false
  const flush = () => {
    frame = null
    if (!stopped && pending) {
      text += pending
      pending = ''
      startTransition(() => onText(text))
    }
  }
  return {
    append(token: string) {
      if (stopped) return
      if (text.length + pending.length + token.length > max)
        throw Error('STREAM_LIMIT')
      pending += token
      if (frame === null) frame = schedule(flush)
    },
    finish() {
      if (frame !== null) cancel(frame)
      flush()
      stopped = true
    },
    cancel() {
      stopped = true
      if (frame !== null) cancel(frame)
      frame = null
      pending = ''
    },
  }
}
