import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const tick = { fill: 'var(--muted-foreground)', fontSize: 11 }

/** Bar chart with a screen-reader table carrying the same numbers. */
export function BarPanel({ caption, data, lines = [], unit }) {
  const angled = data.length > 4
  return (
    <figure>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart
            data={data}
            margin={{ top: 16, right: 8, left: -12, bottom: 0 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="name"
              interval={0}
              tick={tick}
              height={48}
              angle={angled ? -30 : 0}
              textAnchor={angled ? 'end' : 'middle'}
            />
            <YAxis
              tick={tick}
              domain={[0, (max) => Math.ceil(Math.max(max, ...lines.map((l) => l.y)) * 1.1)]}
            />
            <Tooltip
              cursor={{ fill: 'var(--border)' }}
              formatter={(value) => [`${value} ${unit}`, '']}
              separator=""
              contentStyle={{
                background: 'var(--background)',
                border: '1px solid var(--border)',
                borderRadius: 8,
              }}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.muted ? '#78716c' : '#d97706'} />
              ))}
            </Bar>
            {lines.map((l) => (
              <ReferenceLine
                key={l.label}
                y={l.y}
                stroke="var(--foreground)"
                strokeDasharray="4 4"
                label={{
                  value: l.label,
                  position: 'insideTopRight',
                  fill: 'var(--foreground)',
                  fontSize: 11,
                }}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">{unit}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.name}>
              <th scope="row">{d.name}</th>
              <td>{d.value}</td>
            </tr>
          ))}
          {lines.map((l) => (
            <tr key={l.label}>
              <th scope="row">{l.label} guideline</th>
              <td>{l.y}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
