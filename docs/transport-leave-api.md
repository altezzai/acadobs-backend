# Transport Leave Management – API & Migration Documentation

## Overview

Implemented directly within the existing Acadobs backend structure:
- **Controller**: `controllers/trackerController.js`
- **Model**: `models/tracker/transport_leave.js` (associated in `models/index.js`)
- **Migration**: `migrations/20261208000000-create-transport-leaves.js`
- **Routes**:
  - Parent (`guardian`): `routes/guardianRoutes.js` → `/api/s1/guardian/...`
  - Transport Staff (`driver`): `routes/driverRoutes.js` → `/api/s1/driver/...`
  - School Admin (`admin`): `routes/schoolAdminRoutes.js` → `/api/s1/schooladmin/...`

All endpoints require `Authorization: Bearer <token>` and use existing `auth`, `verifyGuardian`, `verifyDriver`, `verifyAdmin`, and `validate` middlewares.

---

## 1. Parent Endpoints (`/api/s1/guardian`)

- `POST /api/s1/guardian/transport-leaves` — Mark transport leave (`student_id`, `leave_date`, `trip_type`, `reason`). Resolves route from DB, rejects past dates & duplicates, notifies assigned driver(s).
- `GET /api/s1/guardian/transport-leaves` — View own children's leave history (`student_id`, `from_date`, `to_date`, `status`, `page`, `limit`).
- `PUT /api/s1/guardian/transport-leaves/:id` — Edit `pending` or `rejected` leave (`leave_date`, `trip_type`, `reason`). Locked once `accepted`.
- `DELETE /api/s1/guardian/transport-leaves/:id` — Soft-delete `pending` or `rejected` leave (`trash = true`, `deletedAt = NOW()`). Locked once `accepted`.

## 2. Transport Staff Endpoints (`/api/s1/driver`)

- `GET /api/s1/driver/transport-leaves` — List leaves for assigned routes (`date`, `route_id`, `student_id`, `trip_type`, `status`, `page`, `limit`), `pending` first. Returns `403` for unassigned routes.
- `PATCH /api/s1/driver/transport-leaves/:id/accept` — Transaction-safe (`FOR UPDATE`) accept of `pending` leave with `staff_remarks`; notifies parent.
- `PATCH /api/s1/driver/transport-leaves/:id/reject` — Transaction-safe (`FOR UPDATE`) reject of `pending` leave with `staff_remarks`; notifies parent.
- `GET /api/s1/driver/students/:studentId/transport-leave?date=YYYY-MM-DD` (optional `&trip_type=pickup|dropoff`) — Check individual student leave respecting `trip_type`.
- `GET /api/s1/driver/transport-leaves/daily-summary?date=YYYY-MM-DD&route_id=<id>` — Route-wise daily student and leave breakdown.

## 3. School Admin Endpoints (`/api/s1/schooladmin`)

- `GET /api/s1/schooladmin/transport-leaves` — List all leaves in school (`student_id`, `route_id`, `from_date`, `to_date`, `status`, `trip_type`, `page`, `limit`).
- `GET /api/s1/schooladmin/transport-leaves/:id` — Full leave details with student, parent, route, creator, and reviewer.
- `PUT /api/s1/schooladmin/transport-leaves/:id` — Edit any leave (including `accepted`) using the student's existing `route_id`/`drop_route_id`.
- `DELETE /api/s1/schooladmin/transport-leaves/:id` — Soft-delete any leave regardless of status.
- `PATCH /api/s1/schooladmin/transport-leaves/:id/status` — Change status (`pending`, `accepted`, `rejected`) with `staff_remarks`; notifies parent.

---

## 4. Migration, Rollback & Tests

```bash
# Run migration
npm run migrate

# Rollback migration
npx sequelize-cli db:migrate:undo --name 20261208000000-create-transport-leaves.js

# Run tests
npm test
```
