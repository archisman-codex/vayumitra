import { Glass } from '@/components/Glass'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'

function timeBlocks(aqi, groups) {
  const high = aqi > 200
  const care = groups.length ? ` Extra care for ${groups.join(', ')}.` : ''
  const inhaler = groups.includes('asthma') ? ' Keep the reliever inhaler within reach.' : ''
  return [
    {
      name: 'Morning inversion',
      time: '5–9 AM',
      risk: 'High',
      tip: `Cold air traps smog. Keep windows shut; ${high ? 'skip outdoor exercise' : 'keep exercise light'}.${care}`,
    },
    {
      name: 'Midday mixing',
      time: '12–4 PM',
      risk: 'Lower',
      tip: high
        ? 'Best time for essential errands; wear an N95.'
        : 'Best window for walks and airing rooms.',
    },
    {
      name: 'Evening peak',
      time: '5–9 PM',
      risk: 'High',
      tip: 'Traffic and cooling air build up. Close windows, use kitchen exhaust, avoid roadside walks.',
    },
    {
      name: 'Night',
      time: '10 PM–5 AM',
      risk: 'Elevated',
      tip: `Run filtration in the bedroom.${inhaler}`,
    },
  ]
}

const checklist = (household) => [
  'Check the live AQI before going out',
  `Pack ${household} well-fitted N95 mask${household > 1 ? 's' : ''}`,
  'Move walks and errands to midday',
  'Close windows before 5 PM',
  'Run kitchen exhaust at every meal',
  'No leaf or garbage burning; report it',
]

export function Routines({ aqi, groups, household, done, setDone }) {
  const items = checklist(household)
  const count = items.filter((_, i) => done[i]).length
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="grid gap-4">
        {timeBlocks(aqi, groups).map((block) => (
          <Glass key={block.name} title={block.name}>
            <p className="text-xs text-muted-foreground">
              {block.time} · {block.risk} risk
            </p>
            <p className="text-sm">{block.tip}</p>
          </Glass>
        ))}
      </div>
      <Glass title={`Checklist ${count}/${items.length}`} className="self-start">
        <Progress
          value={Math.round((count / items.length) * 100)}
          aria-label="Checklist progress"
        />
        {items.map((item, i) => (
          // The list is fixed in length and order, so the index is a stable key.
          <label key={i} className="flex items-center gap-3 text-sm">
            <Checkbox
              checked={Boolean(done[i])}
              onCheckedChange={(value) => setDone({ ...done, [i]: value === true })}
            />
            {item}
          </label>
        ))}
      </Glass>
    </div>
  )
}
