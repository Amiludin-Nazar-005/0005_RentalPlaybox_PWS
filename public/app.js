// =====================================================
// Frontend sederhana Playbox Rental PS
// API_URL relatif: otomatis ikut alamat website
// (localhost:3000 saat lokal, xxx.vercel.app saat deploy)
// =====================================================
const API_URL = '/api';

let paketList = [];   // data paket dari /api/packages
let keranjang = [];   // item yang akan dipesan

// ---------- Helper ----------
function getToken() {
    return localStorage.getItem('token');
}

function getUser() {
    const data = localStorage.getItem('user');
    return data ? JSON.parse(data) : null;
}

// Memanggil API dan mengembalikan JSON-nya
async function api(path, options = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (getToken()) headers.Authorization = 'Bearer ' + getToken();

    const res = await fetch(API_URL + path, { ...options, headers });
    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
        // Token habis / tidak valid -> paksa logout
        if (res.status === 401 && getToken()) logout(false);
        throw new Error(json.message || 'Terjadi kesalahan');
    }
    return json;
}

function toast(pesan, tipe = 'success') {
    const el = document.getElementById('toast');
    el.textContent = pesan;
    el.className = 'show ' + tipe;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => (el.className = ''), 3500);
}

function rupiah(angka) {
    return 'Rp' + Number(angka).toLocaleString('id-ID');
}

// Mencegah HTML injection saat menampilkan data
function esc(teks) {
    return String(teks ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

// "2026-12-22T10:00" (input datetime-local) -> "2026-12-22 10:00:00" (format API)
function keFormatApi(nilaiInput) {
    return nilaiInput.replace('T', ' ') + ':00';
}

// Date -> "YYYY-MM-DD HH:MM:SS"
function dateKeFormatApi(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
           `${p(d.getHours())}:${p(d.getMinutes())}:00`;
}

// Tampilkan tanggal dari API secara singkat
function tampilTanggal(nilai) {
    return nilai ? String(nilai).replace('T', ' ').slice(0, 16) : '-';
}

function badge(teks) {
    const ok = ['baik', 'aktif', 'selesai', 'diterima', 'sudah_diambil'];
    const bad = ['rusak', 'nonaktif', 'dibatalkan'];
    const kelas = ok.includes(teks) ? 'ok' : bad.includes(teks) ? 'bad' : 'warn';
    return `<span class="badge ${kelas}">${esc(String(teks ?? '-').replace(/_/g, ' '))}</span>`;
}

// ---------- Navigasi halaman ----------
function bukaHalaman(nama) {
    document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === nama));
    document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('active', b.dataset.page === nama));

    if (nama === 'unit') muatUnit();
    if (nama === 'riwayat') muatRiwayat();
    if (nama === 'akun') tampilAkun();
    if (nama === 'pesan') tampilPesan();
}

document.querySelectorAll('[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => bukaHalaman(btn.dataset.page));
});

// ---------- Beranda: konsol & paket ----------
async function muatBeranda() {
    try {
        const [konsol, paket] = await Promise.all([api('/consoles'), api('/packages')]);
        paketList = paket.data;

        document.getElementById('list-console').innerHTML = konsol.data.map((c) => `
            <div class="card">
                <h3>${esc(c.nama_ps)}</h3>
                <div class="muted">${esc(c.deskripsi || '')}</div>
            </div>`).join('');

        document.getElementById('list-package').innerHTML = paketList.map((p) => `
            <div class="card">
                <span class="badge">${esc(p.nama_ps)}</span>
                <h3>${esc(p.nama_paket)}</h3>
                <div class="price">${rupiah(p.harga)}</div>
                <div class="muted">${p.durasi_jam} jam · ${esc(String(p.jenis_layanan).replace(/_/g, ' '))}</div>
                <p class="muted">${esc(p.deskripsi || '')}</p>
            </div>`).join('');

        // isi dropdown konsol di halaman game
        const select = document.getElementById('select-console-game');
        select.innerHTML = konsol.data.map((c) =>
            `<option value="${c.id_console}">${esc(c.nama_ps)}</option>`).join('');
        if (konsol.data.length) muatGame(konsol.data[0].id_console);

        // isi dropdown paket di halaman pesan
        document.getElementById('order-package').innerHTML =
            '<option value="">-- pilih paket --</option>' +
            paketList.map((p) => `<option value="${p.id_package}">
                ${esc(p.nama_ps)} · ${esc(p.nama_paket)} (${p.durasi_jam} jam) - ${rupiah(p.harga)}
            </option>`).join('');
    } catch (err) {
        toast('Gagal terhubung ke backend: ' + err.message, 'error');
    }
}

