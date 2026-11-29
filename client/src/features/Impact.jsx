import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { BarPanel } from '@/components/BarPanel'
import { Glass } from '@/components/Glass'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { FIELD_CLASS, TRANSPORT, WINTER_DAYS } from '@/data'
import { commuteSwitch, rwaNotice, winterKg } from '@/lib/models'

export default function Impact({ city, pm25, band, mode, km }) {
  const [target, setTarget] = useState('rail')
  const [families, setFamilies] = useState(50)
  const [copied, setCopied] = useState(null)

  const { from, to, saved, percent } = commuteSwitch(mode, target, km)
  const communityTonnes = ((Math.max(saved, 0) * families) / 1000).toFixed(1)
  const notice = rwaNotice({ city, pm25, band, families, km, from, to, saved })
  // The status belongs to the text that was copied, so edits reset it.
  const status = copied?.notice === notice ? copied.message : ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(notice)
      setCopied({ notice, message: 'Copied' })
    } catch {
      setCopied({ notice, message: 'Select the text and copy it manually' })
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Glass title="Commute switch">
        <label className="block text-sm">
          Switch from {from.name.toLowerCase()} ({km} km/day) to
          <select
            className={FIELD_CLASS}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            {TRANSPORT.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-2xl font-bold text-primary">
          {Math.abs(saved).toFixed(0)} kg CO2 {saved < 0 ? 'more' : 'saved'}
          {from.g > 0 && (
            <span className="text-sm font-medium">
              {' '}
              ({Math.abs(percent)}% {percent < 0 ? 'higher' : 'lower'}, {WINTER_DAYS} days)
            </span>
          )}
        </p>
        <BarPanel
          caption={`CO2 over ${WINTER_DAYS} days by transport mode`}
          unit="kg CO2"
          data={TRANSPORT.map((t) => ({
            name: t.name,
            value: Math.round(winterKg(t.g, km)),
            muted: t.id !== mode && t.id !== target,
          }))}
        />
        <p className="text-xs text-muted-foreground">
          Per passenger-km at average occupancy. Car, EV and bus: EEA EU-27 2018; rail: approximate
          EEA figure; motorcycle: non-EEA estimate.
        </p>
      </Glass>
      <Glass title="Neighbourhood" className="self-start">
        <p className="text-sm">
          {families} families · {communityTonnes} t CO2 saved
        </p>
        <Slider
          min={5}
          max={500}
          step={5}
          value={[families]}
          onValueChange={([value]) => setFamilies(value)}
          aria-label="Number of families"
        />
        <textarea
          readOnly
          className={`${FIELD_CLASS} h-64 py-2`}
          value={notice}
          aria-label="RWA notice"
        />
        <Button onClick={copy}>
          {status === 'Copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {status || 'Copy notice'}
        </Button>
        <p role="status" className="sr-only">
          {status}
        </p>
      </Glass>
    </div>
  )
}
