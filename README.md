# RSR Technologies — Transport & Fleet Tracking System

A complete local development MVP using React + Vite, Express.js and PostgreSQL.
It supports fleet registration, RFID tag assignment, simulated gate scans, movement history,
dashboard metrics, unknown tag detection, reader status, reports, users and audit logs.

## Quick start (recommended: Docker Desktop)

1. Install Docker Desktop and start it.
2. Extract this project ZIP.
3. Open the extracted `rsr-transport-fleet-complete` folder in VS Code.
4. Open the VS Code terminal in that folder.
5. Run:

   ```bash
   docker compose up --build
   ```

6. Wait until the backend says it is listening and database initialization has completed.
7. Open **http://localhost:5173**.

### Demo login

- Email: `admin@rsrtechnologies.com`
- Password: `Admin@123`

The local development seed also creates:

| Role | Email | Password |
|---|---|---|
| Super administrator | `superadmin@rsrtechnologies.com` | `SuperAdmin@123` |
| Administrator | `admin2@rsrtechnologies.com` | `Admin@123` |
| Campus guard 1 | `guard1@rsrtechnologies.com` | `Guard@123` |
| Campus guard 2 | `guard2@rsrtechnologies.com` | `Guard@123` |
| Campus guard 3 | `guard3@rsrtechnologies.com` | `Guard@123` |

These are development-only credentials. Change them and the JWT secret before exposing the app publicly.
The Render blueprint generates unique seed passwords and JWT secrets for its production services.

## Run without Docker

Requirements: Node.js 20+, PostgreSQL 15+.

1. Create a PostgreSQL database named `rsr_fleet` and user/password matching `backend/.env.example`.
2. Copy `backend/.env.example` to `backend/.env` and adjust the database URL.
3. In a terminal:

   ```bash
   cd backend
   npm install
   npm run dev
   ```

4. In another terminal:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

5. Open http://localhost:5173.

The backend creates the schema and six development users on startup. Seed demo vehicles and readers are inserted only when their tables are empty.
The super administrator is the only role that can create additional administrator accounts. All six seed passwords can be overridden with the corresponding environment variables in `backend/.env.example`.
The interface includes a saved light/dark theme, responsive navigation, reduced-motion support, and route-level code splitting.

## Deploy to Render

1. Push this repository to GitHub.
2. Ensure your Render workspace has the `AVCA` PostgreSQL resource, or change the `DATABASE_URL` reference in `render.yaml` to a database you control.
3. In Render, choose **New → Blueprint**, connect `venkatrao20/Transport-Fleet-Tracking-System`, and select `render.yaml`.
4. Review and apply the blueprint. It creates an API service and static frontend; the API stores its tables in the dedicated `rsr_fleet` schema of the referenced database.
5. Wait for both services to finish deploying. The frontend URL is `https://rsr-fleet-web.onrender.com`.
6. View the generated seed passwords in the API service's environment settings and share them only with the intended account holders.

Render free services spin down when idle, and free Postgres databases expire after 30 days. Review Render's current plan terms before relying on free resources for real fleet records.

## RFID simulation

Open **RFID Simulator** in the application. Select a registered vehicle, choose ENTRY or EXIT and submit a scan.
The backend writes a movement event to PostgreSQL, updates the vehicle's current campus state and records an audit event.
For an unknown EPC/tag, submit a tag value not assigned to any vehicle; it is recorded as an unknown event.

The simulator is a software test harness, not a real UHF reader. A production reader integration will need the reader's supported SDK/API, antenna configuration, EPC format and a gate-side service that sends normalized reads to `POST /api/events/scan`.

## Main API routes

All routes except `/api/health` and `/api/auth/login` require `Authorization: Bearer <token>`.

- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/dashboard`
- `GET/POST /api/vehicles`
- `GET/PUT/DELETE /api/vehicles/:id`
- `GET/POST /api/tags`
- `PUT /api/tags/:id`
- `POST /api/events/scan`
- `GET /api/events`
- `GET /api/events/unknown`
- `GET/POST /api/readers`
- `PUT /api/readers/:id`
- `GET /api/reports/summary`
- `GET/POST /api/users`
- `GET /api/audit-logs`

## Notes and limitations

- This is a runnable local MVP with working database persistence and simulated RFID scans.
- Dashboard and event pages poll the API periodically; WebSocket/push updates can be added later.
- The seeded records are demonstration data. Replace them with the institution's verified fleet data.
- The demo admin is seeded for local development. Add password reset, stronger authorization policies,
  HTTPS, backups, monitoring and security review before production deployment.
- Actual FASTag reads depend on reader compatibility and EPC access. A FASTag is not automatically
  guaranteed to expose a usable identifier to every third-party UHF reader.
- The software does not connect to toll operator accounts or retrieve toll/payment information.