// ---------- Game ----------
async function muatGame(idConsole) {
    const wadah = document.getElementById('list-game');
    try {
        const res = await api('/games/console/' + idConsole);
        wadah.innerHTML = res.data.length
            ? res.data.map((g) => `
                <div class="card">
                    <h3>${esc(g.nama_game)}</h3>
                    <span class="badge">${esc(g.genre || '-')}</span>
                    <p class="muted">${esc(g.deskripsi || '')}</p>
                </div>`).join('')
            : '<p class="muted">Belum ada game untuk konsol ini.</p>';
    } catch (err) {
        wadah.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
    }
}

document.getElementById('select-console-game')
    .addEventListener('change', (e) => muatGame(e.target.value));

// ---------- Unit & ketersediaan ----------
async function muatUnit() {
    try {
        const res = await api('/units');
        document.getElementById('table-unit').innerHTML = res.data.map((u) => `
            <tr>
                <td>${esc(u.kode_unit)}</td>
                <td>${esc(u.nama_ps)}</td>
                <td>${badge(u.kondisi)}</td>
                <td>${badge(u.status_unit)}</td>
                <td>${esc(u.catatan || '-')}</td>
            </tr>`).join('');
    } catch (err) {
        toast(err.message, 'error');
    }
}

document.getElementById('form-availability').addEventListener('submit', async (e) => {
    e.preventDefault();
    const mulai = keFormatApi(document.getElementById('avail-mulai').value);
    const selesai = keFormatApi(document.getElementById('avail-selesai').value);
    const wadah = document.getElementById('avail-result');

    try {
        const q = new URLSearchParams({ mulai, selesai });
        const res = await api('/units/availability?' + q);
        wadah.innerHTML = `
            <p><b>${res.jumlah_unit_tersedia}</b> unit tersedia pada ${esc(mulai)} s/d ${esc(selesai)}</p>
            <div class="grid">${res.data.map((u) => `
                <div class="card"><h3>${esc(u.kode_unit)}</h3><span class="badge">${esc(u.nama_ps)}</span></div>
            `).join('')}</div>`;
    } catch (err) {
        wadah.innerHTML = '';
        toast(err.message, 'error');
    }
});

// ---------- Pesan rental ----------
function tampilPesan() {
    const login = !!getToken();
    document.getElementById('pesan-login-hint').classList.toggle('hidden', login);
    document.querySelector('#form-order button').disabled = !login;

    const user = getUser();
    if (user && !document.getElementById('order-nama').value) {
        document.getElementById('order-nama').value = user.nama;
    }
}

function paketTerpilih() {
    const id = Number(document.getElementById('order-package').value);
    return paketList.find((p) => p.id_package === id);
}

// Hitung waktu selesai otomatis = mulai + durasi paket
function hitungSelesai() {
    const paket = paketTerpilih();
    const mulai = document.getElementById('order-mulai').value;
    const out = document.getElementById('order-selesai');
    if (!paket || !mulai) { out.value = ''; return null; }

    const selesai = new Date(mulai);
    selesai.setHours(selesai.getHours() + paket.durasi_jam);
    out.value = dateKeFormatApi(selesai);
    return out.value;
}

document.getElementById('order-package').addEventListener('change', hitungSelesai);
document.getElementById('order-mulai').addEventListener('change', hitungSelesai);

