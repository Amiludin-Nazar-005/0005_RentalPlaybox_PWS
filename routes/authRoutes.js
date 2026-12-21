
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const jwt = require('jsonwebtoken');
const authMiddleware = require('../middleware/authMiddleware');
const router = express.Router();

// POST: Registrasi pelanggan
router.post('/register', async (req, res) => {
    try {
        const { nama, email, password, no_telepon } = req.body;

        // Validasi input wajib
        if (!nama || !email || !password) {
            return res.status(400).json({
                status: 'error',
                message: 'Nama, email, dan password wajib diisi'
            });
        }

        // Validasi format email sederhana
        const formatEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatEmail.test(email)) {
            return res.status(400).json({
                status: 'error',
                message: 'Format email tidak valid'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                status: 'error',
                message: 'Password minimal 8 karakter'
            });
        }

        // Cek apakah email sudah terdaftar
        const { rows: existingUser } = await db.query(
            'SELECT id_user FROM users WHERE email = $1',
            [email.trim().toLowerCase()]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                status: 'error',
                message: 'Email sudah terdaftar'
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Simpan pelanggan baru
        // PostgreSQL tidak punya insertId, jadi pakai RETURNING
        const { rows: result } = await db.query(
            `INSERT INTO users
            (nama, email, password_hash, no_telepon)
            VALUES ($1, $2, $3, $4)
            RETURNING id_user`,
            [
                nama.trim(),
                email.trim().toLowerCase(),
                passwordHash,
                no_telepon ? no_telepon.trim() : null
            ]
        );

        return res.status(201).json({
            status: 'success',
            message: 'Registrasi pelanggan berhasil',
            data: {
                id_user: result[0].id_user,
                nama: nama.trim(),
                email: email.trim().toLowerCase(),
                no_telepon: no_telepon || null,
                role: 'pelanggan'
            }
        });

    } catch (error) {
        console.error('Error register:', error);

        // 23505 = unique_violation di PostgreSQL (pengganti ER_DUP_ENTRY)
        if (error.code === '23505') {
            return res.status(409).json({
                status: 'error',
                message: 'Email sudah terdaftar'
            });
        }

        return res.status(500).json({
            status: 'error',
            message: 'Terjadi kesalahan pada server'
        });
    }
});


// POST: Login pelanggan
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validasi input
        if (!email || !password) {
            return res.status(400).json({
                status: 'error',
                message: 'Email dan password wajib diisi'
            });
        }

        // Cari pengguna berdasarkan email
        const { rows: users } = await db.query(
            `SELECT id_user, nama, email, password_hash, role
             FROM users
             WHERE email = $1`,
            [email.trim().toLowerCase()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                status: 'error',
                message: 'Email atau password salah'
            });
        }

        const user = users[0];

        // Verifikasi password
        const passwordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordValid) {
            return res.status(401).json({
                status: 'error',
                message: 'Email atau password salah'
            });
        }

        // Membuat token JWT
        const token = jwt.sign(
            {
                id_user: user.id_user,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '1d'
            }
        );

        return res.status(200).json({
            status: 'success',
            message: 'Login berhasil',
            data: {
                id_user: user.id_user,
                nama: user.nama,
                email: user.email,
                role: user.role,
                token: token
            }
        });

    } catch (error) {
        console.error('Error login:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Terjadi kesalahan pada server'
        });
    }
});


// GET: Profil pelanggan yang sedang login
router.get('/profile', authMiddleware, async (req, res) => {
    try {
        const { rows: users } = await db.query(
            `SELECT id_user, nama, email, no_telepon, role
             FROM users
             WHERE id_user = $1`,
            [req.user.id_user]
        );

        if (users.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Pengguna tidak ditemukan'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Profil berhasil ditemukan',
            data: users[0]
        });

    } catch (error) {
        console.error('Error profile:', error);

        return res.status(500).json({
            status: 'error',
            message: 'Terjadi kesalahan pada server'
        });
    }
});

module.exports = router;
