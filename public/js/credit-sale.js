// ====================================
// CREDIT SALE - RECORD & MANAGE CREDITS
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user) { window.location.href = '/html/login.html'; return; }

    if (!RBAC.canPerformAction('record-credit')) {
        alert('Access denied. Only Managers and Directors can record credit sales.');
        RBAC.redirectToDashboard(user.role);
        return;
    }

    const isDirector = user.role === 'director';

    // ── DOM refs ──────────────────────────────────────────────
    const form               = document.getElementById('creditSaleForm');
    const creditsList        = document.getElementById('creditsList');
    const buyerNameInput     = document.getElementById('buyerName');
    const nationalIdInput    = document.getElementById('nationalId');
    const buyerLocationInput = document.getElementById('buyerLocation');
    const buyerContactInput  = document.getElementById('buyerContact');
    const produceTypeInput   = document.getElementById('produceType');
    const produceNameInput   = document.getElementById('produceName');
    const tonnageInput       = document.getElementById('tonnage');
    const amountDueInput     = document.getElementById('amountDue');
    const dispatchDateInput  = document.getElementById('dispatchDate');
    const dueDateInput       = document.getElementById('dueDate');
    const salesAgentInput    = document.getElementById('salesAgent');
    const notesInput         = document.getElementById('notes');
    const statusFilter       = document.getElementById('statusFilter');
    const searchInput        = document.getElementById('searchInput');

    // Stats
    const totalDueStat       = document.getElementById('totalDue');
    const pendingCreditsStat = document.getElementById('pendingCredits');
    const overdueCreditsStat = document.getElementById('overdueCredits');
    const collectedStat      = document.getElementById('collected');

    let allCredits = [], filteredCredits = [];

    // ── If director, inject a branch selector into the form ───
    if (isDirector) {
        const branchGroup = document.createElement('div');
        branchGroup.className = 'form-group';
        branchGroup.id = 'branchSelectGroup';
        branchGroup.innerHTML = `
            <label for="branchSelect">Branch *</label>
            <select id="branchSelect" required>
                <option value="">Loading branches...</option>
            </select>`;
        // Insert before the first h3 in the form
        const firstH3 = form.querySelector('h3');
        form.insertBefore(branchGroup, firstH3);

        // Load branches
        fetch('/api/branches', { headers: { 'Authorization': `Bearer ${token}` } })
            .then(r => r.json())
            .then(data => {
                const sel = document.getElementById('branchSelect');
                if (data.data && data.data.length) {
                    sel.innerHTML = '<option value="">Select branch</option>' +
                        data.data.map(b => `<option value="${b._id}">${b.name}</option>`).join('');
                } else {
                    sel.innerHTML = '<option value="">No branches found</option>';
                }
            })
            .catch(() => {
                document.getElementById('branchSelect').innerHTML = '<option value="">Failed to load branches</option>';
            });
    }

    // ── Helpers ───────────────────────────────────────────────
    const showError = (input, msg) => {
        const fg = input.closest('.form-group');
        fg.querySelector('.error-message')?.remove();
        input.classList.add('error');
        const d = document.createElement('div');
        d.className = 'error-message';
        d.style.cssText = 'color:#ef4444;font-size:0.75rem;margin-top:0.25rem;';
        d.textContent = msg;
        fg.appendChild(d);
    };
    const clearError = (input) => {
        input.closest('.form-group')?.querySelector('.error-message')?.remove();
        input.classList.remove('error');
    };
    const showNotification = (message, type = 'success') => {
        const n = document.createElement('div');
        n.style.cssText = `position:fixed;top:20px;right:20px;padding:1rem 1.5rem;
            background:${type === 'success' ? '#10b981' : '#ef4444'};
            color:white;border-radius:0.5rem;box-shadow:0 10px 15px -3px rgba(0,0,0,0.1);z-index:9999;`;
        n.textContent = message;
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 4000);
    };

    // ── NIN formatter ─────────────────────────────────────────
    nationalIdInput?.addEventListener('input', function() {
        let v = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (v.length > 0 && !v.startsWith('CM')) v = 'CM' + v.replace(/^CM/, '');
        v = v.substring(0, 16);
        this.value = v;
        if (v.length === 16) {
            if (/^CM[0-9]{14}$/.test(v)) { clearError(this); this.classList.add('success'); }
            else showError(this, 'Invalid NIN format');
        }
    });

    dueDateInput?.addEventListener('change', function() {
        if (new Date(this.value) <= new Date(dispatchDateInput.value))
            showError(this, 'Due date must be after dispatch date');
        else clearError(this);
    });

    const today = new Date().toISOString().split('T')[0];
    if (dispatchDateInput) dispatchDateInput.value = today;
    if (salesAgentInput)   salesAgentInput.value = `${user.firstName} ${user.lastName}`;

    // ── Load credits ──────────────────────────────────────────
    const loadCredits = async () => {
        if (creditsList) creditsList.innerHTML = `<div style="text-align:center;padding:2rem;color:#6b7280;">Loading credits...</div>`;
        try {
            const res  = await fetch('/api/credit', { headers: { 'Authorization': `Bearer ${token}` } });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to load');
            allCredits      = data.data || [];
            filteredCredits = [...allCredits];
            renderCredits();
            loadStats();
        } catch (err) {
            console.error(err);
            if (creditsList) creditsList.innerHTML = `<div style="text-align:center;padding:2rem;color:#ef4444;">${err.message}</div>`;
        }
    };

    // ── Load stats ────────────────────────────────────────────
    const loadStats = async () => {
        try {
            const res  = await fetch('/api/credit/stats', { headers: { 'Authorization': `Bearer ${token}` } });
            const data = await res.json();
            if (!data.success) return;
            const overall  = data.data.overall  || {};
            const byStatus = data.data.byStatus || [];
            if (totalDueStat)       totalDueStat.textContent       = `UGX ${(overall.totalBalance || 0).toLocaleString()}`;
            if (collectedStat)      collectedStat.textContent      = `UGX ${(overall.totalAmountPaid || 0).toLocaleString()}`;
            if (overdueCreditsStat) overdueCreditsStat.textContent = data.data.overdueCount || 0;
            const pendingCount = byStatus.filter(s => s._id === 'pending' || s._id === 'partial').reduce((s, x) => s + x.count, 0);
            if (pendingCreditsStat) pendingCreditsStat.textContent = pendingCount;
        } catch (err) { console.error('Stats error:', err); }
    };

    // ── Render credits ────────────────────────────────────────
    const renderCredits = () => {
        if (!creditsList) return;
        if (filteredCredits.length === 0) {
            creditsList.innerHTML = `
                <div style="text-align:center;padding:3rem;">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin:0 auto 1rem;opacity:0.3;">
                        <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line>
                    </svg>
                    <p style="color:#9ca3af;">No credit sales found</p>
                </div>`;
            return;
        }

        creditsList.innerHTML = filteredCredits.map(credit => {
            const colors = { pending:'#f59e0b', partial:'#3b82f6', completed:'#10b981', overdue:'#ef4444' };
            const sc     = colors[credit.status] || '#6b7280';
            const due    = new Date(credit.dueDate);
            const late   = credit.status !== 'completed' && new Date() > due;
            const done   = credit.status === 'completed';

            const actionBtn = done
                ? `<div style="margin-top:1rem;padding:0.5rem;background:#10b98120;color:#10b981;border-radius:0.375rem;font-size:0.875rem;font-weight:600;text-align:center;">✓ Cleared</div>`
                : `<button onclick="markAsCleared('${credit._id}','${credit.creditId}',${credit.balance})"
                       style="margin-top:1rem;width:100%;padding:0.6rem;background:#10b981;color:white;border:none;border-radius:0.375rem;font-size:0.875rem;font-weight:600;cursor:pointer;">
                       ✓ Mark as Cleared
                   </button>`;

            const deleteBtn = `
                <button onclick="deleteCreditSale('${credit._id}','${credit.creditId}')"
                    style="margin-top:0.5rem;width:100%;padding:0.5rem;background:white;color:#ef4444;border:1px solid #ef4444;border-radius:0.375rem;font-size:0.8rem;font-weight:600;cursor:pointer;">
                    🗑 Delete Permanently
                </button>`;

            return `
                <div style="background:white;border-radius:0.5rem;padding:1.5rem;margin-bottom:1rem;box-shadow:0 1px 3px rgba(0,0,0,0.1);${done ? 'opacity:0.65;' : ''}">
                    <div style="display:flex;justify-content:space-between;margin-bottom:1rem;">
                        <div>
                            <h4 style="font-weight:600;margin-bottom:0.2rem;">${credit.buyer.name}</h4>
                            <p style="font-size:0.8rem;color:#6b7280;">${credit.creditId}</p>
                            <p style="font-size:0.75rem;color:#9ca3af;">${credit.produce?.name || ''} · ${credit.produce?.quantity || ''} kg</p>
                        </div>
                        <span style="padding:0.25rem 0.75rem;background:${sc}20;color:${sc};border-radius:1rem;font-size:0.75rem;font-weight:600;height:fit-content;text-transform:capitalize;">
                            ${credit.status}
                        </span>
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;padding-top:0.75rem;border-top:1px solid #e5e7eb;">
                        <div><p style="font-size:0.72rem;color:#6b7280;">Amount Due</p><p style="font-weight:600;font-size:0.95rem;">UGX ${credit.amountDue.toLocaleString()}</p></div>
                        <div><p style="font-size:0.72rem;color:#6b7280;">Balance</p><p style="font-weight:600;font-size:0.95rem;color:${credit.balance > 0 ? '#ef4444' : '#10b981'};">UGX ${credit.balance.toLocaleString()}</p></div>
                        <div><p style="font-size:0.72rem;color:#6b7280;">Due Date</p><p style="font-weight:600;font-size:0.95rem;${late ? 'color:#ef4444;' : ''}">${due.toLocaleDateString()}</p></div>
                        <div><p style="font-size:0.72rem;color:#6b7280;">Contact</p><p style="font-weight:600;font-size:0.95rem;">${credit.buyer.contact || '—'}</p></div>
                    </div>
                    ${actionBtn}
                    ${deleteBtn}
                </div>`;
        }).join('');
    };

    // ── Filters ───────────────────────────────────────────────
    const filterCredits = () => {
        const term = searchInput?.value.toLowerCase() || '';
        const st   = statusFilter?.value || '';
        filteredCredits = allCredits.filter(c =>
            (!term || c.buyer.name.toLowerCase().includes(term) || c.creditId.toLowerCase().includes(term) || (c.buyer.nationalId || '').toLowerCase().includes(term)) &&
            (!st   || c.status === st)
        );
        renderCredits();
    };
    statusFilter?.addEventListener('change', filterCredits);
    searchInput?.addEventListener('input', filterCredits);

    // ── Form submit ───────────────────────────────────────────
    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        let ok = true;

        form.querySelectorAll('.error-message').forEach(el => el.remove());
        form.querySelectorAll('input,select').forEach(el => el.classList.remove('error'));

        // Director branch check
        const branchSel = document.getElementById('branchSelect');
        if (isDirector && (!branchSel || !branchSel.value)) {
            if (branchSel) showError(branchSel, 'Please select a branch');
            showNotification('Please select a branch', 'error'); return;
        }

        if (buyerNameInput.value.trim().length < 2)       { showError(buyerNameInput, 'Min 2 characters'); ok = false; }
        if (!/^CM[0-9]{14}$/.test(nationalIdInput.value)) { showError(nationalIdInput, 'Format: CM + 14 digits'); ok = false; }
        if (buyerLocationInput.value.trim().length < 2)   { showError(buyerLocationInput, 'Min 2 characters'); ok = false; }
        if (!/^(\+256|0)[0-9]{9}$/.test(buyerContactInput.value.replace(/\s/g,''))) { showError(buyerContactInput, 'Valid Uganda number required'); ok = false; }
        if (!produceTypeInput.value)                       { showError(produceTypeInput, 'Select produce type'); ok = false; }
        if (produceNameInput.value.trim().length < 2)     { showError(produceNameInput, 'Enter produce name'); ok = false; }
        if (isNaN(parseFloat(tonnageInput.value)) || parseFloat(tonnageInput.value) <= 0) { showError(tonnageInput, 'Enter valid quantity'); ok = false; }
        if (isNaN(parseFloat(amountDueInput.value)) || parseFloat(amountDueInput.value) < 10000) { showError(amountDueInput, 'Min UGX 10,000'); ok = false; }
        if (!dispatchDateInput.value) { showError(dispatchDateInput, 'Select dispatch date'); ok = false; }
        if (!dueDateInput.value)      { showError(dueDateInput, 'Select due date'); ok = false; }
        else if (new Date(dueDateInput.value) <= new Date(dispatchDateInput.value)) { showError(dueDateInput, 'Must be after dispatch date'); ok = false; }

        if (!ok) { showNotification('Please fix the errors above', 'error'); return; }

        const btn = form.querySelector('button[type="submit"]');
        const orig = btn.innerHTML;
        btn.disabled = true; btn.textContent = 'Recording...';

        try {
            const body = {
                buyer: {
                    name:       buyerNameInput.value.trim(),
                    nationalId: nationalIdInput.value.trim(),
                    contact:    buyerContactInput.value.trim(),
                    location:   buyerLocationInput.value.trim()
                },
                produceName:  produceNameInput.value.trim(),
                produceType:  produceTypeInput.value,
                quantity:     parseFloat(tonnageInput.value),
                amountDue:    parseFloat(amountDueInput.value),
                dispatchDate: dispatchDateInput.value,
                dueDate:      dueDateInput.value,
                notes:        notesInput?.value.trim()
            };

            // For director, send selected branch
            if (isDirector && branchSel?.value) body.branch = branchSel.value;

            const res  = await fetch('/api/credit', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to record credit sale');

            showNotification('Credit sale recorded successfully!');
            form.reset();
            dispatchDateInput.value = today;
            salesAgentInput.value   = `${user.firstName} ${user.lastName}`;
            loadCredits();
        } catch (err) {
            showNotification(err.message, 'error');
            btn.disabled = false; btn.innerHTML = orig;
        }
    });

    // ── Logout ────────────────────────────────────────────────
    document.querySelectorAll('.logout, a[href*="login.html"]').forEach(link => {
        link.addEventListener('click', (e) => {
            if (link.classList.contains('logout') || confirm('Log out?')) {
                e.preventDefault();
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/html/login.html';
            }
        });
    });

    loadCredits();
});

// ── Mark as Cleared (global) ──────────────────────────────────
window.markAsCleared = async (id, creditId, balance) => {
    const token = localStorage.getItem('token');
    const msg = balance > 0
        ? `Mark "${creditId}" as cleared?\nRemaining balance: UGX ${Number(balance).toLocaleString()}\nThis records a full payment and closes this credit.`
        : `Mark "${creditId}" as fully cleared?`;
    if (!confirm(msg)) return;

    try {
        const res  = await fetch(`/api/credit/${id}/clear`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to clear');
        window.location.reload();
    } catch (err) {
        alert('Error: ' + err.message);
    }
};

// ── Delete credit permanently (global) ───────────────────────
window.deleteCreditSale = async (id, creditId) => {
    const token = localStorage.getItem('token');
    if (!confirm(`Permanently delete credit "${creditId}"?\n\nThis will also delete the linked sale and restore stock to inventory. This cannot be undone.`)) return;

    try {
        const res  = await fetch(`/api/credit/${id}/permanent`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to delete');
        window.location.reload();
    } catch (err) {
        alert('Error: ' + err.message);
    }
};