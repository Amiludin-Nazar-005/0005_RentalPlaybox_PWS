require('dotenv').config();
const db = require('./config/database');

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const consoleRoutes = require('./routes/consoleRoutes');
const gameRoutes = require('./routes/gameRoutes');
const packageRoutes = require('./routes/packageRoutes');
const unitRoutes = require('./routes/unitRoutes');
const authRoutes = require('./routes/authRoutes');
const rentalRoutes = require('./routes/rentalRoutes');

// Middleware
app.use(cors());
app.use(express.json());

// Frontend (folder public) dibuka di http://localhost:3000
// Di Vercel, folder public otomatis disajikan lewat CDN
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/consoles', consoleRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/units', unitRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/rentals', rentalRoutes);

// Endpoint utama
app.get('/api', (req, res) => {
    res.json({
        status: 'success',
        message: 'Backend Playbox Rental berhasil berjalan!'
    });
});

// Menjalankan server
app.listen(PORT, async () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);

    try {
        const connection = await db.connect();

        console.log('Database PostgreSQL berhasil terhubung!');

        connection.release();
    } catch (error) {
        console.error('Koneksi database gagal:', error.message);
    }
});

module.exports = app;
