const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

// Connect to SQLite Database
const dbPath = path.resolve(__dirname, 'ewallet.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error connecting to database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDatabase();
    }
});

function initDatabase() {
    db.serialize(() => {
        // 1. Users Table (Updated with Bansos qualification fields)
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            nik TEXT UNIQUE NOT NULL,
            no_kk TEXT,
            tanggal_lahir TEXT,
            phone TEXT UNIQUE NOT NULL,
            pin_hash TEXT NOT NULL,
            role TEXT DEFAULT 'user',
            kyc_status TEXT DEFAULT 'pending',
            bansos_status TEXT DEFAULT 'belum_diajukan',
            id_card_path TEXT,
            profile_photo TEXT,
            balance_main REAL DEFAULT 0,
            balance_savings REAL DEFAULT 0,
            auto_roundup_active BOOLEAN DEFAULT 0,
            roundup_amount REAL DEFAULT 0,
            roundup_frequency TEXT DEFAULT 'none',
            alamat_lengkap TEXT,
            rt TEXT,
            rw TEXT,
            kecamatan TEXT,
            kota TEXT,
            status_rumah TEXT,
            pekerjaan TEXT,
            pendapatan_bulanan REAL DEFAULT 0,
            pengeluaran_bulanan REAL DEFAULT 0,
            account_status TEXT DEFAULT 'active',
            otp_code TEXT,
            otp_expiry DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Add columns if they don't exist (for migration)
        const newColumns = [
            { name: 'no_kk', type: 'TEXT' },
            { name: 'tanggal_lahir', type: 'TEXT' },
            { name: 'profile_photo', type: 'TEXT' },
            { name: 'bansos_status', type: "TEXT DEFAULT 'belum_diajukan'" },
            { name: 'alamat_lengkap', type: 'TEXT' },
            { name: 'rt', type: 'TEXT' },
            { name: 'rw', type: 'TEXT' },
            { name: 'kecamatan', type: 'TEXT' },
            { name: 'kota', type: 'TEXT' },
            { name: 'status_rumah', type: 'TEXT' },
            { name: 'pekerjaan', type: 'TEXT' },
            { name: 'pendapatan_bulanan', type: 'REAL DEFAULT 0' },
            { name: 'pengeluaran_bulanan', type: 'REAL DEFAULT 0' },
            { name: 'account_status', type: "TEXT DEFAULT 'active'" },
        ];
        newColumns.forEach(col => {
            db.run(`ALTER TABLE users ADD COLUMN ${col.name} ${col.type}`, (err) => {
                // Ignore errors (column already exists)
            });
        });

        // 2. Savings Goals Table (Updated with deadline)
        db.run(`CREATE TABLE IF NOT EXISTS savings_goals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            goal_name TEXT NOT NULL,
            target_amount REAL NOT NULL,
            current_amount REAL DEFAULT 0,
            deadline TEXT,
            status TEXT DEFAULT 'active',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);

        // Add deadline column if not exists
        db.run(`ALTER TABLE savings_goals ADD COLUMN deadline TEXT`, (err) => {});

        // 3. Savings Deposits (daily savings log)
        db.run(`CREATE TABLE IF NOT EXISTS savings_deposits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            goal_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            source TEXT DEFAULT 'saldo',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(goal_id) REFERENCES savings_goals(id)
        )`);

        // 4. Bansos History Table
        db.run(`CREATE TABLE IF NOT EXISTS bansos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            program_name TEXT NOT NULL,
            amount REAL NOT NULL,
            status TEXT DEFAULT 'Pending',
            distribution_status TEXT DEFAULT 'Pending',
            approved_by INTEGER,
            approved_at DATETIME,
            transfer_method TEXT,
            transfer_destination TEXT,
            disbursement_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);

        // Add new bansos columns for migration
        ['distribution_status', 'approved_by', 'approved_at', 'transfer_method', 'transfer_destination'].forEach(col => {
            db.run(`ALTER TABLE bansos ADD COLUMN ${col} TEXT`, (err) => {});
        });

        // 5. Transactions Table (Updated with method, status, expiry)
        db.run(`CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            type TEXT NOT NULL,
            amount REAL NOT NULL,
            description TEXT,
            method TEXT,
            method_detail TEXT,
            status TEXT DEFAULT 'completed',
            expires_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);

        // Add new transaction columns for migration
        ['method', 'method_detail', 'status', 'expires_at'].forEach(col => {
            db.run(`ALTER TABLE transactions ADD COLUMN ${col} TEXT`, (err) => {});
        });

        // 6. Notifications Table
        db.run(`CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT DEFAULT 'info',
            is_read BOOLEAN DEFAULT 0,
            link TEXT,
            related_id INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);

        // 7. Education Modules Table (Admin manageable)
        db.run(`CREATE TABLE IF NOT EXISTS education_modules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            content TEXT,
            reading_time TEXT DEFAULT '3 menit baca',
            image_url TEXT,
            order_index INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // 8. User Module Progress
        db.run(`CREATE TABLE IF NOT EXISTS user_module_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            module_id INTEGER NOT NULL,
            completed BOOLEAN DEFAULT 0,
            completed_at DATETIME,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(module_id) REFERENCES education_modules(id),
            UNIQUE(user_id, module_id)
        )`);

        // 9. Admin Audit Log
        db.run(`CREATE TABLE IF NOT EXISTS admin_audit_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            admin_id INTEGER NOT NULL,
            action TEXT NOT NULL,
            target_type TEXT,
            target_id INTEGER,
            details TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(admin_id) REFERENCES users(id)
        )`);

        // 10. Bansos Programs Table
        db.run(`CREATE TABLE IF NOT EXISTS bansos_programs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            is_active BOOLEAN DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        seedData();
    });
}

