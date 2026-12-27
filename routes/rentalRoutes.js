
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
