import { useEffect, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { Glass } from '@/components/Glass'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const PROMPTS = [
  [
    'Live weather & AQI',
    'Give me a live weather and AQI update for today with health precautions.',
  ],
  ['Safe walk window', 'When is a safe window for an outdoor walk today?'],
  ['DIY purifier', 'How do I build a budget DIY air purifier?'],
  ['Hidden fumes', 'What hidden indoor fumes should I remove?'],
  ['Commute impact', 'How does my commute affect pollution and what should I change?'],
]

const SOURCES = {
  ai: 'AI answer',
  'live-rules': 'Built-in rules with live Open-Meteo data',
  'offline-rules': 'Built-in rules (no live data)',
}

export function Advisor({ context, chat, setChat }) {
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const log = useRef(null)

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [chat])

  const append = (message) =>
    setChat((current) => [...current, { id: crypto.randomUUID(), ...message }])

  async function ask(question) {
    if (!question.trim() || busy) return
    setDraft('')
    setBusy(true)
    append({ role: 'you', text: question })
    try {
      const res = await fetch('/api/advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...context, question }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      append({ role: 'bot', text: data.answer, source: data.source })
    } catch (err) {
      append({
        role: 'bot',
        text: `Could not get advice. ${err.message || 'Please try again.'}`,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Glass title="AI Advisor">
      <div className="flex flex-wrap gap-2">
        {PROMPTS.map(([label, question]) => (
          <Button
            key={label}
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => ask(question)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div
        ref={log}
        className="h-80 space-y-3 overflow-y-auto"
        role="log"
        aria-label="Conversation"
        tabIndex={0}
      >
        {!chat.length && (
          <p className="text-sm text-muted-foreground">
            Ask about today&apos;s air, your home or your commute.
          </p>
        )}
        {chat.map((message) => (
          <div
            key={message.id}
            className={`max-w-[90%] rounded-xl p-3.5 text-sm whitespace-pre-wrap shadow-sm ${
              message.role === 'you'
                ? 'ml-auto bg-primary font-medium text-primary-foreground'
                : 'border border-white/20 bg-white/60 text-foreground dark:border-white/10 dark:bg-stone-800/60'
            }`}
          >
            <span className="sr-only">{message.role === 'you' ? 'You: ' : 'VayuMitra: '}</span>
            {message.text}
            {message.source && (
              <div className="mt-1 text-xs text-muted-foreground">{SOURCES[message.source]}</div>
            )}
          </div>
        ))}
      </div>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {busy ? 'Thinking…' : ''}
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          ask(draft)
        }}
      >
        <Input
          value={draft}
          maxLength={500}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask VayuMitra…"
          aria-label="Question"
        />
        <Button type="submit" size="icon" disabled={busy || !draft.trim()} aria-label="Send">
          <Send aria-hidden="true" />
        </Button>
      </form>
    </Glass>
  )
}