function seedData() {
    // Check if users already exist
    db.get("SELECT count(*) as count FROM users", (err, row) => {
        if (err) return console.error(err);
        
        if (row.count === 0) {
            console.log('Seeding initial data...');
            const salt = bcrypt.genSaltSync(10);
            const pinHash = bcrypt.hashSync('123456', salt);
            
            const insertUser = db.prepare(`
                INSERT INTO users (
                    name, nik, no_kk, tanggal_lahir, phone, pin_hash, role, kyc_status, bansos_status,
                    balance_main, balance_savings, alamat_lengkap, rt, rw, kecamatan, kota,
                    status_rumah, pekerjaan, pendapatan_bulanan, pengeluaran_bulanan
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            
            // Seed Admin
            insertUser.run('Admin Utama', '0000000000000000', '0000000000000000', '1990-01-01', '080000000000', pinHash, 'admin', 'verified', 'tidak_berlaku', 0, 0, 'Kantor Pusat', '001', '001', 'Menteng', 'Jakarta Pusat', 'Milik Sendiri', 'PNS', 10000000, 5000000);
            
            // Seed User
            insertUser.run('Penerima Manfaat', '3271000000000001', '3271000000000099', '1985-05-15', '081234567890', pinHash, 'user', 'verified', 'lolos', 150000, 25000, 'Jl. Melati No. 5', '003', '007', 'Cibiru', 'Bandung', 'Kontrak/Sewa', 'IRT / Pekerja Harian', 1500000, 1200000, function(err) {
                if (err) return console.error(err);
                const userId = this.lastID;
                
                // Seed Savings Goal with deadline
                const insertGoal = db.prepare("INSERT INTO savings_goals (user_id, goal_name, target_amount, current_amount, deadline) VALUES (?, ?, ?, ?, ?)");
                insertGoal.run(userId, 'Beli Sepeda Gunung', 2000000, 250000, '2026-12-29');
                insertGoal.finalize();

                // Seed Bansos for User
                const insertBansos = db.prepare("INSERT INTO bansos (user_id, program_name, amount, status, distribution_status) VALUES (?, ?, ?, ?, ?)");
                insertBansos.run(userId, 'PKH Tahap 4', 750000, 'Tersalurkan', 'Tersalurkan');
                insertBansos.run(userId, 'BPNT', 200000, 'Tersalurkan', 'Tersalurkan');
                insertBansos.finalize();

                // Seed Transactions for User
                const insertTx = db.prepare("INSERT INTO transactions (user_id, type, amount, description, method, status) VALUES (?, ?, ?, ?, ?, ?)");
                insertTx.run(userId, 'topup', 750000, 'Pencairan Bansos PKH', 'bansos', 'completed');
                insertTx.run(userId, 'tabungan_target', 10000, 'Tabungan Harian - Sepeda Gunung', 'saldo', 'completed');
                insertTx.run(userId, 'topup', 50000, 'Top Up via QRIS', 'qris', 'completed');
                insertTx.finalize();

                // Seed Notifications
                const insertNotif = db.prepare("INSERT INTO notifications (user_id, title, message, type, is_read, link) VALUES (?, ?, ?, ?, ?, ?)");
                insertNotif.run(userId, 'Bansos PKH Cair!', 'Dana bantuan sosial Anda sebesar Rp 750.000 telah masuk ke saldo e-wallet.', 'bansos', 0, 'transaksi.html');
                insertNotif.run(userId, 'Verifikasi KYC Berhasil', 'Data diri Anda telah diverifikasi oleh sistem. Anda sekarang dapat menggunakan semua fitur.', 'kyc', 0, 'profil.html');
                insertNotif.run(userId, 'Tabungan Target Bertambah', 'Tabungan target Anda bertambah Rp 10.000 untuk target Sepeda Gunung.', 'tabungan', 1, 'tabungan.html');
                insertNotif.finalize();

                // Seed Savings Deposits
                const insertDeposit = db.prepare("INSERT INTO savings_deposits (user_id, goal_id, amount, source) VALUES (?, ?, ?, ?)");
                insertDeposit.run(userId, 1, 150000, 'saldo');
                insertDeposit.run(userId, 1, 50000, 'saldo');
                insertDeposit.run(userId, 1, 50000, 'topup_bank');
                insertDeposit.finalize();
            });

            // Seed another user (pending)
            insertUser.run('Siti Aminah', '3271000000000002', '3271000000000088', '1992-08-20', '081987654321', pinHash, 'user', 'pending', 'menunggu_verifikasi', 0, 0, 'Jl. Kenanga No. 12', '005', '003', 'Cicendo', 'Bandung', 'Menumpang', 'Buruh Harian', 800000, 750000);
            
            insertUser.finalize();

            // Seed Education Modules
            db.serialize(() => {
                const insertModule = db.prepare("INSERT INTO education_modules (title, description, content, reading_time, image_url, order_index) VALUES (?, ?, ?, ?, ?, ?)");
                insertModule.run('Cara Mengelola Uang Bansos', 'Pelajari cara bijak menggunakan dana bantuan sosial agar cukup untuk kebutuhan sebulan penuh.', 'Dana bantuan sosial yang diterima harus dikelola dengan bijak. Pertama, prioritaskan kebutuhan pokok seperti beras, minyak, dan kebutuhan dapur lainnya. Kedua, sisihkan sebagian untuk dana darurat. Ketiga, hindari pengeluaran konsumtif yang tidak mendesak. Dengan perencanaan yang baik, dana Bansos bisa mencukupi kebutuhan hingga pencairan berikutnya.', '3 menit baca', '', 1);
                insertModule.run('Pentingnya Dana Darurat', 'Ketahui mengapa menyimpan dana darurat sangat penting untuk keluarga Anda.', 'Dana darurat adalah simpanan yang disiapkan untuk keadaan tak terduga seperti sakit atau kehilangan pekerjaan. Idealnya, dana darurat setara 3-6 bulan pengeluaran. Mulailah dari nominal kecil, misalnya Rp 5.000 per hari. Gunakan fitur Tabungan Target di aplikasi ini untuk memulai kebiasaan menabung.', '5 menit baca', '', 2);
                insertModule.run('Kenali Modus Penipuan Online', 'Lindungi diri Anda dari berbagai modus penipuan digital yang marak terjadi.', 'Penipuan online semakin marak. Waspadai modus seperti: 1) Pesan WhatsApp mengatasnamakan pemerintah meminta data pribadi, 2) Link palsu yang meminta PIN atau OTP, 3) Tawaran hadiah yang meminta transfer uang. Ingat: pemerintah tidak pernah meminta PIN atau OTP melalui pesan. Jangan pernah berikan data tersebut kepada siapapun.', '4 menit baca', '', 3);
                insertModule.run('Tips Menabung Harian untuk Keluarga', 'Strategi sederhana menabung setiap hari meskipun pendapatan terbatas.', 'Menabung bukan soal besar kecilnya nominal, tapi konsistensi. Mulailah dengan Rp 2.000-5.000 per hari. Manfaatkan fitur Tabungan Target di aplikasi ini. Tetapkan tujuan yang jelas, misalnya tabungan untuk anak sekolah atau beli peralatan rumah. Dengan konsisten menabung Rp 5.000/hari, dalam setahun Anda akan memiliki Rp 1.825.000!', '4 menit baca', '', 4);
                insertModule.finalize();
            });

            // Seed Bansos Programs
            db.serialize(() => {
                const insertProgram = db.prepare("INSERT INTO bansos_programs (name, description) VALUES (?, ?)");
                insertProgram.run('PKH', 'Program Keluarga Harapan');
                insertProgram.run('BPNT', 'Bantuan Pangan Non Tunai');
                insertProgram.run('BLT', 'Bantuan Langsung Tunai');
                insertProgram.finalize();
            });

            console.log('Initial data seeded successfully.');
        }
    });
}

module.exports = db;
