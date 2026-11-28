import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Bot, CalendarClock, Check, Copy, House, Leaf, Moon, Send, Sun, Wind } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import ScrollExpand from './components/ScrollExpand'
import { AQI_BANDS, CITIES, GUIDELINES, IAQ, TONES, TRANSPORT, WINTER_DAYS } from './data'

const stipple = Object.values(import.meta.glob('./components/**/*[sS]tipple*[gG]radient*.{jsx,tsx}', { eager: true }))[0]
const StippleGradient = stipple?.default ?? stipple?.StippleGradient

const GROUPS = ['children', 'elderly', 'asthma']
const PROMPTS = [
  ['🌤️ Live Weather & AQI', 'Give me a detailed live weather and AQI update for today with health and smog precautions.'],
  ['Safe walk window', 'When is a safe window for an outdoor walk today?'],
  ['DIY purifier', 'How do I build a budget DIY air purifier?'],
  ['Hidden fumes', 'What hidden indoor fumes should I remove?'],
  ['Commute impact', 'How does my commute affect pollution and what should I change?'],
]
const field = 'h-9 w-full rounded-lg border border-border/60 bg-white/50 dark:bg-stone-900/40 backdrop-blur-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50'

function toAqi(pm25) {
  const band = AQI_BANDS.find((b) => pm25 <= b.c[1]) ?? AQI_BANDS.at(-1)
  const [cl, ch] = band.c
  const [il, ih] = band.i
  const aqi = Math.round(il + ((Math.min(Math.max(pm25, cl), ch) - cl) * (ih - il)) / (ch - cl))
  return { ...band, aqi }
}

function indoorPm(pm25, on) {
  const active = IAQ.hacks.filter((h) => on[h.id])
  const shell = active.find((h) => h.type === 'seal')?.factor ?? IAQ.openFactor
  const filter = active
    .filter((h) => h.type === 'filter')
    .map((h) => h.factor)
    .sort((a, b) => a - b)
    .reduce((acc, f, i) => acc * (i ? 1 - (1 - f) / 2 : f), 1)
  const sources = IAQ.hacks.filter((h) => h.type === 'source' && !on[h.id]).reduce((s, h) => s + h.add, 0)
  return Math.round(pm25 * shell * filter + sources * filter)
}

function usePersisted(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      return
    }
  }, [key, value])
  return [value, setValue]
}

function Glass({ title, children, className = '' }) {
  return (
    <Card className={`min-w-0 gap-4 rounded-2xl border border-white/25 bg-white/40 py-5 shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/12 dark:bg-stone-900/35 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.45)] ${className}`}>
      {title && (
        <CardHeader className="px-5">
          <CardTitle className="tracking-tight">{title}</CardTitle>
        </CardHeader>
      )}
      <CardContent className="space-y-3 px-5">{children}</CardContent>
    </Card>
  )
}

