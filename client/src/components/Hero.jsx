import ScrollExpand from './ScrollExpand'

const ALT = 'Factory chimneys at dusk with a skull-shaped smoke cloud'

function Summary({ city, pm25, band }) {
  return (
    <>
      <h2 className="text-3xl font-bold text-white drop-shadow-lg sm:text-5xl">
        {city}: AQI {band.aqi} · {band.name}
      </h2>
      <p className="mt-3 rounded-xl bg-stone-950/70 px-4 py-1.5 text-white shadow-lg">
        PM2.5 {pm25} µg/m³. Plan your day, home and commute below.
      </p>
    </>
  )
}

/** Scroll-driven hero, replaced by a still image for reduced-motion users. */
export function Hero({ reducedMotion, ...summary }) {
  if (reducedMotion) {
    return (
      <section aria-label="Current air quality" className="relative">
        <img
          src="/hero.jpg"
          alt={ALT}
          width="740"
          height="740"
          className="h-72 w-full object-cover"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-950/55 p-4 text-center">
          <Summary {...summary} />
        </div>
      </section>
    )
  }
  return (
    <section aria-label="Current air quality">
      <ScrollExpand
        src="/hero.jpg"
        alt={ALT}
        title="Breathe smarter"
        scrollHint="Scroll"
        startWidth={86}
        mediaZoom={1}
        overlayScrim={0.8}
        scrollDistance={0.8}
        useWindowScroll
      >
        <Summary {...summary} />
      </ScrollExpand>
    </section>
  )
}
