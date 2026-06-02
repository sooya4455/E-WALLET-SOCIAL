// E-Wallet Social - Core Application Logic

// ==========================================
// 1. GLOBAL API HELPER & ROUTING
// ==========================================
const API_URL = '';

async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem('token');
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers
        });

        if (response.status === 401 || response.status === 403) {
            // Token expired or invalid, force logout
            localStorage.clear();
            window.location.href = 'login.html';
            return null;
        }

        return await response.json();
    } catch (err) {
        console.error('Fetch error:', err);
        return { status: 'error', message: 'Koneksi ke server gagal.' };
    }
}

// Check Authentication for Protected Pages
document.addEventListener('DOMContentLoaded', () => {
    // Inject global CSS for smooth page transitions and interactions
    const style = document.createElement('style');
    style.innerHTML = `
        /* Smooth Page Fade In */
        .mobile-container {
            animation: fadeIn 0.5s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(15px); }
            to { opacity: 1; transform: translateY(0); }
        }
        
        /* Smooth hover for all buttons and links */
        button, a {
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        button:active, a:active {
            transform: scale(0.95);
        }

        /* Smooth card hovers */
        section, .bansos-card, .bg-white.rounded-2xl {
            transition: all 0.3s ease;
        }
        section:hover, .bansos-card:hover, .bg-white.rounded-2xl:hover {
            box-shadow: 0 8px 25px -5px rgba(0, 0, 0, 0.08);
            transform: translateY(-2px);
        }
    `;
    document.head.appendChild(style);

    const path = window.location.pathname;
    let page = path.substring(path.lastIndexOf('/') + 1);
    page = page.split('?')[0].split('#')[0];

    const publicPages = ['login.html', 'register.html', 'otp.html', 'lupa_pin.html', 'onboarding.html', ''];
    const isPublic = publicPages.includes(page);
    const token = localStorage.getItem('token');

    if (!isPublic && !token) {
        window.location.href = 'login.html';
        return;
    }

    // Initialize Page Controllers
    if (page === 'dashboard.html') initDashboard();
    if (page === 'tabungan.html') initTabungan();
    if (page === 'bansos.html') initBansos();
    if (page === 'profil.html') initProfil();
    if (page === 'transaksi.html') initTransaksi();
    if (page === 'topup_tarik.html') initTopupTarik();
    if (page === 'admin.html') initAdmin();
    if (page === 'notifikasi.html') initNotifikasi();
    if (page === 'edukasi.html') initEdukasi();
});

