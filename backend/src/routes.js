import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { pool } from './db.js'
import { authenticate, requireRole } from './middleware/auth.js'
import { audit, asyncHandler } from './utils.js'

const router = Router()
const adminOnly = [authenticate, requireRole('SUPER_ADMIN', 'ADMIN')]
const staff = [authenticate, requireRole('ADMIN', 'TRANSPORT', 'SECURITY')]
const cleanVehicle = (v) => ({
  ...v,
  is_inside: v.is_inside,
})

router.get('/health', asyncHandler(async (_req, res) => {
  await pool.query('SELECT 1')
  res.json({ status: 'ok', database: 'connected', service: 'RSR Fleet API' })
}))

router.post('/auth/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {}
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' })
  const result = await pool.query('SELECT * FROM users WHERE LOWER(email)=LOWER($1) AND is_active=TRUE', [email])
  const user = result.rows[0]
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }
  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'development_secret',
    { expiresIn: '12h' },
  )
  await audit(user.id, 'USER_LOGIN', 'USER', user.id)
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } })
}))

router.get('/auth/me', authenticate, asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT id,name,email,role FROM users WHERE id=$1 AND is_active=TRUE', [req.user.id])
  if (!result.rowCount) return res.status(401).json({ message: 'User account is unavailable' })
  res.json({ user: result.rows[0] })
}))

router.get('/dashboard', authenticate, asyncHandler(async (_req, res) => {
  const [total, inside, today, buses, readers, recent, distribution, hourly] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS count FROM vehicles WHERE is_active=TRUE'),
    pool.query('SELECT COUNT(*)::int AS count FROM vehicles WHERE is_active=TRUE AND is_inside=TRUE'),
    pool.query(`SELECT COUNT(*) FILTER (WHERE direction='ENTRY')::int AS entries,
                       COUNT(*) FILTER (WHERE direction='EXIT')::int AS exits
                FROM movement_events WHERE occurred_at >= CURRENT_DATE AND event_status='VERIFIED'`),
    pool.query("SELECT COUNT(*)::int AS count FROM vehicles WHERE vehicle_type='BUS' AND is_active=TRUE"),
    pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='ONLINE')::int AS online FROM readers"),
    pool.query(`SELECT e.id,e.tag_epc,e.direction,e.gate_name,e.event_status,e.occurred_at,
                       v.registration_number,v.vehicle_type,v.display_name,t.tag_type
                FROM movement_events e LEFT JOIN vehicles v ON v.id=e.vehicle_id
                LEFT JOIN rfid_tags t ON t.epc=e.tag_epc
                ORDER BY e.occurred_at DESC LIMIT 8`),
    pool.query(`SELECT vehicle_type AS name, COUNT(*)::int AS value
                FROM vehicles WHERE is_active=TRUE GROUP BY vehicle_type ORDER BY vehicle_type`),
    pool.query(`SELECT TO_CHAR(date_trunc('hour', occurred_at), 'HH12 AM') AS hour,
                       COUNT(*) FILTER (WHERE direction='ENTRY')::int AS entries,
                       COUNT(*) FILTER (WHERE direction='EXIT')::int AS exits
                FROM movement_events WHERE occurred_at >= CURRENT_DATE
                GROUP BY date_trunc('hour', occurred_at) ORDER BY date_trunc('hour', occurred_at)`),
  ])
  res.json({
    totalVehicles: total.rows[0].count,
    insideCampus: inside.rows[0].count,
    entriesToday: today.rows[0].entries,
    exitsToday: today.rows[0].exits,
    buses: buses.rows[0].count,
    readers: readers.rows[0],
    recentMovements: recent.rows,
    fleetDistribution: distribution.rows,
    hourlyMovements: hourly.rows,
  })
}))

