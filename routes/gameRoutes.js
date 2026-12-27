
const express = require('express');
const router = express.Router();

const db = require('../config/database');

// GET semua game berdasarkan konsol
router.get('/console/:id_console', async (req, res) => {
    try {
        const { id_console } = req.params;

        // PostgreSQL menolak teks untuk kolom INTEGER, jadi validasi dulu
        if (!/^\d+$/.test(id_console)) {
            return res.status(400).json({
                status: 'error',
                message: 'ID konsol tidak valid'
            });
        }

        const { rows } = await db.query(`
            SELECT
                g.id_game,
                g.nama_game,
                g.genre,
                g.deskripsi,
                g.foto,
                c.nama_ps
            FROM console_games cg
            JOIN games g
                ON cg.id_game = g.id_game
            JOIN consoles c
                ON cg.id_console = c.id_console
            WHERE cg.id_console = $1
            AND g.status_aktif = TRUE
            ORDER BY g.nama_game ASC
        `, [id_console]);

        res.status(200).json({
            status: 'success',
            message: 'Data game berhasil diambil',
            data: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: 'error',
            message: 'Gagal mengambil data game'
        });
    }
});

module.exports = router;