function Chart({ data, lines = [], unit }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} height={48} angle={data.length > 4 ? -30 : 0} textAnchor={data.length > 4 ? 'end' : 'middle'} />
        <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} domain={[0, (max) => Math.ceil(Math.max(max, ...lines.map((l) => l.y)) * 1.1)]} />
        <Tooltip cursor={{ fill: 'var(--border)' }} formatter={(v) => [`${v} ${unit}`, '']} separator="" contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, backdropFilter: 'blur(16px)' }} />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.muted ? '#78716c' : '#d97706'} />
          ))}
        </Bar>
        {lines.map((l) => (
          <ReferenceLine key={l.label} y={l.y} stroke="var(--foreground)" strokeDasharray="4 4" label={{ value: l.label, position: 'insideTopRight', fill: 'var(--foreground)', fontSize: 11 }} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

function Advisor({ context, chat, setChat }) {
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask(question) {
    if (!question.trim() || busy) return
    setDraft('')
    setBusy(true)
    setChat((c) => [...c, { role: 'you', text: question }])
    try {
      const res = await fetch('/api/advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...context, question }),
      })
      if (!res.ok) throw new Error()
      const { answer, source } = await res.json()
      setChat((c) => [...c, { role: 'bot', text: answer, source }])
    } catch {
      setChat((c) => [...c, { role: 'bot', text: 'Could not reach the advisor. Check that the server is running and try again.' }])
    }
    setBusy(false)
  }

  return (
    <Glass title="AI Advisor">
      <div className="flex flex-wrap gap-2">
        {PROMPTS.map(([label, q]) => (
          <Button key={label} variant="outline" size="sm" disabled={busy} onClick={() => ask(q)}>
            {label}
          </Button>
        ))}
      </div>
      <div className="h-80 space-y-3 overflow-y-auto" aria-live="polite">
        {!chat.length && <p className="text-sm text-muted-foreground">Ask about today's air, your home or your commute.</p>}
        {chat.map((m, i) => (
          <div key={i} className={`max-w-[90%] rounded-xl p-3.5 text-sm whitespace-pre-wrap shadow-sm ${m.role === 'you' ? 'ml-auto bg-primary text-primary-foreground font-medium shadow-md' : 'border border-white/20 bg-white/50 backdrop-blur-xl dark:border-white/10 dark:bg-stone-800/40 text-foreground'}`}>
            {m.text}
            {m.source && (
              <div className="mt-1 text-xs text-muted-foreground">
                {m.source === 'ai-weather'
                  ? '✨ Gemini / AI Weather Intelligence'
                  : m.source === 'live-weather'
                    ? '📡 Live Meteorological Station'
                    : m.source === 'llm'
                      ? 'AI model'
                      : 'Offline rules'}
              </div>
            )}
          </div>
        ))}
        {busy && <p className="text-sm text-muted-foreground">Thinking…</p>}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          ask(draft)
        }}
      >
        <Input value={draft} maxLength={500} onChange={(e) => setDraft(e.target.value)} placeholder="Ask VayuMitra…" aria-label="Question" />
        <Button type="submit" size="icon" disabled={busy || !draft.trim()} aria-label="Send">
          <Send />
        </Button>
      </form>
    </Glass>
  )
}

function Routines({ aqi, groups, household, done, setDone }) {
  const high = aqi > 200
  const care = groups.length ? ` Extra care for ${groups.join(', ')}.` : ''
  const blocks = [
    ['Morning inversion', '5–9 AM', 'High', `Cold air traps smog. Keep windows shut; ${high ? 'skip outdoor exercise' : 'keep exercise light'}.${care}`],
    ['Midday mixing', '12–4 PM', 'Lower', `${high ? 'Best time for essential errands; wear an N95.' : 'Best window for walks and airing rooms.'}`],
    ['Evening peak', '5–9 PM', 'High', 'Traffic and cooling air build up. Close windows, use kitchen exhaust, avoid roadside walks.'],
    ['Night', '10 PM–5 AM', 'Elevated', `Run filtration in the bedroom.${groups.includes('asthma') ? ' Keep the reliever inhaler within reach.' : ''}`],
  ]
  const items = [
    'Check the live AQI before going out',
    `Pack ${household} well-fitted N95 mask${household > 1 ? 's' : ''}`,
    'Move walks and errands to midday',
    'Close windows before 5 PM',
    'Run kitchen exhaust at every meal',
    'No leaf or garbage burning; report it',
  ]
  const count = items.filter((_, i) => done[i]).length
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="grid gap-4">
        {blocks.map(([name, time, risk, tip]) => (
          <Glass key={name}>
            <div className="flex justify-between gap-2 font-semibold">
              <span>{name}</span>
              <span className="text-xs text-muted-foreground">{time} · {risk}</span>
            </div>
            <p className="text-sm text-muted-foreground">{tip}</p>
          </Glass>
        ))}
      </div>
      <Glass title={`Checklist ${count}/${items.length}`} className="self-start">
        <Progress value={(count / items.length) * 100} aria-label="Checklist progress" />
        {items.map((item, i) => (
          <label key={i} className="flex items-center gap-3 text-sm">
            <Checkbox checked={!!done[i]} onCheckedChange={(v) => setDone({ ...done, [i]: v === true })} />
            {item}
          </label>
        ))}
      </Glass>
    </div>
  )
}

function Indoor({ pm25, on, setOn }) {
  const before = indoorPm(pm25, {})
  const after = indoorPm(pm25, on)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Glass title="Interventions">
        {IAQ.hacks.map((h) => (
          <label key={h.id} className="flex items-center justify-between gap-3 text-sm">
            <span>
              {h.label}
              <span className="block text-xs text-muted-foreground">{h.note}</span>
            </span>
            <Switch checked={!!on[h.id]} onCheckedChange={(v) => setOn({ ...on, [h.id]: v })} />
          </label>
        ))}
      </Glass>
      <Glass title={`Estimated indoor PM2.5: ${after} µg/m³`}>
        <Chart
          unit="µg/m³"
          data={[
            { name: 'Outdoor', value: pm25, muted: true },
            { name: 'No action', value: before, muted: true },
            { name: 'Your home', value: after },
          ]}
          lines={[
            { y: GUIDELINES.who, label: `WHO ${GUIDELINES.who}` },
            { y: GUIDELINES.naaqs, label: `India NAAQS ${GUIDELINES.naaqs}` },
          ]}
        />
        <p className="text-xs text-muted-foreground">Rough planning model, not a measurement. Guideline lines are 24-hour averages.</p>
      </Glass>
    </div>
  )
}

