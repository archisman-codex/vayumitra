import { lazy, Suspense, useEffect, useState } from 'react'
import { Bot, CalendarClock, House, Leaf, Moon, Sun, Wind } from 'lucide-react'
import { Background } from '@/components/Background'
import { Hero } from '@/components/Hero'
import { ProfileBar } from '@/components/ProfileBar'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CITIES, TONES } from '@/data'
import { Advisor } from '@/features/Advisor'
import { Routines } from '@/features/Routines'
import { usePersisted } from '@/lib/usePersisted'
import { useReducedMotion } from '@/lib/useReducedMotion'
import { toAqi } from '../../shared/aqi.js'

// Chart tabs load on demand so the charting library stays out of the first download.
const Indoor = lazy(() => import('@/features/Indoor'))
const Impact = lazy(() => import('@/features/Impact'))

const TABS = [
  ['advisor', 'AI Advisor', Bot],
  ['routines', 'Daily Routines', CalendarClock],
  ['indoor', 'Indoor Hacks', House],
  ['impact', 'Impact & Community', Leaf],
]

const INITIAL_PROFILE = {
  cityId: CITIES[0].id,
  pm25: CITIES[0].pm25,
  household: 4,
  groups: [],
  mode: 'petrol',
  km: 18,
}

export default function App() {
  const [dark, setDark] = usePersisted('vayumitra-dark', true)
  const [profile, setProfile] = useState(INITIAL_PROFILE)
  const [chat, setChat] = useState([])
  const [done, setDone] = useState({})
  const [enabled, setEnabled] = useState({ seal: true })
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [dark])

  const { cityId, pm25, household, groups, mode, km } = profile
  const city = CITIES.find((c) => c.id === cityId).name
  const band = toAqi(pm25)
  const context = { city, pm25, profile: { household, groups, commute: mode, km } }

  return (
    <div className="relative min-h-screen">
      <a
        href="#dashboard"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to dashboard
      </a>
      <Background colors={TONES[band.tone].colors} dark={dark} paused={reducedMotion} />

      <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between gap-3 p-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Wind className="text-primary" aria-hidden="true" /> VayuMitra
        </h1>
        <Button
          variant="outline"
          size="icon"
          className="rounded-xl"
          onClick={() => setDark(!dark)}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </Button>
      </header>

      <main className="relative z-10">
        <Hero reducedMotion={reducedMotion} city={city} pm25={pm25} band={band} />

        <div id="dashboard" tabIndex={-1} className="mx-auto max-w-5xl space-y-4 p-4">
          <ProfileBar
            profile={profile}
            band={band}
            onChange={(changes) => setProfile((current) => ({ ...current, ...changes }))}
          />
          <Tabs defaultValue="advisor">
            <TabsList
              aria-label="Dashboard sections"
              className="grid h-auto! w-full grid-cols-2 rounded-2xl border border-white/20 bg-white/60 p-1.5 backdrop-blur-2xl sm:grid-cols-4 dark:border-white/10 dark:bg-stone-900/60"
            >
              {TABS.map(([value, label, Icon]) => (
                <TabsTrigger key={value} value={value} className="text-muted-foreground">
                  <Icon aria-hidden="true" /> {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <Suspense fallback={<p role="status">Loading…</p>}>
              <TabsContent value="advisor">
                <Advisor context={context} chat={chat} setChat={setChat} />
              </TabsContent>
              <TabsContent value="routines">
                <Routines
                  aqi={band.aqi}
                  groups={groups}
                  household={household}
                  done={done}
                  setDone={setDone}
                />
              </TabsContent>
              <TabsContent value="indoor">
                <Indoor pm25={pm25} enabled={enabled} setEnabled={setEnabled} />
              </TabsContent>
              <TabsContent value="impact">
                <Impact city={city} pm25={pm25} band={band} mode={mode} km={km} />
              </TabsContent>
            </Suspense>
          </Tabs>
        </div>
      </main>
    </div>
  )
}
