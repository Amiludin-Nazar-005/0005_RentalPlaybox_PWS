# Playbox Rental PS – Backend (Express + PostgreSQL) & Frontend

## Struktur
```
config/database.js     koneksi PostgreSQL (pg Pool)
database/schema.sql    tabel + data contoh
middleware/            JWT auth
routes/                endpoint API
frontend/              HTML + CSS + JS sederhana
server.js
```

## Cara menjalankan
1. Install PostgreSQL (dan pgAdmin kalau mau GUI).
2. Buat database:
   ```
   psql -U postgres -c "CREATE DATABASE playbox_rental"
   psql -U postgres -d playbox_rental -f database/schema.sql
   ```
   (Atau di pgAdmin: buat database `playbox_rental`, buka Query Tool, jalankan isi `schema.sql`.)
3. Salin `.env.example` menjadi `.env`, lalu isi password PostgreSQL kamu.
4. `npm install`
5. `npm run dev` (atau `npm start`)
6. Buka frontend: **http://localhost:3000**

## Endpoint
| Method | URL | Auth |
|---|---|---|
| GET | /api/consoles | - |
| GET | /api/packages | - |
| GET | /api/games/console/:id_console | - |
| GET | /api/units | - |
| GET | /api/units/availability?mulai=YYYY-MM-DD HH:MM:SS&selesai=... | - |
| POST | /api/auth/register | - |
| POST | /api/auth/login | - |
| GET | /api/auth/profile | Bearer token |
| POST | /api/rentals | Bearer token |
| GET | /api/rentals/my-rentals | Bearer token |

## Perubahan MySQL → PostgreSQL
| MySQL (mysql2) | PostgreSQL (pg) |
|---|---|
| `mysql.createPool()` | `new Pool()` |
| placeholder `?` | `$1, $2, ...` |
| `const [rows] = await db.query()` | `const { rows } = await db.query()` |
| `result.insertId` | `INSERT ... RETURNING id_...` |
| `db.getConnection()` + `beginTransaction()` | `db.connect()` + `query('BEGIN')` |
| `commit()` / `rollback()` | `query('COMMIT')` / `query('ROLLBACK')` |
| `IN (?, ?, ?)` | `= ANY($1::int[])` |
| `ER_DUP_ENTRY` | kode error `23505` |
| `AUTO_INCREMENT` | `SERIAL` |
| `TINYINT(1)` / `status_aktif = 1` | `BOOLEAN` / `status_aktif = TRUE` |
| `ENUM(...)` | `VARCHAR` + `CHECK (...)` |
| `DATETIME` | `TIMESTAMP` |
| port 3306 | port 5432 |
