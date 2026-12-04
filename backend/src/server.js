import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { initializeDatabase, pool } from './db.js'
import routes from './routes.js'
import { authenticate } from './middleware/auth.js'

const app = express()
app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))
app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }) }
  catch { res.status(503).json({ status: 'error', database: 'disconnected' }) }
})
app.use('/api', routes)
app.use((err, _req, res, _next) => {
  console.error(err)
  if (err.code === '23505') return res.status(409).json({ message: 'A record with this value already exists' })
  res.status(500).json({ message: process.env.NODE_ENV === 'production' ? 'Internal server error' : (err.message || 'Internal server error') })
})

const port = Number(process.env.PORT) || 5000
try {
  if (process.env.NODE_ENV === 'production') {
    const requiredSecrets = [
      'JWT_SECRET',
      'ADMIN_PASSWORD',
      'SEED_SUPER_ADMIN_PASSWORD',
      'SEED_ADMIN_2_PASSWORD',
      'SEED_GUARD_1_PASSWORD',
      'SEED_GUARD_2_PASSWORD',
      'SEED_GUARD_3_PASSWORD',
    ]
    const missingSecrets = requiredSecrets.filter((name) => !process.env[name])
    if (missingSecrets.length) {
      throw new Error(`Missing required production environment variables: ${missingSecrets.join(', ')}`)
    }
  }
  await initializeDatabase()
  app.listen(port, () => console.log(`RSR Fleet API listening on http://localhost:${port}`))
} catch (error) {
  console.error('Could not initialize database:', error)
  process.exit(1)
}
