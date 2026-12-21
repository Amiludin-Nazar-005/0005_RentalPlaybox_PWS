const { Pool, types } = require('pg');
require('dotenv').config();

// NUMERIC (kode 1700) -> dikembalikan sebagai angka, bukan string
types.setTypeParser(1700, (value) => parseFloat(value));

// TIMESTAMP tanpa zona waktu (kode 1114) -> dikembalikan apa adanya
// contoh: "2026-12-22 10:00:00", supaya sama dengan format input API
types.setTypeParser(1114, (value) => value);

// Kalau ada DATABASE_URL (database online seperti Neon/Supabase di Vercel),
// pakai itu dengan SSL. Kalau tidak ada, pakai DB_HOST dkk (PostgreSQL lokal).
const db = process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        max: 5
    })
    : new Pool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        port: process.env.DB_PORT || 5432,
        max: 10,
        idleTimeoutMillis: 30000
    });

module.exports = db;
