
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

        // 4. Periksa paket dan jadwal setiap unit
        const detailPesanan = [];
        let totalHarga = 0;

        for (const item of items) {
            const idUnit = Number(item.id_unit);
            const idPackage = Number(item.id_package);

            const unit = units.find(
                u => u.id_unit === idUnit
            );

            // Pastikan paket aktif dan sesuai dengan jenis PS
            const { rows: packages } = await connection.query(
                `SELECT id_package, id_console, durasi_jam, harga
                 FROM packages
                 WHERE id_package = $1
                 AND status_aktif = TRUE`,
                [idPackage]
            );

            if (
                packages.length === 0 ||
                packages[0].id_console !== unit.id_console
            ) {
                await connection.query('ROLLBACK');

                return res.status(400).json({
                    status: 'error',
                    message: `Paket tidak valid untuk unit ${unit.kode_unit}`
                });
            }

            const paket = packages[0];

            const mulai = new Date(
                item.tanggal_mulai_sewa.replace(' ', 'T')
            );

            const selesai = new Date(
                item.tanggal_selesai_sewa.replace(' ', 'T')
            );

            const durasiJam =
                (selesai.getTime() - mulai.getTime()) / 3600000;

            if (durasiJam !== Number(paket.durasi_jam)) {
                await connection.query('ROLLBACK');

                return res.status(400).json({
                    status: 'error',
                    message: `Durasi sewa harus ${paket.durasi_jam} jam untuk paket yang dipilih`
                });
            }

            // 5. Periksa bentrok jadwal
            const { rows: bentrok } = await connection.query(
                `SELECT rd.id_detail
                 FROM rental_details rd
                 JOIN rentals r
                    ON rd.id_rental = r.id_rental
                 WHERE rd.id_unit = $1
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
                 AND rd.tanggal_mulai_sewa < $2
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
                 ) > $3
                 FOR UPDATE OF rd`,
                [
                    idUnit,
                    item.tanggal_selesai_sewa,
                    item.tanggal_mulai_sewa
                ]
            );

            if (bentrok.length > 0) {
                await connection.query('ROLLBACK');

                return res.status(409).json({
                    status: 'error',
                    message: `Unit ${unit.kode_unit} sudah dipesan pada jadwal tersebut`,
                    kode_unit: unit.kode_unit
                });
            }

            const harga = Number(paket.harga);

            detailPesanan.push({
                id_unit: idUnit,
                id_package: idPackage,
                tanggal_mulai_sewa: item.tanggal_mulai_sewa,
                tanggal_selesai_sewa: item.tanggal_selesai_sewa,
                harga_paket_saat_pesan: harga,
                subtotal: harga
            });

            totalHarga += harga;
        }

        // 6. Simpan data utama rental
        const { rows: rentalResult } = await connection.query(
            `INSERT INTO rentals (
                id_user,
                tanggal_pemesanan,
                nama_penerima,
                no_telepon_penerima,
                alamat_pengantaran,
                ongkos_kirim,
                total_harga,
                status_pesanan,
                status_pengiriman,
                catatan
            )
            VALUES (
                $1, NOW(), $2, $3, $4, 0, $5,
                'menunggu_konfirmasi',
                'belum_dikirim',
                $6
            )
            RETURNING id_rental`,
            [
                req.user.id_user,
                nama_penerima.trim(),
                no_telepon_penerima.trim(),
                alamat_pengantaran.trim(),
                totalHarga,
                catatan || null
            ]
        );

        const idRental = rentalResult[0].id_rental;

        // 7. Simpan detail setiap unit
        for (const detail of detailPesanan) {
            await connection.query(
                `INSERT INTO rental_details (
                    id_rental,
                    id_unit,
                    id_package,
                    tanggal_mulai_sewa,
                    tanggal_selesai_sewa,
                    harga_paket_saat_pesan,
                    subtotal
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    idRental,
                    detail.id_unit,
                    detail.id_package,
                    detail.tanggal_mulai_sewa,
                    detail.tanggal_selesai_sewa,
                    detail.harga_paket_saat_pesan,
                    detail.subtotal
                ]
            );
        }

        // 8. Simpan seluruh perubahan
        await connection.query('COMMIT');

        return res.status(201).json({
            status: 'success',
            message: 'Pemesanan rental berhasil dibuat',
            data: {
                id_rental: idRental,
                id_user: req.user.id_user,
                total_unit: detailPesanan.length,
                total_harga: totalHarga,
                ongkos_kirim: 0,
                status_pesanan: 'menunggu_konfirmasi',
                status_pengiriman: 'belum_dikirim',
                detail: detailPesanan
            }
        });

    } catch (error) {
        if (connection) {
            await connection.query('ROLLBACK');
        }

        console.error('Error booking rental:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Terjadi kesalahan saat membuat pemesanan'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});


// GET: Riwayat pemesanan pelanggan yang sedang login
router.get('/my-rentals', authMiddleware, async (req, res) => {
    try {
        const { rows } = await db.query(
            `SELECT
                r.id_rental,
                r.tanggal_pemesanan,
                r.nama_penerima,
                r.no_telepon_penerima,
                r.alamat_pengantaran,
                r.ongkos_kirim,
                r.total_harga,
                r.status_pesanan,
                r.status_pengiriman,
                r.catatan,

                rd.id_detail,
                rd.id_unit,
                u.kode_unit,
                c.nama_ps,
                p.nama_paket,
                p.jenis_layanan,
                p.durasi_jam,
                rd.tanggal_mulai_sewa,
                rd.tanggal_selesai_sewa,
                rd.harga_paket_saat_pesan,
                rd.subtotal,
                rd.status_pengembalian,
                rd.tanggal_pengembalian_aktual

            FROM rentals r
            JOIN rental_details rd
                ON r.id_rental = rd.id_rental
            JOIN console_units u
                ON rd.id_unit = u.id_unit
            JOIN consoles c
                ON u.id_console = c.id_console
            JOIN packages p
                ON rd.id_package = p.id_package

            WHERE r.id_user = $1

            ORDER BY r.tanggal_pemesanan DESC, rd.id_detail ASC`,
            [req.user.id_user]
        );

        // Mengelompokkan detail berdasarkan ID rental
        const rentalsMap = new Map();

        rows.forEach(row => {
            if (!rentalsMap.has(row.id_rental)) {
                rentalsMap.set(row.id_rental, {
                    id_rental: row.id_rental,
                    tanggal_pemesanan: row.tanggal_pemesanan,
                    nama_penerima: row.nama_penerima,
                    no_telepon_penerima: row.no_telepon_penerima,
                    alamat_pengantaran: row.alamat_pengantaran,
                    ongkos_kirim: row.ongkos_kirim,
                    total_harga: row.total_harga,
                    status_pesanan: row.status_pesanan,
                    status_pengiriman: row.status_pengiriman,
                    catatan: row.catatan,
                    detail: []
                });
            }

            rentalsMap.get(row.id_rental).detail.push({
                id_detail: row.id_detail,
                id_unit: row.id_unit,
                kode_unit: row.kode_unit,
                nama_ps: row.nama_ps,
                nama_paket: row.nama_paket,
                jenis_layanan: row.jenis_layanan,
                durasi_jam: row.durasi_jam,
                tanggal_mulai_sewa: row.tanggal_mulai_sewa,
                tanggal_selesai_sewa: row.tanggal_selesai_sewa,
                harga_paket_saat_pesan: row.harga_paket_saat_pesan,
                subtotal: row.subtotal,
                status_pengembalian: row.status_pengembalian,
                tanggal_pengembalian_aktual: row.tanggal_pengembalian_aktual
            });
        });

        const data = Array.from(rentalsMap.values());

        return res.status(200).json({
            status: 'success',
            message: 'Riwayat pemesanan berhasil ditemukan',
            jumlah_pesanan: data.length,
            data
        });

    } catch (error) {
        console.error('Error riwayat rental:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Terjadi kesalahan saat mengambil riwayat pemesanan'
        });
    }
});


module.exports = router;