// ==========================================
// 2. DASHBOARD PAGE CONTROLLER
// ==========================================
async function initDashboard() {
    // Dynamic Greeting
    const hour = new Date().getHours();
    let greeting = 'Halo, Selamat Malam';
    if (hour >= 5 && hour < 12) greeting = 'Halo, Selamat Pagi';
    else if (hour >= 12 && hour < 15) greeting = 'Halo, Selamat Siang';
    else if (hour >= 15 && hour < 18) greeting = 'Halo, Selamat Sore';

    const greetingEl = document.getElementById('greeting-text');
    if (greetingEl) greetingEl.innerText = greeting;

    const profileResult = await apiFetch('/api/user/profile');
    if (profileResult && profileResult.status === 'success') {
        const user = profileResult.data;
        document.getElementById('user-name').innerText = user.name;
        document.getElementById('wallet-balance').innerText = `Rp ${user.balance_main.toLocaleString('id-ID')}`;
        
        // Populate role badge
        const roleEl = document.getElementById('user-role');
        if (roleEl) {
            roleEl.innerText = user.role === 'admin' ? 'Administrator' : 'Penerima Manfaat';
            if (user.role === 'admin') {
                roleEl.className = 'bg-red-100 text-red-800 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider';
            } else {
                roleEl.className = 'bg-emerald-100 text-emerald-800 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider';
            }
        }
        
        // Populate avatar initials
        const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
        document.getElementById('user-avatar').innerText = initials;
    }

    // Get Recent Transactions
    const txResult = await apiFetch('/api/transactions');
    if (txResult && txResult.status === 'success') {
        const listContainer = document.getElementById('recent-transactions-list');
        listContainer.innerHTML = '';

        const recent = txResult.data.slice(0, 3);
        if (recent.length === 0) {
            listContainer.innerHTML = `<p class="text-xs text-gray-400 text-center py-4">Belum ada transaksi</p>`;
            return;
        }

        recent.forEach(tx => {
            let icon = 'fa-arrow-trend-up text-emerald-600 bg-emerald-100';
            let prefix = '+';
            if (tx.type === 'tarik') {
                icon = 'fa-arrow-trend-down text-blue-600 bg-blue-100';
                prefix = '-';
            } else if (tx.type === 'tabungan') {
                icon = 'fa-piggy-bank text-amber-600 bg-amber-100';
                prefix = '-';
            }

            const date = new Date(tx.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

            const txElement = `
                <div class="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-full flex items-center justify-center ${icon.split(' ')[1]} ${icon.split(' ')[2]}">
                            <i class="fa-solid ${icon.split(' ')[0]}"></i>
                        </div>
                        <div>
                            <p class="text-xs font-bold text-gray-800">${tx.description}</p>
                            <p class="text-[10px] text-gray-400">${date}</p>
                        </div>
                    </div>
                    <span class="text-xs font-bold text-gray-800">${prefix}Rp ${tx.amount.toLocaleString('id-ID')}</span>
                </div>
            `;
            listContainer.insertAdjacentHTML('beforeend', txElement);
        });
    }
}

// ==========================================
// 3. TABUNGAN PAGE CONTROLLER (SAVINGS)
// ==========================================
async function initTabungan() {
    const updateUI = async () => {
        const profileResult = await apiFetch('/api/user/profile');
        if (profileResult && profileResult.status === 'success') {
            const user = profileResult.data;
            document.getElementById('savings-balance').innerText = `Rp ${user.balance_savings.toLocaleString('id-ID')}`;
            
            // Set toggle state
            const toggle = document.getElementById('auto-savings-toggle');
            if (toggle) toggle.checked = user.auto_roundup_active === 1;

            // Set select values
            const roundupAmountEl = document.getElementById('roundup-amount');
            if (roundupAmountEl) roundupAmountEl.value = user.roundup_amount;
            
            const roundupFrequencyEl = document.getElementById('roundup-frequency');
            if (roundupFrequencyEl) roundupFrequencyEl.value = user.roundup_frequency;
        }

        // Fetch active goal
        const goalResult = await apiFetch('/api/savings/goals');
        if (goalResult && goalResult.status === 'success' && goalResult.data.length > 0) {
            const goal = goalResult.data[0];
            const progressPercent = Math.min(Math.round((goal.current_amount / goal.target_amount) * 100), 100);

            document.getElementById('target-name').innerText = goal.goal_name;
            document.getElementById('target-progress-text').innerText = `Progress (${progressPercent}%)`;
            document.getElementById('target-amounts-text').innerText = `Rp ${goal.current_amount.toLocaleString('id-ID')} / Rp ${goal.target_amount.toLocaleString('id-ID')}`;
            document.getElementById('target-progress-bar').style.width = `${progressPercent}%`;
        }

        // Fetch savings logs
        const txResult = await apiFetch('/api/transactions');
        if (txResult && txResult.status === 'success') {
            const logsList = document.getElementById('savings-logs-list');
            logsList.innerHTML = '';

            const savingsTx = txResult.data.filter(t => t.type === 'tabungan');
            if (savingsTx.length === 0) {
                logsList.innerHTML = `<p class="text-xs text-gray-400 text-center py-6 bg-white">Belum ada riwayat pembulatan.</p>`;
                return;
            }

            savingsTx.forEach(tx => {
                const date = new Date(tx.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
                const row = `
                    <div class="flex justify-between items-center p-3.5 hover:bg-gray-50 transition-colors">
                        <div>
                            <p class="text-xs font-bold text-gray-800">${tx.description}</p>
                            <p class="text-[10px] text-gray-400">${date}</p>
                        </div>
                        <span class="text-xs font-bold text-emerald-600">+Rp ${tx.amount.toLocaleString('id-ID')}</span>
                    </div>
                `;
                logsList.insertAdjacentHTML('beforeend', row);
            });
        }
    };

    // Handle Manual Deposit Presets
    const manualPresets = document.querySelectorAll('.manual-preset-btn');
    const manualInput = document.getElementById('manual-save-amount');
    
    if (manualPresets && manualInput) {
        manualPresets.forEach(btn => {
            btn.addEventListener('click', () => {
                manualInput.value = btn.dataset.amount;
            });
        });
    }

    // Handle Auto-Savings Toggle and Select changes
    const autoToggle = document.getElementById('auto-savings-toggle');
    const rdAmount = document.getElementById('roundup-amount');
    const rdFreq = document.getElementById('roundup-frequency');

    const saveRoundupSettings = async () => {
        if (!autoToggle || !rdAmount || !rdFreq) return;
        const result = await apiFetch('/api/user/update-roundup', {
            method: 'POST',
            body: JSON.stringify({
                auto_roundup_active: autoToggle.checked ? 1 : 0,
                roundup_amount: parseFloat(rdAmount.value) || 0,
                roundup_frequency: rdFreq.value
            })
        });
        if (!result || result.status !== 'success') {
            alert('Gagal memperbarui pengaturan pembulatan otomatis.');
        }
    };

    if (autoToggle) autoToggle.addEventListener('change', saveRoundupSettings);
    if (rdAmount) rdAmount.addEventListener('change', saveRoundupSettings);
    if (rdFreq) rdFreq.addEventListener('change', saveRoundupSettings);

    // Handle Manual Method Selection
    const manualMethodBtns = document.querySelectorAll('.manual-method-btn');
    const manualMethodInput = document.getElementById('manual-method-input');
    if (manualMethodBtns && manualMethodInput) {
        manualMethodBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                manualMethodBtns.forEach(b => {
                    b.className = 'manual-method-btn border border-gray-200 bg-white rounded-xl py-3 text-xs font-bold text-gray-600 flex flex-col items-center gap-1 hover:bg-gray-50 transition-all';
                });
                btn.className = 'manual-method-btn border-2 border-primary bg-primary/5 rounded-xl py-3 text-xs font-bold text-primary flex flex-col items-center gap-1 transition-all';
                manualMethodInput.value = btn.dataset.method;
            });
        });
    }

    let activeGoalId = null;
    let activeGoalName = null;
    let activeGoalTarget = 0;
    let activeGoalCurrent = 0;

    // We need to capture activeGoalId in updateUI
    const oldUpdateUI = updateUI;
    const newUpdateUI = async () => {
        await oldUpdateUI();
        const goalResult = await apiFetch('/api/savings/goals');
        if (goalResult && goalResult.status === 'success' && goalResult.data.length > 0) {
            activeGoalId = goalResult.data[0].id;
            activeGoalName = goalResult.data[0].goal_name;
            activeGoalTarget = goalResult.data[0].target_amount;
            activeGoalCurrent = goalResult.data[0].current_amount;
        }
    };
    
    // Manual Deposit Submit
    const submitSaveBtn = document.getElementById('submit-manual-save-btn');
    if (submitSaveBtn) {
        submitSaveBtn.addEventListener('click', async () => {
            const amount = parseFloat(manualInput.value);
            const source = manualMethodInput ? manualMethodInput.value : 'saldo';

            if (isNaN(amount) || amount < 1000) {
                alert('Minimal tabungan adalah Rp 1.000');
                return;
            }

            if (!activeGoalId) {
                alert('Silakan buat target tabungan terlebih dahulu.');
                return;
            }

            submitSaveBtn.innerText = 'Menyimpan...';
            submitSaveBtn.disabled = true;

            const result = await apiFetch('/api/savings/deposit', {
                method: 'POST',
                body: JSON.stringify({ goal_id: activeGoalId, amount, source })
            });

            submitSaveBtn.innerText = 'Simpan ke Tabungan';
            submitSaveBtn.disabled = false;

            if (result && result.status === 'success') {
                manualInput.value = '';
                await newUpdateUI();
                
                // Show Success / VA modal based on source
                if (source !== 'saldo') {
                    const modalVa = document.getElementById('modal-va-tabungan');
                    const title = document.getElementById('modal-title-tabungan');
                    const icon = document.getElementById('modal-icon-tabungan');
                    const codeLabel = document.getElementById('modal-code-label-tabungan');
                    const code = document.getElementById('modal-code-tabungan');
                    
                    if (source === 'ewallet') {
                        title.innerText = 'E-Wallet Transfer';
                        icon.innerHTML = '<i class="fa-solid fa-mobile-screen-button text-2xl"></i>';
                        codeLabel.innerText = 'Nomor Pembayaran';
                        code.innerText = '0812-3456-7890';
                    } else if (source === 'minimarket') {
                        title.innerText = 'Bayar di Kasir';
                        icon.innerHTML = '<i class="fa-solid fa-store text-2xl"></i>';
                        codeLabel.innerText = 'Kode Booking';
                        code.innerText = 'EWS-' + Math.floor(Math.random() * 1000000);
                    } else { // VA
                        title.innerText = 'Bank Transfer (VA)';
                        icon.innerHTML = '<i class="fa-solid fa-building-columns text-2xl"></i>';
                        codeLabel.innerText = 'Nomor Virtual Account';
                        code.innerText = '8801 ' + Math.floor(100000000000 + Math.random() * 900000000000).toString().match(/.{1,4}/g).join(' ');
                    }
                    if(modalVa) modalVa.classList.remove('hidden');
                } else {
                    const successModal = document.getElementById('modal-success-tabungan');
                    if(successModal) successModal.classList.remove('hidden');
                }
                
                // Check if target is reached
                if (activeGoalCurrent >= activeGoalTarget) {
                    const targetModal = document.getElementById('target-reached-modal');
                    const targetName = document.getElementById('reached-target-name');
                    if (targetModal && targetName) {
                        targetName.innerText = activeGoalName;
                        targetModal.classList.remove('hidden');
                    }
                }
            } else {
                alert(result ? result.message : 'Gagal menabung.');
            }
        });
    }

    // Modal Close Listeners for Tabungan
    const successModal = document.getElementById('modal-success-tabungan');
    if (successModal) {
        document.getElementById('close-success-tabungan')?.addEventListener('click', () => {
            successModal.classList.add('hidden');
        });
    }

    const modalVa = document.getElementById('modal-va-tabungan');
    if (modalVa) {
        document.getElementById('close-va-tabungan')?.addEventListener('click', () => {
            modalVa.classList.add('hidden');
        });
        document.getElementById('done-va-tabungan')?.addEventListener('click', () => {
            modalVa.classList.add('hidden');
        });
    }

    const targetReachedModal = document.getElementById('target-reached-modal');
    if (targetReachedModal) {
        document.getElementById('close-target-reached-btn')?.addEventListener('click', () => {
            targetReachedModal.classList.add('hidden');
        });
    }

    // Handle Edit Goal Target (Using Premium Modal)
    const targetModal = document.getElementById('target-modal');
    const editTargetBtn = document.getElementById('edit-target-btn');
    const cancelTargetBtn = document.getElementById('cancel-target-btn');
    const confirmTargetBtn = document.getElementById('confirm-target-btn');
    const modalTargetName = document.getElementById('modal-target-name');
    const modalTargetAmount = document.getElementById('modal-target-amount');

    if (editTargetBtn) {
        editTargetBtn.addEventListener('click', () => {
            targetModal.classList.remove('hidden');
            modalTargetName.value = '';
            modalTargetAmount.value = '';
            modalTargetName.focus();
        });
    }

    if (cancelTargetBtn) {
        cancelTargetBtn.addEventListener('click', () => {
            targetModal.classList.add('hidden');
        });
    }

    if (confirmTargetBtn) {
        confirmTargetBtn.addEventListener('click', async () => {
            const goalName = modalTargetName.value.trim();
            const targetAmount = parseFloat(modalTargetAmount.value);

            if (!goalName) {
                alert('Nama target tabungan wajib diisi.');
                return;
            }
            if (isNaN(targetAmount) || targetAmount <= 0) {
                alert('Nominal target tidak valid.');
                return;
            }

            const result = await apiFetch('/api/savings/goals', {
                method: 'POST',
                body: JSON.stringify({
                    goal_name: goalName,
                    target_amount: targetAmount
                })
            });

            if (result && result.status === 'success') {
                alert('Target tabungan berhasil diubah!');
                targetModal.classList.add('hidden');
                newUpdateUI();
            } else {
                alert('Gagal mengubah target tabungan.');
            }
        });
    }

    // Handle Withdraw savings to Main balance
    const pinModal = document.getElementById('pin-modal');
    const withdrawBtn = document.getElementById('withdraw-savings-btn');
    const confirmPinBtn = document.getElementById('confirm-pin-btn');
    const cancelPinBtn = document.getElementById('cancel-pin-btn');
    const pinInput = document.getElementById('modal-pin-input');

    withdrawBtn.addEventListener('click', () => {
        pinModal.classList.remove('hidden');
        pinInput.value = '';
        pinInput.focus();
    });

    cancelPinBtn.addEventListener('click', () => {
        pinModal.classList.add('hidden');
    });

    confirmPinBtn.addEventListener('click', async () => {
        const pin = pinInput.value;
        if (pin.length !== 6) {
            alert('PIN harus terdiri dari 6 digit.');
            return;
        }

        const result = await apiFetch('/api/transactions/withdraw-savings', {
            method: 'POST',
            body: JSON.stringify({ pin })
        });

        if (result && result.status === 'success') {
            alert(result.message);
            pinModal.classList.add('hidden');
            newUpdateUI();
        } else {
            alert(result ? result.message : 'Gagal melakukan penarikan.');
        }
    });

    await newUpdateUI();
}

