import express from 'express'
import handler from '../api/advise.js'

/** Local Express wrapper around the same handler that Vercel runs. */
export function createApp(advise = handler) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '10kb' }))
  app.all('/api/advise', advise)
  app.use((err, _req, res, _next) => {
    const status = err.status || 500
    res.status(status).json({ error: status < 500 ? 'Invalid request body' : 'Server error' })
  })
  return app
}
