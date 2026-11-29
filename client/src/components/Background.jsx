const stipple = Object.values(
  import.meta.glob('./**/*[sS]tipple*[gG]radient*.{jsx,tsx}', { eager: true }),
)[0]
const StippleGradient = stipple?.default ?? stipple?.StippleGradient

/** Decorative AQI-coloured backdrop; uses Stipple Gradient when it is installed. */
export function Background({ colors, dark, paused }) {
  const [first, second] = colors
  return (
    <div className="pointer-events-none fixed inset-0 -z-0" aria-hidden="true">
      {StippleGradient ? (
        <StippleGradient
          className="h-full w-full"
          colors={colors}
          backgroundColor={dark ? '#0c0a09' : '#fbf9f5'}
          interactive={false}
          paused={paused}
        />
      ) : (
        <div
          className="h-full w-full opacity-60 transition-all motion-reduce:transition-none"
          style={{
            background: `radial-gradient(at 0% 0%, ${first}, transparent 60%), radial-gradient(at 100% 100%, ${second}, transparent 60%)`,
          }}
        />
      )}
      <div className="absolute inset-0 bg-stone-50/50 dark:bg-stone-950/70" />
    </div>
  )
}
