const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const db = require('./database');

// Secret Key for JWT
const JWT_SECRET = process.env.JWT_SECRET || 'ewalletsocialsecretkey123';

// Configure Multer for KTP and Profile Photo Uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, 'uploads/'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ status: 'error', message: 'Token tidak ditemukan. Silakan login kembali.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ status: 'error', message: 'Token tidak valid atau kadaluwarsa.' });
        req.user = user;
        next();
    });
}

// Expire old pending topups middleware
function expirePendingTopups(req, res, next) {
    db.run("UPDATE transactions SET status = 'expired' WHERE type = 'topup' AND status = 'pending' AND expires_at < datetime('now', 'localtime')", (err) => {
        next();
    });
}
router.use(expirePendingTopups);

// ==========================================
// 1. AUTHENTICATION ENDPOINTS
// ==========================================
router.post('/auth/request-otp', (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ status: 'error', message: 'Nomor HP wajib diisi.' });

    const mockOtp = '123456';
    const expiry = new Date(Date.now() + 5 * 60 * 1000);

    db.run("UPDATE users SET otp_code = ?, otp_expiry = ? WHERE phone = ?", [mockOtp, expiry.toISOString(), phone], function(err) {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', message: 'Kode OTP 123456 berhasil dikirim ke nomor HP Anda.' });
    });
});