// ==========================================
// 4. BANSOS PAGE CONTROLLER
// ==========================================
async function initBansos() {
    // Get user profile for recipient info
    const profileResult = await apiFetch('/api/user/profile');
    const user = (profileResult && profileResult.status === 'success') ? profileResult.data : null;

    // Views
    const listView = document.getElementById('list-bansos-view');
    const detailView = document.getElementById('detail-bansos-view');
    const backBtn = document.getElementById('btn-back-bansos-list');
    const pageSubtitle = document.getElementById('program-subtitle');

    // Function to show detail view
    function showDetailView(item) {
        if (!listView || !detailView) return;

        // Populate detail fields
        const dateStr = new Date(item.disbursement_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        const el = (id) => document.getElementById(id);

        if (el('status-text')) el('status-text').innerText = item.status || 'Tersalurkan';
        if (el('bansos-amount')) el('bansos-amount').innerText = `Rp ${Number(item.amount).toLocaleString('id-ID')}`;
        if (el('bansos-date')) el('bansos-date').innerText = dateStr;
        if (el('program-type')) el('program-type').innerText = item.program_name;
        if (el('program-period')) el('program-period').innerText = dateStr;
        if (el('recipient-name')) el('recipient-name').innerText = user ? user.name : '-';
        if (el('recipient-nik')) el('recipient-nik').innerText = user ? user.nik : '-';
        if (pageSubtitle) pageSubtitle.innerText = item.program_name;

        // Populate history list in detail view
        const historyList = el('bansos-history-list');
        if (historyList) historyList.innerHTML = `
            <div class="flex items-center justify-between py-3 border-b border-slate-100">
                <div>
                    <p class="text-xs font-bold text-slate-800">${item.program_name}</p>
                    <p class="text-[10px] text-slate-500">${dateStr}</p>
                </div>
                <div class="text-right">
                    <p class="text-xs font-bold text-emerald-600">Rp ${Number(item.amount).toLocaleString('id-ID')}</p>
                    <span class="text-[9px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">${item.status}</span>
                </div>
            </div>
        `;

        // Show/hide views
        listView.classList.add('hidden');
        detailView.classList.remove('hidden');
        if (backBtn) backBtn.classList.remove('hidden');
    }

    // Back button
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            listView.classList.remove('hidden');
            detailView.classList.add('hidden');
            backBtn.classList.add('hidden');
            if (pageSubtitle) pageSubtitle.innerText = 'Program Bantuan';
        });
    }

    // Load bansos list
    const listResult = await apiFetch('/api/bansos/list');

    // Wire up the static HTML cards in list view
    const staticCards = document.querySelectorAll('.bansos-card');
    staticCards.forEach(card => {
        card.addEventListener('click', () => {
            const programName = card.dataset.programName || 'Program Bantuan';
            // Find matching item from API or use placeholder
            const matchedItem = (listResult && listResult.status === 'success')
                ? listResult.data.find(i => i.program_name && i.program_name.includes(programName.split(' ')[0]))
                : null;
            const itemToShow = matchedItem || {
                program_name: programName,
                amount: 0,
                status: 'Tersalurkan',
                disbursement_date: new Date().toISOString()
            };
            showDetailView(itemToShow);
        });
    });

    if (listResult && listResult.status === 'success') {
        const container = document.getElementById('list-bansos-view')?.querySelector('.space-y-3');
        if (!container) return;

        // If API returns data, replace static cards with real dynamic cards
        if (listResult.data.length > 0) {
            container.innerHTML = ''; // replace static HTML cards with API data
            listResult.data.forEach(item => {
                const date = new Date(item.disbursement_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
                const iconClass = item.program_name.includes('PKH') ? 'fa-users text-emerald-600' : 'fa-basket-shopping text-blue-500';
                const bgClass = item.program_name.includes('PKH') ? 'bg-emerald-100' : 'bg-blue-100';

                const card = document.createElement('div');
                card.className = 'bansos-card bg-white p-4 shadow-sm border border-slate-100 flex items-center gap-4 rounded-2xl cursor-pointer hover:bg-slate-50 transition-colors';
                card.innerHTML = `
                    <div class="w-12 h-12 rounded-xl ${bgClass} flex items-center justify-center shrink-0">
                        <i class="fa-solid ${iconClass} text-lg"></i>
                    </div>
                    <div class="flex-1">
                        <h4 class="font-bold text-slate-800 text-base">${item.program_name}</h4>
                        <p class="text-[11px] text-slate-500 font-medium">${date}</p>
                    </div>
                    <div class="text-right mr-2">
                        <p class="text-sm font-extrabold text-emerald-600">Rp ${Number(item.amount).toLocaleString('id-ID')}</p>
                    </div>
                    <i class="fa-solid fa-chevron-right text-slate-400"></i>
                `;
                card.addEventListener('click', () => showDetailView(item));
                container.appendChild(card);
            });
        }
    }
}


