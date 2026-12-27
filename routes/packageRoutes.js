
const express = require('express');
const router = express.Router();

const db = require('../config/database');

// GET semua paket rental yang aktif
router.get('/', async (req, res) => {
    try {
        const { rows } = await db.query(`
            SELECT
                p.id_package,
                p.nama_paket,
                p.jenis_layanan,
                p.durasi_jam,
                p.harga,
                p.deskripsi,
                c.nama_ps
            FROM packages p
            JOIN consoles c
                ON p.id_console = c.id_console
            WHERE p.status_aktif = TRUE
            ORDER BY p.id_package ASC
        `);

        res.status(200).json({
            status: 'success',
            message: 'Data paket berhasil diambil',
            data: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: 'error',
            message: 'Gagal mengambil data paket'
        });
    }
});

module.exports = router;