router.get('/vehicles', authenticate, asyncHandler(async (req, res) => {
  const { search = '', type = '', ownership = '', active = 'true' } = req.query
  const values = []
  const where = []
  if (active !== 'all') { values.push(active === 'true'); where.push(`v.is_active=$${values.length}`) }
  if (search) { values.push(`%${search}%`); where.push(`(v.registration_number ILIKE $${values.length} OR COALESCE(v.owner_name,'') ILIKE $${values.length} OR COALESCE(v.display_name,'') ILIKE $${values.length})`) }
  if (type) { values.push(type); where.push(`v.vehicle_type=$${values.length}`) }
  if (ownership) { values.push(ownership); where.push(`v.ownership_type=$${values.length}`) }
  const result = await pool.query(
    `SELECT v.*, COALESCE(json_agg(json_build_object('id',t.id,'epc',t.epc,'tag_type',t.tag_type,'status',t.status))
       FILTER (WHERE t.id IS NOT NULL), '[]') AS tags
     FROM vehicles v LEFT JOIN rfid_tags t ON t.vehicle_id=v.id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     GROUP BY v.id ORDER BY v.created_at DESC`, values)
  res.json({ vehicles: result.rows.map(cleanVehicle) })
}))

router.post('/vehicles', ...staff, asyncHandler(async (req, res) => {
  const { registration_number, vehicle_type, ownership_type, display_name, owner_name, department, phone, tag_type = 'UHF', notes, epc } = req.body || {}
  if (!registration_number || !vehicle_type || !ownership_type) return res.status(400).json({ message: 'Registration number, vehicle type and ownership are required' })
  if (!['CAR','BIKE','BUS'].includes(vehicle_type) || !['COLLEGE','FACULTY'].includes(ownership_type)) return res.status(400).json({ message: 'Invalid vehicle category' })
  if (!['FASTAG','UHF'].includes(tag_type)) return res.status(400).json({ message: 'Invalid tag type' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const inserted = await client.query(
      `INSERT INTO vehicles (registration_number,vehicle_type,ownership_type,display_name,owner_name,department,phone,tag_type,notes)
       VALUES (UPPER($1),$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [registration_number.trim(),vehicle_type,ownership_type,display_name || null,owner_name || null,department || null,phone || null,tag_type,notes || null])
    if (epc?.trim()) await client.query(
      `INSERT INTO rfid_tags (vehicle_id,epc,tag_type) VALUES ($1,$2,$3)`,
      [inserted.rows[0].id, epc.trim(), tag_type])
    await client.query('COMMIT')
    await audit(req.user.id, 'VEHICLE_CREATED', 'VEHICLE', inserted.rows[0].id, { registration_number })
    res.status(201).json({ vehicle: inserted.rows[0] })
  } catch (err) {
    await client.query('ROLLBACK')
    if (err.code === '23505') return res.status(409).json({ message: 'Vehicle registration or RFID EPC already exists' })
    throw err
  } finally { client.release() }
}))

router.get('/vehicles/:id', authenticate, asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT v.*, COALESCE(json_agg(json_build_object('id',t.id,'epc',t.epc,'tag_type',t.tag_type,'status',t.status))
     FILTER (WHERE t.id IS NOT NULL), '[]') AS tags
     FROM vehicles v LEFT JOIN rfid_tags t ON t.vehicle_id=v.id WHERE v.id=$1 GROUP BY v.id`, [req.params.id])
  if (!result.rowCount) return res.status(404).json({ message: 'Vehicle not found' })
  res.json({ vehicle: result.rows[0] })
}))

router.put('/vehicles/:id', ...staff, asyncHandler(async (req, res) => {
  const { registration_number, vehicle_type, ownership_type, display_name, owner_name, department, phone, tag_type, notes, is_active } = req.body || {}
  const result = await pool.query(
    `UPDATE vehicles SET registration_number=UPPER(COALESCE($1,registration_number)),
      vehicle_type=COALESCE($2,vehicle_type), ownership_type=COALESCE($3,ownership_type),
      display_name=COALESCE($4,display_name), owner_name=COALESCE($5,owner_name),
      department=COALESCE($6,department), phone=COALESCE($7,phone), tag_type=COALESCE($8,tag_type),
      notes=COALESCE($9,notes), is_active=COALESCE($10,is_active), updated_at=NOW()
     WHERE id=$11 RETURNING *`,
    [registration_number,vehicle_type,ownership_type,display_name,owner_name,department,phone,tag_type,notes,is_active,req.params.id])
  if (!result.rowCount) return res.status(404).json({ message: 'Vehicle not found' })
  await audit(req.user.id, 'VEHICLE_UPDATED', 'VEHICLE', req.params.id)
  res.json({ vehicle: result.rows[0] })
}))

router.delete('/vehicles/:id', ...staff, asyncHandler(async (req, res) => {
  const result = await pool.query('UPDATE vehicles SET is_active=FALSE, updated_at=NOW() WHERE id=$1 RETURNING id', [req.params.id])
  if (!result.rowCount) return res.status(404).json({ message: 'Vehicle not found' })
  await audit(req.user.id, 'VEHICLE_DEACTIVATED', 'VEHICLE', req.params.id)
  res.json({ message: 'Vehicle deactivated' })
}))

router.get('/tags', authenticate, asyncHandler(async (req, res) => {
  const search = req.query.search || ''
  const result = await pool.query(
    `SELECT t.*,v.registration_number,v.owner_name,v.vehicle_type
     FROM rfid_tags t LEFT JOIN vehicles v ON v.id=t.vehicle_id
     WHERE t.epc ILIKE $1 OR COALESCE(v.registration_number,'') ILIKE $1
     ORDER BY t.created_at DESC`, [`%${search}%`])
  res.json({ tags: result.rows })
}))

router.post('/tags', ...staff, asyncHandler(async (req, res) => {
  const { vehicle_id, epc, tag_type = 'UHF', status = 'ACTIVE' } = req.body || {}
  if (!epc || !tag_type) return res.status(400).json({ message: 'EPC and tag type are required' })
  const result = await pool.query(
    `INSERT INTO rfid_tags (vehicle_id,epc,tag_type,status) VALUES ($1,$2,$3,$4) RETURNING *`,
    [vehicle_id || null,epc.trim(),tag_type,status])
  await audit(req.user.id, 'RFID_TAG_CREATED', 'RFID_TAG', result.rows[0].id)
  res.status(201).json({ tag: result.rows[0] })
}))

router.put('/tags/:id', ...staff, asyncHandler(async (req, res) => {
  const { vehicle_id, status } = req.body || {}
  const result = await pool.query(
    `UPDATE rfid_tags SET vehicle_id=COALESCE($1,vehicle_id),status=COALESCE($2,status) WHERE id=$3 RETURNING *`,
    [vehicle_id || null,status,req.params.id])
  if (!result.rowCount) return res.status(404).json({ message: 'RFID tag not found' })
  await audit(req.user.id, 'RFID_TAG_UPDATED', 'RFID_TAG', req.params.id)
  res.json({ tag: result.rows[0] })
}))

router.post('/events/scan', ...staff, asyncHandler(async (req, res) => {
  const { epc, direction, reader_id, gate_name = 'Main Gate', source = 'SIMULATOR' } = req.body || {}
  if (!epc?.trim() || !['ENTRY','EXIT'].includes(direction)) return res.status(400).json({ message: 'A tag EPC and valid direction are required' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const tagResult = await client.query(
      `SELECT t.*,v.id AS matched_vehicle_id,v.registration_number,v.is_inside,v.is_active
       FROM rfid_tags t LEFT JOIN vehicles v ON v.id=t.vehicle_id
       WHERE t.epc=$1 AND t.status='ACTIVE'`, [epc.trim()])
    const tag = tagResult.rows[0]
    if (!tag || !tag.matched_vehicle_id || !tag.is_active) {
      const unknown = await client.query(
        `INSERT INTO movement_events (tag_epc,reader_id,direction,gate_name,event_status,source)
         VALUES ($1,$2,$3,$4,'UNKNOWN',$5) RETURNING *`,
        [epc.trim(),reader_id || null,direction,gate_name,source])
      await client.query('COMMIT')
      await audit(req.user.id, 'UNKNOWN_RFID_SCAN', 'MOVEMENT_EVENT', unknown.rows[0].id, { epc, direction })
      return res.status(201).json({ event: unknown.rows[0], known: false, message: 'Unknown RFID tag recorded' })
    }
    const desiredInside = direction === 'ENTRY'
    if (tag.is_inside === desiredInside) {
      const duplicate = await client.query(
        `INSERT INTO movement_events (vehicle_id,tag_epc,reader_id,direction,gate_name,event_status,source)
         VALUES ($1,$2,$3,$4,$5,'DUPLICATE',$6) RETURNING *`,
        [tag.matched_vehicle_id,epc.trim(),reader_id || null,direction,gate_name,source])
      await client.query('COMMIT')
      return res.status(201).json({ event: duplicate.rows[0], known: true, duplicate: true, message: `Vehicle is already marked ${desiredInside ? 'inside' : 'outside'}` })
    }
    const event = await client.query(
      `INSERT INTO movement_events (vehicle_id,tag_epc,reader_id,direction,gate_name,event_status,source)
       VALUES ($1,$2,$3,$4,$5,'VERIFIED',$6) RETURNING *`,
      [tag.matched_vehicle_id,epc.trim(),reader_id || null,direction,gate_name,source])
    await client.query('UPDATE vehicles SET is_inside=$1,updated_at=NOW() WHERE id=$2', [desiredInside,tag.matched_vehicle_id])
    if (reader_id) await client.query('UPDATE readers SET last_seen=NOW(),status=\'ONLINE\' WHERE id=$1', [reader_id])
    await client.query('COMMIT')
    await audit(req.user.id, 'RFID_SCAN_VERIFIED', 'MOVEMENT_EVENT', event.rows[0].id, { registration_number: tag.registration_number, direction })
    res.status(201).json({ event: event.rows[0], known: true, registration_number: tag.registration_number, message: `${tag.registration_number} ${direction.toLowerCase()} recorded` })
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally { client.release() }
}))

router.get('/events', authenticate, asyncHandler(async (req, res) => {
  const { search = '', direction = '', status = '', from = '', to = '' } = req.query
  const values = [], conditions = []
  if (search) { values.push(`%${search}%`); conditions.push(`(e.tag_epc ILIKE $${values.length} OR COALESCE(v.registration_number,'') ILIKE $${values.length})`) }
  if (direction) { values.push(direction); conditions.push(`e.direction=$${values.length}`) }
  if (status) { values.push(status); conditions.push(`e.event_status=$${values.length}`) }
  if (from) { values.push(from); conditions.push(`e.occurred_at >= $${values.length}::date`) }
  if (to) { values.push(to); conditions.push(`e.occurred_at < ($${values.length}::date + INTERVAL '1 day')`) }
  const result = await pool.query(
    `SELECT e.*,v.registration_number,v.vehicle_type,r.name AS reader_name
     FROM movement_events e LEFT JOIN vehicles v ON v.id=e.vehicle_id
     LEFT JOIN readers r ON r.id=e.reader_id
     ${conditions.length ? 'WHERE '+conditions.join(' AND ') : ''}
     ORDER BY e.occurred_at DESC LIMIT 500`, values)
  res.json({ events: result.rows })
}))

router.get('/events/unknown', authenticate, asyncHandler(async (_req, res) => {
  const result = await pool.query(
    `SELECT e.*,COUNT(*) OVER (PARTITION BY e.tag_epc)::int AS occurrences
     FROM movement_events e WHERE e.event_status='UNKNOWN'
     ORDER BY e.occurred_at DESC LIMIT 300`)
  res.json({ events: result.rows })
}))

router.get('/readers', authenticate, asyncHandler(async (_req, res) => {
  const result = await pool.query('SELECT * FROM readers ORDER BY id')
  res.json({ readers: result.rows })
}))

router.post('/readers', ...adminOnly, asyncHandler(async (req, res) => {
  const { name, reader_code, gate_name, direction = 'BOTH', status = 'OFFLINE' } = req.body || {}
  if (!name || !reader_code || !gate_name) return res.status(400).json({ message: 'Name, reader code and gate are required' })
  const result = await pool.query(
    `INSERT INTO readers (name,reader_code,gate_name,direction,status) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [name,reader_code,gate_name,direction,status])
  await audit(req.user.id, 'READER_CREATED', 'READER', result.rows[0].id)
  res.status(201).json({ reader: result.rows[0] })
}))

router.put('/readers/:id', ...adminOnly, asyncHandler(async (req, res) => {
  const { name, gate_name, direction, status } = req.body || {}
  const result = await pool.query(
    `UPDATE readers SET name=COALESCE($1,name),gate_name=COALESCE($2,gate_name),
      direction=COALESCE($3,direction),status=COALESCE($4,status) WHERE id=$5 RETURNING *`,
    [name,gate_name,direction,status,req.params.id])
  if (!result.rowCount) return res.status(404).json({ message: 'Reader not found' })
  await audit(req.user.id, 'READER_UPDATED', 'READER', req.params.id)
  res.json({ reader: result.rows[0] })
}))

router.get('/reports/summary', authenticate, asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90)
  const result = await pool.query(
    `SELECT DATE(occurred_at) AS day,
       COUNT(*) FILTER (WHERE direction='ENTRY' AND event_status='VERIFIED')::int AS entries,
       COUNT(*) FILTER (WHERE direction='EXIT' AND event_status='VERIFIED')::int AS exits,
       COUNT(*) FILTER (WHERE event_status='UNKNOWN')::int AS unknown
     FROM movement_events WHERE occurred_at >= CURRENT_DATE - ($1::int - 1)
     GROUP BY DATE(occurred_at) ORDER BY day`, [days])
  res.json({ report: result.rows })
}))

router.get('/users', ...adminOnly, asyncHandler(async (_req, res) => {
  const result = await pool.query('SELECT id,name,email,role,is_active,created_at FROM users ORDER BY created_at DESC')
  res.json({ users: result.rows })
}))

router.post('/users', ...adminOnly, asyncHandler(async (req, res) => {
  const { name, email, password, role = 'SECURITY' } = req.body || {}
  if (!name || !email || !password || password.length < 8) return res.status(400).json({ message: 'Name, email and password (minimum 8 characters) are required' })
  if (!['ADMIN','TRANSPORT','SECURITY','VIEWER'].includes(role)) return res.status(400).json({ message: 'Invalid role' })
  if (role === 'ADMIN' && req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ message: 'Only a super administrator can create administrator accounts' })
  }
  const hash = await bcrypt.hash(password, 12)
  const result = await pool.query(
    `INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4)
     RETURNING id,name,email,role,is_active,created_at`, [name,email,hash,role])
  await audit(req.user.id, 'USER_CREATED', 'USER', result.rows[0].id)
  res.status(201).json({ user: result.rows[0] })
}))

router.get('/audit-logs', ...adminOnly, asyncHandler(async (_req, res) => {
  const result = await pool.query(
    `SELECT a.*,u.name AS user_name FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id
     ORDER BY a.created_at DESC LIMIT 300`)
  res.json({ logs: result.rows })
}))

router.get('/settings', authenticate, asyncHandler(async (_req, res) => {
  res.json({ settings: { campusName: 'Main Campus', timezone: 'Asia/Kolkata', gateName: 'Main Gate', simulationMode: true } })
}))

export default router