// ==========================================
// 5. PROFIL PAGE CONTROLLER
// ==========================================
async function initProfil() {
    const result = await apiFetch('/api/user/profile');
    if (result && result.status === 'success') {
        const user = result.data;
        
        // Populate profile header name and avatar subtitle
        const nameEl = document.getElementById('profile-name');
        if (nameEl) nameEl.innerText = user.name;

        // Populate NIK and toggle visibility
        const nikEl = document.getElementById('profile-nik');
        const toggleNikBtn = document.getElementById('toggle-nik-btn');
        const toggleNikIcon = document.getElementById('toggle-nik-icon');

        if (nikEl) {
            const rawNik = user.nik || '';
            const maskedNik = rawNik.length >= 12 ? rawNik.substring(0, 6) + '******' + rawNik.substring(12) : rawNik;
            
            nikEl.innerText = maskedNik;

            if (toggleNikBtn) {
                let isMasked = true;
                // Remove existing listeners by cloning or just clear and add
                const newToggleBtn = toggleNikBtn.cloneNode(true);
                toggleNikBtn.parentNode.replaceChild(newToggleBtn, toggleNikBtn);
                
                newToggleBtn.addEventListener('click', () => {
                    isMasked = !isMasked;
                    nikEl.innerText = isMasked ? maskedNik : rawNik;
                    const icon = newToggleBtn.querySelector('i') || toggleNikIcon;
                    if (icon) {
                        icon.className = isMasked ? 'fa-regular fa-eye-slash text-lg' : 'fa-regular fa-eye text-lg';
                    }
                });
            }
        }

        // Populate Phone Number
        const phoneEl = document.getElementById('profile-phone');
        if (phoneEl) phoneEl.innerText = user.phone || '-';

        // Populate Address and New Fields
        const addressEl = document.getElementById('profile-address');
        if (addressEl) addressEl.innerText = user.alamat_lengkap || '-';

        const noKkEl = document.getElementById('profile-no-kk');
        if (noKkEl) noKkEl.innerText = user.no_kk || '-';
        
        const tglLahirEl = document.getElementById('profile-tgl-lahir');
        if (tglLahirEl) tglLahirEl.innerText = user.tanggal_lahir || '-';
        
        const rtrwEl = document.getElementById('profile-rtrw');
        if (rtrwEl) rtrwEl.innerText = (user.rt || '-') + '/' + (user.rw || '-');
        
        const kecamatanEl = document.getElementById('profile-kecamatan');
        if (kecamatanEl) kecamatanEl.innerText = user.kecamatan || '-';
        
        const kotaEl = document.getElementById('profile-kota');
        if (kotaEl) kotaEl.innerText = user.kota || '-';
        
        const jobEl = document.getElementById('profile-job');
        if (jobEl) jobEl.innerText = user.pekerjaan || '-';
        
        const rumahEl = document.getElementById('profile-rumah');
        if (rumahEl) rumahEl.innerText = user.status_rumah || '-';
        
        const pendapatanEl = document.getElementById('profile-pendapatan');
        if (pendapatanEl) pendapatanEl.innerText = user.pendapatan_bulanan ? `Rp ${user.pendapatan_bulanan.toLocaleString('id-ID')}` : '-';
        
        const pengeluaranEl = document.getElementById('profile-pengeluaran');
        if (pengeluaranEl) pengeluaranEl.innerText = user.pengeluaran_bulanan ? `Rp ${user.pengeluaran_bulanan.toLocaleString('id-ID')}` : '-';

        // Profile Photo
        const photoEls = document.querySelectorAll('img[alt="Profile Photo"]');
        if (user.profile_photo) {
            photoEls.forEach(img => img.src = user.profile_photo);
            const preview = document.getElementById('edit-photo-preview');
            if (preview) preview.src = user.profile_photo;
        }

        // KYC status badge
        const kycBadge = document.querySelector('.bg-emerald-100');
        if (kycBadge) {
            kycBadge.innerText = user.kyc_status;
            if (user.kyc_status === 'pending') {
                kycBadge.className = 'bg-amber-100 text-amber-700 text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-wider';
            } else if (user.kyc_status === 'rejected') {
                kycBadge.className = 'bg-red-100 text-red-700 text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-wider';
            } else {
                kycBadge.className = 'bg-emerald-100 text-emerald-700 text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-wider';
            }
        }
    }

    // Edit Profil Logic
    const btnEditProfil = document.getElementById('btn-edit-profil');
    const modalEditProfil = document.getElementById('modal-edit-profil');
    const closeEditProfil = document.getElementById('close-edit-profil');
    const saveEditProfilBtn = document.getElementById('save-edit-profil-btn');

    if (btnEditProfil && modalEditProfil) {
        btnEditProfil.addEventListener('click', () => {
            // Populate form with current data
            const u = result.data; // from apiFetch above
            document.getElementById('edit-name').value = u.name || '';
            document.getElementById('edit-no-kk').value = u.no_kk || '';
            document.getElementById('edit-tgl-lahir').value = u.tanggal_lahir || '';
            document.getElementById('edit-phone').value = u.phone || '';
            document.getElementById('edit-alamat').value = u.alamat_lengkap || '';
            document.getElementById('edit-rtrw').value = (u.rt || '') + '/' + (u.rw || '');
            document.getElementById('edit-kecamatan').value = u.kecamatan || '';
            document.getElementById('edit-kota').value = u.kota || '';
            document.getElementById('edit-pekerjaan').value = u.pekerjaan || '';
            document.getElementById('edit-rumah').value = u.status_rumah || 'Milik Sendiri';
            document.getElementById('edit-pendapatan').value = u.pendapatan_bulanan || '';
            document.getElementById('edit-pengeluaran').value = u.pengeluaran_bulanan || '';
            
            modalEditProfil.classList.remove('hidden');
        });

        closeEditProfil.addEventListener('click', () => {
            modalEditProfil.classList.add('hidden');
        });

        // Photo preview
        const photoInput = document.getElementById('edit-photo-input');
        const photoPreview = document.getElementById('edit-photo-preview');
        if (photoInput) {
            photoInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files[0]) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        photoPreview.src = e.target.result;
                    }
                    reader.readAsDataURL(e.target.files[0]);
                }
            });
        }

        saveEditProfilBtn.addEventListener('click', async () => {
            saveEditProfilBtn.innerText = 'Menyimpan...';
            saveEditProfilBtn.disabled = true;

            const formData = new FormData();
            formData.append('name', document.getElementById('edit-name').value);
            formData.append('no_kk', document.getElementById('edit-no-kk').value);
            formData.append('tanggal_lahir', document.getElementById('edit-tgl-lahir').value);
            formData.append('phone', document.getElementById('edit-phone').value);
            formData.append('alamat_lengkap', document.getElementById('edit-alamat').value);
            
            const rtrw = document.getElementById('edit-rtrw').value.split('/');
            formData.append('rt', rtrw[0] || '');
            formData.append('rw', rtrw[1] || '');
            
            formData.append('kecamatan', document.getElementById('edit-kecamatan').value);
            formData.append('kota', document.getElementById('edit-kota').value);
            formData.append('pekerjaan', document.getElementById('edit-pekerjaan').value);
            formData.append('status_rumah', document.getElementById('edit-rumah').value);
            formData.append('pendapatan_bulanan', document.getElementById('edit-pendapatan').value);
            formData.append('pengeluaran_bulanan', document.getElementById('edit-pengeluaran').value);

            if (photoInput && photoInput.files[0]) {
                formData.append('foto_profil', photoInput.files[0]);
            }

            const token = localStorage.getItem('token');
            try {
                const response = await fetch(`${API_URL}/api/user/profile`, {
                    method: 'PUT',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    },
                    body: formData
                });
                
                const resData = await response.json();
                if (resData.status === 'success') {
                    alert('Profil berhasil diperbarui!');
                    window.location.reload();
                } else {
                    alert(resData.message || 'Gagal memperbarui profil.');
                }
            } catch (error) {
                alert('Terjadi kesalahan jaringan.');
            }

            saveEditProfilBtn.innerText = 'Simpan Perubahan';
            saveEditProfilBtn.disabled = false;
        });
    }

    // Logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.onclick = () => {
            localStorage.clear();
            window.location.href = 'login.html';
        };
    }
}

