
const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
    try {
        // Mengambil token dari header Authorization
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                status: 'error',
                message: 'Token autentikasi tidak ditemukan'
            });
        }

        // Memisahkan Bearer dan token
        const token = authHeader.split(' ')[1];

        // Memverifikasi token JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Menyimpan informasi pengguna ke request
        req.user = decoded;

        next();

    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                status: 'error',
                message: 'Token sudah kedaluwarsa, silakan login kembali'
            });
        }

        return res.status(401).json({
            status: 'error',
            message: 'Token tidak valid'
        });
    }
};

module.exports = authMiddleware;
