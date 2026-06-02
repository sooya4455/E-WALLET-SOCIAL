// E-Wallet Social - Authentication Client Logic

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    const page = path.substring(path.lastIndexOf('/') + 1);

    // ==========================================
    // 1. REGISTER PAGE LOGIC
    // ==========================================
    if (page.includes('register.html') || document.getElementById('register-form')) {
        const registerForm = document.getElementById('register-form');
        const errorAlert = document.getElementById('register-error-alert') || document.getElementById('error-alert');
        const errorMessage = document.getElementById('register-error-message') || document.getElementById('error-message');
        const submitBtn = document.getElementById('register-submit-btn');
        const fileInput = document.getElementById('foto_ktp');
        const uploadArea = document.querySelector('.border-dashed');

        if (fileInput && uploadArea) {
            fileInput.addEventListener('change', () => {
                if (fileInput.files.length > 0) {
                    const fileName = fileInput.files[0].name;
                    const textContainer = uploadArea.querySelector('.space-y-1');
                    if (textContainer) {
                        textContainer.innerHTML = `
                            <svg class="mx-auto h-8 w-8 text-emerald-600 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                            <p class="text-sm font-semibold text-emerald-600">File terpilih: ${fileName}</p>
                            <p class="text-xs text-gray-500">Klik untuk mengganti</p>
                        `;
                    }
                }
            });
        }

        let btnText, btnIcon, btnSpinner;
        if (submitBtn) {
            btnText = submitBtn.querySelector('#btn-text');
            btnIcon = submitBtn.querySelector('#btn-icon');
            btnSpinner = submitBtn.querySelector('#btn-spinner');
        }

        const setLoading = (isLoading) => {
            if (!submitBtn) return;
            submitBtn.disabled = isLoading;
            if (btnSpinner) {
                if (isLoading) {
                    if (btnText) btnText.innerText = 'Mendaftar...';
                    if (btnIcon) btnIcon.classList.add('hidden');
                    btnSpinner.classList.remove('hidden');
                } else {
                    if (btnText) btnText.innerText = 'Daftar';
                    if (btnIcon) btnIcon.classList.remove('hidden');
                    btnSpinner.classList.add('hidden');
                }
            }
        };
        
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('nama_lengkap').value;
            const phone = document.getElementById('nomor_telepon').value;
            const nik = document.getElementById('nik').value;
            const no_kk = document.getElementById('no_kk').value;
            const tanggal_lahir = document.getElementById('tanggal_lahir').value;
            const alamat_lengkap = document.getElementById('alamat_lengkap').value;
            const rt = document.getElementById('rt').value;
            const rw = document.getElementById('rw').value;
            const kecamatan = document.getElementById('kecamatan').value;
            const kota = document.getElementById('kota').value;
            const status_rumah = document.getElementById('status_rumah').value;
            const pekerjaan = document.getElementById('pekerjaan').value;
            const pendapatan_bulanan = document.getElementById('pendapatan_bulanan').value;
            const pengeluaran_bulanan = document.getElementById('pengeluaran_bulanan').value;
            const pin = document.getElementById('pin').value;
            const confirmPin = document.getElementById('konfirmasi_pin') ? document.getElementById('konfirmasi_pin').value : pin;
            const file = fileInput ? fileInput.files[0] : null;
            const fileProfile = document.getElementById('foto_profil') ? document.getElementById('foto_profil').files[0] : null;

            if (nik.length !== 16 || isNaN(nik)) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'NIK harus terdiri dari 16 digit angka.';
                return;
            }
            if (no_kk.length !== 16 || isNaN(no_kk)) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'No. KK harus terdiri dari 16 digit angka.';
                return;
            }
            if (pin.length !== 6 || isNaN(pin)) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'PIN harus terdiri dari 6 digit angka.';
                return;
            }
            if (pin !== confirmPin) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'Konfirmasi PIN tidak cocok dengan PIN Anda.';
                return;
            }
            if (!file) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'Silakan unggah foto KTP Anda.';
                return;
            }

            errorAlert.classList.add('hidden');
            setLoading(true);

            const formData = new FormData();
            formData.append('name', name);
            formData.append('phone', phone);
            formData.append('nik', nik);
            formData.append('no_kk', no_kk);
            formData.append('tanggal_lahir', tanggal_lahir);
            formData.append('alamat_lengkap', alamat_lengkap);
            formData.append('rt', rt);
            formData.append('rw', rw);
            formData.append('kecamatan', kecamatan);
            formData.append('kota', kota);
            formData.append('status_rumah', status_rumah);
            formData.append('pekerjaan', pekerjaan);
            formData.append('pendapatan_bulanan', pendapatan_bulanan);
            formData.append('pengeluaran_bulanan', pengeluaran_bulanan);
            formData.append('pin', pin);
            formData.append('foto_ktp', file);
            if (fileProfile) formData.append('foto_profil', fileProfile);

            try {
                const response = await fetch('/api/auth/register', {
                    method: 'POST',
                    body: formData
                });
                const result = await response.json();

                if (result.status === 'success') {
                    sessionStorage.setItem('temp_phone', phone);
                    sessionStorage.setItem('otp_purpose', 'register');
                    alert('Registrasi berhasil! Kode OTP Anda adalah 123456 (Mock).');
                    window.location.href = 'otp.html';
                } else {
                    errorAlert.classList.remove('hidden');
                    errorMessage.innerText = result.message;
                }
            } catch (err) {
                console.error(err);
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'Terjadi kesalahan jaringan. Coba lagi.';
            } finally {
                setLoading(false);
            }
        });
    }

    // ==========================================
    // 2. OTP PAGE LOGIC
    // ==========================================
    // ==========================================
    // 2. OTP PAGE LOGIC
    // ==========================================
    if (page.includes('otp.html') || document.querySelector('.otp-input')) {
        const otpInputs = document.querySelectorAll('.otp-input');
        const verifyBtn = document.getElementById('verify-btn');
        const resendBtn = document.getElementById('resend-btn');
        const errorAlert = document.getElementById('otp-error-alert');
        const errorMessage = document.getElementById('otp-error-message');
        const phoneDisplay = document.getElementById('phone-display');
        const timerDisplay = document.getElementById('timer-display');
        const backBtn = document.getElementById('back-btn');

        if (backBtn) {
            backBtn.addEventListener('click', () => {
                window.history.back();
            });
        }

        const tempPhone = sessionStorage.getItem('temp_phone');
        const otpPurpose = sessionStorage.getItem('otp_purpose');

        if (phoneDisplay && tempPhone) {
            phoneDisplay.innerText = tempPhone;
        }

        // Auto focus tabbing for OTP inputs & keyboard navigation
        otpInputs.forEach((input, index) => {
            input.addEventListener('input', (e) => {
                const value = e.target.value;
                if (value.length > 0) {
                    if (!/^\d$/.test(value)) {
                        e.target.value = '';
                        return;
                    }
                    if (index < otpInputs.length - 1) {
                        otpInputs[index + 1].focus();
                    }
                }
            });

            input.addEventListener('keydown', (e) => {
                if (e.key === 'Backspace') {
                    if (input.value === '') {
                        if (index > 0) {
                            otpInputs[index - 1].focus();
                            otpInputs[index - 1].value = '';
                        }
                    } else {
                        input.value = '';
                    }
                    e.preventDefault();
                } else if (e.key === 'ArrowLeft' && index > 0) {
                    otpInputs[index - 1].focus();
                } else if (e.key === 'ArrowRight' && index < otpInputs.length - 1) {
                    otpInputs[index + 1].focus();
                }
            });

            if (index === 0) {
                input.addEventListener('paste', (e) => {
                    const pasteData = (e.clipboardData || window.clipboardData).getData('text').trim();
                    if (/^\d{6}$/.test(pasteData)) {
                        otpInputs.forEach((inp, idx) => {
                            inp.value = pasteData[idx];
                        });
                        otpInputs[otpInputs.length - 1].focus();
                        e.preventDefault();
                    }
                });
            }
        });

        // OTP Countdown Timer Logic
        let countdownTimer;
        const startTimer = (durationSeconds) => {
            clearInterval(countdownTimer);
            let timeRemaining = durationSeconds;
            if (resendBtn) {
                resendBtn.disabled = true;
                resendBtn.classList.add('opacity-50', 'cursor-not-allowed');
            }

            const updateTimerText = () => {
                const minutes = Math.floor(timeRemaining / 60);
                const seconds = timeRemaining % 60;
                const formattedMinutes = String(minutes).padStart(2, '0');
                const formattedSeconds = String(seconds).padStart(2, '0');
                if (timerDisplay) {
                    timerDisplay.innerText = `Tersedia dalam ${formattedMinutes}:${formattedSeconds}`;
                }
            };

            updateTimerText();

            countdownTimer = setInterval(() => {
                timeRemaining--;
                if (timeRemaining <= 0) {
                    clearInterval(countdownTimer);
                    if (timerDisplay) {
                        timerDisplay.innerText = 'Kode OTP kadaluarsa, silakan kirim ulang.';
                    }
                    if (resendBtn) {
                        resendBtn.disabled = false;
                        resendBtn.classList.remove('opacity-50', 'cursor-not-allowed');
                    }
                } else {
                    updateTimerText();
                }
            }, 1000);
        };

        // Start initial countdown on load
        startTimer(120);

        let btnText, btnIcon, btnSpinner;
        if (verifyBtn) {
            btnText = verifyBtn.querySelector('#btn-text') || verifyBtn.querySelector('span');
            btnIcon = verifyBtn.querySelector('#btn-icon') || verifyBtn.querySelector('svg:not(.animate-spin)');
            btnSpinner = verifyBtn.querySelector('#btn-spinner') || verifyBtn.querySelector('.animate-spin');
        }

        const setVerifyLoading = (isLoading) => {
            if (!verifyBtn) return;
            verifyBtn.disabled = isLoading;
            if (btnSpinner) {
                if (isLoading) {
                    if (btnText) btnText.innerText = 'Memverifikasi...';
                    if (btnIcon) btnIcon.classList.add('hidden');
                    btnSpinner.classList.remove('hidden');
                } else {
                    if (btnText) btnText.innerText = 'Verifikasi';
                    if (btnIcon) btnIcon.classList.remove('hidden');
                    btnSpinner.classList.add('hidden');
                }
            }
        };

        verifyBtn.addEventListener('click', async () => {
            let otp = '';
            otpInputs.forEach(input => otp += input.value);

            if (otp.length < 6) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'Harap isi semua 6 digit kode OTP.';
                return;
            }

            errorAlert.classList.add('hidden');
            setVerifyLoading(true);

            try {
                const response = await fetch('/api/auth/verify-otp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ phone: tempPhone, otp })
                });
                const result = await response.json();

                if (result.status === 'success') {
                    errorAlert.classList.add('hidden');
                    
                    if (otpPurpose === 'register') {
                        alert('Akun berhasil diverifikasi! Silakan login.');
                        sessionStorage.clear();
                        window.location.href = 'login.html';
                    } else if (otpPurpose === 'reset_pin') {
                        showNewPinView();
                    }
                } else {
                    errorAlert.classList.remove('hidden');
                    errorMessage.innerText = result.message;
                }
            } catch (err) {
                console.error(err);
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'Terjadi kesalahan koneksi. Coba lagi.';
            } finally {
                setVerifyLoading(false);
            }
        });

        if (resendBtn) {
            resendBtn.addEventListener('click', async () => {
                if (resendBtn.disabled) return;
                
                try {
                    const response = await fetch('/api/auth/request-otp', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ phone: tempPhone })
                    });
                    const result = await response.json();
                    
                    if (result.status === 'success') {
                        alert(result.message);
                        startTimer(120);
                    } else {
                        alert('Gagal mengirim ulang OTP: ' + result.message);
                    }
                } catch (err) {
                    console.error(err);
                    alert('Gagal mengirim ulang OTP.');
                }
            });
        }

        // Sub-function to present PIN reset inside OTP layout
        function showNewPinView() {
            const container = document.querySelector('main');
            container.innerHTML = `
                <header class="flex items-center px-6 py-4">
                    <h1 class="text-lg font-semibold text-brand-green">Atur Ulang PIN</h1>
                </header>
                <div class="flex-1 px-8 pb-6 flex flex-col justify-center">
                    <h2 class="text-2xl font-bold text-gray-900 mb-2">Buat PIN Baru</h2>
                    <p class="text-xs text-gray-500 mb-6">Masukkan 6 digit PIN baru Anda untuk bertransaksi.</p>
                    
                    <div class="space-y-4 mb-6">
                        <div>
                            <label class="block text-xs font-bold text-gray-700 mb-1">PIN BARU</label>
                            <input id="new-pin" type="password" maxlength="6" class="w-full border border-gray-300 rounded-lg p-3 text-center text-xl font-bold tracking-widest focus:ring-brand-green" placeholder="******" required>
                        </div>
                    </div>

                    <button id="save-pin-btn" class="w-full bg-brand-green hover:bg-brand-green-dark text-white font-semibold py-3.5 rounded-xl transition-colors">
                        Simpan PIN Baru
                    </button>
                </div>
            `;

            document.getElementById('save-pin-btn').addEventListener('click', async () => {
                const newPin = document.getElementById('new-pin').value;
                const nik = sessionStorage.getItem('temp_nik');

                if (newPin.length !== 6) {
                    alert('PIN harus 6 digit.');
                    return;
                }

                try {
                    const response = await fetch('/api/auth/reset-pin', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ phone: tempPhone, nik, newPin })
                    });
                    const result = await response.json();

                    if (result.status === 'success') {
                        alert('PIN Anda berhasil diperbarui. Silakan login kembali.');
                        sessionStorage.clear();
                        window.location.href = 'login.html';
                    } else {
                        alert('Gagal: ' + result.message);
                    }
                } catch (err) {
                    console.error(err);
                    alert('Terjadi kesalahan jaringan.');
                }
            });
        }
    }

    // ==========================================
    // 3. LOGIN PAGE LOGIC
    // ==========================================
    if (page.includes('login.html') || document.getElementById('login-form')) {
        const loginForm = document.getElementById('login-form');
        const errorAlert = document.getElementById('error-alert');
        const errorMessage = document.getElementById('error-message');
        const submitBtn = document.getElementById('login-submit-btn') || loginForm.querySelector('button[type="submit"]');

        let btnText, btnIcon, btnSpinner;
        if (submitBtn) {
            btnText = submitBtn.querySelector('span') || Array.from(submitBtn.childNodes).find(n => n.nodeType === 3);
            btnIcon = submitBtn.querySelector('svg:not(.animate-spin)');
            btnSpinner = submitBtn.querySelector('.animate-spin');
        }

        const setLoading = (isLoading) => {
            if (!submitBtn) return;
            submitBtn.disabled = isLoading;
            if (btnSpinner) {
                if (isLoading) {
                    if (btnText && btnText.tagName === 'SPAN') btnText.innerText = 'Memproses...';
                    if (btnIcon) btnIcon.classList.add('hidden');
                    btnSpinner.classList.remove('hidden');
                } else {
                    if (btnText && btnText.tagName === 'SPAN') btnText.innerText = 'Masuk';
                    if (btnIcon) btnIcon.classList.remove('hidden');
                    btnSpinner.classList.add('hidden');
                }
            } else {
                submitBtn.innerText = isLoading ? 'Memproses...' : 'Masuk';
            }
        };

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const phone = document.getElementById('phone').value;
            const nik = document.getElementById('nik').value;
            const pin = document.getElementById('pin').value;

            if (pin.length !== 6) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'PIN harus terdiri dari 6 digit angka.';
                return;
            }

            setLoading(true);

            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ phone, nik, pin })
                });
                const result = await response.json();

                if (result.status === 'success') {
                    errorAlert.classList.add('hidden');
                    localStorage.setItem('token', result.token);
                    localStorage.setItem('user', JSON.stringify(result.user));

                    if (result.user.role === 'admin') {
                        window.location.href = 'admin.html';
                    } else {
                        window.location.href = 'dashboard.html';
                    }
                } else {
                    errorAlert.classList.remove('hidden');
                    errorMessage.innerText = result.message;
                }
            } catch (err) {
                console.error(err);
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'Terjadi kesalahan jaringan. Coba lagi.';
            } finally {
                setLoading(false);
            }
        });
    }

    // ==========================================
    // 4. LUPA PIN PAGE LOGIC
    // ==========================================
    if (page.includes('lupa_pin.html') || document.getElementById('lupa-pin-form')) {
        const lupaPinForm = document.getElementById('lupa-pin-form');
        const errorAlert = document.getElementById('lupa-error-alert');
        const errorMessage = document.getElementById('lupa-error-message');
        const submitBtn = document.getElementById('lupa-submit-btn');

        let btnText, btnSpinner;
        if (submitBtn) {
            btnText = submitBtn.querySelector('#btn-text');
            btnSpinner = submitBtn.querySelector('#btn-spinner');
        }

        const setLoading = (isLoading) => {
            if (!submitBtn) return;
            submitBtn.disabled = isLoading;
            if (btnSpinner) {
                if (isLoading) {
                    if (btnText) btnText.innerText = 'Mengirim...';
                    btnSpinner.classList.remove('hidden');
                } else {
                    if (btnText) btnText.innerText = 'Kirim Kode OTP';
                    btnSpinner.classList.add('hidden');
                }
            }
        };

        lupaPinForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nik = document.getElementById('nik').value;
            const phone = document.getElementById('phone').value;

            if (nik.length !== 16 || isNaN(nik)) {
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'NIK harus terdiri dari 16 digit angka.';
                return;
            }

            errorAlert.classList.add('hidden');
            setLoading(true);

            try {
                const response = await fetch('/api/auth/request-otp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ phone })
                });
                const result = await response.json();

                if (result.status === 'success') {
                    sessionStorage.setItem('temp_phone', phone);
                    sessionStorage.setItem('temp_nik', nik);
                    sessionStorage.setItem('otp_purpose', 'reset_pin');
                    alert('OTP berhasil diminta! Kode OTP Anda adalah 123456 (Mock).');
                    window.location.href = 'otp.html';
                } else {
                    errorAlert.classList.remove('hidden');
                    errorMessage.innerText = result.message;
                }
            } catch (err) {
                console.error(err);
                errorAlert.classList.remove('hidden');
                errorMessage.innerText = 'Terjadi kesalahan jaringan. Coba lagi.';
            } finally {
                setLoading(false);
            }
        });
    }
});