// ==========================================
// 6. TRANSAKSI (HISTORY) PAGE CONTROLLER
// ==========================================
async function initTransaksi() {
    const listResult = await apiFetch('/api/transactions');
    if (listResult && listResult.status === 'success') {
        const container = document.getElementById('transaction-list-container') || document.querySelector('.space-y-3');
        if (!container) return;

        const renderTransactions = (filterType = 'all') => {
            container.innerHTML = '';
            
            let data = listResult.data;
            if (filterType === 'in') data = data.filter(t => t.type === 'topup');
            if (filterType === 'out') data = data.filter(t => t.type === 'tarik');
            if (filterType === 'savings') data = data.filter(t => t.type === 'tabungan');

            if (data.length === 0) {
                container.innerHTML = `<p class="text-xs text-gray-400 text-center py-12">Belum ada riwayat transaksi.</p>`;
                return;
            }

            data.forEach(tx => {
                let icon = 'fa-arrow-trend-up text-emerald-600 bg-emerald-100';
                let prefix = '+';
                if (tx.type === 'tarik') {
                    icon = 'fa-arrow-trend-down text-blue-600 bg-blue-100';
                    prefix = '-';
                } else if (tx.type === 'tabungan') {
                    icon = 'fa-piggy-bank text-amber-600 bg-amber-100';
                    prefix = '-';
                }

                const date = new Date(tx.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                
                let statusBadge = '';
                let statusDesc = '';
                
                if (tx.status === 'pending') {
                    statusBadge = `<span class="bg-amber-100 text-amber-700 text-[9px] font-bold px-2 py-0.5 rounded uppercase mt-1 inline-block countdown-timer" data-expires="${tx.expires_at}">Menunggu...</span>`;
                    statusDesc = ' (Pending)';
                } else if (tx.status === 'expired') {
                    statusBadge = `<span class="bg-red-100 text-red-700 text-[9px] font-bold px-2 py-0.5 rounded uppercase mt-1 inline-block">Kedaluwarsa</span>`;
                }

                const card = `
                    <div class="flex items-center justify-between p-4 bg-white rounded-2xl shadow-sm border border-gray-100 relative">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-full flex items-center justify-center ${icon.split(' ')[1]} ${icon.split(' ')[2]} shrink-0">
                                <i class="fa-solid ${icon.split(' ')[0]}"></i>
                            </div>
                            <div>
                                <h4 class="font-bold text-gray-800 text-xs">${tx.description}${statusDesc}</h4>
                                <p class="text-[10px] text-gray-400 mt-0.5">${date}</p>
                                ${statusBadge}
                            </div>
                        </div>
                        <span class="text-xs font-bold ${tx.status === 'expired' ? 'text-gray-400 line-through' : 'text-gray-800'}">${prefix}Rp ${tx.amount.toLocaleString('id-ID')}</span>
                    </div>
                `;
                container.insertAdjacentHTML('beforeend', card);
            });

            // Init countdowns
            document.querySelectorAll('.countdown-timer').forEach(el => {
                const expiresAt = new Date(el.dataset.expires).getTime();
                const updateCountdown = () => {
                    const now = new Date().getTime();
                    const distance = expiresAt - now;
                    if (distance < 0) {
                        el.innerText = 'Kedaluwarsa';
                        el.className = 'bg-red-100 text-red-700 text-[9px] font-bold px-2 py-0.5 rounded uppercase mt-1 inline-block';
                        // Ideally we should reload to get latest status, but we can just update UI
                        return;
                    }
                    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
                    const seconds = Math.floor((distance % (1000 * 60)) / 1000);
                    el.innerText = `Sisa Waktu: ${minutes}m ${seconds}s`;
                    setTimeout(updateCountdown, 1000);
                };
                updateCountdown();
            });
        };

        renderTransactions('all');

        // Setup filter listeners
        const filters = document.querySelectorAll('.tab-filter-btn');
        filters.forEach(btn => {
            btn.addEventListener('click', (e) => {
                filters.forEach(b => b.classList.remove('bg-primary', 'text-white'));
                btn.classList.add('bg-primary', 'text-white');
                renderTransactions(btn.dataset.filter);
            });
        });
    }
}

// ==========================================
// 7. TOP UP & WITHDRAW PAGE CONTROLLER
// ==========================================
async function initTopupTarik() {
    const updateBalances = async () => {
        const result = await apiFetch('/api/user/profile');
        if (result && result.status === 'success') {
            const formatted = `Rp ${result.data.balance_main.toLocaleString('id-ID')}`;
            document.getElementById('topup-current-balance').innerText = formatted;
            document.getElementById('withdraw-current-balance').innerText = formatted;
        }
    };

    // UI Elements
    const topupInput = document.getElementById('topup-amount-input');
    const topupMethodInput = document.getElementById('topup-method-input');
    const withdrawSelect = document.getElementById('withdraw-method-select');
    const formPhone = document.getElementById('form-phone');
    const formBank = document.getElementById('form-bank');
    
    // Top Up preset buttons
    document.querySelectorAll('.topup-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            topupInput.value = btn.dataset.amount;
        });
    });

    // Top Up Method Selection
    const methodBtns = document.querySelectorAll('.topup-method-btn');
    methodBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            methodBtns.forEach(b => {
                b.className = 'topup-method-btn border border-gray-200 bg-white rounded-xl py-3 text-xs font-bold text-gray-600 flex flex-col items-center gap-1 hover:bg-gray-50';
            });
            btn.className = 'topup-method-btn border-2 border-[#0B4A34] bg-[#0B4A34]/5 rounded-xl py-3 text-xs font-bold text-[#0B4A34] flex flex-col items-center gap-1';
            topupMethodInput.value = btn.dataset.method;
        });
    });

    // Withdrawal Dynamic Form
    withdrawSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val.startsWith('bank')) {
            formPhone.classList.add('hidden');
            formBank.classList.remove('hidden');
        } else {
            formPhone.classList.remove('hidden');
            formBank.classList.add('hidden');
        }
    });

    // Topup Submission
    document.getElementById('confirm-topup-btn').addEventListener('click', async () => {
        const amount = parseFloat(topupInput.value);
        const method = topupMethodInput.value;
        const errAlert = document.getElementById('topup-error-alert');
        const errMsg = document.getElementById('topup-error-message');
        
        if (errAlert) errAlert.classList.add('hidden');

        if (isNaN(amount) || amount <= 0) {
            errAlert.classList.remove('hidden');
            errMsg.innerText = 'Masukkan nominal top up yang valid.';
            return;
        }

        // Show processing
        document.getElementById('modal-processing').classList.remove('hidden');

        try {
            const result = await apiFetch('/api/transactions/topup', {
                method: 'POST',
                body: JSON.stringify({ amount, method })
            });

            document.getElementById('modal-processing').classList.add('hidden');

            if (result && result.status === 'success') {
                const modalVa = document.getElementById('modal-va');
                const title = document.getElementById('modal-title');
                const icon = document.getElementById('modal-icon');
                const codeLabel = document.getElementById('modal-code-label');
                const code = document.getElementById('modal-code');
                
                if (method === 'qris') {
                    title.innerText = 'Scan QRIS';
                    icon.innerHTML = '<i class="fa-solid fa-qrcode text-2xl"></i>';
                    codeLabel.innerText = 'Kode Pembayaran';
                    code.innerText = 'Tampilkan Barcode';
                } else if (method === 'ewallet') {
                    title.innerText = 'E-Wallet Transfer';
                    icon.innerHTML = '<i class="fa-solid fa-mobile-screen-button text-2xl"></i>';
                    codeLabel.innerText = 'Nomor Pembayaran';
                    code.innerText = '0812-3456-7890';
                } else if (method === 'minimarket') {
                    title.innerText = 'Bayar di Kasir';
                    icon.innerHTML = '<i class="fa-solid fa-store text-2xl"></i>';
                    codeLabel.innerText = 'Kode Booking';
                    code.innerText = 'EWS-890123';
                } else {
                    title.innerText = 'Bank Transfer (VA)';
                    icon.innerHTML = '<i class="fa-solid fa-building-columns text-2xl"></i>';
                    codeLabel.innerText = 'Nomor Virtual Account';
                    code.innerText = '8801 2345 6789 000';
                }
                
                modalVa.classList.remove('hidden');
                topupInput.value = '';
                updateBalances();
            } else {
                errAlert.classList.remove('hidden');
                errMsg.innerText = result ? result.message : 'Top up gagal.';
            }
        } catch (err) {
            document.getElementById('modal-processing').classList.add('hidden');
            errAlert.classList.remove('hidden');
            errMsg.innerText = 'Terjadi kesalahan jaringan.';
        }
    });

    // Withdraw Submission
    document.getElementById('confirm-withdraw-btn').addEventListener('click', async () => {
        const amountInput = document.getElementById('withdraw-amount-input');
        const amount = parseFloat(amountInput.value);
        const method = withdrawSelect.value;
        const errAlert = document.getElementById('withdraw-error-alert');
        const errMsg = document.getElementById('withdraw-error-message');
        
        if (errAlert) errAlert.classList.add('hidden');

        if (isNaN(amount) || amount < 50000) {
            errAlert.classList.remove('hidden');
            errMsg.innerText = 'Minimal penarikan adalah Rp 50.000';
            return;
        }

        let details = {};
        if (method.startsWith('bank')) {
            const rek = document.getElementById('withdraw-rek-input').value;
            const nama = document.getElementById('withdraw-name-input').value;
            if(!rek || !nama) {
                errAlert.classList.remove('hidden');
                errMsg.innerText = 'Lengkapi data rekening bank.';
                return;
            }
            details = { rek, nama };
        } else {
            const phone = document.getElementById('withdraw-phone-input').value;
            if(!phone) {
                errAlert.classList.remove('hidden');
                errMsg.innerText = 'Lengkapi nomor HP e-wallet.';
                return;
            }
            details = { phone };
        }

        // Processing anim
        document.getElementById('modal-processing').classList.remove('hidden');

        try {
            const result = await apiFetch('/api/transactions/withdraw', {
                method: 'POST',
                body: JSON.stringify({ amount, method, details })
            });

            document.getElementById('modal-processing').classList.add('hidden');

            if (result && result.status === 'success') {
                const methodName = withdrawSelect.options[withdrawSelect.selectedIndex].text;
                document.getElementById('success-msg').innerText = `Penarikan saldo Anda sebesar Rp ${amount.toLocaleString('id-ID')} berhasil terkirim ke ${methodName} Anda.`;
                document.getElementById('modal-success').classList.remove('hidden');
                amountInput.value = '';
                updateBalances();
            } else {
                errAlert.classList.remove('hidden');
                errMsg.innerText = result ? result.message : 'Penarikan gagal.';
            }
        } catch (err) {
            document.getElementById('modal-processing').classList.add('hidden');
            errAlert.classList.remove('hidden');
            errMsg.innerText = 'Terjadi kesalahan jaringan.';
        }
    });

    await updateBalances();
}