router.post('/auth/register', upload.fields([{ name: 'foto_ktp', maxCount: 1 }, { name: 'foto_profil', maxCount: 1 }]), (req, res) => {
    const { name, nik, no_kk, tanggal_lahir, phone, pin, alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan } = req.body;
    const files = req.files;

    if (!name || !nik || !phone || !pin || !no_kk || !tanggal_lahir || !alamat_lengkap) {
        return res.status(400).json({ status: 'error', message: 'Data registrasi tidak lengkap.' });
    }
    if (!files || !files['foto_ktp']) {
        return res.status(400).json({ status: 'error', message: 'Foto KTP wajib diunggah.' });
    }

    const salt = bcrypt.genSaltSync(10);
    const pinHash = bcrypt.hashSync(pin, salt);
    const idCardPath = `/uploads/${files['foto_ktp'][0].filename}`;
    const profilePhotoPath = files['foto_profil'] ? `/uploads/${files['foto_profil'][0].filename}` : null;

    db.run(`
        INSERT INTO users (
            name, nik, no_kk, tanggal_lahir, phone, pin_hash, role, kyc_status, bansos_status,
            id_card_path, profile_photo, balance_main, balance_savings,
            alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan
        ) VALUES (?, ?, ?, ?, ?, ?, 'user', 'pending', 'belum_diajukan', ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [name, nik, no_kk, tanggal_lahir, phone, pinHash, idCardPath, profilePhotoPath, alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                return res.status(400).json({ status: 'error', message: 'NIK atau Nomor Telepon sudah terdaftar.' });
            }
            return res.status(500).json({ status: 'error', message: err.message });
        }
        
        const mockOtp = '123456';
        const expiry = new Date(Date.now() + 5 * 60 * 1000);
        db.run("UPDATE users SET otp_code = ?, otp_expiry = ? WHERE id = ?", [mockOtp, expiry.toISOString(), this.lastID]);

        res.json({ status: 'success', message: 'Registrasi berhasil. Kode OTP 123456 telah dikirim.', phone });
    });
});

router.post('/auth/verify-otp', (req, res) => {
    const { phone, otp } = req.body;
    db.get("SELECT otp_code, otp_expiry FROM users WHERE phone = ?", [phone], (err, row) => {
        if (err || !row) return res.status(400).json({ status: 'error', message: 'User tidak ditemukan.' });
        if (row.otp_code !== otp) return res.status(400).json({ status: 'error', message: 'Kode OTP salah.' });
        
        db.run("UPDATE users SET otp_code = NULL, otp_expiry = NULL WHERE phone = ?", [phone]);
        res.json({ status: 'success', message: 'Verifikasi OTP berhasil.' });
    });
});

router.post('/auth/login', (req, res) => {
    const { phone, nik, pin } = req.body;
    db.get("SELECT * FROM users WHERE phone = ? AND nik = ?", [phone, nik], (err, user) => {
        if (err || !user) return res.status(400).json({ status: 'error', message: 'Nomor Telepon atau NIK salah.' });
        
        const isMatch = bcrypt.compareSync(pin, user.pin_hash);
        if (!isMatch) return res.status(400).json({ status: 'error', message: 'PIN yang dimasukkan salah.' });
        if (user.account_status !== 'active') return res.status(403).json({ status: 'error', message: 'Akun Anda dibekukan.' });

        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });
        res.json({ status: 'success', token, user: { id: user.id, name: user.name, role: user.role, kyc_status: user.kyc_status, bansos_status: user.bansos_status } });
    });
});

// ==========================================
// 2. USER PROFILE
// ==========================================
router.get('/user/profile', authenticateToken, (req, res) => {
    db.get("SELECT id, name, nik, no_kk, tanggal_lahir, phone, role, kyc_status, bansos_status, profile_photo, balance_main, balance_savings, alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan FROM users WHERE id = ?", [req.user.id], (err, user) => {
        if (err || !user) return res.status(404).json({ status: 'error', message: 'User tidak ditemukan.' });
        res.json({ status: 'success', data: user });
    });
});

router.post('/user/update-photo', authenticateToken, upload.single('foto_profil'), (req, res) => {
    if (!req.file) return res.status(400).json({ status: 'error', message: 'Foto wajib diunggah.' });
    const profilePhotoPath = `/uploads/${req.file.filename}`;
    db.run("UPDATE users SET profile_photo = ? WHERE id = ?", [profilePhotoPath, req.user.id], (err) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', message: 'Foto profil berhasil diperbarui.', path: profilePhotoPath });
    });
});

router.put('/user/profile', authenticateToken, upload.single('foto_profil'), (req, res) => {
    const { name, no_kk, tanggal_lahir, phone, alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan } = req.body;
    
    let updateQuery = `
        UPDATE users SET
            name = COALESCE(?, name),
            no_kk = COALESCE(?, no_kk),
            tanggal_lahir = COALESCE(?, tanggal_lahir),
            phone = COALESCE(?, phone),
            alamat_lengkap = COALESCE(?, alamat_lengkap),
            rt = COALESCE(?, rt),
            rw = COALESCE(?, rw),
            kecamatan = COALESCE(?, kecamatan),
            kota = COALESCE(?, kota),
            status_rumah = COALESCE(?, status_rumah),
            pekerjaan = COALESCE(?, pekerjaan),
            pendapatan_bulanan = COALESCE(?, pendapatan_bulanan),
            pengeluaran_bulanan = COALESCE(?, pengeluaran_bulanan)
    `;
    
    let params = [
        name, no_kk, tanggal_lahir, phone, alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, 
        pendapatan_bulanan ? parseFloat(pendapatan_bulanan) : null,
        pengeluaran_bulanan ? parseFloat(pengeluaran_bulanan) : null
    ];

    if (req.file) {
        updateQuery += `, profile_photo = ? `;
        params.push(`/uploads/${req.file.filename}`);
    }

    updateQuery += ` WHERE id = ?`;
    params.push(req.user.id);

    db.run(updateQuery, params, (err) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', message: 'Profil berhasil diperbarui.' });
    });
});

// ==========================================
// 3. NOTIFICATIONS
// ==========================================
router.get('/notifications', authenticateToken, (req, res) => {
    db.all("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC", [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', data: rows });
    });
});

router.post('/notifications/read-all', authenticateToken, (req, res) => {
    db.run("UPDATE notifications SET is_read = 1 WHERE user_id = ?", [req.user.id], (err) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', message: 'Semua notifikasi ditandai dibaca.' });
    });
});

router.post('/notifications/:id/read', authenticateToken, (req, res) => {
    db.run("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?", [req.params.id, req.user.id], (err) => {
        res.json({ status: 'success' });
    });
});

// ==========================================
// 4. EDUCATION MODULES
// ==========================================
router.get('/education', authenticateToken, (req, res) => {
    db.all(`
        SELECT m.*, IFNULL(p.completed, 0) as is_completed 
        FROM education_modules m 
        LEFT JOIN user_module_progress p ON m.id = p.module_id AND p.user_id = ? 
        WHERE m.is_active = 1 ORDER BY m.order_index ASC
    `, [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', data: rows });
    });
});

router.post('/education/:id/complete', authenticateToken, (req, res) => {
    db.run(`
        INSERT INTO user_module_progress (user_id, module_id, completed, completed_at) 
        VALUES (?, ?, 1, datetime('now', 'localtime'))
        ON CONFLICT(user_id, module_id) DO UPDATE SET completed=1, completed_at=datetime('now', 'localtime')
    `, [req.user.id, req.params.id], (err) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', message: 'Modul diselesaikan.' });
    });
});

// ==========================================
// 5. TRANSACTIONS & TARGET SAVINGS
// ==========================================
router.get('/transactions', authenticateToken, (req, res) => {
    db.all("SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC", [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', data: rows });
    });
});

// Top Up
router.post('/transactions/topup', authenticateToken, (req, res) => {
    const { amount, method } = req.body;
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) return res.status(400).json({ status: 'error', message: 'Nominal tidak valid.' });

    // Set expiration 1 hour from now
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    
    // Auto-complete QRIS and e-wallet for demo, VA pending
    const status = method === 'va' ? 'pending' : 'completed';

    db.serialize(() => {
        if (status === 'completed') {
            db.run("UPDATE users SET balance_main = balance_main + ? WHERE id = ?", [numAmount, req.user.id]);
        }
        db.run("INSERT INTO transactions (user_id, type, amount, description, method, status, expires_at) VALUES (?, 'topup', ?, ?, ?, ?, ?)", 
            [req.user.id, numAmount, `Top Up via ${method.toUpperCase()}`, method, status, expiresAt], function(err) {
            
            if (status === 'completed') {
                db.run("INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, 'transaksi', 'transaksi.html')", 
                    [req.user.id, 'Top Up Berhasil', `Top up saldo Rp ${numAmount.toLocaleString('id-ID')} berhasil.`]);
            }
            res.json({ status: 'success', transaction_id: this.lastID, tx_status: status });
        });
    });
});

// Withdraw
router.post('/transactions/withdraw', authenticateToken, (req, res) => {
    const { amount, method, details } = req.body;
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) return res.status(400).json({ status: 'error', message: 'Nominal tidak valid.' });

    db.get("SELECT balance_main FROM users WHERE id = ?", [req.user.id], (err, user) => {
        if (user.balance_main < numAmount) return res.status(400).json({ status: 'error', message: 'Saldo tidak mencukupi.' });

        db.serialize(() => {
            db.run("UPDATE users SET balance_main = balance_main - ? WHERE id = ?", [numAmount, req.user.id]);
            db.run("INSERT INTO transactions (user_id, type, amount, description, method, method_detail, status) VALUES (?, 'tarik', ?, ?, ?, ?, 'completed')", 
                [req.user.id, numAmount, `Penarikan ke ${method.toUpperCase()}`, method, JSON.stringify(details)]);
            db.run("INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, 'transaksi', 'transaksi.html')", 
                [req.user.id, 'Penarikan Berhasil', `Penarikan Rp ${numAmount.toLocaleString('id-ID')} ke ${method.toUpperCase()} berhasil.`]);
            
            res.json({ status: 'success', message: `Penarikan saldo Anda berhasil terkirim ke ${method.toUpperCase()}.` });
        });
    });
});

// Target Savings
router.get('/savings/target', authenticateToken, (req, res) => {
    db.get("SELECT * FROM savings_goals WHERE user_id = ? AND status = 'active'", [req.user.id], (err, row) => {
        res.json({ status: 'success', data: row || null });
    });
});

router.post('/savings/target', authenticateToken, (req, res) => {
    const { goal_name, target_amount, deadline } = req.body;
    db.serialize(() => {
        db.run("UPDATE savings_goals SET status = 'inactive' WHERE user_id = ?", [req.user.id]);
        db.run("INSERT INTO savings_goals (user_id, goal_name, target_amount, deadline) VALUES (?, ?, ?, ?)", [req.user.id, goal_name, target_amount, deadline], (err) => {
            res.json({ status: 'success', message: 'Target berhasil diset.' });
        });
    });
});

// Goals endpoints matching app.js
router.get('/savings/goals', authenticateToken, (req, res) => {
    db.all("SELECT * FROM savings_goals WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC", [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', data: rows || [] });
    });
});

router.post('/savings/goals', authenticateToken, (req, res) => {
    const { goal_name, target_amount, deadline } = req.body;
    db.serialize(() => {
        db.run("UPDATE savings_goals SET status = 'inactive' WHERE user_id = ? AND status = 'active'", [req.user.id]);
        db.run("INSERT INTO savings_goals (user_id, goal_name, target_amount, deadline) VALUES (?, ?, ?, ?)", [req.user.id, goal_name, target_amount, deadline], function(err) {
            if (err) return res.status(500).json({ status: 'error', message: err.message });
            res.json({ status: 'success', message: 'Target berhasil diset.', goal_id: this.lastID });
        });
    });
});

router.post('/savings/deposit', authenticateToken, (req, res) => {
    const { goal_id, amount, source } = req.body;
    db.get("SELECT balance_main FROM users WHERE id = ?", [req.user.id], (err, user) => {
        if (source === 'saldo' && user.balance_main < amount) {
            return res.status(400).json({ status: 'error', message: 'Saldo utama tidak mencukupi.' });
        }
        
        db.serialize(() => {
            if (source === 'saldo') {
                db.run("UPDATE users SET balance_main = balance_main - ?, balance_savings = balance_savings + ? WHERE id = ?", [amount, amount, req.user.id]);
            } else {
                db.run("UPDATE users SET balance_savings = balance_savings + ? WHERE id = ?", [amount, req.user.id]);
                db.run("INSERT INTO transactions (user_id, type, amount, description, method, status) VALUES (?, 'topup', ?, 'Top Up Tabungan', ?, 'completed')", [req.user.id, amount, source]);
            }
            
            db.run("UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ? AND status = 'active'", [amount, goal_id]);
            db.run("INSERT INTO savings_deposits (user_id, goal_id, amount, source) VALUES (?, ?, ?, ?)", [req.user.id, goal_id, amount, source]);
            db.run("INSERT INTO transactions (user_id, type, amount, description, method) VALUES (?, 'tabungan', ?, 'Setoran Tabungan Target', ?)", [req.user.id, amount, source]);
            db.run("INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, 'tabungan', 'tabungan.html')", [req.user.id, 'Tabungan Bertambah', `Setoran Rp ${amount.toLocaleString('id-ID')} berhasil.`, source]);

            res.json({ status: 'success', message: 'Berhasil menabung!' });
        });
    });
});

// Update Auto Roundup Settings
router.post('/user/update-roundup', authenticateToken, (req, res) => {
    const { auto_roundup_active, roundup_amount, roundup_frequency } = req.body;
    
    db.run(`
        UPDATE users 
        SET auto_roundup_active = ?, roundup_amount = ?, roundup_frequency = ?
        WHERE id = ?
    `, [auto_roundup_active ? 1 : 0, parseFloat(roundup_amount) || 0, roundup_frequency || 'none', req.user.id], (err) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', message: 'Pengaturan pembulatan otomatis berhasil disimpan.' });
    });
});

// Withdraw Savings back to main balance
router.post('/transactions/withdraw-savings', authenticateToken, (req, res) => {
    const { pin } = req.body;
    if (!pin) return res.status(400).json({ status: 'error', message: 'PIN wajib diisi.' });

    db.get("SELECT pin_hash, balance_savings FROM users WHERE id = ?", [req.user.id], (err, user) => {
        if (err || !user) return res.status(404).json({ status: 'error', message: 'User tidak ditemukan.' });

        const isMatch = bcrypt.compareSync(pin, user.pin_hash);
        if (!isMatch) return res.status(400).json({ status: 'error', message: 'PIN yang dimasukkan salah.' });

        const amount = user.balance_savings;
        if (amount <= 0) return res.status(400).json({ status: 'error', message: 'Saldo tabungan receh kosong.' });

        db.serialize(() => {
            // Update user balance: move from savings to main
            db.run("UPDATE users SET balance_main = balance_main + ?, balance_savings = 0 WHERE id = ?", [amount, req.user.id]);
            
            // Set current_amount of active savings goals to 0
            db.run("UPDATE savings_goals SET current_amount = 0 WHERE user_id = ? AND status = 'active'", [req.user.id]);

            // Insert transaction log
            db.run("INSERT INTO transactions (user_id, type, amount, description, method, status) VALUES (?, 'topup', ?, 'Tarik Tabungan Receh ke Saldo Utama', 'saldo', 'completed')", 
                [req.user.id, amount]);

            // Insert notification
            db.run("INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, 'Penarikan Tabungan', ?, 'tabungan', 'dashboard.html')", 
                [req.user.id, `Penarikan Tabungan Receh sebesar Rp ${amount.toLocaleString('id-ID')} berhasil ke Saldo Utama.`]);

            res.json({ status: 'success', message: `Berhasil menarik Rp ${amount.toLocaleString('id-ID')} ke Saldo Utama!` });
        });
    });
});

// ==========================================
// 6. ADMIN ENDPOINTS
// ==========================================
router.get('/admin/dashboard-stats', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error' });
    db.serialize(() => {
        let stats = {};
        db.get("SELECT count(*) as total_users FROM users WHERE role = 'user'", (err, row) => stats.total_users = row.total_users);
        db.get("SELECT count(*) as pending_bansos FROM users WHERE role = 'user' AND bansos_status = 'menunggu_verifikasi'", (err, row) => stats.pending_bansos = row.pending_bansos);
        db.get("SELECT SUM(amount) as total_bansos FROM bansos WHERE status = 'Tersalurkan'", (err, row) => stats.total_bansos = row.total_bansos || 0);
        db.get("SELECT SUM(amount) as total_topup FROM transactions WHERE type = 'topup' AND status = 'completed'", (err, row) => stats.total_topup = row.total_topup || 0);
        db.get("SELECT SUM(amount) as total_tarik FROM transactions WHERE type = 'tarik'", (err, row) => stats.total_tarik = row.total_tarik || 0);
        db.get("SELECT SUM(balance_savings) as total_tabungan FROM users WHERE role = 'user'", (err, row) => {
            stats.total_tabungan = row.total_tabungan || 0;
            res.json({ status: 'success', data: stats });
        });
    });
});

router.get('/admin/users', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error' });
    db.all("SELECT * FROM users WHERE role = 'user' ORDER BY created_at DESC", (err, rows) => {
        res.json({ status: 'success', data: rows });
    });
});

router.post('/admin/verify-bansos', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error' });
    const { user_id, status } = req.body; // 'lolos' or 'tidak_lolos'
    
    db.run("UPDATE users SET bansos_status = ? WHERE id = ?", [status, user_id], (err) => {
        db.run("INSERT INTO admin_audit_log (admin_id, action, target_type, target_id) VALUES (?, ?, 'user', ?)", [req.user.id, `Set bansos_status to ${status}`, user_id]);
        db.run("INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, 'kyc')", [user_id, 'Update Kualifikasi Bansos', `Status pengajuan bansos Anda: ${status === 'lolos' ? 'Lolos Kualifikasi' : 'Tidak Lolos'}`]);
        res.json({ status: 'success', message: `Status berhasil diubah.` });
    });
});

router.post('/admin/suspend-user', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error' });
    const { user_id, status } = req.body;
    db.run("UPDATE users SET account_status = ? WHERE id = ?", [status, user_id], (err) => {
        res.json({ status: 'success', message: `Akun berhasil di-${status}.` });
    });
});

router.get('/bansos/list', authenticateToken, (req, res) => {
    db.all("SELECT * FROM bansos WHERE user_id = ? ORDER BY disbursement_date DESC", [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', data: rows });
    });
});

router.get('/admin/transactions', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error' });
    db.all("SELECT t.*, u.name, u.nik FROM transactions t JOIN users u ON t.user_id = u.id ORDER BY t.created_at DESC", (err, rows) => {
        res.json({ status: 'success', data: rows });
    });
});

router.post('/admin/distribute-bansos', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: 'Akses ditolak.' });
    const { list } = req.body;

    if (!list || !Array.isArray(list) || list.length === 0) {
        return res.status(400).json({ status: 'error', message: 'Data penerima tidak boleh kosong.' });
    }

    db.serialize(() => {
        let processed = 0;
        let successCount = 0;

        const processItem = (item) => {
            return new Promise((resolve) => {
                const { nik, amount, program_name } = item;
                const numAmount = parseFloat(amount);
                if (isNaN(numAmount) || numAmount <= 0) return resolve(false);

                db.get("SELECT id FROM users WHERE nik = ?", [nik], (err, user) => {
                    if (err || !user) return resolve(false);

                    const userId = user.id;
                    db.run("UPDATE users SET balance_main = balance_main + ?, bansos_status = 'lolos' WHERE id = ?", [numAmount, userId], (err) => {
                        if (err) return resolve(false);

                        db.run("INSERT INTO bansos (user_id, program_name, amount, status, distribution_status) VALUES (?, ?, ?, 'Tersalurkan', 'Tersalurkan')", 
                            [userId, program_name, numAmount], (err) => {
                                if (err) return resolve(false);

                                db.run("INSERT INTO transactions (user_id, type, amount, description, method, status) VALUES (?, 'topup', ?, ?, 'bansos', 'completed')", 
                                    [userId, numAmount, `Pencairan Bantuan ${program_name}`], (err) => {
                                        if (err) return resolve(false);

                                        db.run("INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, 'Bansos Cair!', ?, 'transaksi', 'transaksi.html')", 
                                            [userId, `Dana bantuan ${program_name} sebesar Rp ${numAmount.toLocaleString('id-ID')} telah masuk ke saldo e-wallet Anda.`], (err) => {
                                                resolve(true);
                                            });
                                    });
                            });
                    });
                });
            });
        };

        const executeAll = async () => {
            for (const item of list) {
                const ok = await processItem(item);
                if (ok) successCount++;
            }
            res.json({ status: 'success', message: `Berhasil memproses ${successCount} dari ${list.length} data penerima.` });
        };

        executeAll();
    });
});

// Add a new user (admin)
router.post('/admin/add-user', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: 'Akses ditolak.' });
    const { name, nik, no_kk, tanggal_lahir, phone, pin, alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan } = req.body;

    if (!name || !nik || !phone || !pin) {
        return res.status(400).json({ status: 'error', message: 'Nama, NIK, No HP, dan PIN wajib diisi.' });
    }

    const salt = bcrypt.genSaltSync(10);
    const pinHash = bcrypt.hashSync(pin, salt);

    db.run(`
        INSERT INTO users (name, nik, no_kk, tanggal_lahir, phone, pin_hash, role, kyc_status, bansos_status,
            balance_main, balance_savings, alamat_lengkap, rt, rw, kecamatan, kota, status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan)
        VALUES (?, ?, ?, ?, ?, ?, 'user', 'pending', 'belum_diajukan', 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [name, nik, no_kk || '', tanggal_lahir || '', phone, pinHash,
        alamat_lengkap || '', rt || '', rw || '', kecamatan || '', kota || '',
        status_rumah || '', pekerjaan || '', parseFloat(pendapatan_bulanan) || 0, parseFloat(pengeluaran_bulanan) || 0],
    function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                return res.status(400).json({ status: 'error', message: 'NIK atau Nomor HP sudah terdaftar.' });
            }
            return res.status(500).json({ status: 'error', message: err.message });
        }
        res.json({ status: 'success', message: 'Pengguna baru berhasil ditambahkan.', user_id: this.lastID });
    });
});