document.getElementById('btn-cari-unit').addEventListener('click', async () => {
    const paket = paketTerpilih();
    const mulaiInput = document.getElementById('order-mulai').value;
    const wadah = document.getElementById('order-units');

    if (!paket || !mulaiInput) {
        toast('Pilih paket dan waktu mulai dulu', 'error');
        return;
    }

    const mulai = keFormatApi(mulaiInput);
    const selesai = hitungSelesai();

    try {
        const q = new URLSearchParams({ mulai, selesai });
        const res = await api('/units/availability?' + q);

        // hanya unit dengan jenis PS yang sama dengan paket & belum ada di keranjang
        const cocok = res.data.filter((u) =>
            u.nama_ps === paket.nama_ps && !keranjang.some((k) => k.id_unit === u.id_unit));

        if (!cocok.length) {
            wadah.innerHTML = '<p class="muted">Tidak ada unit ' + esc(paket.nama_ps) + ' yang tersedia di jadwal ini.</p>';
            return;
        }

        wadah.innerHTML = '<p class="muted">Klik unit untuk menambah ke keranjang:</p><div class="unit-pick">' +
            cocok.map((u) => `<button type="button" class="small" data-unit="${u.id_unit}"
                data-kode="${esc(u.kode_unit)}">+ ${esc(u.kode_unit)}</button>`).join('') + '</div>';

        wadah.querySelectorAll('[data-unit]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (keranjang.length >= 10) {
                    toast('Maksimal 10 unit dalam satu pemesanan', 'error');
                    return;
                }
                keranjang.push({
                    id_unit: Number(btn.dataset.unit),
                    kode_unit: btn.dataset.kode,
                    id_package: paket.id_package,
                    nama_paket: paket.nama_paket,
                    harga: paket.harga,
                    tanggal_mulai_sewa: mulai,
                    tanggal_selesai_sewa: selesai
                });
                btn.remove();
                renderKeranjang();
            });
        });
    } catch (err) {
        toast(err.message, 'error');
    }
});

function renderKeranjang() {
    const body = document.getElementById('cart-body');
    body.innerHTML = keranjang.length
        ? keranjang.map((k, i) => `
            <tr>
                <td>${esc(k.kode_unit)}</td>
                <td>${esc(k.nama_paket)}</td>
                <td>${esc(tampilTanggal(k.tanggal_mulai_sewa))}</td>
                <td>${esc(tampilTanggal(k.tanggal_selesai_sewa))}</td>
                <td>${rupiah(k.harga)}</td>
                <td><button type="button" class="small danger" data-hapus="${i}">Hapus</button></td>
            </tr>`).join('')
        : '<tr><td colspan="6" class="muted">Keranjang masih kosong</td></tr>';

    const total = keranjang.reduce((s, k) => s + Number(k.harga), 0);
    document.getElementById('cart-total').textContent = rupiah(total);

    body.querySelectorAll('[data-hapus]').forEach((btn) => {
        btn.addEventListener('click', () => {
            keranjang.splice(Number(btn.dataset.hapus), 1);
            renderKeranjang();
        });
    });
}

document.getElementById('form-order').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!keranjang.length) {
        toast('Tambahkan minimal satu unit ke keranjang', 'error');
        return;
    }

    const body = {
        nama_penerima: document.getElementById('order-nama').value,
        no_telepon_penerima: document.getElementById('order-telp').value,
        alamat_pengantaran: document.getElementById('order-alamat').value,
        catatan: document.getElementById('order-catatan').value || null,
        items: keranjang.map((k) => ({
            id_unit: k.id_unit,
            id_package: k.id_package,
            tanggal_mulai_sewa: k.tanggal_mulai_sewa,
            tanggal_selesai_sewa: k.tanggal_selesai_sewa
        }))
    };

    try {
        const res = await api('/rentals', { method: 'POST', body: JSON.stringify(body) });
        toast(`Pesanan #${res.data.id_rental} berhasil dibuat (${rupiah(res.data.total_harga)})`);
        keranjang = [];
        renderKeranjang();
        e.target.reset();
        document.getElementById('order-units').innerHTML = '';
        bukaHalaman('riwayat');
    } catch (err) {
        toast(err.message, 'error');
    }
});