// ==========================================
// 8. ADMIN DASHBOARD CONTROLLER
// ==========================================
async function initAdmin() {

    // ---------- SECTION NAVIGATION ----------
    const sections = { dashboard: 'Dashboard Statistik', kelola: 'Kelola Pengguna', bansos: 'Distribusi Bansos', laporan: 'Laporan Transaksi' };
    let currentSection = 'dashboard';

    function showSection(name) {
        currentSection = name;
        document.querySelectorAll('.section-view').forEach(s => s.classList.remove('active'));
        document.querySelectorAll('.nav-link').forEach(a => a.classList.remove('active'));
        document.getElementById(`section-${name}`).classList.add('active');
        document.querySelector(`[data-section="${name}"]`).classList.add('active');
        document.getElementById('page-title').innerText = sections[name];
        if (name === 'dashboard') loadDashboard();
        if (name === 'kelola') loadKelola();
        if (name === 'bansos') loadBansos();
        if (name === 'laporan') loadLaporan();
    }

    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', e => { e.preventDefault(); showSection(link.dataset.section); });
    });

    const toKelola = document.getElementById('btn-to-kelola');
    if (toKelola) toKelola.addEventListener('click', () => showSection('kelola'));

    // ---------- STATS ----------
    async function updateStats() {
        const r = await apiFetch('/api/admin/dashboard-stats');
        if (r && r.status === 'success') {
            document.getElementById('stat-users').innerText = (r.data.total_users || 0).toLocaleString('id-ID');
            document.getElementById('stat-bansos').innerText = `Rp ${(r.data.total_bansos || 0).toLocaleString('id-ID')}`;
            document.getElementById('stat-pending').innerText = (r.data.pending_bansos || 0).toLocaleString('id-ID');
        }
    }

    // ---------- DASHBOARD ----------
    async function loadDashboard() {
        await updateStats();
        const r = await apiFetch('/api/admin/users');
        const tbody = document.getElementById('dashboard-user-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        if (r && r.status === 'success') {
            r.data.slice(0, 5).forEach(u => {
                const badge = u.bansos_status === 'lolos' ? 'bg-emerald-100 text-emerald-700' :
                    u.bansos_status === 'tidak_lolos' ? 'bg-red-100 text-red-700' :
                    u.bansos_status === 'menunggu_verifikasi' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600';
                const txt = u.bansos_status === 'lolos' ? 'Lolos' : u.bansos_status === 'tidak_lolos' ? 'Tidak Lolos' :
                    u.bansos_status === 'menunggu_verifikasi' ? 'Menunggu' : 'Belum';
                tbody.insertAdjacentHTML('beforeend', `
                    <tr class="hover:bg-gray-50 transition-colors">
                        <td class="p-4 font-medium text-gray-800">${u.name}</td>
                        <td class="p-4 font-mono text-gray-500 text-xs">${u.nik || '-'}</td>
                        <td class="p-4"><span class="${badge} text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">${txt}</span></td>
                    </tr>`);
            });
        }
    }

    // ---------- KELOLA PENGGUNA ----------
    let allUsers = [];

    async function loadKelola(query = '') {
        const r = await apiFetch('/api/admin/users');
        if (r && r.status === 'success') {
            allUsers = r.data;
            renderKelola(query);
        }
    }

    function renderKelola(query = '') {
        const tbody = document.getElementById('kelola-user-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        const filtered = query ? allUsers.filter(u => u.name.toLowerCase().includes(query.toLowerCase()) || (u.nik || '').includes(query)) : allUsers;
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-gray-400">Tidak ada data pengguna.</td></tr>`;
            return;
        }
        filtered.forEach(u => {
            const kycBadge = u.kyc_status === 'verified' ? 'bg-emerald-100 text-emerald-700' : u.kyc_status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700';
            const bBadge = u.bansos_status === 'lolos' ? 'bg-emerald-100 text-emerald-700' : u.bansos_status === 'tidak_lolos' ? 'bg-red-100 text-red-700' : u.bansos_status === 'menunggu_verifikasi' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600';
            const bTxt = u.bansos_status === 'lolos' ? 'Lolos' : u.bansos_status === 'tidak_lolos' ? 'Tidak Lolos' : u.bansos_status === 'menunggu_verifikasi' ? 'Menunggu' : 'Belum';
            const accBadge = u.account_status === 'active' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700';
            const verifyBtn = u.bansos_status === 'menunggu_verifikasi' ? `<button class="text-[#064E3B] hover:underline text-xs font-semibold mr-2" onclick="adminShowKyc(${u.id})">Verifikasi</button>` : '';
            tbody.insertAdjacentHTML('beforeend', `
                <tr class="hover:bg-gray-50 transition-colors">
                    <td class="p-4 font-medium text-gray-800">${u.name}</td>
                    <td class="p-4 font-mono text-gray-500 text-xs">${u.nik || '-'}</td>
                    <td class="p-4 text-gray-600">${u.phone}</td>
                    <td class="p-4"><span class="${kycBadge} text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">${u.kyc_status || 'pending'}</span></td>
                    <td class="p-4"><span class="${bBadge} text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">${bTxt}</span></td>
                    <td class="p-4"><span class="${accBadge} text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">${u.account_status || 'active'}</span></td>
                    <td class="p-4 text-right whitespace-nowrap">
                        ${verifyBtn}
                        <button class="text-blue-600 hover:text-blue-800 text-xs font-semibold mr-2" onclick="adminEditUser(${u.id})"><i class="fa-solid fa-pen-to-square mr-1"></i>Edit</button>
                        <button class="text-red-600 hover:text-red-800 text-xs font-semibold" onclick="adminDeleteUser(${u.id}, '${u.name.replace(/'/g, "\\'")}')"><i class="fa-solid fa-trash mr-1"></i>Hapus</button>
                    </td>
                </tr>`);
        });
    }

    // Search
    const searchInput = document.getElementById('search-user');
    if (searchInput) searchInput.addEventListener('input', () => renderKelola(searchInput.value));

    // ---------- MODAL USER (Add / Edit) ----------
    window.adminEditUser = function(userId) {
        const u = allUsers.find(x => x.id === userId);
        if (!u) return;
        document.getElementById('modal-user-title').innerText = 'Edit Pengguna';
        document.getElementById('edit-user-id').value = u.id;
        document.getElementById('user-name').value = u.name || '';
        document.getElementById('user-nik').value = u.nik || '';
        document.getElementById('user-nik').disabled = true;
        document.getElementById('user-no-kk').value = u.no_kk || '';
        document.getElementById('user-phone').value = u.phone || '';
        document.getElementById('user-tgl-lahir').value = u.tanggal_lahir || '';
        document.getElementById('user-pekerjaan').value = u.pekerjaan || '';
        document.getElementById('user-alamat').value = u.alamat_lengkap || '';
        document.getElementById('user-kecamatan').value = u.kecamatan || '';
        document.getElementById('user-kota').value = u.kota || '';
        document.getElementById('user-kyc').value = u.kyc_status || 'pending';
        document.getElementById('user-bansos-status').value = u.bansos_status || 'belum_diajukan';
        document.getElementById('user-account-status').value = u.account_status || 'active';
        document.getElementById('pin-field').classList.add('hidden');
        document.getElementById('status-fields').classList.remove('hidden');
        document.getElementById('form-user-error').classList.add('hidden');
        document.getElementById('modal-user').classList.remove('hidden');
    };

    document.getElementById('btn-tambah-user').addEventListener('click', () => {
        document.getElementById('modal-user-title').innerText = 'Tambah Pengguna Baru';
        document.getElementById('form-user').reset();
        document.getElementById('edit-user-id').value = '';
        document.getElementById('user-nik').disabled = false;
        document.getElementById('pin-field').classList.remove('hidden');
        document.getElementById('status-fields').classList.add('hidden');
        document.getElementById('form-user-error').classList.add('hidden');
        document.getElementById('modal-user').classList.remove('hidden');
    });

    document.getElementById('form-user').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('form-user-error');
        errEl.classList.add('hidden');
        const editId = document.getElementById('edit-user-id').value;
        const saveBtn = document.getElementById('btn-save-user');
        saveBtn.disabled = true; saveBtn.innerText = 'Menyimpan...';

        const payload = {
            name: document.getElementById('user-name').value,
            nik: document.getElementById('user-nik').value,
            no_kk: document.getElementById('user-no-kk').value,
            phone: document.getElementById('user-phone').value,
            tanggal_lahir: document.getElementById('user-tgl-lahir').value,
            pekerjaan: document.getElementById('user-pekerjaan').value,
            alamat_lengkap: document.getElementById('user-alamat').value,
            kecamatan: document.getElementById('user-kecamatan').value,
            kota: document.getElementById('user-kota').value,
        };

        let result;
        if (editId) {
            payload.kyc_status = document.getElementById('user-kyc').value;
            payload.bansos_status = document.getElementById('user-bansos-status').value;
            payload.account_status = document.getElementById('user-account-status').value;
            result = await apiFetch(`/api/admin/edit-user/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
        } else {
            payload.pin = document.getElementById('user-pin').value;
            result = await apiFetch('/api/admin/add-user', { method: 'POST', body: JSON.stringify(payload) });
        }

        saveBtn.disabled = false; saveBtn.innerText = 'Simpan';
        if (result && result.status === 'success') {
            document.getElementById('modal-user').classList.add('hidden');
            loadKelola();
        } else {
            errEl.innerText = result ? result.message : 'Terjadi kesalahan.';
            errEl.classList.remove('hidden');
        }
    });

    // ---------- DELETE USER ----------
    window.adminDeleteUser = function(userId, userName) {
        document.getElementById('hapus-user-name').innerText = `Hapus pengguna "${userName}" secara permanen?`;
        document.getElementById('modal-hapus').classList.remove('hidden');
        document.getElementById('btn-konfirmasi-hapus').onclick = async () => {
            const r = await apiFetch(`/api/admin/delete-user/${userId}`, { method: 'DELETE' });
            document.getElementById('modal-hapus').classList.add('hidden');
            if (r && r.status === 'success') { loadKelola(); updateStats(); }
            else alert(r ? r.message : 'Gagal menghapus pengguna.');
        };
    };

    // ---------- KYC VERIFY ----------
    window.adminShowKyc = function(userId) {
        const u = allUsers.find(x => x.id === userId);
        if (!u) return;
        document.getElementById('kyc-modal-title').innerText = `Verifikasi KYC: ${u.name}`;
        document.getElementById('kyc-nik').innerText = u.nik || '-';
        document.getElementById('kyc-phone').innerText = u.phone || '-';
        const imgBox = document.getElementById('kyc-img-box');
        imgBox.innerHTML = u.id_card_path ? `<img src="${u.id_card_path}" class="w-full h-full object-contain">` : `<i class="fa-regular fa-id-card text-4xl text-gray-400"></i>`;
        document.getElementById('modal-kyc').classList.remove('hidden');

        document.getElementById('kyc-btn-tolak').onclick = async () => {
            const r = await apiFetch('/api/admin/verify-bansos', { method: 'POST', body: JSON.stringify({ user_id: u.id, status: 'tidak_lolos' }) });
            document.getElementById('modal-kyc').classList.add('hidden');
            if (r && r.status === 'success') loadKelola();
        };
        document.getElementById('kyc-btn-terima').onclick = async () => {
            const r = await apiFetch('/api/admin/verify-bansos', { method: 'POST', body: JSON.stringify({ user_id: u.id, status: 'lolos' }) });
            document.getElementById('modal-kyc').classList.add('hidden');
            if (r && r.status === 'success') loadKelola();
        };
    };

    // ---------- DISTRIBUSI BANSOS ----------
    let csvList = [];

    async function loadBansos() {
        const r = await apiFetch('/api/admin/bansos-list');
        const el = document.getElementById('bansos-history-list');
        if (!el) return;
        if (r && r.status === 'success' && r.data.length > 0) {
            el.innerHTML = r.data.map(b => `
                <div class="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                    <div>
                        <p class="text-xs font-bold text-gray-800">${b.name}</p>
                        <p class="text-[10px] text-gray-400">${b.program_name} • ${b.nik || '-'}</p>
                    </div>
                    <div class="text-right">
                        <p class="text-xs font-bold text-emerald-600">Rp ${(b.amount||0).toLocaleString('id-ID')}</p>
                        <p class="text-[10px] text-gray-400">${new Date(b.disbursement_date).toLocaleDateString('id-ID')}</p>
                    </div>
                </div>`).join('');
        } else {
            el.innerHTML = '<p class="text-xs text-gray-400 text-center py-8">Belum ada riwayat distribusi.</p>';
        }
    }

    const csvFileInput = document.getElementById('csv-file-input');
    const csvFileName = document.getElementById('csv-fileName');
    const csvPreview = document.getElementById('csv-preview');

    if (csvFileInput) {
        csvFileInput.addEventListener('change', () => {
            const file = csvFileInput.files[0];
            if (!file) return;
            csvFileName.innerText = `✓ ${file.name}`;
            const reader = new FileReader();
            reader.onload = (e) => {
                const lines = e.target.result.split('\n').filter(l => l.trim());
                csvList = [];
                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i].split(',');
                    if (cols.length >= 4) {
                        csvList.push({ nik: cols[0].trim(), name: cols[1].trim(), amount: parseFloat(cols[2].trim()), program_name: cols[3].trim() });
                    }
                }
                csvPreview.classList.remove('hidden');
                csvPreview.innerHTML = `<p class="font-bold mb-1">Preview (${csvList.length} data):</p>` +
                    csvList.slice(0, 5).map(d => `<p>• ${d.name} (${d.nik}) — Rp ${d.amount.toLocaleString('id-ID')} — ${d.program_name}</p>`).join('') +
                    (csvList.length > 5 ? `<p class="text-gray-400">... dan ${csvList.length - 5} lainnya</p>` : '');
            };
            reader.readAsText(file);
        });
    }

    const processBtn = document.getElementById('process-csv-btn');
    const csvResult = document.getElementById('csv-result');
    if (processBtn) {
        processBtn.addEventListener('click', async () => {
            if (csvList.length === 0) { alert('Harap pilih file CSV terlebih dahulu.'); return; }
            processBtn.disabled = true; processBtn.innerText = 'Memproses...';
            const r = await apiFetch('/api/admin/distribute-bansos', { method: 'POST', body: JSON.stringify({ list: csvList }) });
            processBtn.disabled = false; processBtn.innerText = 'Proses Data Bansos';
            csvResult.classList.remove('hidden');
            if (r && r.status === 'success') {
                csvResult.className = 'mt-3 p-3 rounded-xl text-sm font-semibold text-center bg-emerald-50 text-emerald-700';
                csvResult.innerText = `✓ ${r.message}`;
                csvList = []; csvFileInput.value = ''; csvFileName.innerText = 'Pilih file CSV atau seret ke sini';
                csvPreview.classList.add('hidden');
                loadBansos(); updateStats();
            } else {
                csvResult.className = 'mt-3 p-3 rounded-xl text-sm font-semibold text-center bg-red-50 text-red-700';
                csvResult.innerText = r ? r.message : 'Distribusi bansos gagal.';
            }
        });
    }

    // ---------- LAPORAN TRANSAKSI ----------
    let allTransactions = [];
    const PAGE_SIZE = 20;
    let currentPage = 1;

    async function loadLaporan() {
        const r = await apiFetch('/api/admin/transactions');
        const tbody = document.getElementById('laporan-tx-tbody');
        if (!tbody) return;
        if (r && r.status === 'success') {
            allTransactions = r.data;
            renderLaporan();
        }
    }

    function renderLaporan() {
        const tbody = document.getElementById('laporan-tx-tbody');
        const filterType = document.getElementById('filter-tx-type')?.value || '';
        const filtered = filterType ? allTransactions.filter(t => t.type === filterType) : allTransactions;
        const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
        const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

        tbody.innerHTML = '';
        if (paginated.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="p-8 text-center text-gray-400">Tidak ada data transaksi.</td></tr>`;
        } else {
            paginated.forEach(t => {
                const typeBadge = t.type === 'topup' ? 'bg-emerald-100 text-emerald-700' : t.type === 'tarik' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700';
                const statusBadge = t.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : t.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600';
                tbody.insertAdjacentHTML('beforeend', `
                    <tr class="hover:bg-gray-50 transition-colors">
                        <td class="p-4 text-gray-400 text-xs font-mono">#${t.id}</td>
                        <td class="p-4 font-medium text-gray-800">${t.name || '-'}</td>
                        <td class="p-4 font-mono text-gray-500 text-xs">${t.nik || '-'}</td>
                        <td class="p-4"><span class="${typeBadge} text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">${t.type}</span></td>
                        <td class="p-4 font-semibold text-gray-800">Rp ${(t.amount||0).toLocaleString('id-ID')}</td>
                        <td class="p-4 text-gray-500 text-xs">${t.method || '-'}</td>
                        <td class="p-4"><span class="${statusBadge} text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">${t.status || '-'}</span></td>
                        <td class="p-4 text-gray-400 text-xs">${new Date(t.created_at).toLocaleDateString('id-ID', {day:'numeric',month:'short',year:'numeric'})}</td>
                    </tr>`);
            });
        }

        const pag = document.getElementById('laporan-pagination');
        if (pag) {
            pag.innerHTML = `<span>Menampilkan ${paginated.length} dari ${filtered.length} transaksi</span>
                <div class="flex gap-2">
                    <button onclick="adminChangePage(-1)" class="px-3 py-1 rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-40" ${currentPage <= 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button>
                    <span class="px-3 py-1">Hal ${currentPage}/${totalPages||1}</span>
                    <button onclick="adminChangePage(1)" class="px-3 py-1 rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-40" ${currentPage >= totalPages ? 'disabled' : ''}><i class="fa-solid fa-chevron-right"></i></button>
                </div>`;
        }
    }

    window.adminChangePage = (dir) => { currentPage += dir; renderLaporan(); };

    const filterType = document.getElementById('filter-tx-type');
    if (filterType) filterType.addEventListener('change', () => { currentPage = 1; renderLaporan(); });

    const downloadBtn = document.getElementById('btn-download-csv');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            if (allTransactions.length === 0) { alert('Belum ada data transaksi untuk diunduh.'); return; }
            const filterType = document.getElementById('filter-tx-type')?.value || '';
            const data = filterType ? allTransactions.filter(t => t.type === filterType) : allTransactions;
            let csv = 'ID,Pengguna,NIK,Tipe,Nominal,Metode,Status,Deskripsi,Tanggal\n';
            data.forEach(t => {
                csv += `${t.id},"${t.name||''}","${t.nik||''}",${t.type},${t.amount},${t.method||''},${t.status||''},"${t.description||''}",${t.created_at}\n`;
            });
            const link = document.createElement('a');
            link.href = 'data:text/csv;charset=utf-8,' + encodeURI(csv);
            link.download = `laporan_transaksi_${Date.now()}.csv`;
            document.body.appendChild(link); link.click(); link.remove();
        });
    }

    loadDashboard();
}

