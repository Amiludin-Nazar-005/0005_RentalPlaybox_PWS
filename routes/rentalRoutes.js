
const express = require('express');
const db = require('../config/database');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// POST: Membuat pemesanan rental
router.post('/', authMiddleware, async (req, res) => {
    let connection;

    try {
        const {
            nama_penerima,
            no_telepon_penerima,
            alamat_pengantaran,
            catatan,
            items
        } = req.body;

        // 1. Validasi data pemesanan
        if (
            !nama_penerima ||
            !no_telepon_penerima ||
            !alamat_pengantaran ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Data penerima, alamat, dan minimal satu unit rental wajib diisi'
            });
        }

        // Batasi jumlah unit dalam satu pesanan
        if (items.length > 10) {
            return res.status(400).json({
                status: 'error',
                message: 'Maksimal 10 unit dalam satu pemesanan'
            });
        }

        // Validasi setiap item
        const unitIds = [];

        for (const item of items) {
            const { id_unit, id_package, tanggal_mulai_sewa, tanggal_selesai_sewa } = item;

            const formatTanggal = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

            const mulai = new Date(
                tanggal_mulai_sewa?.replace(' ', 'T')
            );

            const selesai = new Date(
                tanggal_selesai_sewa?.replace(' ', 'T')
            );

            if (
                !Number.isInteger(Number(id_unit)) ||
                Number(id_unit) <= 0 ||
                !Number.isInteger(Number(id_package)) ||
                Number(id_package) <= 0 ||
                typeof tanggal_mulai_sewa !== 'string' ||
                typeof tanggal_selesai_sewa !== 'string' ||
                !formatTanggal.test(tanggal_mulai_sewa) ||
                !formatTanggal.test(tanggal_selesai_sewa) ||
                isNaN(mulai.getTime()) ||
                isNaN(selesai.getTime()) ||
                selesai <= mulai
            ) {
                return res.status(400).json({
                    status: 'error',
                    message: 'Data unit atau format tanggal pemesanan tidak valid'
                });
            }

            unitIds.push(Number(id_unit));
        }

        // Satu unit tidak boleh muncul dua kali dalam pesanan
        if (new Set(unitIds).size !== unitIds.length) {
            return res.status(400).json({
                status: 'error',
                message: 'Unit yang sama tidak boleh dipilih lebih dari satu kali'
            });
        }

        // 2. Mulai transaksi database
        connection = await db.connect();
        await connection.query('BEGIN');

        // 3. Kunci seluruh unit yang dipesan
        // PostgreSQL: kirim array lalu pakai = ANY($1)
        const { rows: units } = await connection.query(
            `SELECT id_unit, id_console, kode_unit
             FROM console_units
             WHERE id_unit = ANY($1::int[])
             AND kondisi = 'baik'
             AND status_unit = 'aktif'
             ORDER BY id_unit
             FOR UPDATE`,
            [unitIds]
        );

        if (units.length !== unitIds.length) {
            await connection.query('ROLLBACK');

            return res.status(400).json({
                status: 'error',
                message: 'Ada unit yang tidak ditemukan atau sedang tidak aktif'
            });
        }
