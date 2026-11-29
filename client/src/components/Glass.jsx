import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function Glass({ title, children, className = '' }) {
  return (
    <Card
      className={`min-w-0 gap-4 rounded-2xl border border-white/25 bg-white/40 py-5 shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/12 dark:bg-stone-900/35 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.45)] ${className}`}
    >
      {title && (
        <CardHeader className="px-5">
          <CardTitle className="tracking-tight">
            <h2>{title}</h2>
          </CardTitle>
        </CardHeader>
      )}
      <CardContent className="space-y-3 px-5">{children}</CardContent>
    </Card>
  )
}