// ==========================================
// 9. NOTIFICATION CONTROLLER
// ==========================================
async function initNotifikasi() {
    const mainContainer = document.querySelector('main .space-y-3');
    if (!mainContainer) return;
    
    // Fetch notifications
    const result = await apiFetch('/api/notifications');
    if (result && result.status === 'success') {
        const notifications = result.data;
        mainContainer.innerHTML = '';
        
        if (notifications.length === 0) {
            mainContainer.innerHTML = '<div class="text-center text-gray-500 py-10">Belum ada notifikasi</div>';
        } else {
            notifications.forEach(notif => {
                const isRead = notif.is_read;
                const iconMap = {
                    'bansos': 'fa-money-bill-wave',
                    'kyc': 'fa-check-double',
                    'tabungan': 'fa-piggy-bank',
                    'transaksi': 'fa-exchange-alt',
                    'info': 'fa-bell'
                };
                const icon = iconMap[notif.type] || 'fa-bell';
                const bgColor = isRead ? 'bg-transparent' : 'bg-white';
                const hoverBg = isRead ? 'hover:bg-white' : 'hover:bg-gray-50';
                const border = isRead ? '' : 'border border-emerald-100 shadow-sm';
                const leftStrip = isRead ? '' : '<div class="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500"></div>';
                const iconBgColor = isRead ? 'bg-gray-200 text-gray-500' : 'bg-emerald-100 text-emerald-600';
                
                // Format date roughly (for demo)
                const dateText = new Date(notif.created_at).toLocaleDateString('id-ID');

                const el = document.createElement('div');
                el.className = `${bgColor} rounded-2xl p-4 ${border} flex gap-4 relative overflow-hidden cursor-pointer ${hoverBg} transition-colors mb-3`;
                el.innerHTML = `
                    ${leftStrip}
                    <div class="w-10 h-10 rounded-full ${iconBgColor} flex items-center justify-center shrink-0">
                      <i class="fa-solid ${icon}"></i>
                    </div>
                    <div>
                      <h4 class="font-bold text-gray-800 text-sm mb-1">${notif.title}</h4>
                      <p class="text-xs text-gray-600 leading-relaxed mb-2">${notif.message}</p>
                      <span class="text-[10px] text-gray-400 font-medium">${dateText}</span>
                    </div>
                `;
                
                el.addEventListener('click', async () => {
                    // Mark as read
                    if (!isRead) {
                        await apiFetch(`/api/notifications/${notif.id}/read`, { method: 'POST' });
                    }
                    if (notif.link) {
                        window.location.href = notif.link;
                    }
                });
                
                mainContainer.appendChild(el);
            });
        }
    }
    
    // Mark all as read button
    const markAllBtn = document.querySelector('header button');
    if (markAllBtn) {
        markAllBtn.addEventListener('click', async () => {
            const res = await apiFetch('/api/notifications/read-all', { method: 'POST' });
            if (res && res.status === 'success') {
                initNotifikasi(); // Reload
            }
        });
    }
}

