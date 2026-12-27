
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



// GET pengecekan ketersediaan unit PS
router.get('/availability', async (req, res) => {
    try {
        const { mulai, selesai } = req.query;

        // Validasi parameter
        if (!mulai || !selesai) {
            return res.status(400).json({
                status: 'error',
                message: 'Tanggal mulai dan selesai wajib diisi'
            });
        }

        // Validasi format tanggal
        const formatTanggal = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

        const tanggalMulai = new Date(mulai.replace(' ', 'T'));
        const tanggalSelesai = new Date(selesai.replace(' ', 'T'));

        if (
            !formatTanggal.test(mulai) ||
            !formatTanggal.test(selesai) ||
            isNaN(tanggalMulai.getTime()) ||
            isNaN(tanggalSelesai.getTime()) ||
            tanggalSelesai <= tanggalMulai
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Format tanggal tidak valid atau waktu selesai harus setelah waktu mulai'
            });
        }

        // Query pengecekan unit tersedia
        const { rows } = await db.query(`
            SELECT
                u.id_unit,
                u.kode_unit,
                u.kondisi,
                u.status_unit,
                c.nama_ps

            FROM console_units u

            JOIN consoles c
                ON u.id_console = c.id_console

            WHERE u.kondisi = 'baik'
            AND u.status_unit = 'aktif'

            AND NOT EXISTS (
                SELECT 1

                FROM rental_details rd

                JOIN rentals r
                    ON rd.id_rental = r.id_rental

                WHERE rd.id_unit = u.id_unit

                AND (
                    r.status_pesanan IN (
                        'menunggu_konfirmasi',
                        'menunggu_pembayaran',
                        'diproses',
                        'berlangsung'
                    )

                    OR (
                        r.status_pesanan = 'selesai'
                        AND COALESCE(
                            rd.status_pengembalian,
                            'menunggu_pengambilan'
                        ) <> 'sudah_diambil'
                    )
                )

                AND rd.tanggal_mulai_sewa < $1

                AND (
                    CASE
                        WHEN rd.status_pengembalian = 'sudah_diambil'
                        AND rd.tanggal_pengembalian_aktual IS NOT NULL
                        THEN rd.tanggal_pengembalian_aktual

                        WHEN r.status_pesanan IN (
                            'berlangsung',
                            'selesai'
                        )
                        THEN TIMESTAMP '9999-12-31 23:59:59'

                        ELSE rd.tanggal_selesai_sewa
                    END
                ) > $2
            )

            ORDER BY u.id_unit ASC
        `, [selesai, mulai]);

        res.status(200).json({
            status: 'success',
            message: 'Pengecekan ketersediaan unit berhasil',
            periode: {
                mulai,
                selesai
            },
            jumlah_unit_tersedia: rows.length,
            data: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: 'error',
            message: 'Gagal mengecek ketersediaan unit'
        });
    }
});

module.exports = router;
