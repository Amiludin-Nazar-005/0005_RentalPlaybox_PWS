-- =====================================================
-- Database Playbox Rental PS - PostgreSQL
-- Jalankan: psql -U postgres -d playbox_rental -f database/schema.sql
-- =====================================================

DROP TABLE IF EXISTS rental_details CASCADE;
DROP TABLE IF EXISTS rentals CASCADE;
DROP TABLE IF EXISTS console_units CASCADE;
DROP TABLE IF EXISTS packages CASCADE;
DROP TABLE IF EXISTS console_games CASCADE;
DROP TABLE IF EXISTS games CASCADE;
DROP TABLE IF EXISTS consoles CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ENUM di MySQL diganti VARCHAR + CHECK di PostgreSQL

CREATE TABLE users (
    id_user        SERIAL PRIMARY KEY,
    nama           VARCHAR(100) NOT NULL,
    email          VARCHAR(100) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    no_telepon     VARCHAR(20),
    role           VARCHAR(20)  NOT NULL DEFAULT 'pelanggan'
                   CHECK (role IN ('pelanggan', 'admin')),
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE consoles (
    id_console  SERIAL PRIMARY KEY,
    nama_ps     VARCHAR(50) NOT NULL,
    deskripsi   TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE games (
    id_game       SERIAL PRIMARY KEY,
    nama_game     VARCHAR(100) NOT NULL,
    genre         VARCHAR(50),
    deskripsi     TEXT,
    foto          VARCHAR(255),
    status_aktif  BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE console_games (
    id_console  INTEGER NOT NULL REFERENCES consoles(id_console) ON DELETE CASCADE,
    id_game     INTEGER NOT NULL REFERENCES games(id_game) ON DELETE CASCADE,
    PRIMARY KEY (id_console, id_game)
);

CREATE TABLE packages (
    id_package     SERIAL PRIMARY KEY,
    id_console     INTEGER NOT NULL REFERENCES consoles(id_console),
    nama_paket     VARCHAR(100) NOT NULL,
    jenis_layanan  VARCHAR(50)  NOT NULL,
    durasi_jam     INTEGER      NOT NULL CHECK (durasi_jam > 0),
    harga          NUMERIC(12,2) NOT NULL CHECK (harga >= 0),
    deskripsi      TEXT,
    status_aktif   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE console_units (
    id_unit      SERIAL PRIMARY KEY,
    id_console   INTEGER NOT NULL REFERENCES consoles(id_console),
    kode_unit    VARCHAR(20) NOT NULL UNIQUE,
    kondisi      VARCHAR(20) NOT NULL DEFAULT 'baik'
                 CHECK (kondisi IN ('baik', 'rusak', 'perbaikan')),
    status_unit  VARCHAR(20) NOT NULL DEFAULT 'aktif'
                 CHECK (status_unit IN ('aktif', 'nonaktif')),
    catatan      TEXT
);

CREATE TABLE rentals (
    id_rental            SERIAL PRIMARY KEY,
    id_user              INTEGER NOT NULL REFERENCES users(id_user),
    tanggal_pemesanan    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    nama_penerima        VARCHAR(100) NOT NULL,
    no_telepon_penerima  VARCHAR(20)  NOT NULL,
    alamat_pengantaran   TEXT NOT NULL,
    ongkos_kirim         NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_harga          NUMERIC(12,2) NOT NULL DEFAULT 0,
    status_pesanan       VARCHAR(30) NOT NULL DEFAULT 'menunggu_konfirmasi'
                         CHECK (status_pesanan IN (
                             'menunggu_konfirmasi', 'menunggu_pembayaran',
                             'diproses', 'berlangsung', 'selesai', 'dibatalkan'
                         )),
    status_pengiriman    VARCHAR(30) NOT NULL DEFAULT 'belum_dikirim'
                         CHECK (status_pengiriman IN (
                             'belum_dikirim', 'dikirim', 'diterima'
                         )),
    catatan              TEXT
);

CREATE TABLE rental_details (
    id_detail                    SERIAL PRIMARY KEY,
    id_rental                    INTEGER NOT NULL REFERENCES rentals(id_rental) ON DELETE CASCADE,
    id_unit                      INTEGER NOT NULL REFERENCES console_units(id_unit),
    id_package                   INTEGER NOT NULL REFERENCES packages(id_package),
    tanggal_mulai_sewa           TIMESTAMP NOT NULL,
    tanggal_selesai_sewa         TIMESTAMP NOT NULL,
    harga_paket_saat_pesan       NUMERIC(12,2) NOT NULL,
    subtotal                     NUMERIC(12,2) NOT NULL,
    status_pengembalian          VARCHAR(30)
                                 CHECK (status_pengembalian IN (
                                     'menunggu_pengambilan', 'sudah_diambil'
                                 )),
    tanggal_pengembalian_aktual  TIMESTAMP,
    CHECK (tanggal_selesai_sewa > tanggal_mulai_sewa)
);

CREATE INDEX idx_rental_details_unit ON rental_details(id_unit, tanggal_mulai_sewa);
CREATE INDEX idx_rentals_user ON rentals(id_user);

-- =====================================================
-- DATA CONTOH (boleh diubah sesuai data kamu)
-- =====================================================

INSERT INTO consoles (nama_ps, deskripsi) VALUES
('PS4', 'PlayStation 4 Slim 500GB'),
('PS5', 'PlayStation 5 Standard Edition');

INSERT INTO games (nama_game, genre, deskripsi) VALUES
('EA FC 25', 'Sports', 'Game sepak bola terbaru'),
('Tekken 8', 'Fighting', 'Game pertarungan 1 lawan 1'),
('GTA V', 'Action', 'Open world action'),
('Spider-Man 2', 'Action', 'Petualangan Spider-Man di New York'),
('Gran Turismo 7', 'Racing', 'Simulasi balap mobil'),
('Mortal Kombat 11', 'Fighting', 'Game pertarungan klasik');

INSERT INTO console_games (id_console, id_game) VALUES
(1, 1), (1, 3), (1, 6),
(2, 1), (2, 2), (2, 3), (2, 4), (2, 5);

INSERT INTO packages (id_console, nama_paket, jenis_layanan, durasi_jam, harga, deskripsi) VALUES
(1, 'PS4 Harian',     'antar_jemput', 24, 75000,  'Sewa PS4 + 2 stik selama 24 jam'),
(1, 'PS4 3 Hari',     'antar_jemput', 72, 200000, 'Sewa PS4 + 2 stik selama 3 hari'),
(2, 'PS5 Harian',     'antar_jemput', 24, 125000, 'Sewa PS5 + 2 stik selama 24 jam'),
(2, 'PS5 3 Hari',     'antar_jemput', 72, 350000, 'Sewa PS5 + 2 stik selama 3 hari');

INSERT INTO console_units (id_console, kode_unit, kondisi, status_unit, catatan) VALUES
(1, 'PS4-001', 'baik', 'aktif', NULL),
(1, 'PS4-002', 'baik', 'aktif', NULL),
(1, 'PS4-003', 'perbaikan', 'nonaktif', 'Stik drift'),
(2, 'PS5-001', 'baik', 'aktif', NULL),
(2, 'PS5-002', 'baik', 'aktif', NULL);