// ---------- Riwayat ----------
async function muatRiwayat() {
    const wadah = document.getElementById('list-riwayat');
    if (!getToken()) {
        wadah.innerHTML = '<p class="muted">Silakan login untuk melihat riwayat pemesanan.</p>';
        return;
    }
    try {
        const res = await api('/rentals/my-rentals');
        if (!res.data.length) {
            wadah.innerHTML = '<p class="muted">Belum ada pemesanan.</p>';
            return;
        }
        wadah.innerHTML = res.data.map((r) => `
            <div class="card">
                <h3>Pesanan #${r.id_rental} ${badge(r.status_pesanan)} ${badge(r.status_pengiriman)}</h3>
                <div class="muted">Dipesan ${esc(tampilTanggal(r.tanggal_pemesanan))} ·
                    ${esc(r.nama_penerima)} (${esc(r.no_telepon_penerima)}) · ${esc(r.alamat_pengantaran)}</div>
                <table style="margin-top:10px">
                    <thead><tr><th>Unit</th><th>Konsol</th><th>Paket</th><th>Mulai</th><th>Selesai</th><th>Subtotal</th></tr></thead>
                    <tbody>${r.detail.map((d) => `
                        <tr>
                            <td>${esc(d.kode_unit)}</td>
                            <td>${esc(d.nama_ps)}</td>
                            <td>${esc(d.nama_paket)}</td>
                            <td>${esc(tampilTanggal(d.tanggal_mulai_sewa))}</td>
                            <td>${esc(tampilTanggal(d.tanggal_selesai_sewa))}</td>
                            <td>${rupiah(d.subtotal)}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
                <p><b>Total: ${rupiah(r.total_harga)}</b> <span class="muted">(ongkir ${rupiah(r.ongkos_kirim)})</span></p>
            </div>`).join('');
    } catch (err) {
        wadah.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
    }
}

// ---------- Akun: login, register, profil ----------
function perbaruiNavUser() {
    const user = getUser();
    document.getElementById('btn-login-nav').textContent = user ? '👤 ' + user.nama : 'Masuk / Daftar';
}

async function tampilAkun() {
    const login = !!getToken();
    document.getElementById('akun-guest').classList.toggle('hidden', login);
    document.getElementById('akun-user').classList.toggle('hidden', !login);

    if (login) {
        try {
            const res = await api('/auth/profile');
            const u = res.data;
            document.getElementById('profil-data').innerHTML = `
                <p><b>Nama:</b> ${esc(u.nama)}</p>
                <p><b>Email:</b> ${esc(u.email)}</p>
                <p><b>No. telepon:</b> ${esc(u.no_telepon || '-')}</p>
                <p><b>Role:</b> ${esc(u.role)}</p>`;
        } catch (err) {
            toast(err.message, 'error');
        }
    }
}

document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        const res = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email: document.getElementById('login-email').value,
                password: document.getElementById('login-password').value
            })
        });
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data));
        perbaruiNavUser();
        toast('Selamat datang, ' + res.data.nama);
        e.target.reset();
        bukaHalaman('beranda');
    } catch (err) {
        toast(err.message, 'error');
    }
});

document.getElementById('form-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        await api('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                nama: document.getElementById('reg-nama').value,
                email: document.getElementById('reg-email').value,
                no_telepon: document.getElementById('reg-telp').value,
                password: document.getElementById('reg-password').value
            })
        });
        toast('Registrasi berhasil, silakan masuk');
        document.getElementById('login-email').value = document.getElementById('reg-email').value;
        e.target.reset();
    } catch (err) {
        toast(err.message, 'error');
    }
});

function logout(tampilkanPesan = true) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    perbaruiNavUser();
    if (tampilkanPesan) toast('Kamu sudah keluar');
    bukaHalaman('akun');
}

document.getElementById('btn-logout').addEventListener('click', () => logout());

// ---------- Mulai ----------
perbaruiNavUser();
renderKeranjang();
muatBeranda();