// ==========================================
// 9. EDUCATION CONTROLLER
// ==========================================
async function initEdukasi() {
    const mainContainer = document.getElementById('edu-modules-list');
    const progressText = document.getElementById('edu-progress-text');
    const progressBar = document.getElementById('edu-progress-bar');
    if (!mainContainer) return;

    const result = await apiFetch('/api/education');
    if (result && result.status === 'success') {
        const modules = result.data;
        mainContainer.innerHTML = '';
        
        let completedCount = 0;
        
        modules.forEach((mod, index) => {
            if (mod.is_completed) completedCount++;
            
            const isCompleted = mod.is_completed === 1;
            const checkIcon = isCompleted ? `<div class="absolute right-0 top-0 w-0 h-0 border-t-[30px] border-l-[30px] border-t-emerald-500 border-l-transparent z-10"></div><i class="fa-solid fa-check text-white absolute right-1.5 top-1 text-[10px] z-20"></i>` : '';
            
            // Generate distinct colors based on index for variety
            const colors = [
                { bg: 'bg-emerald-50', text: 'text-emerald-300', icon: 'fa-graduation-cap' },
                { bg: 'bg-blue-50', text: 'text-blue-300', icon: 'fa-piggy-bank' },
                { bg: 'bg-amber-50', text: 'text-amber-300', icon: 'fa-chart-line' },
                { bg: 'bg-purple-50', text: 'text-purple-300', icon: 'fa-shield-halved' }
            ];
            const color = colors[index % colors.length];
            
            const el = document.createElement('div');
            el.className = `bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex items-stretch gap-3 cursor-pointer hover:shadow-md transition-shadow relative overflow-hidden`;
            el.innerHTML = `
                ${checkIcon}
                <div class="w-[80px] h-[80px] rounded-xl overflow-hidden shrink-0 ${color.bg} flex items-center justify-center">
                  ${mod.image_url ? `<img src="${mod.image_url}" class="w-full h-full object-cover">` : `<i class="fa-solid ${color.icon} text-3xl ${color.text}"></i>`}
                </div>
                <div class="flex flex-col justify-center py-1 flex-1 pr-4">
                  <span class="text-[10px] font-bold ${isCompleted ? 'text-[#064E3B]' : 'text-gray-400'} mb-1">MODUL ${index + 1}</span>
                  <h4 class="font-bold text-gray-800 text-xs mb-1">${mod.title}</h4>
                  <p class="text-[10px] text-gray-500 flex items-center gap-1">
                    <i class="fa-regular fa-clock"></i> ${mod.reading_time || '3 menit baca'}
                  </p>
                </div>
            `;
            
            el.addEventListener('click', () => {
                showModuleModal(mod);
            });
            
            mainContainer.appendChild(el);
        });

        // Update progress
        const total = modules.length;
        const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
        if (progressText) progressText.innerText = `${completedCount} / ${total} (${pct}%)`;
        if (progressBar) progressBar.style.width = `${pct}%`;
    }

    function showModuleModal(mod) {
        // Create modal
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 opacity-0 transition-opacity';
        modal.innerHTML = `
            <div class="bg-white rounded-3xl w-full max-w-sm overflow-hidden flex flex-col max-h-[90vh] transform scale-95 transition-transform duration-300">
                <div class="bg-brand p-5 text-white flex justify-between items-start shrink-0">
                    <div>
                        <span class="text-xs font-semibold bg-white/20 px-2 py-0.5 rounded-full mb-2 inline-block">Membaca Modul</span>
                        <h2 class="font-bold text-lg leading-tight mt-1">${mod.title}</h2>
                    </div>
                    <button class="text-white/80 hover:text-white" id="close-mod-btn">
                        <i class="fa-solid fa-xmark text-xl"></i>
                    </button>
                </div>
                <div class="p-5 overflow-y-auto flex-1 bg-gray-50 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                    ${mod.content || mod.description}
                </div>
                <div class="p-5 bg-white border-t border-gray-100 shrink-0">
                    <button id="complete-mod-btn" class="w-full bg-brand hover:bg-brand-dark text-white font-bold py-3.5 rounded-xl transition-colors disabled:opacity-50">
                        ${mod.is_completed ? 'Tutup' : 'Tandai Selesai Dibaca'}
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Trigger animation
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0');
            modal.querySelector('div').classList.remove('scale-95');
        });

        const closeModal = () => {
            modal.classList.add('opacity-0');
            modal.querySelector('div').classList.add('scale-95');
            setTimeout(() => modal.remove(), 300);
        };

        modal.querySelector('#close-mod-btn').onclick = closeModal;
        modal.querySelector('#complete-mod-btn').onclick = async () => {
            if (!mod.is_completed) {
                const btn = modal.querySelector('#complete-mod-btn');
                btn.disabled = true;
                btn.innerText = 'Menyimpan...';
                await apiFetch(`/api/education/${mod.id}/complete`, { method: 'POST' });
                initEdukasi(); // refresh parent
            }
            closeModal();
        };
    }
}
