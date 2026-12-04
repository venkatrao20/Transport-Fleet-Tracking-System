import pg from 'pg'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'

const { Pool } = pg
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  options: '-c search_path=rsr_fleet,public',
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export async function initializeDatabase() {
  await pool.query('CREATE SCHEMA IF NOT EXISTS rsr_fleet')
  const schema = await fs.readFile(path.join(__dirname, '../sql/schema.sql'), 'utf8')
  await pool.query(schema)

  const seedUsers = [
    {
      name: process.env.SEED_SUPER_ADMIN_NAME || 'Fleet Super Administrator',
      email: process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@rsrtechnologies.com',
      password: process.env.SEED_SUPER_ADMIN_PASSWORD || 'SuperAdmin@123',
      role: 'SUPER_ADMIN',
    },
    {
      name: process.env.ADMIN_NAME || 'System Administrator',
      email: process.env.ADMIN_EMAIL || 'admin@rsrtechnologies.com',
      password: process.env.ADMIN_PASSWORD || 'Admin@123',
      role: 'ADMIN',
    },
    {
      name: process.env.SEED_ADMIN_2_NAME || 'Fleet Administrator 2',
      email: process.env.SEED_ADMIN_2_EMAIL || 'admin2@rsrtechnologies.com',
      password: process.env.SEED_ADMIN_2_PASSWORD || 'Admin@123',
      role: 'ADMIN',
    },
    ...[1, 2, 3].map((number) => ({
      name: process.env[`SEED_GUARD_${number}_NAME`] || `Campus Guard ${number}`,
      email: process.env[`SEED_GUARD_${number}_EMAIL`] || `guard${number}@rsrtechnologies.com`,
      password: process.env[`SEED_GUARD_${number}_PASSWORD`] || 'Guard@123',
      role: 'SECURITY',
    })),
  ]

  for (const user of seedUsers) {
    const email = user.email.trim().toLowerCase()
    const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [email])
    if (existing.rowCount === 0) {
      const hash = await bcrypt.hash(user.password, 12)
      await pool.query(
        `INSERT INTO users (name, email, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [user.name, email, hash, user.role],
      )
    }
  }

  const readerCount = await pool.query('SELECT COUNT(*)::int AS count FROM readers')
  if (readerCount.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO readers (name, reader_code, gate_name, direction, status)
       VALUES
       ('Main Gate Entry Reader', 'RFID-GATE-01', 'Main Gate', 'ENTRY', 'ONLINE'),
       ('Main Gate Exit Reader', 'RFID-GATE-02', 'Main Gate', 'EXIT', 'ONLINE')`,
    )
  }

  const vehicleCount = await pool.query('SELECT COUNT(*)::int AS count FROM vehicles')
  if (vehicleCount.rows[0].count === 0) {
    const demoVehicles = [
      ['AP21AB1234', 'CAR', 'COLLEGE', 'College Pool Car', 'Transport Department', 'FASTAG', 'E28011902000000000000101'],
      ['KA03CD4567', 'BIKE', 'FACULTY', 'Faculty Two Wheeler', 'Dr. Sample Faculty', 'UHF', 'E28011902000000000000102'],
      ['AP21EF7890', 'BUS', 'COLLEGE', 'College Bus 01', 'Transport Department', 'UHF', 'E28011902000000000000103'],
      ['AP21GH1234', 'CAR', 'FACULTY', 'Robotics & AI Faculty Car', 'Robotics & AI Department', 'FASTAG', 'E28011902000000000000104'],
      ['AP21JK5678', 'BIKE', 'FACULTY', 'Faculty Two Wheeler', 'Prof. Example', 'UHF', 'E28011902000000000000105'],
    ]
    for (const v of demoVehicles) {
      const result = await pool.query(
        `INSERT INTO vehicles (registration_number, vehicle_type, ownership_type, display_name, owner_name, tag_type, is_inside)
         VALUES ($1,$2,$3,$4,$5,$6,FALSE) RETURNING id`,
        v.slice(0, 6),
      )
      await pool.query(
        `INSERT INTO rfid_tags (vehicle_id, epc, tag_type, status) VALUES ($1,$2,$3,'ACTIVE')`,
        [result.rows[0].id, v[6], v[5]],
      )
    }
  }
}
