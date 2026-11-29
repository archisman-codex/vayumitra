import { BarPanel } from '@/components/BarPanel'
import { Glass } from '@/components/Glass'
import { Switch } from '@/components/ui/switch'
import { IAQ } from '@/data'
import { guidelineLines, indoorPm } from '@/lib/models'

export default function Indoor({ pm25, enabled, setEnabled }) {
  const after = indoorPm(pm25, enabled)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Glass title="Interventions">
        {IAQ.hacks.map((hack) => (
          <label key={hack.id} className="flex items-center justify-between gap-3 text-sm">
            <span>
              {hack.label}
              <span className="block text-xs text-muted-foreground">{hack.note}</span>
            </span>
            <Switch
              checked={Boolean(enabled[hack.id])}
              onCheckedChange={(value) => setEnabled({ ...enabled, [hack.id]: value })}
            />
          </label>
        ))}
      </Glass>
      <Glass title={`Estimated indoor PM2.5: ${after} µg/m³`}>
        <BarPanel
          caption="Outdoor and estimated indoor PM2.5"
          unit="µg/m³"
          data={[
            { name: 'Outdoor', value: pm25, muted: true },
            { name: 'No action', value: indoorPm(pm25, {}), muted: true },
            { name: 'Your home', value: after },
          ]}
          lines={guidelineLines}
        />
        <p className="text-xs text-muted-foreground">
          Rough planning model, not a measurement. Guideline lines are 24-hour averages.
        </p>
      </Glass>
    </div>
  )
}
