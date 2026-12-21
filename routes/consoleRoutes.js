
const express = require('express');
const router = express.Router();

const db = require('../config/database');

// GET semua data konsol
router.get('/', async (req, res) => {
    try {
        const { rows } = await db.query(
            'SELECT * FROM consoles ORDER BY id_console ASC'
        );

        res.status(200).json({
            status: 'success',
            message: 'Data konsol berhasil diambil',
            data: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: 'error',
            message: 'Gagal mengambil data konsol'
        });
    }
});

module.exports = router;
