import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { CITIES, FIELD_CLASS, SENSITIVE_GROUPS, TONES, TRANSPORT } from '@/data'
import { Glass } from './Glass'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function ProfileBar({ profile, band, onChange }) {
  const { cityId, pm25, household, groups, mode, km } = profile

  const toggleGroup = (group) =>
    onChange({
      groups: groups.includes(group) ? groups.filter((g) => g !== group) : [...groups, group],
    })

  return (
    <Glass>
      <h2 className="sr-only">Your profile</h2>
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="text-xs">
          City
          <select
            className={FIELD_CLASS}
            value={cityId}
            onChange={(e) => {
              const city = CITIES.find((c) => c.id === e.target.value)
              onChange({ cityId: city.id, pm25: city.pm25 })
            }}
          >
            {CITIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Household size
          <Input
            type="number"
            min={1}
            max={20}
            value={household}
            onChange={(e) =>
              onChange({ household: clamp(Math.round(+e.target.value) || 1, 1, 20) })
            }
          />
        </label>
        <label className="text-xs">
          Commute mode
          <select
            className={FIELD_CLASS}
            value={mode}
            onChange={(e) => onChange({ mode: e.target.value })}
          >
            {TRANSPORT.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Daily km
          <Input
            type="number"
            min={0}
            max={500}
            value={km}
            onChange={(e) => onChange({ km: clamp(+e.target.value || 0, 0, 500) })}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm">
          Outdoor PM2.5: <b>{pm25} µg/m³</b>
        </span>
        <output className={`text-2xl font-bold ${TONES[band.tone].text}`}>
          AQI {band.aqi} · {band.name}
        </output>
      </div>
      <Slider
        min={15}
        max={320}
        value={[pm25]}
        onValueChange={([value]) => onChange({ pm25: value })}
        aria-label="Outdoor PM2.5"
      />
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">Sensitive groups in your home</legend>
        <span className="text-xs text-muted-foreground" aria-hidden="true">
          Sensitive:
        </span>
        {SENSITIVE_GROUPS.map((group) => (
          <Button
            key={group}
            size="sm"
            className="rounded-full capitalize"
            variant={groups.includes(group) ? 'default' : 'outline'}
            aria-pressed={groups.includes(group)}
            onClick={() => toggleGroup(group)}
          >
            {group}
          </Button>
        ))}
      </fieldset>
      <p className="text-xs text-muted-foreground">
        The slider starts at a winter preset. The AI Advisor also checks live conditions.
      </p>
    </Glass>
  )
}