function Impact({ city, pm25, band, mode, km }) {
  const [target, setTarget] = useState('rail')
  const [families, setFamilies] = useState(50)
  const [status, setStatus] = useState('')
  const kg = (g) => (g * km * WINTER_DAYS) / 1000
  const from = TRANSPORT.find((t) => t.id === mode)
  const to = TRANSPORT.find((t) => t.id === target)
  const saved = kg(from.g - to.g)
  const pct = from.g ? Math.round(((from.g - to.g) / from.g) * 100) : 0
  const community = Math.max(saved, 0) * families
  const notice = `RWA Clean-Air Notice — ${city}
Current PM2.5: ${pm25} µg/m³ (AQI ${band.aqi}, ${band.name}).
${saved > 0 ? `If ${families} families each switch one ${km} km/day commute from ${from.name.toLowerCase()} to ${to.name.toLowerCase()}, we avoid about ${(community / 1000).toFixed(1)} t CO2 over ${WINTER_DAYS} winter days (estimate).\n` : ''}Please:
1. No burning of leaves or garbage.
2. Switch off engines while waiting at gates.
3. Share rides or use public transport.
4. Check on children, elderly and asthmatic neighbours.`

  useEffect(() => setStatus(''), [notice])

  async function copy() {
    try {
      await navigator.clipboard.writeText(notice)
      setStatus('Copied')
    } catch {
      setStatus('Select the text and copy it manually')
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Glass title="Commute switch">
        <label className="block text-sm">
          Switch from {from.name.toLowerCase()} ({km} km/day) to
          <select className={field} value={target} onChange={(e) => setTarget(e.target.value)}>
            {TRANSPORT.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <p className="text-2xl font-bold text-primary">
          {Math.abs(saved).toFixed(0)} kg CO2 {saved < 0 ? 'more' : 'saved'}
          {from.g > 0 && <span className="text-sm font-medium"> ({Math.abs(pct)}% {pct < 0 ? 'higher' : 'lower'}, {WINTER_DAYS} days)</span>}
        </p>
        <Chart unit="kg CO2" data={TRANSPORT.map((t) => ({ name: t.name, value: Math.round(kg(t.g)), muted: t.id !== mode && t.id !== target }))} />
        <p className="text-xs text-muted-foreground">Per passenger-km at average occupancy. Car, EV and bus: EEA EU-27 2018; rail: approximate EEA figure; motorcycle: non-EEA estimate.</p>
      </Glass>
      <Glass title="Neighbourhood" className="self-start">
        <div className="text-sm">{families} families · {(community / 1000).toFixed(1)} t CO2 saved</div>
        <Slider min={5} max={500} step={5} value={[families]} onValueChange={([v]) => setFamilies(v)} aria-label="Families" />
        <textarea readOnly className={`${field} h-64 py-2`} value={notice} aria-label="RWA notice" />
        <Button onClick={copy}>
          {status === 'Copied' ? <Check /> : <Copy />} {status || 'Copy notice'}
        </Button>
      </Glass>
    </div>
  )
}

export default function App() {
  const [dark, setDark] = usePersisted('vayumitra-dark', true)
  const [cityId, setCityId] = useState('kolkata')
  const [pm25, setPm25] = useState(CITIES[0].pm25)
  const [household, setHousehold] = useState(4)
  const [groups, setGroups] = useState([])
  const [mode, setMode] = useState('petrol')
  const [km, setKm] = useState(18)
  const [chat, setChat] = useState([])
  const [done, setDone] = useState({})
  const [hacks, setHacks] = useState({ seal: true })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [dark])

  const city = CITIES.find((c) => c.id === cityId).name
  const band = toAqi(pm25)
  const tone = TONES[band.tone]
  const context = { city, pm25, aqi: band.aqi, profile: { household, groups, commute: mode, km } }

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed inset-0 -z-0" aria-hidden="true">
        {StippleGradient ? (
          <StippleGradient className="h-full w-full" colors={tone.colors} backgroundColor={dark ? '#0c0a09' : '#fbf9f5'} interactive={false} paused={window.matchMedia('(prefers-reduced-motion: reduce)').matches} />
        ) : (
          <div className="h-full w-full opacity-60 transition-all" style={{ background: `radial-gradient(at 0% 0%, ${tone.colors[0]}, transparent 60%), radial-gradient(at 100% 100%, ${tone.colors[1]}, transparent 60%)` }} />
        )}
        <div className="absolute inset-0 bg-stone-50/50 dark:bg-stone-950/70" />
      </div>

      <header className="relative z-10 mx-auto max-w-5xl p-4 flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Wind className="text-primary" /> VayuMitra
        </h1>
        <Button variant="outline" size="icon" className="rounded-xl border border-white/20 bg-white/40 dark:border-white/10 dark:bg-stone-900/40 backdrop-blur-xl shadow-xs" onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
          {dark ? <Sun /> : <Moon />}
        </Button>
      </header>
      <ScrollExpand className="z-10" src="/hero.jpg" alt="Factory chimneys at dusk with a skull-shaped smoke cloud" title="Breathe smarter" scrollHint="Scroll" startWidth={86} mediaZoom={1} overlayScrim={0.8} scrollDistance={0.8} useWindowScroll>
        <h2 className="text-3xl font-bold text-white drop-shadow-lg sm:text-5xl">{city}: AQI {band.aqi} · {band.name}</h2>
        <p className="mt-3 rounded-xl border border-white/20 bg-stone-950/60 backdrop-blur-xl px-4 py-1.5 text-white shadow-lg">PM2.5 {pm25} µg/m³. Plan your day, home and commute below.</p>
      </ScrollExpand>

      <main className="relative z-10 mx-auto max-w-5xl space-y-4 p-4">

        <Glass>
          <div className="grid gap-4 sm:grid-cols-4">
            <label className="text-xs">
              City
              <select
                className={field}
                value={cityId}
                onChange={(e) => {
                  setCityId(e.target.value)
                  setPm25(CITIES.find((c) => c.id === e.target.value).pm25)
                }}
              >
                {CITIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Household size
              <Input type="number" min={1} max={20} value={household} onChange={(e) => setHousehold(Math.min(20, Math.max(1, Math.round(+e.target.value) || 1)))} />
            </label>
            <label className="text-xs">
              Commute mode
              <select className={field} value={mode} onChange={(e) => setMode(e.target.value)}>
                {TRANSPORT.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Daily km
              <Input type="number" min={0} max={500} value={km} onChange={(e) => setKm(Math.min(500, Math.max(0, +e.target.value || 0)))} />
            </label>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm">Outdoor PM2.5: <b>{pm25} µg/m³</b></span>
            <span className={`text-2xl font-bold ${tone.text}`}>AQI {band.aqi} · {band.name}</span>
          </div>
          <Slider min={15} max={320} value={[pm25]} onValueChange={([v]) => setPm25(v)} aria-label="PM2.5" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Sensitive:</span>
            {GROUPS.map((g) => (
              <Button key={g} size="sm" className="rounded-full capitalize" variant={groups.includes(g) ? 'default' : 'outline'} aria-pressed={groups.includes(g)} onClick={() => setGroups(groups.includes(g) ? groups.filter((x) => x !== g) : [...groups, g])}>
                {g}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">City values are editable winter presets, not live readings.</p>
        </Glass>

        <Tabs defaultValue="advisor">
          <TabsList className="grid h-auto! w-full grid-cols-2 sm:grid-cols-4 rounded-2xl border border-white/20 bg-white/30 dark:border-white/10 dark:bg-stone-900/35 backdrop-blur-2xl p-1.5 shadow-[0_4px_24px_0_rgba(0,0,0,0.15)]">
            <TabsTrigger value="advisor"><Bot /> AI Advisor</TabsTrigger>
            <TabsTrigger value="routines"><CalendarClock /> Daily Routines</TabsTrigger>
            <TabsTrigger value="indoor"><House /> Indoor Hacks</TabsTrigger>
            <TabsTrigger value="impact"><Leaf /> Impact &amp; Community</TabsTrigger>
          </TabsList>
          <TabsContent value="advisor"><Advisor context={context} chat={chat} setChat={setChat} /></TabsContent>
          <TabsContent value="routines"><Routines aqi={band.aqi} groups={groups} household={household} done={done} setDone={setDone} /></TabsContent>
          <TabsContent value="indoor"><Indoor pm25={pm25} on={hacks} setOn={setHacks} /></TabsContent>
          <TabsContent value="impact"><Impact city={city} pm25={pm25} band={band} mode={mode} km={km} /></TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