// Edit a user (admin)
router.put('/admin/edit-user/:id', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: 'Akses ditolak.' });
    const { name, phone, alamat_lengkap, kecamatan, kota, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan, kyc_status, bansos_status, account_status } = req.body;
    const userId = req.params.id;

    db.run(`
        UPDATE users SET
            name = COALESCE(?, name),
            phone = COALESCE(?, phone),
            alamat_lengkap = COALESCE(?, alamat_lengkap),
            kecamatan = COALESCE(?, kecamatan),
            kota = COALESCE(?, kota),
            pekerjaan = COALESCE(?, pekerjaan),
            pendapatan_bulanan = COALESCE(?, pendapatan_bulanan),
            pengeluaran_bulanan = COALESCE(?, pengeluaran_bulanan),
            kyc_status = COALESCE(?, kyc_status),
            bansos_status = COALESCE(?, bansos_status),
            account_status = COALESCE(?, account_status)
        WHERE id = ?
    `, [name, phone, alamat_lengkap, kecamatan, kota, pekerjaan,
        pendapatan_bulanan ? parseFloat(pendapatan_bulanan) : null,
        pengeluaran_bulanan ? parseFloat(pengeluaran_bulanan) : null,
        kyc_status, bansos_status, account_status, userId],
    (err) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        db.run("INSERT INTO admin_audit_log (admin_id, action, target_type, target_id) VALUES (?, 'Edit User', 'user', ?)", [req.user.id, userId]);
        res.json({ status: 'success', message: 'Data pengguna berhasil diperbarui.' });
    });
});

// Delete a user (admin)
router.delete('/admin/delete-user/:id', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: 'Akses ditolak.' });
    const userId = req.params.id;

    db.run("DELETE FROM users WHERE id = ? AND role != 'admin'", [userId], function(err) {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        if (this.changes === 0) return res.status(404).json({ status: 'error', message: 'Pengguna tidak ditemukan atau tidak dapat dihapus.' });
        db.run("INSERT INTO admin_audit_log (admin_id, action, target_type, target_id) VALUES (?, 'Delete User', 'user', ?)", [req.user.id, userId]);
        res.json({ status: 'success', message: 'Pengguna berhasil dihapus.' });
    });
});

// Admin: list all bansos distributions
router.get('/admin/bansos-list', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ status: 'error' });
    db.all(`
        SELECT b.*, u.name, u.nik, u.phone
        FROM bansos b
        JOIN users u ON b.user_id = u.id
        ORDER BY b.disbursement_date DESC
    `, (err, rows) => {
        if (err) return res.status(500).json({ status: 'error', message: err.message });
        res.json({ status: 'success', data: rows || [] });
    });
});

module.exports = router;

