
const express = require('express');
const router = express.Router();

const db = require('../config/database');

// GET semua unit PS
router.get('/', async (req, res) => {
    try {
        const { rows } = await db.query(`
            SELECT
                u.id_unit,
                u.kode_unit,
                u.kondisi,
                u.status_unit,
                u.catatan,
                c.nama_ps
            FROM console_units u
            JOIN consoles c
                ON u.id_console = c.id_console
            ORDER BY u.id_unit ASC
        `);

        res.status(200).json({
            status: 'success',
            message: 'Data unit PS berhasil diambil',
            data: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: 'error',
            message: 'Gagal mengambil data unit PS'
        });
    }
});


